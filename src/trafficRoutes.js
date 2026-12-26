import {angle,cos,sin,hypot,smooth} from './layout.js'
import {fleet} from './fleet.js'

// IDs used for the player garage and the network stay unchanged. A route
// assignment chooses its own chassis footprint and matching render template.
const service={
 Gumnshita:{1:'taxi',2:'park',3:'truck',6:'bus',8:'truck',10:'taxi'},
 Prishtina:{1:'taxi',2:'bus',4:'park',5:'truck',7:'taxi',9:'bus',11:'truck'},
 Gjlian:{1:'taxi',2:'truck',3:'bus',6:'truck',8:'taxi',11:'park',13:'bus',14:'taxi',17:'bus',19:'truck',
  20:'taxi',22:'truck',24:'bus',27:'taxi',29:'bus',32:'taxi',35:'truck'}
}
export const commercial={
 bus:{id:'bus',name:'Ura • City 7',length:6.86,width:2.26,height:3.01},
 truck:{id:'truck',name:'Posta • Express',length:5.76,width:2.14,height:2.93}
}
export function assignment(city,slot,id){
 const job=service[city][slot]||'car'
 if(job==='taxi')id=2
 return {job,id,spec:commercial[job]||fleet[id]}
}
export function rushHour(minute){
 return minute>=420&&minute<570||minute>=960&&minute<1170
}
export function extraCar(flow,slot){
 const i=slot-flow.base
 const lane=flow.lanes[i%flow.lanes.length]
 const id=[0,4,5,1,3,6,2,7,8][i%9]
 return {lane,slot,id,trips:0,spec:fleet[id],job:'car',offset:lane.track,style:(i*7%19)/19,
  cruise:7.1+(i%7)*.47,accel:0,restart:0,braking:false,travel:0,steer:0,blinkAt:0,
  speed:6,signal:0,horn:0,hornUntil:0,stunned:0,caution:0,waiting:0,cooldown:flow.time+3,crashes:0}
}
// Dispatch into the widest available gaps away from players. Retire in
// reverse order to keep every remaining slot and collision ID stable.
export function demand(flow,minute,objects,focus){
 if(!Number.isFinite(minute))return
 const peak=rushHour(minute)
 if(flow.rush===peak&&flow.nextDemand>flow.time)return
 flow.rush=peak;flow.nextDemand=flow.time+.68
 const count=flow.cars.length,target=flow.base+(peak?flow.lanes.length*4:0)
 if(count===target||count<flow.base)return
 const near=p=>focus.some(q=>hypot(p.x-q.x,p.z-q.z)<(flow.city==='Prishtina'?44:93))
 if(count>target){
  const v=flow.cars.at(-1)
  if(!v.turn&&!v.crashes&&!near(v))flow.cars.pop()
  else if(!v.turn&&v.crashes&&flow.time>v.stunned+45&&!near(v))flow.cars.pop()
  return
 }
 const v=extraCar(flow,count),l=v.lane
 let space=15
 for(let k=0;k<64;k++){
  const at=l.begin+(k+.5)*l.length/64
  if(!l.uncontrolled&&Math.abs(at-l.cross)<28)continue
  const p=l.pose(at,v.offset)
  if(near(p)||objects.some(q=>hypot(q.x-p.x,q.z-p.z)<13))continue
  let gap=Infinity
  for(const q of flow.cars)gap=Math.min(gap,hypot(p.x-q.x,p.z-q.z))
  if(gap>space){Object.assign(v,p,{at});space=gap}
 }
 if(v.at!==undefined)flow.cars.push(v)
}

