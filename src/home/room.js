// A socket owns exactly one property. Only the owner and accepted guests
// share its fleet and player poses. The public village uses space zero.
import {fleet,parked} from '../fleet.js'
import {blocked} from '../layout.js'
import {rank,colors} from './career.js'
import {bays,driveway,clearSpot} from './parking.js'

const here=p=>p.x>=-19.5&&p.x<=5.5&&p.z>=-15.8&&p.z<=(p.x<-11.5?14:9)
const clean=name=>typeof name==='string'?name.replace(/[^\p{L}\p{N} ._-]/gu,'').trim().slice(0,24):''
const validXP=x=>Number.isSafeInteger(x)&&x>=0&&x<=1e9
const pose=({x,z,yaw})=>({x,z,yaw,speed:0,steer:0,lights:false,signal:0,open:false})
const roads=[driveway,{x:10,z:6,yaw:0},{x:10,z:-6,yaw:0},{x:10,z:13,yaw:0}]
const publicInfo=h=>({id:h.p.id,cousin:h.cousin,name:h.name,contract:h.socket.wallet?.job?.route,tier:rank(h.xp,h.socket.wallet?.property).tier,level:rank(h.xp,h.socket.wallet?.property).level,space:h.p.space})
const propertyInfo=h=>({...publicInfo(h),color:h.color,bays:h.bays,night:h.night})

