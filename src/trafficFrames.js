import {angle,clamp,mix} from './layout.js'
import {populate,lights} from './lanes.js'
import {extraCar} from './trafficRoutes.js'

// Slot and lane order come from populate(). Only changing values go over
// the wire. Cumulative horns and crashes survive dropped snapshots.
const mm=n=>Math.round(n*1000)
export function pack(flow){
 return {city:flow.city,t:Math.round(flow.time*1000),rush:!!flow.rush,cars:flow.cars.map(v=>[
  mm(v.at),mm(v.offset),mm(v.yaw),mm(v.speed),mm(v.steer),mm(v.travel),
  Number(v.braking),v.signal,v.horn,v.crashes,mm(v.caution),v.dent,mm(v.blinkAt),
  v.lane.index,v.dwell==null?-1:mm(v.dwell),v.turn?.sign||0,
  ...(v.turn?[mm(v.x),mm(v.z)]:[])
 ])}
}
export function playbackFrames(){
 const queue=[]
 let flow,current,arrival,clock,last
 function receive(frame,now){
  if(!current||frame.key!==current.key||frame.city!==current.city){
   flow=populate(frame.city)
   clear()
  }
  if(current&&frame.t<=current.t)return
  if(frame.cars.length!==flow.cars.length){
   if(flow.cars.length<flow.base)flow=populate(frame.city)
   while(flow.cars.length<frame.cars.length)flow.cars.push(extraCar(flow,flow.cars.length))
   flow.cars.length=frame.cars.length
   queue.length=0
  }
  if(!current||frame.t-current.t>=250){
   queue.length=0;clock=frame.t;last=null
  }
  queue.push(frame)
  if(queue.length>6)queue.shift()
  current=frame;arrival=now
 }
 function sample(now){
  if(!current)return
  // Advance a single playhead across packet boundaries. Ease out jitter
  // without extrapolating through a car that may already have stopped.
  const target=current.t+now-arrival-50
  const dt=last==null?0:Math.max(0,now-last)
  const predicted=clock+dt
  if(last==null||target-predicted>120)clock=Math.max(clock,target)
  else clock=predicted+clamp((target-predicted)*.12,-dt*.18,dt*.18)
  last=now
  clock=clamp(clock,queue[0].t,current.t)
  while(queue.length>2&&queue[1].t<=clock)queue.shift()
  const old=queue[0],next=queue[1]||old
  const k=old===next?1:(clock-old.t)/(next.t-old.t)
  const time=flow.time=clock/1000
  flow.tick=current.t;flow.rush=current.rush
  for(const l of flow.lanes)l.phase=l.uncontrolled?'green':lights(flow.city,time,l.axis)
  flow.cars.forEach((v,i)=>{
   const live=current.cars[i],snap=live[9]!==old.cars[i][9]
   const a=snap?live:old.cars[i],b=snap?live:next.cars[i],wrapped=a[13]===b[13]&&Math.abs(b[0]-a[0])>9000
   v.lane=flow.lanes[b[13]]||v.lane
   const lerp=j=>(wrapped?b[j]:mix(a[j],b[j],k))/1000
   v.at=lerp(0);v.offset=lerp(1)
   if(wrapped&&v.lane.loop)v.at=mix(a[0]/1000,b[0]/1000+v.lane.length,k)%v.lane.length
   if(a[15]||b[15]||a[13]!==b[13]){
    const pose=q=>q[15]?{x:q[16]/1000,z:q[17]/1000}:flow.lanes[q[13]].pose(q[0]/1000,q[1]/1000)
    const start=pose(a),end=pose(b)
    v.x=mix(start.x,end.x,k);v.z=mix(start.z,end.z,k)
   }else Object.assign(v,v.lane.pose(v.at,v.offset))
   v.turn=b[15]?{sign:b[15]}:null
   v.dwell=b[14]>=0?(a[14]>=0?lerp(14):b[14]/1000):null
   v.yaw=wrapped&&!v.lane.loop?b[2]/1000:a[2]/1000+k*angle(a[2]/1000,b[2]/1000)
   v.speed=lerp(3);v.steer=lerp(4);v.travel=lerp(5)
   v.braking=!!b[6];v.signal=b[7];v.horn=b[8];v.crashes=b[9];v.caution=b[10]/1000;v.dent=b[11]
   v.blinkAt=(b[12]||0)/1000
  })
  return flow
 }
 function clear(){queue.length=0;current=null;last=null}
 return {receive,sample,clear}
}
