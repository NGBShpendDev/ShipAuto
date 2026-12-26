import {personalCar} from '../collection.js'
import {fleet} from '../fleet.js'

// Personal cars occupy additional server slots. A departing car leaves a hole
// so another player's driver and passenger indices never change underneath them.
export function motorPool(scene,cars,garage,damage){
 const pool=[]
 const van=garage.at(-1)
 return function sync(poses=[]){
  let changed=false
  for(let i=fleet.length;i<Math.max(cars.length,poses.length);i++){
   const v=cars[i],pose=poses[i]
   if(v&&pose&&v.owner===pose.owner&&v.spec===fleet[pose.model])continue
   if(v){
    v.removeFromParent()
    delete cars[i]
    pool.push(v)
    changed=true
   }
   if(pose){
    const spec=fleet[pose.model],free=pool.findIndex(c=>c.spec===spec)
    const model=free<0?personalCar(spec):pool.splice(free,1)[0]
    damage.restore(model)
    Object.assign(model.cabin,{revision:0,lights:false,open:false,drive:null})
    model.owner=pose.owner
    scene.add(model)
    cars[i]=model
    changed=true
   }
  }
  if(changed){
   cars.length=Math.max(fleet.length,poses.length)
   garage.splice(0,garage.length,...cars.filter(Boolean),van)
  }
 }
}

export function session(code,campaign,player,onState,onClose){
 const url=new URL('/village',location.href)
 url.protocol=location.protocol==='https:'?'wss:':'ws:'
 url.searchParams.set('room',code)
 if(campaign)url.searchParams.set('campaign','1')
 const socket=new WebSocket(url)
 let previous='',visit=0,id=0
 function send(data){
  if(socket.readyState===1)socket.send(JSON.stringify({...data,visit}))
 }
 function sync(){
  if(!id)return
  const profile=player.profile(),key=JSON.stringify(profile)
  if(key===previous)return
  send({action:'home',op:'sync',...profile})
  previous=key
 }
 socket.onclose=e=>onClose(e.reason||'Room connection closed.')
 socket.onmessage=e=>{
  const state=JSON.parse(e.data)
  if(state.id){
   if(!state.homes)return socket.close(4000,'Restart the game server to enable multiplayer homes.')
   id=state.id
   send({action:'wear',look:player.look()})
   const profile=player.profile()
   previous=JSON.stringify(profile)
   send({action:'home',op:'join',...profile,...player.registration()})
   return
  }
  if(state.social)visit=state.social.visit
  if(state.social||state.keys||state.notice)onState(state,id)
 }
 return {send,sync,close(){
  socket.onmessage=socket.onclose=null
  socket.close()
 }}
}
