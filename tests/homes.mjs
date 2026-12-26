import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import {setTimeout as delay} from 'node:timers/promises'
import {WebSocket} from '../vendor/ws/wrapper.mjs'
import {bays} from '../src/home/parking.js'

const url='ws://127.0.0.1:'+(process.env.PORT||4178)+'/village?room='+randomBytes(12).toString('hex')
const clients=[]
async function until(condition){
 const end=Date.now()+3000
 while(!condition()){
  if(Date.now()>end)throw Error('Timeout waiting for '+condition)
  await delay(20)
 }
}
async function join(name,xp,bays,keys=true){
 const socket=new WebSocket(url)
 const send=o=>socket.send(JSON.stringify(o))
 const player={socket,send,home:(op,to,model=0)=>send({action:'home',op,to,model}),
  move:({x,z})=>send({action:'move',x,z,air:0,yaw:0,speed:0})}
 clients.push(player)
 socket.on('message',raw=>{
  const data=JSON.parse(raw)
  if(data.id){
   player.id=data.id
   send({action:'home',op:'join',name,xp,bays,color:2,keys})
  }
  if(data.social){
   player.social=data.social
   player.state=data
   player.self=data.players.find(p=>p.id===player.id)
  }
 })
 await until(()=>player.social)
 return player
}
try{
 const a=await join('A',1100,['diesel']),b=await join('B',0,['diesel']),c=await join('C',0,[],false)
 const invited=()=>b.social.roster.find(p=>p.id===a.id)?.incoming
 a.home('enter')
 b.home('accept',a.id)
 await until(()=>a.social.space===a.id&&b.state.players.length===2)
 assert.equal(b.social.house,null)
 assert.equal(a.social.house.color,2)
 assert.equal(b.social.own.color,0)
 assert.equal(a.state.car.x,bays[0].x)
 a.home('invite',b.id)
 await until(invited)
 b.home('decline',a.id)
 await until(()=>!invited())
 a.home('invite',b.id)
 await until(invited)
 a.home('cancel',b.id)
 await until(()=>!invited())
 a.home('invite',b.id)
 await until(invited)
 b.home('accept',a.id)
 await until(()=>b.social.space===a.id&&a.state.players.length===2&&c.state.players.length===1)
 b.home('remove')
 b.move(bays[0])
 b.send({action:'controls',vehicle:0,lights:true})
 b.send({action:'enter',vehicle:0})
 await until(()=>b.self.seat===1)
 assert.equal(a.social.house.bays[0],'diesel')
 assert(!b.state.car.lights)
 assert.equal(b.social.own.level,1)
 a.home('dismiss',b.id)
 await until(()=>!b.social.space&&b.self.seat===-1)
 b.home('enter')
 await until(()=>b.social.space===b.id)
 b.home('park',null,1)
 a.home('park',null,1)
 await until(()=>a.social.house.bays[1]==='adriatic')
 assert.equal(b.social.house.bays[1],null)
 for(const user of [a,b]){
  user.home('takeOut')
  await until(()=>user.self.seat===0)
  assert.equal(user.state.cars[user.self.vehicle].owner,user.id)
 }
 await until(()=>c.state.cars.length===11)
 assert.notEqual(a.self.vehicle,b.self.vehicle)
 assert.notEqual(a.self.x,b.self.x)
 const index=a.self.vehicle
 a.send({action:'exit'})
 c.move(c.state.cars[index])
 c.send({action:'enter',vehicle:index})
 await until(()=>c.self.seat===1)
 a.home('enter')
 await delay(150)
 assert.equal(a.social.space,0)
 c.send({action:'exit'})
 await until(()=>c.self.seat===-1)
 a.home('enter')
 await until(()=>a.social.space&&b.state.cars[index]===null)
 a.home('invite',c.id)
 await until(()=>c.social.roster.some(p=>p.incoming))
 c.home('accept',a.id)
 await until(()=>c.social.space===a.id)
 a.socket.close()
 await until(()=>!c.social.space&&c.social.roster.length===2)
 b.socket.close()
 await until(()=>c.social.roster.length===1)
 assert(!c.state.cars.some(v=>v?.owner))
 c.home('enter')
 await until(()=>c.social.space===c.id)
 c.home('park')
 await delay(100)
 assert.equal(c.social.own.bays[0],null)
 c.move({x:-4,z:-8})
 c.home('keys')
 await until(()=>c.social.keys)
 c.home('park')
 await until(()=>c.social.own.bays[0]==='diesel')
 c.home('leave')
 await until(()=>!c.social.space)
 const late=await join('D',0,[],false)
 late.move({x:-4,z:-8})
 late.send({action:'step',step:1})
 await until(()=>late.social.keys&&late.state.step===1)
 late.home('enter')
 await until(()=>late.social.space===late.id)
 late.send({action:'home',op:'park',model:0,visit:0})
 await delay(100)
 assert.equal(late.social.own.bays[0],null)
 late.home('park')
 await until(()=>late.social.own.bays[0]==='diesel')
 console.log('Private homes, invitations, guest permissions, independent garages, duplicate cars and disconnects passed.')
}finally{for(const client of clients)client.socket.close()}
