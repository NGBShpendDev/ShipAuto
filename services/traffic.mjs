import {populate,moveTraffic,incident,overlaps} from '../src/lanes.js'
import {pack} from '../src/trafficFrames.js'
import {fleet} from '../src/fleet.js'
import {vanSpec} from '../src/dynamics.js'
import {clamp,angle} from '../src/layout.js'

const {abs,min,max,hypot,cos,sin}=Math
const districts=['Gumnshita','Prishtina','Gjlian']
const pedestrian={width:.68,length:.68}
const validPose=o=>o&&[o.x,o.z,o.yaw,o.speed].every(Number.isFinite)&&abs(o.x)<320&&abs(o.z)<320&&abs(o.speed)<=50
const specFor=(v,i)=>fleet[v.model??i]||vanSpec
const campaignSpec=id=>id==='van'?vanSpec:fleet[0]
const validCar=id=>id==='hatchback'||id==='van'

function contact(flow,v,spec,pad=0){
 const r=spec.width/2,d=spec.length/2-r
 for(const q of flow.cars){
  if(hypot(q.x-v.x,q.z-v.z)>7+pad)continue
  for(const b of [-d,0,d]){
   if(overlaps(q,v.x+b*sin(v.yaw),v.z+b*cos(v.yaw),r+pad))return q
  }
 }
}
export function recordImpact(v,x,z,force){
 const now=Date.now()
 if(now-(v.lastImpact||0)<220)return false
 v.lastImpact=now
 v.impacts=[...(v.impacts||[]).slice(-7),{x,z,force}]
 v.revision=(v.revision||0)+1
 return true
}