// On the two-way roads the direction of travel is encoded by the lane.
// Connect the two tangent points with a constant-radius arc. The car
// remains on the incoming route until the back clears the junction.
function plan(flow,v){
 const l=v.lane,from=l.index
 const sign=l.track?(v.offset<0?-1:1):((v.slot+v.trips)%2?1:-1)
 const dest=flow.lanes[(from+(sign>0?1:3))%4]
 const offset=sign===1?dest.track:dest.passing
 const inside=l.width*.436+v.offset,outside=dest.width*.436+offset
 const radius=sign===1?4.75:6.55
 const start=l.cross-sign*outside-radius
 const finish=dest.cross+sign*inside+radius
 const first=l.pose(start,v.offset)
 const arc=Math.PI*.5*radius
 const end=start+arc+Math.max(0,dest.cross+10-finish)
 return {start,end,sign,dest,offset,finish,arc,pose(at){
  const d=at-start
  if(d<=0)return l.pose(at,v.offset)
  if(d>=arc)return dest.pose(finish+d-arc,offset)
  const yaw=first.yaw-sign*d/radius
  return {x:first.x+sign*radius*(cos(first.yaw)-cos(yaw)),
   z:first.z+sign*radius*(sin(yaw)-sin(first.yaw)),yaw}
 }}
}
export function junctionPlan(flow,v,objects,time){
 const l=v.lane
 if(flow.city!=='Gjlian'||l.uncontrolled)return Infinity
 const remaining=l.stop-v.at
 if(remaining>23||remaining<v.spec.length/2)return Infinity
 // The entire opposing queue, including scheduled routes, observes
 // protected left turns until the turning vehicle clears the box.
 for(const q of flow.cars){
  if(q.lane===l||q.lane.axis!==l.axis||q.turn?.sign!==-1)continue
  if(q.turn.priority||q.lane.stop-q.at<q.spec.length/2+.12)return remaining-v.spec.length/2-.44
 }
 if(v.change||v.job!=='car')return Infinity
 if(!v.turn&&remaining<22&&remaining>3&&(v.slot%5===0||v.slot>=flow.base&&(v.slot-flow.base)%12<4)){
  const path=plan(flow,v)
  const load=lane=>flow.cars.reduce((n,c)=>n+((c.turn?.dest||c.lane)===lane),0)
  if(load(path.dest)<=load(l)+1)v.turn=path
 }
 const turn=v.turn
 if(!turn||v.at>turn.start)return Infinity
 const hold=remaining-v.spec.length/2-.44
 if(turn.sign<0&&hold<.2){
  turn.wait??=time
  if(time-turn.wait>12&&l.phase==='red'&&!flow.cars.some(q=>q.turn?.priority))turn.priority=true
 }
 // A left turn yields to through traffic. Admit one crossing manoeuvre
 // at a time, and keep the box clear when the receiving lane is queued.
 for(const q of flow.cars){
  if(q===v)continue
  if(q.lane===turn.dest&&q.at>turn.dest.cross&&q.at<turn.dest.cross+19&&Math.abs(q.offset-turn.offset)<2.15)return hold
  if(q.lane!==l&&q.turn&&q.lane.stop-q.at<q.spec.length/2+.12)return hold
  if(turn.sign<0&&q.lane!==l&&q.lane.axis===l.axis&&(!turn.priority||q.at>q.lane.stop-q.spec.length/2)){
   const gap=q.lane.cross-q.at
   if(gap> -8&&gap<Math.max(12,q.speed*3.1)&&(!q.turn||q.turn.sign>0||q.slot<v.slot))return hold
  }
 }
 for(const q of objects){
  for(let at=turn.start;at<=turn.end+5;at+=2){
   const p=turn.pose(at)
   if(hypot(q.x-p.x,q.z-p.z)<(q.spec.length+v.spec.length)*.5+.5)return hold
  }
 }
 return Infinity
}
export function finishRoute(v,at){
 if(v.turn&&at>=v.turn.end){
  const t=v.turn
  v.lane=t.dest;v.offset=t.offset;v.at=t.finish+at-t.start-t.arc
  v.turn=null;v.signal=0;v.committed=false;v.trips++
 }else if(at>=v.lane.begin+v.lane.length){
  v.trips++;v.visited=false;v.turn=null
 }
}

export const layover={park:13,taxi:10,bus:6,truck:7}
function stopSite(flow,v){
 const l=v.lane
 if(v.job==='car'||v.visited)return
 if(flow.city==='Gumnshita'){
  if(l.index===0&&v.job!=='truck')return {at:l.cross-13.7,offset:3.08}
  if(v.job==='bus')return {at:l.cross-15.8,offset:.25}
  if(v.job==='truck'&&l.index===1)return {at:l.cross+14,offset:.29}
 }else if(l.uncontrolled){
  if(v.job==='bus')return {at:l.depot,offset:1.18}
 }else if(l.track&&v.offset>=0){
  return {at:l.cross+(flow.city==='Prishtina'?23:36),offset:l.track+.09}
 }else if(!l.track&&(v.job==='bus'||v.job==='truck'))return {at:l.cross+35,offset:1.02}
}
export function curb(flow,v,dt,time,objects){
 if(!v.bay&&!v.change){
  const site=stopSite(flow,v)
  if(site&&site.at>v.at&&site.at-v.at<21){
   const p=v.lane.pose(site.at,site.offset)
   if(objects.some(q=>hypot(q.x-p.x,q.z-p.z)<(q.spec.length+v.spec.length)/2+.94||q.spec.length<1&&hypot(q.x-p.x,q.z-p.z)<5))v.visited=true
   else v.bay=site
  }
 }
 if(!v.bay)return Infinity
 const bay=v.bay,gap=bay.at-v.at
 if(gap>.002)return gap
 v.dwell??=0
 if(v.stunned>time)return 0
 if(v.dwell<layover[v.job]){
  v.dwell=Math.min(layover[v.job],v.dwell+dt)
  return 0
 }
 if(!bay.out){
  bay.ready??=time
  if(time-bay.ready>3.5)bay.request=true
  if(flow.cars.some(q=>q!==v&&q.lane===v.lane&&q.at<v.at+6&&q.at>v.at-8-q.speed*2.8&&(q.speed>1||q.at>v.at-5)&&Math.abs(q.offset-v.lane.track)<1.5))return 0
  bay.out=time+.9
 }
 if(time<bay.out)return 0
 if(gap< -7.2){v.visited=true;v.bay=null;v.dwell=null}
 return Infinity
}
export function curbOffset(v,at){
 const b=v.bay,l=v.lane
 const t=at<=b.at?smooth((at-b.at+11)/11):1-smooth((at-b.at)/7.2)
 return l.track+(b.offset-l.track)*t
}
export function guide(v,time){
 if(time<v.stunned)return 2
 if(v.bay)return v.bay.out||v.bay.request?-1:v.dwell!=null?(v.job==='truck'?2:0):1
 if(v.turn)return v.turn.sign
 if(!v.change&&v.lane.loop){
  const turn=angle(v.yaw,v.lane.pose(v.at+10).yaw)
  if(Math.abs(turn)>.36)return turn>0?-1:1
 }
 return v.signal
}
