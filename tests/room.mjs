import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import {once} from 'node:events'
import {WebSocket} from '../vendor/ws/wrapper.mjs'
import {jobs,carSpawn} from '../src/layout.js'
const url='ws://127.0.0.1:'+(process.env.PORT||4178)+'/village?room='+randomBytes(12).toString('hex')
const peers=[]
const send=(id,data)=>peers[id].send(JSON.stringify(data))
const move=(id,x,z)=>send(id,{action:'move',x,z,yaw:0,speed:0,air:0})
async function expect(test){
 const end=Date.now()+3000
 while(!peers.every(s=>s.state&&test(s.state))){
  if(Date.now()>end)throw Error('Room sync timeout '+test+' '+JSON.stringify(peers[0].state))
  await new Promise(resolve=>setTimeout(resolve,35))
 }
}
try{
 for(let i=0;i<4;i++){
  const s=new WebSocket(url);peers.push(s)
  s.on('message',raw=>{const state=JSON.parse(raw);if(state.players)s.state=state})
  await once(s,'open')
 }
 await expect(st=>st.players.length===4)
 send(0,{action:'shot',weapon:1})
 await expect(st=>st.players[0].fire===1&&st.players[0].weapon===1)
 send(0,{action:'move',x:0,z:0,yaw:0,speed:0,air:0,weapon:2,zoom:.92,pitch:-.28,loading:.33})
 await expect(st=>st.players[0].weapon===2&&st.players[0].zoom===.92&&st.players[0].loading===.33&&st.players[0].pitch===-.28)
 send(0,{action:'move',x:0,z:0,yaw:0,speed:0,air:0,weapon:1,zoom:2,pitch:10,loading:-1})
 await expect(st=>st.players[0].zoom===1&&st.players[0].loading===0&&st.players[0].pitch===1.38)
 const pose={name:'kick',u:.45,mirror:false,weight:1,range:.94}
 send(0,{action:'move',x:0,z:0,yaw:0,speed:0,air:0,combat:pose})
 await expect(st=>st.players[0].combat?.range===.94)
 assert.deepEqual(peers[1].state.players[0].combat,pose)
 send(0,{action:'move',x:0,z:0,yaw:0,speed:0,air:0,combat:{...pose,u:2}})
 await expect(st=>st.players[0].combat===null)
 const fifth=new WebSocket(url)
 assert.equal((await once(fifth,'close'))[0],1008)
 for(let i=0;i<3;i++){
  move(i,jobs[i][2],jobs[i][3]);send(i,{action:'step',step:i+1})
  await expect(st=>st.step===i+1)
 }
 for(let i=0;i<4;i++){
  move(i,carSpawn.x,carSpawn.z);send(i,{action:'enter'})
  await expect(st=>st.players[i].seat===i)
 }
 send(0,{action:'controls',vehicle:0,lights:true,open:true,signal:-1})
 await expect(st=>st.car.lights&&st.car.open&&st.car.signal===-1)
 send(0,{action:'impact',vehicle:0,x:-.65,z:-1.8,force:14})
 await expect(st=>st.car.impacts?.[0]?.force===14)
 send(0,{action:'repair',vehicle:0})
 await expect(st=>st.car.impacts?.length===0)
 send(1,{action:'controls',vehicle:0,lights:false,open:false})
 move(2,33,125);await new Promise(r=>setTimeout(r,100))
 assert.equal(peers[0].state.car.x,carSpawn.x)
 assert(peers[0].state.car.lights&&peers[0].state.car.open)
 send(0,{action:'move',x:carSpawn.x,z:carSpawn.z,yaw:0,speed:4,air:0,steer:.8,braking:true})
 await expect(st=>!st.car.open&&st.car.steer===.8&&st.car.braking)
 for(let i=3;i<5;i++){
  move(0,jobs[i][2],jobs[i][3]);send(0,{action:'step',step:i+1})
  await expect(st=>st.step===i+1&&st.car.x===jobs[i][2])
 }
 send(1,{action:'exit'});await expect(st=>st.players[1].seat===-1)
 const other=peers[0].state.cars[1]
 assert.equal(peers[0].state.cars.length,9)
 move(1,other.x,other.z);send(1,{action:'enter',vehicle:1})
 await expect(st=>st.players[1].vehicle===1&&st.players[1].seat===0)
 move(1,8,15)
 await expect(st=>st.cars[1].x===8&&st.cars[0].x===jobs[4][2])
 console.log('Independent drivers verified.')
 console.log('Four seats, fifth-player limit, passenger restrictions, shared objectives and exit passed.')
}finally{for(let s of peers)s.close()}
