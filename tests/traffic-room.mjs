import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import {once} from 'node:events'
import {WebSocket} from '../vendor/ws/wrapper.mjs'
import {playbackFrames} from '../src/trafficFrames.js'
import {carSpawn} from '../src/layout.js'
const port=process.env.PORT||4178
const sockets=[]
async function join(room,extra=''){
 const s=new WebSocket('ws://127.0.0.1:'+port+'/village?room='+room+extra)
 sockets.push(s)
 s.say=o=>s.send(JSON.stringify(o))
 s.frames=new Map()
 s.on('message',raw=>{
  const st=JSON.parse(raw)
  if(st.id)s.user=st.id
  if(st.traffic){s.state=st;s.frames.set(st.traffic.t,st.traffic)}
 })
 await once(s,'open')
 s.say({action:'home',op:'join',keys:true,name:'Driver'})
 return s
}
async function wait(condition){
 const end=Date.now()+5000
 while(!condition()){
  if(Date.now()>end)throw Error('timeout '+condition)
  await new Promise(r=>setTimeout(r,20))
 }
}
function sample(s){
 const r=playbackFrames()
 r.receive(s.state.traffic,0)
 return r.sample(0)
}
try{
 const room=randomBytes(12).toString('hex')
 const a=await join(room),b=await join(room),c=await join(randomBytes(12).toString('hex'))
 await wait(()=>a.state&&b.state&&c.state)
 const move=(x,z,yaw=0,speed=0)=>a.say({action:'move',x,z,yaw,speed,air:0})
 move(carSpawn.x,carSpawn.z)
 a.say({action:'enter',vehicle:0})
 await wait(()=>a.state.players[0].seat===0)
 const first=sample(a).cars[0]
 b.say({action:'trafficHit',slot:0,force:15})
 a.say({action:'trafficHit',slot:0,force:15})
 await new Promise(r=>setTimeout(r,100))
 assert.equal(sample(a).cars[0].crashes,0)
 // Face a commuter. A single update crosses its bumper without an impact
 // report, so the server must sweep, clamp, and publish a correction.
 const q=sample(a).cars[0],x=q.x+Math.sin(q.yaw)*-7,z=q.z+Math.cos(q.yaw)*-7
 move(x,z,q.yaw+Math.PI,12)
 move(x+5*Math.sin(q.yaw),z+5*Math.cos(q.yaw),q.yaw+Math.PI,12)
 await wait(()=>a.state.traffic.stop&&b.state.car.impacts?.length===1)
 const t=b.state.traffic.t
 await wait(()=>a.frames.has(t))
 const {stop,...shared}=a.frames.get(t)
 assert.deepEqual(shared,b.frames.get(t))
 assert.equal(stop.x,b.state.car.x)
 assert.equal(stop.z,b.state.car.z)
 assert.equal(sample(b).cars[0].signal,2)
 assert.equal(sample(b).cars[0].speed,0)
 assert.equal(sample(b).cars[0].horn,1)
 assert.equal(sample(c).cars[0].crashes,0)
 a.say({action:'trafficHit',slot:first.slot,force:12})
 const late=await join(room)
 await wait(()=>late.state)
 assert.equal(sample(late).cars[0].crashes,1)
 assert.equal(late.state.car.impacts.length,1)
 assert.equal(late.state.traffic.stop,undefined)
 console.log('Two peers, swept contact, deduplication, room isolation and late join passed.')
 const ca=await join(room,'&campaign=1'),cb=await join(room,'&campaign=1')
 const pose=(s,driver,city='Gjlian',epoch=0,x=0,z=0,speed=0)=>s.say({action:'roadPose',driver,foot:!driver,city,epoch,x,z,speed,yaw:0,cars:[{id:'van',x,z,yaw:0,speed}]})
 pose(ca,'van');pose(cb,null)
 await wait(()=>ca.state&&cb.state)
 assert.equal(sample(cb).cars.length,20)
 const v=sample(cb).cars[0]
 pose(ca,'van','Gjlian',0,v.x,v.z,9)
 ca.say({action:'trafficHit',slot:0,force:9})
 await wait(()=>sample(cb).cars[0].crashes===1)
 assert.equal(cb.state.traffic.damage.van.impacts.length,1)
 pose(cb,null,'Prishtina')
 await wait(()=>cb.state.traffic.city==='Prishtina')
 assert.equal(sample(cb).cars[0].crashes,0)
 pose(ca,'van','Gjlian',1)
 await wait(()=>ca.state.traffic.key==='Gjlian/1')
 assert.equal(ca.state.traffic.damage.van.impacts.length,0)
 console.log('Campaign van damage, district separation and restore passed.')
}finally{for(const s of sockets)s.close()}
