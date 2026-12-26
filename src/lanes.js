import {road,clamp,cos,sin,min,max,abs,hypot,angle} from './layout.js'
import {contact,rectangle,disc} from './contacts.js'
import {assignment,demand,junctionPlan,finishRoute,curb,curbOffset,guide} from './trafficRoutes.js'
import {routes} from '../districts/prishtina/index.js'
import {roads,eastRoads} from '../districts/gjlian/east.js'

// Arc length coordinates keep cars equally spaced through bends.
function lane(points,cx,cz,setback,axis,width){
 const segments=[]
 let length=0,nearest=Infinity,cross=0
 for(let i=1;i<points.length;i++){
  const [x,z]=points[i-1],dx=points[i][0]-x,dz=points[i][1]-z
  const len=hypot(dx,dz)
  if(!len)continue
  const u=dx/len,v=dz/len,t=clamp((cx-x)*u+(cz-z)*v,0,len)
  const dist=hypot(cx-x-u*t,cz-z-v*t)
  if(dist<nearest){nearest=dist;cross=length+t}
  segments.push({x,z,u,v,start:length})
  length+=len
 }
 const loop=points[0][0]===points.at(-1)[0]&&points[0][1]===points.at(-1)[1]
 function point(at){
  if(loop&&(at<0||at>=length))at=(at+length)%length
  let l=0,h=segments.length
  while(l+1<h){const m=(l+h)>>1;if(segments[m].start<=at)l=m;else h=m}
  const {x,z,u,v,start}=segments[l]
  return {x:x+(at-start)*u,z:z+(at-start)*v}
 }
 function pose(at,offset=0){
  const {x,z}=point(at),a=point(at-.94),b=point(at+.94)
  const yaw=Math.atan2(a.x-b.x,a.z-b.z)
  return {x:x+cos(yaw)*offset,z:z-sin(yaw)*offset,yaw}
 }
 const stop=cross-setback
 return {begin:0,length,loop,pose,stop,axis,width,light:pose(stop),cross,phase:'red'}
}
// Each river circuit turns right at both ends of Valley road. Offset the
// control polygon first so opposing cars remain on their side of the bridge.
function riverCircuit(points){
 const n=points.length
 const unit=([x,z],[u,v])=>{const l=hypot(u-x,v-z);return [(u-x)/l,(v-z)/l]}
 const corners=points.map(([x,z],i)=>{
  const a=unit(points[(i+n-1)%n],[x,z]),b=unit([x,z],points[(i+1)%n])
  const k=2.55/(1+a[0]*b[0]+a[1]*b[1])
  return [x-k*(a[1]+b[1]),z+k*(a[0]+b[0])]
 })
 const line=[]
 corners.forEach(([x,z],i)=>{
  const a=unit([x,z],corners[(i+n-1)%n]),b=unit([x,z],corners[(i+1)%n])
  for(let j=0;j<=10;j++){
   const t=j/10,s=1-t,r=6.8
   line.push([x+r*(a[0]*s*s+b[0]*t*t),z+r*(a[1]*s*s+b[1]*t*t)])
  }
 })
 line.push(line[0])
 return {...lane(line,0,0,0,2,5.5),uncontrolled:true,stop:-1,phase:'green'}
}
export function network(city){
 if(city==='Prishtina')return routes.map(path=>lane(path.map(([x,,z])=>[x,z]),0,43,5,0,4.8))
 const lanes=[]
 for(const s of [1,-1]){
  if(city==='Gumnshita'){
   const points=[]
   for(let i=0;i<=375;i++){
    const z=s===1?140-i:i-235
    points.push([road(z)+s*min(1.88,1.55*hypot(1,road(z+.5)-road(z-.5))),z])
   }
   lanes.push(lane(points,10,0,4.4,0,3.27))
  }else{
   for(let axis=0;axis<2;axis++){
    const {points,width}=roads[axis]
    const path=points.map(([x,z],i)=>{
     const [a,b]=points[max(0,i-1)],[c,d]=points[min(i+1,points.length-1)]
     const k=s*width*.218/hypot(c-a,d-b)
     return [x-(d-b)*k,z+(c-a)*k]
    })
    lanes.push(lane(s>0?path:path.reverse(),0,0,axis?9:8,axis,width/2))
   }
  }
 }
 if(city==='Gjlian'){
  const loop=eastRoads[1].points
  const split=loop.findIndex(([x,z])=>x===636&&z===48)
  lanes.push(riverCircuit(loop.slice(0,split+1)),riverCircuit(loop.slice(split)))
 }
 return lanes
}
export function lights(city,t,axis){
 // Traffic clearance in both directions before the opposing green.
 if(city==='Gjlian'){
  const part=(t+15*axis)%30
  return part<10?'green':part<12.5?'amber':'red'
 }
 const part=t%22
 return part<12?'green':part<14.5?'amber':'red'
}
export function populate(city){
 const lanes=network(city),cars=[]
 const count=city==='Gjlian'?5:6,types=[5,2,0,4,3,1,6,8,7]
 lanes.forEach((lane,i)=>{
  lane.index=i
  // Use the same distance reference at the central junction on all four
  // approaches. Preserve each road's actual endpoints and length.
  if(city==='Gjlian'&&!lane.uncontrolled){
   const origin=272-lane.cross,pose=lane.pose
   lane.begin=origin;lane.stop+=origin;lane.cross=272
   lane.pose=(at,offset)=>pose(at-origin,offset)
  }
  if(lane.uncontrolled){
   let best=Infinity
   for(let j=0;j<lane.length;j++){
    const p=lane.pose(j),d=hypot(p.x-416,p.z-(i===5?118:48))
    if(d<best){best=d;lane.depot=j}
   }
  }
  // The broad city streets have two tracks per direction. Stay in
  // single file on the tapered north road and the narrow village road.
  // On Prishtina's 10 m boulevard, leave extra room by the centre
  // line for the front corners of long cars swinging around the bends.
  lane.track=city==='Prishtina'?1.52:city==='Gjlian'&&lane.axis===0?1.29:0
  lane.passing=city==='Prishtina'?-1.14:-lane.track
  const total=lane.uncontrolled?9:count
  for(let k=0;k<total;k++){
   const {id,spec,job}=assignment(city,cars.length,types[(k+3*i)%types.length])
   let at=lane.begin+(lane.stop-lane.begin-26-13*i+k*lane.length/total+lane.length)%lane.length
   if(city==='Gumnshita'&&i===0&&(k===1||k===2))at=lane.cross-(k===1?57:124)
   const offset=k%3===0&&job==='car'?lane.passing:lane.track
   const style=((cars.length*17+id*13)%23)/22
   cars.push({lane,id,spec,job,trips:0,at,offset,...lane.pose(at,offset),speed:6,cruise:job==='bus'?7.9:job==='truck'?8.3:7.8+id*.37,
    style,accel:0,restart:0,blinkAt:0,
    slot:cars.length,braking:false,travel:0,steer:0,signal:0,horn:0,hornUntil:0,
    stunned:0,caution:0,waiting:0,cooldown:1+k*.36,crashes:0})
  }
 })
 return {lanes,cars,city,time:0,base:cars.length}
}
export function overlaps(v,x,z,r){
 const dx=x-v.x,dz=z-v.z,c=cos(v.yaw),s=sin(v.yaw)
 const u=max(0,abs(dx*c-dz*s)-v.spec.width/2),b=max(0,abs(dx*s+dz*c)-v.spec.length/2)
 return u*u+b*b<r*r
}
function honk(v,time){
 if(time<v.hornUntil)return
 v.horn++
 v.hornUntil=time+5+v.slot%4
}

