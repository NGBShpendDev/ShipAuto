import {angle,clamp,mix} from './layout.js'
import {populate,lights} from './lanes.js'

// Slot and lane order come from populate(). Only changing values go over
// the wire. Cumulative horns and crashes survive dropped snapshots.
const mm=n=>Math.round(n*1000)
export function pack(flow){
 return {city:flow.city,t:Math.round(flow.time*1000),cars:flow.cars.map(v=>[
  mm(v.at),mm(v.offset),mm(v.yaw),mm(v.speed),mm(v.steer),mm(v.travel),
  Number(v.braking),v.signal,v.horn,v.crashes,mm(v.caution),v.dent
 ])}
}
export function playbackFrames(){
 let flow,old,current,arrival
 function receive(frame,now){
  if(!current||frame.key!==current.key||frame.city!==current.city){
   flow=populate(frame.city)
   old=current=null
  }
  if(current&&frame.t<=current.t)return
  old=current&&frame.t-current.t<250?current:frame
  current=frame;arrival=now
 }
 function sample(now){
  if(!current)return
  const k=old===current?1:clamp((now-arrival)/(current.t-old.t),0,1)
  const time=flow.time=mix(old.t,current.t,k)/1000
  flow.tick=current.t
  for(const l of flow.lanes)l.phase=lights(flow.city,time,l.axis)
  flow.cars.forEach((v,i)=>{
   const a=old.cars[i],b=current.cars[i],wrapped=Math.abs(b[0]-a[0])>9000
   const lerp=j=>(wrapped?b[j]:mix(a[j],b[j],k))/1000
   v.at=lerp(0);v.offset=lerp(1)
   Object.assign(v,v.lane.pose(v.at,v.offset))
   v.yaw=wrapped?b[2]/1000:a[2]/1000+k*angle(a[2]/1000,b[2]/1000)
   v.speed=lerp(3);v.steer=lerp(4);v.travel=lerp(5)
   v.braking=!!b[6];v.signal=b[7];v.horn=b[8];v.crashes=b[9];v.caution=b[10]/1000;v.dent=b[11]
  })
  return flow
 }
 return {receive,sample,clear(){flow=old=current=null}}
}