export function neighborhood(r){
 const homes=new Map()
 function unlock(){
  for(const h of homes.values())if(!h.p.space)h.keys=true
 }
 const everyone=()=>[...r.players.values()]
 const inside=id=>everyone().filter(p=>p.space===id)
 const cars=p=>p.space?homes.get(p.space).cars:r.cars
 function notify(p,text){
  const h=homes.get(p.id)
  if(h?.socket.readyState===1)h.socket.send(JSON.stringify({notice:text}))
 }
 function leaveSeat(p){
  if(p.seat===0){
   const v=cars(p)[p.vehicle]
   if(v.lift)Object.assign(v,pose(fleet[v.model??p.vehicle]),{lift:0,nose:0,bank:0})
   Object.assign(v,{speed:0,steer:0,braking:false})
  }
  p.seat=p.vehicle=-1
 }
 function spawn(p,id){
  leaveSeat(p)
  p.shopping=null
  const h=homes.get(id)
  const points=[[ -1.21,5.45],[-4,-7.42],[-12.6,-1.94],[-3,-3.65],[.34,3.3],[-4,-6.95]]
  const choice=id===p.id?h.spawn:0
  const obstacles=h?h.cars:r.cars
  const available=([x,z])=>!inside(id).some(q=>q!==p&&Math.hypot(q.x-x,q.z-z)<.9)&&
   !obstacles.some(v=>v&&Math.hypot(v.x-x,v.z-z)<2.9)
  const [x,z]=[points[choice],...points].find(available)||points[1]
  Object.assign(p,{space:id,x,z,yaw:Math.PI+(z===-1.94?-Math.PI/2:z<0?0:.209),weapon:0,air:0,speed:0})
  p.visit++
 }
 function closeHouse(h){
  h.invites.clear()
  for(const q of inside(h.p.id))if(q!==h.p){
   spawn(q,0)
   notify(q,'The host closed the house.')
  }
 }
 function transfer(p,id){
  const h=homes.get(p.id)
  if(p.space===p.id&&id!==p.id)closeHouse(h)
  if(!p.space&&id){
   const slot=r.cars.findIndex(v=>v?.owner===p.id)
   if(slot>=0){
    if(everyone().some(q=>!q.space&&q.vehicle===slot&&q!==p))return notify(p,'Wait for your passengers to get out.')
    leaveSeat(p)
    const v=r.cars[slot]
    Object.assign(h.cars[v.model],{revision:v.revision,impacts:v.impacts})
    delete r.cars[slot]
   }
  }
  spawn(p,id)
 }
 function disconnect(p){
  leaveSeat(p)
  const h=homes.get(p.id)
  if(!h)return
  closeHouse(h)
  for(const other of homes.values())other.invites.delete(p.id)
  for(const [i,v] of r.cars.entries())if(v?.owner===p.id){
   for(const q of inside(0))if(q.vehicle===i){spawn(q,0);notify(q,'The driver left the room.')}
   delete r.cars[i]
  }
  homes.delete(p.id)
 }
 function sync(h,o){
  if(validXP(o.xp))h.xp=Math.max(h.xp,o.xp)
  const tier=rank(h.xp,h.socket.wallet?.property).tier
  if(Number.isInteger(o.color)&&colors[o.color]&&tier>=4)h.color=o.color
  if(Number.isInteger(o.spawn)&&o.spawn>=0&&o.spawn<Math.min(3,tier))h.spawn=o.spawn
  if(typeof o.night==='boolean')h.night=o.night
 }
 function register(p,socket,o){
  if(homes.has(p.id))return
  const h={p,socket,name:clean(o.name)||'Cousin',xp:0,color:0,spawn:0,night:false,
   cousin:r.campaign&&typeof o.cousin==='string'&&/^[a-f0-9-]{36}$/.test(o.cousin)?o.cousin:undefined,
   keys:o.keys===true,invites:new Map(),cars:parked(),bays:Array(6).fill(null)}
  sync(h,o)
  const {tier}=rank(h.xp,h.socket.wallet?.property)
  if(Array.isArray(o.bays))for(let i=0;i<tier;i++){
   const id=o.bays[i],model=fleet.findIndex(v=>v.id===id)
   if(model<0||h.bays.includes(id)||socket.wallet&&!socket.wallet.cars.includes(id))continue
   h.bays[i]=id
   h.cars[model]=pose(bays[i])
  }
  homes.set(p.id,h)
 }
 function canPlace(point,model,list,skip,space){
  const obstacles=list.map((v,i)=>!v||i===skip?null:{position:v,rotation:{y:v.yaw},spec:fleet[v.model??i]})
  return clearSpot(point,model,obstacles,inside(space),blocked,-1)
 }
 function garage(h,op,model){
  const p=h.p
  if(p.space!==p.id)return notify(p,'Enter your own home to manage cars.')
  if(p.seat>=0||!here(p))return notify(p,'Return to your property on foot.')
  if(!h.keys)return notify(p,'Collect your house keys first.')
  if(op==='service'){
   if(rank(h.xp,h.socket.wallet?.property).tier<3)return
   h.cars.forEach((v,i)=>{
    if(h.bays.includes(fleet[i].id)){v.impacts=[];v.revision=(v.revision||0)+1}
   })
   return notify(p,'Stored cars repaired.')
  }
  if(!Number.isInteger(model)||!fleet[model])return
  const spec=fleet[model],old=h.bays.indexOf(spec.id)
  if(h.socket.wallet&&!h.socket.wallet.cars.includes(spec.id))return notify(p,'Buy this vehicle in the garage first.')
  if(old<0&&op!=='park')return notify(p,'Store this car first.')
  if(inside(p.id).some(q=>q.vehicle===model))return notify(p,'Someone is in that car.')
  if(op==='takeOut'){
   if(r.campaign)return
   const point=roads.find(point=>canPlace(point,model,r.cars,-1,0))
   if(!point)return notify(p,'The drive and roadside are full.')
   let index=fleet.length
   while(r.cars[index])index++
   transfer(p,0)
   r.cars[index]={...pose(point),model,owner:p.id,impacts:h.cars[model].impacts,revision:h.cars[model].revision}
   Object.assign(p,{x:point.x,z:point.z,yaw:point.yaw,seat:0,vehicle:index})
   return
  }
  if(!['park','deliver','remove'].includes(op))return
  const slot=old>=0?old:h.bays.slice(0,rank(h.xp,h.socket.wallet?.property).tier).indexOf(null)
  if(slot<0)return notify(p,'Release a bay first.')
  const point=op==='remove'?spec:op==='deliver'?driveway:bays[slot]
  if(!canPlace(point,model,h.cars,model,p.id))return notify(p,'Space occupied. Move clear and try again.')
  Object.assign(h.cars[model],pose(point))
  h.bays[slot]=op==='remove'?null:spec.id
  notify(p,spec.name+(op==='remove'?' returned to the village.':op==='deliver'?' on the front drive.':' parked in bay 0'+(slot+1)+'.'))
 }
 function handle(p,socket,o){
  if(o.op==='join')return register(p,socket,o)
  const h=homes.get(p.id)
  if(!h)return
  const target=homes.get(o.to)
  switch(o.op){
   case 'sync':return sync(h,o)
   case 'enter':
    if(p.seat>=0)return notify(p,'Step out of the car first.')
    return transfer(p,p.id)
   case 'leave':if(p.space)transfer(p,0);return
   case 'invite':
    if(p.space!==p.id||!target||target===h||target.p.space===p.id)return
    h.invites.set(o.to,Date.now()+120000)
    notify(target.p,h.name+' invited you home. Open H → Friends.')
    return notify(p,'Invitation sent to '+target.name+'.')
   case 'cancel':h.invites.delete(o.to);return
   case 'decline':
    if(target?.invites.delete(p.id))notify(target.p,h.name+' declined the invitation.')
    return
   case 'accept':
    if(!target||target.p.space!==o.to||!(target.invites.get(p.id)>Date.now()))return notify(p,'This invitation has expired.')
    if(p.seat>=0)return notify(p,'Step out of the car first.')
    transfer(p,o.to)
    if(p.space===o.to){
     target.invites.delete(p.id)
     notify(target.p,h.name+' arrived at your home.')
    }
    return
   case 'dismiss':
    if(target&&target!==h&&target.p.space===p.id){
     transfer(target.p,0)
     notify(target.p,'Your visit has ended.')
    }
    return
   case 'keys':
    if(p.space===p.id&&!h.keys&&p.seat<0&&Math.hypot(p.x+4,p.z+8.06)<1.4){
     h.keys=true
     socket.send(JSON.stringify({keys:true}))
    }
    return
   default:return garage(h,o.op,o.model)
  }
 }
 function snapshot(p){
  const group=inside(p.space),list=cars(p),h=homes.get(p.id)
  const state=r.campaign&&!p.space?{}:{players:group,step:r.step,cars:list,car:list[0]}
  if(!p.space&&group.some(q=>q.shopping)){
   state.shoppers=group.filter(q=>q.shopping&&q!==p).map(q=>{
    const {id,shopping,revision,look}=q
    const together=p.shopping?.city===shopping.city&&p.shopping.kind===shopping.kind
    return {id,cousin:homes.get(id)?.cousin,shopping,revision,look:together?look:undefined}
   })
  }
  if(!h)return state
  const now=Date.now(),roster=[]
  for(const other of homes.values()){
   for(const [id,expires] of other.invites)if(expires<=now)other.invites.delete(id)
   roster.push({...publicInfo(other),incoming:other.invites.has(p.id),outgoing:h.invites.has(other.p.id)})
  }
  state.social={roster,space:p.space,visit:p.visit,own:propertyInfo(h),keys:h.keys,
    house:p.space?propertyInfo(homes.get(p.space)):null}
  return state
 }
 return {cars,leaveSeat,disconnect,handle,snapshot,unlock,hasKeys:p=>(!p.space&&r.step)||homes.get(p.id)?.keys}
}