// One simulation per village, visited home, or active campaign district.
// Keep transient traffic out of persistent quest saves and isolate restores.
export function roomTraffic(room){
 const worlds=new Map(),presence=new WeakMap(),stops=new WeakMap()
 let serial=0
 function locate(p){
  const travel=room.campaign&&!p.space
  const profile=travel?presence.get(p):null
  if(travel&&(!profile||profile.visit!==p.visit))return
  const city=profile?.city||'Gumnshita'
  const key=travel?city+'/'+profile.epoch:'village/'+p.space
  if(!worlds.has(key))worlds.set(key,{key,flow:populate(city),travel,vehicles:{}})
  return worlds.get(key)
 }
 function stop(p,w,v,spec,q,force){
  const last=stops.get(p)
  if(last&&last.key===w.key&&w.flow.time-last.at<.32)return
  const dx=q.x-v.x,dz=q.z-v.z,c=cos(v.yaw),s=sin(v.yaw)
  if(force>=2.8)recordImpact(v,clamp(dx*c-dz*s,-spec.width/2,spec.width/2),
    clamp(dx*s+dz*c,-spec.length/2,spec.length/2),min(force,43))
  v.speed=-.14*v.speed;v.braking=true
  incident(w.flow,v.x,v.z,q.slot,force)
  stops.set(p,{id:++serial,key:w.key,at:w.flow.time,x:v.x,z:v.z,yaw:v.yaw,speed:v.speed})
 }
 function move(p,v,spec,o){
  const w=locate(p)
  if(!w||!spec||!validPose(o))return false
  const last=stops.get(p)
  if(last?.key===w.key&&last.id!==o.stop&&w.flow.time-last.at<.32)return true
  const dist=hypot(o.x-v.x,o.z-v.z)
  // Recovery and garage delivery jumps are not journeys through the map.
  if(dist>0&&dist<=7&&!contact(w.flow,v,spec)){
   const steps=Math.ceil(dist/.35)
   for(let j=1;j<=steps;j++){
    const k=j/steps
    const pose={x:v.x+k*(o.x-v.x),z:v.z+k*(o.z-v.z),yaw:v.yaw+k*angle(v.yaw,o.yaw)}
    const q=contact(w.flow,pose,spec)
    if(!q)continue
    const t=(j-1)/steps
    v.x+=t*(o.x-v.x);v.z+=t*(o.z-v.z)
    v.speed=o.speed
    stop(p,w,v,spec,q,abs(o.speed))
    return true
   }
  }
  return false
 }
 function campaignPose(p,o){
  if(!room.campaign||p.space||!districts.includes(o.city)||!Number.isSafeInteger(o.epoch)||
    o.epoch<0||!validPose(o)||!Array.isArray(o.cars)||o.cars.length>2)return
  const previous=presence.get(p)
  if(previous&&o.epoch<previous.epoch)return
  const driver=validCar(o.driver)?o.driver:null
  if(previous?.driver!==driver||previous?.epoch!==o.epoch||previous.visit!==p.visit)stops.delete(p)
  presence.set(p,{city:o.city,epoch:o.epoch,visit:p.visit,driver,foot:o.foot,x:o.x,z:o.z})
  const w=locate(p)
  for(const pose of o.cars){
   if(!validCar(pose?.id)||!validPose(pose))continue
   const id=pose.id,v=w.vehicles[id]??={x:pose.x,z:pose.z,yaw:pose.yaw,speed:pose.speed}
   if(id!==driver&&[...room.players.values()].some(other=>other!==p&&presence.get(other)?.driver===id&&locate(other)===w))continue
   if(id===driver&&move(p,v,campaignSpec(id),o))continue
   const {x,z,yaw,speed}=id===driver?o:pose
   Object.assign(v,{x,z,yaw,speed})
  }
 }
 function handle(p,o){
  if(o.action==='roadPose')return campaignPose(p,o)
  const w=locate(p)
  if(!w)return
  const id=w.travel?presence.get(p).driver:p.seat===0?p.vehicle:null
  const list=w.travel?w.vehicles:room.homes.cars(p)
  const v=id==null?null:list[id]
  if(w.travel&&o.action==='repair'){
   const car=validCar(o.vehicle)&&list[o.vehicle],who=presence.get(p)
   if(!car||abs(car.speed)>.6||!(id===o.vehicle||who.foot&&hypot(car.x-who.x,car.z-who.z)<4.2))return
   car.impacts=[];car.revision=(car.revision||0)+1
   return
  }
  if(!v||!Number.isFinite(o.force)||o.force<.2||o.force>45)return
  const spec=w.travel?campaignSpec(id):specFor(v,id)
  if(o.action==='trafficHit'){
   const q=Number.isInteger(o.slot)&&w.flow.cars[o.slot]
   if(!q||hypot(v.x-q.x,v.z-q.z)>(spec.length+q.spec.length)/2+1.8||
    o.force>abs(v.speed)+8)return
   stop(p,w,v,spec,q,o.force)
  }else if(w.travel&&o.action==='impact'){
   const other=validCar(o.vehicle)&&list[o.vehicle]
   if(!other||hypot(v.x-other.x,v.z-other.z)>6.5||![o.x,o.z].every(Number.isFinite)||
    abs(o.x)>1.1||abs(o.z)>2.8||o.force<2.8)return
   if(recordImpact(other,o.x,o.z,o.force))incident(w.flow,other.x,other.z,null,o.force)
  }
 }
 function tick(){
  const groups=new Map()
  for(const p of room.players.values()){
   const w=locate(p)
   if(!w)continue
   if(!groups.has(w))groups.set(w,[])
   groups.get(w).push(p)
  }
  for(const [key,w] of worlds){
   if(groups.has(w))continue
   if(key!=='village/0'&&(!w.travel||!Array.from(room.players.values()).some(p=>presence.get(p)?.epoch===Number(key.split('/')[1]))))worlds.delete(key)
  }
  for(const [w,players] of groups){
   const targets=[]
   for(const p of players){
    const q=w.travel?presence.get(p):p
    if(w.travel?q.foot:q.seat<0)targets.push({x:q.x,z:q.z,yaw:0,spec:pedestrian})
   }
   const damage={}
   if(w.travel){
    for(const [id,v] of Object.entries(w.vehicles)){
     targets.push({...v,spec:campaignSpec(id)})
     damage[id]={revision:v.revision||0,impacts:v.impacts||[]}
    }
   }else room.homes.cars(players[0]).forEach((v,i)=>{if(v)targets.push({...v,spec:specFor(v,i)})})
   for(let i=0;i<3;i++)moveTraffic(w.flow,1/60,w.flow.time+1/60,targets,false)
   w.frame={...pack(w.flow),key:w.key,damage:w.travel?damage:undefined}
  }
 }
 function snapshot(p){
  const w=locate(p),s=stops.get(p)
  if(!w?.frame)return
  return s?.key===w.key&&w.flow.time-s.at<.7?{...w.frame,stop:s}:w.frame
 }
 return {tick,snapshot,move,handle,react(p,car,force){
  const w=locate(p)
  if(w)incident(w.flow,car.x,car.z,null,force)
 }}
}