// A struck vehicle stops with hazards. Witnesses slow down and give it room.
export function incident(flow,x,z,slot,force){
 const time=flow.time
 for(const v of flow.cars){
  const dx=x-v.x,dz=z-v.z,range=hypot(dx,dz)
  if(v.slot===slot){
   if(time<v.stunned)continue
   v.stunned=time+clamp(2+force*.22,3,8)
   v.caution=v.stunned+2
   v.crashes++
   if(force>=2.8){
    const c=cos(v.yaw),s=sin(v.yaw),w=v.spec.width/2,h=v.spec.length/2
    v.dent=[clamp(dx*c-dz*s,-w,w),clamp(dx*s+dz*c,-h,h),force]
   }
   v.speed=v.accel=0;v.braking=true;v.signal=2;v.blinkAt=time
   if(v.change?.delay>0)v.change=null
   honk(v,time)
  }else if(range<23){
   v.caution=max(v.caution,time+3.4)
   if(range<14&&-dx*sin(v.yaw)-dz*cos(v.yaw)>0){
    v.braking=true
    if(range<9)honk(v,time)
   }
  }
 }
}
const aheadOf=(l,a,b)=>(b-a+l.length)%l.length
function freeTrack(v,goal,cars,objects){
 const l=v.lane
 for(const q of cars){
  if(q===v)continue
  if(q.lane===l){
   if(abs(q.offset-goal)>2.17&&abs((q.change?.goal??q.offset)-goal)>2.17)continue
   const gap=aheadOf(l,v.at,q.at)
   if(gap<10+max(0,v.speed-q.speed)*2.2||l.length-gap<9+max(0,q.speed-v.speed)*2.6)return false
  }else if(!l.track&&goal<0){
   // Single carriageway passing needs an empty oncoming lane for the
   // entire manoeuvre, including clearance behind the stopped vehicle.
   const dx=q.x-v.x,dz=q.z-v.z
   if(hypot(dx,dz)<88&&-dx*sin(v.yaw)-dz*cos(v.yaw)>-7)return false
  }
 }
 for(const q of objects){
  if(hypot(q.x-v.x,q.z-v.z)>33)continue
  for(let t=-6;t<=max(17,v.speed*2.7);t+=1.5){
   const p=l.pose(v.at+t,goal)
   if(overlaps(q,p.x,p.z,v.spec.width/2+.12))return false
  }
 }
 return true
}
function laneChoice(flow,v,objects,time,dt,leader,blocker){
 const l=v.lane,track=l.track
 if(v.stunned>time)return
 if(!v.change&&time>v.cooldown&&v.speed>.3){
  const toLine=l.stop-v.at
  const straight=abs(angle(l.pose(v.at-3).yaw,l.pose(v.at+20).yaw))<.2
  const clear=straight&&(toLine>31||toLine< -15)&&v.at+30<l.begin+l.length
  let goal=v.offset
  if(v.offset<0){
   if(!track||clear)goal=track
  }else if(clear){
   const pass=leader&&leader.cruise<v.cruise-.6&&leader.speed>2
   if(track&&(pass||blocker))goal=l.passing
   else if(!track&&flow.city==='Gumnshita'&&blocker&&v.speed>4&&
    abs(angle(l.pose(v.at).yaw,l.pose(v.at+31).yaw))<.24)goal=-3.1
  }
  if(goal!==v.offset&&freeTrack(v,goal,flow.cars,objects)){
   v.change={start:v.offset,goal,delay:.72,progress:0}
  }
 }
 const c=v.change
 if(!c){v.signal=0;return}
 v.signal=c.goal<c.start?-1:1
 if(c.delay>0){
  if(!freeTrack(v,c.goal,flow.cars,objects)){v.change=null;v.signal=0;v.cooldown=time+.7}
  else c.delay-=dt
  return
 }
 // Distance-limited lateral motion prevents sideways sliding while queued.
 c.progress=min(1,c.progress+dt*min(.525,v.speed/9))
 // Quintic easing gives zero lateral acceleration at both ends.
 const u=c.progress
 v.offset=c.start+(c.goal-c.start)*u*u*u*(10+u*(6*u-15))
 if(c.progress>=1){
  v.change=null;v.signal=0;v.cooldown=time+(track?3.5:1.1)
 }
}
export function moveTraffic(flow,dt,time,objects,wet,minute,focus=objects){
 const {city,lanes,cars}=flow
 flow.time=time
 demand(flow,minute,objects,focus)
 for(const l of lanes)l.phase=l.uncontrolled?'green':lights(city,time,l.axis)
 for(const v of cars){
  const {lane:l,at,speed,spec}=v
  const half=spec.length*.5
  let room=Infinity,leader=null,blocker=false,obstacle=Infinity
  const toStop=l.stop-at-half
  if(l.phase==='green'||toStop<0)v.committed=false
  if(l.phase==='amber'&&toStop>=0&&toStop<speed*speed/8+.3&&speed>1)v.committed=true
  if(toStop>=0&&l.phase!=='green'&&!v.committed)room=toStop-.44
  room=min(room,junctionPlan(flow,v,objects,time),curb(flow,v,dt,time,objects))
  const lightLimit=room
  // Long wheelbases need the neighbouring lane clear on the ring's
  // tight bends. Let the leading driver finish before drawing alongside.
  const bendAhead=city==='Prishtina'&&abs(angle(l.pose(at-4).yaw,l.pose(at+17).yaw))>.28
  for(const q of cars){
   if(v===q)continue
   if(q.lane===l){
    const gap=aheadOf(l,at,q.at)-half-q.spec.length*.5-1.55
    if(abs(q.offset-v.offset)>2.17&&abs((v.change?.goal??v.offset)-q.offset)>2.17&&!q.bay?.out){
     // Leave a merge gap for a driver waiting at the kerb. Vehicles
     // already alongside continue through before the driver pulls out.
     if(q.bay?.request&&gap>0&&gap<32)room=min(room,gap)
     if(bendAhead&&(v.spec.height||q.spec.height)&&gap<11)room=min(room,gap+.62)
     continue
    }
    if(gap<room){
     room=gap;leader=gap<20?q:null
     if(q.stunned>time&&gap<25)blocker=true
    }
   }else if(city==='Gjlian'&&!q.lane.uncontrolled&&q.lane.axis!==l.axis&&abs(q.lane.cross-q.at)<7.7&&toStop>=0){
    room=min(room,toStop-.44)
   }else if(city==='Gumnshita'&&(v.offset<-.3||q.offset<-.3)){
    const dx=q.x-v.x,dz=q.z-v.z
    if(abs(dx*cos(v.yaw)-dz*sin(v.yaw))<2.23&&-dx*sin(v.yaw)-dz*cos(v.yaw)>0)
     room=min(room,hypot(dx,dz)-half-q.spec.length/2-1.2)
   }
  }
  for(const target of objects){
   const dx=target.x-v.x,dz=target.z-v.z
   if(dx*dx+dz*dz>900)continue
   const ahead=-dx*sin(v.yaw)-dz*cos(v.yaw)
   if(ahead<0)continue
   for(let t=max(half-1,ahead-5);t<=ahead+4&&t<obstacle+half+1;t+=.55){
    const p=v.turn?v.turn.pose(at+t):l.pose(at+t,v.bay?curbOffset(v,at+t):v.offset)
    if(overlaps(target,p.x,p.z,spec.width/2+.19)){
     obstacle=t-half-.66
     if(target.spec.length>2&&abs(target.speed||0)<2&&obstacle>10&&obstacle<27)blocker=true
     break
    }
   }
  }
  const blocked=obstacle<min(room,4)
  v.waiting=blocked&&speed<1.4?v.waiting+dt:0
  if((v.waiting>1.15||blocked&&speed>5)&&lightLimit>6&&time>=v.caution)honk(v,time)
  room=min(room,obstacle)
  const oldOffset=v.offset,previousSignal=v.signal,change=v.change,progress=change?.progress
  if(!v.turn&&!v.bay)laneChoice(flow,v,objects,time,dt,leader,blocker)
  v.signal=guide(v,time)
  if(v.signal!==previousSignal)v.blinkAt=time
  const bend=abs(angle(l.pose(at).yaw,l.pose(at+6).yaw))
  // React to the car ahead before the hard stopping limit. This keeps a
  // moving queue from alternately racing up and stamping on the brakes.
  const headway=1.32-.43*v.style
  const following=leader?leader.speed+(room-headway*leader.speed)*.72:Infinity
  const decel=(wet?2.35:2.82)+.5*v.style
  const limit=Math.sqrt(2*decel*max(0,room))
  if(!speed&&room<.12)v.restart=time+.18+.31*(1-v.style)
  const held=time<v.stunned||time<v.restart
  const desired=held?0:max(0,min(v.turn?4.6:v.bay?4.1:Infinity,v.cruise*(wet?.83:1)*(time<v.caution?.36:1),
   Math.sqrt(21/max(.1,bend)),limit,following))
  const goal=clamp((desired-speed)*3.6,-6,1.75+.78*v.style)
  const urgent=speed>limit+.25
  v.accel=held?0:clamp(goal,v.accel-dt*(urgent?30:9),v.accel+dt*6)
  // The final metres of a stop need a firm velocity bound even at low FPS.
  const next=held?0:max(0,min(speed+v.accel*dt,max(limit,speed-dt*6)))
  const distance=room<.0001?0:min(next*dt,room)
  if(!distance)v.accel=0
  if(next<speed-dt*.62||distance<dt*.32)v.brakeUntil=time+.22
  v.braking=time<v.brakeUntil
  v.speed=distance/dt
  v.at=l.begin+(at-l.begin+distance)%l.length
  v.travel+=distance
  if(v.bay)v.offset=curbOffset(v,v.at)
  const pos=v.turn?v.turn.pose(v.at):l.pose(v.at,v.offset)
  if(distance>.0001)pos.yaw-=Math.atan2(v.offset-oldOffset,distance)
  else pos.yaw=v.yaw
  // The forward braking probes can miss a side-swipe on a bend or during
  // a lane change. Reject a closing overlap before committing that step.
  for(const o of objects){
   if(abs(o.x-pos.x)>7||abs(o.z-pos.z)>7)continue
   const other=o.spec.length<1?disc(o.x,o.z,o.spec.width/2):rectangle(o.x,o.z,o.yaw,o.spec.width,o.spec.length)
   const hit=contact(rectangle(pos.x,pos.z,pos.yaw,spec.width,spec.length),other)
   if(!hit)continue
   const before=contact(rectangle(v.x,v.z,v.yaw,spec.width,spec.length),other)
   if(before&&hit.depth<=before.depth)continue
   v.at=at;v.offset=oldOffset;v.travel-=distance
   if(change&&progress!=null){v.change=change;change.progress=progress}
   v.speed=v.accel=0;v.braking=true;v.brakeUntil=time+.22
   pos.x=v.x;pos.z=v.z;pos.yaw=v.yaw
   break
  }
  const target=distance>.0001?clamp(angle(v.yaw,pos.yaw)*2.6/distance,-.5,.5):0
  v.steer+=clamp(target-v.steer,-1.65*dt,1.65*dt)
  Object.assign(v,pos)
  finishRoute(v,at+v.speed*dt)
 }
}
