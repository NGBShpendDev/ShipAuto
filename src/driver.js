import * as T from 'three'
import {mergeGeometries} from '../vendor/utils/BufferGeometryUtils.js'
import {drivingSample,wheelGrip} from './characters/vehiclePose.js'
import {arms} from './characters/grasp.js'
import {angle} from './layout.js'
import {effect} from './foley.js'

const V=T.Vector3
const up=new V(0,1,0),upZ=new V(0,0,1)
function leather(){
 const c=document.createElement('canvas');c.width=c.height=256
 const ctx=c.getContext('2d')
 for(let j=0;j<256;j++)for(let i=0;i<256;i++){
  const n=82+Math.floor(Math.random()*100)
  ctx.fillStyle='rgb('+n+','+n+','+n+')';ctx.fillRect(i,j,1,1)
 }
 const map=new T.CanvasTexture(c)
 map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(2,2)
 return new T.MeshStandardMaterial({color:0x59362a,bumpMap:map,bumpScale:.00022,roughness:.56})
}

// Right hand around a vertical section of the 34 mm rim. Reflect the whole
// grip for the other hand. Merge the fine stitching into a single draw.
function glove(){
 const hand=new T.Group(),hide=leather()
 const black=new T.MeshStandardMaterial({color:0x191919,roughness:.68})
 const seam=new T.MeshStandardMaterial({color:0xbd9561,roughness:.84})
 const parts=new Map()
 function append(geo,m){
  if(!parts.has(m))parts.set(m,[])
  parts.get(m).push(geo)
 }
 function tube(m,r,...points){
  const curve=new T.CatmullRomCurve3(points.map(a=>new V(...a)))
  append(new T.TubeGeometry(curve,points.length*4,r,8),m)
 }
 function pad(m,x,y,z,w,h,d,tilt=0){
  append(new T.SphereGeometry(1,20,12).scale(w,h,d).rotateX(tilt).translate(x,y,z),m)
 }
 pad(hide,.019,-.009,.025,.031,.051,.029,-.53)
 pad(hide,.021,-.038,.052,.033,.041,.027,-.77)
 pad(black,.025,-.05,.069,.037,.036,.026,-.8)
 for(let i=0;i<4;i++){
  const y=.033-i*.021,r=[.011,.0115,.0104,.0094][i],z=-.013+i*.002
  const end=-.024+i*.0017
  tube(hide,r,[.034,y-.007,.027],[.034,y,.002],[.019,y,z-.009],[-.005,y,z-.014],[end,y,-.011],[end,y,.003])
  pad(black,end,y,.004,r,r,.012)
  pad(hide,.034,y-.004,.017,.011,r,.017,.26)
  tube(black,.0011,[.042,y-.003,.018],[.043,y,.002],[.028,y,-.023])
  tube(seam,.00067,[.041,y,.017],[.04,y,.002],[.029,y,-.021])
  for(let j=0;j<3;j++)pad(black,.029,y-.011-j*.004,.048-j*.0009,.00135,.00135,.0013)
 }
 tube(hide,.014,[.018,-.028,.043],[-.004,-.009,.037],[-.017,.013,.024],[-.027,.031,.016])
 pad(hide,-.027,.032,.015,.014,.015,.014)
 tube(black,.0013,[.01,-.035,.065],[-.009,-.016,.047],[-.024,.012,.034],[-.031,.03,.026])
 for(const x of [.006,.02,.034]){
  const z=x===.02?.058:.053
  tube(black,.00155,[x,-.034,z+.018],[x,-.011,z],[x,.014,z-.011])
  tube(seam,.00063,[x,-.034,z+.019],[x,-.011,z+.001],[x,.014,z-.01])
 }
 for(const [m,list] of parts){
  const mesh=new T.Mesh(mergeGeometries(list),m)
  mesh.receiveShadow=true;hand.add(mesh)
  for(const g of list)g.dispose()
 }
 return hand
}

export function drivingHands(){
 const template=glove(),arms=[]
 const cloth=new T.MeshStandardMaterial({color:0x20272e,roughness:.86})
 const leatherBand=new T.MeshStandardMaterial({color:0x30201c,roughness:.54})
 for(const s of [-1,1]){
  const hand=template.clone(),sleeve=new T.Group()
  hand.name=s<0?'DriverLeft':'DriverRight'
  hand.scale.x=s
  const lathe=new T.LatheGeometry([[.054,0],[.055,.05],[.052,.15],[.054,.168],[.047,.18],[.05,.185],[.045,.212],[.043,.244],[.048,.252],[.044,.26],[.043,.285]].map(a=>new T.Vector2(...a)),24)
  sleeve.add(new T.Mesh(lathe,cloth))
  const cuff=new T.Mesh(new T.CylinderGeometry(.038,.043,.043,28),leatherBand)
  cuff.position.y=.297;sleeve.add(cuff)
  for(const y of [.281,.309]){
   const hem=new T.Mesh(new T.TorusGeometry(y>.3?.04:.043,.0017,6,28),cloth)
   hem.rotation.x=Math.PI/2;hem.position.y=y;sleeve.add(hem)
  }
  arms.push({hand,sleeve,s})
 }
 let last=null
 return (car,t,manual=0)=>{
  if(car!==last){
   for(const {hand,sleeve} of arms){
    hand.removeFromParent();sleeve.removeFromParent()
    if(car)car.add(hand,sleeve)
   }
   last=car
  }
  if(!car)return
  const c=car.cabin,sample=drivingSample(t)
  for(const {hand,sleeve,s} of arms){
   const {a,rim,wrist,elbow}=wheelGrip(c.wheel,s,sample)
   wrist.set(s*.025,-.055,.075).applyAxisAngle(upZ,a).add(rim)
   const pull=s<0?manual:0
   if(pull){
    const handle=doorGrip(c,0,true)
    wrist.lerp(handle.wrist,pull)
    rim.lerp(handle.rim,pull)
    elbow.lerp(handle.elbow,pull)
   }
   hand.rotation.set(0,pull*1.32,a*(1-pull))
   hand.position.copy(rim)
   const direction=wrist.sub(elbow)
   sleeve.position.copy(elbow)
   sleeve.scale.y=direction.length()/.317
   sleeve.quaternion.setFromUnitVectors(up,direction.normalize())
  }
 }
}

const {lerp,clamp,smoothstep:ramp}=T.MathUtils
const {abs,PI}=Math
function doorGrip(c,i,inside){
 const s=i%2?1:-1,leaf=c.doors[i]
 const rim=c.handles[i][inside?'inside':'grip'].clone().applyQuaternion(leaf.quaternion).add(leaf.position)
 const wrist=rim.clone().add(new V((inside?-1:1)*s*.075,.054,.038))
 const elbow=wrist.clone().add(new V((inside?-1:1)*s*.095,inside?-.135:.04,.31))
 return {rim,wrist,elbow}
}

// Go around the nearest end when approaching a seat from the far side.
function approach(car,foot,outside,s){
 const path=[foot],z=foot.z>0?1:-1
 if(s*foot.x<.1){
  const end=z*((car.spec?.length||4.8)/2+.48)
  path.push(new V(-outside.x,0,end),new V(outside.x,0,end))
 }
 path.push(outside)
 return new T.CatmullRomCurve3(path)
}

// Move only the rendered rig. Physics and network ownership change on the
// input tick, so the car remains responsive during the weight transfer.
export function passage(actor,remote=false){
 const {figure,root,shadow}=actor
 let move=null,manual=null,look,solve,attached=false
 function clear(riding=false){
  for(const m of [move,manual])if(m)m.car.cabin.pulls.delete(m.door)
  move=manual=null
  if(attached){
   root.add(figure);figure.name=''
   figure.position.set(0,0,0);figure.rotation.set(0,0,0);figure.scale.setScalar(1)
   figure.visible=true;attached=false
  }
  root.visible=!riding;shadow.visible=true
 }
 function start(car,seat,foot,enter){
  const reverse=move?.car===car&&move.seat===seat&&move.enter!==enter?move.u:null
  clear(enter)
  const c=car.cabin,local=car.worldToLocal(foot.clone())
  const door=seat%c.doors.length,s=door%2?1:-1
  const handle=c.doors[door].position.clone().add(c.handles[door].grip)
  const outside=new V(handle.x+s*.42,.005,handle.z+.29)
  const path=approach(car,local,outside,s)
  const walk=path.getLength()/2.75,duration=walk+2.52
  const time=reverse===null?0:enter?walk+reverse*2.52:(1-reverse)*2.52
  move={car,seat,enter,path,walk,door,s,time,duration,u:reverse??(enter?0:1),
   initial:abs(c.doors[door].rotation.y)/1.15}
  c.pulse=0;c.open=false
 }
 function toggle(car,riding){
  if(move)clear(riding)
  const c=car.cabin
  c.toggleDoor()
  let door=0
  const local=car.worldToLocal(root.position.clone())
  if(manual)clear(riding)
  if(!riding){
   let nearest=Infinity
   c.doors.forEach((d,i)=>{
    const dist=local.distanceTo(doorGrip(c,i,false).rim)
    if(dist<nearest){nearest=dist;door=i}
   })
   if(nearest>1.95)return
  }
  manual={car,door,local,riding,time:0,start:abs(c.doors[door].rotation.y)/1.15,weight:0}
 }
 function update(dt,t,riding,insideView){
  if(manual){
   const m=manual,c=m.car.cabin
   m.time+=dt
   m.weight=ramp(m.time,0,.41)*(1-ramp(m.time,.76,1.17))
   c.pulls.set(m.door,lerp(m.start,+c.open,ramp(m.time,.4,.87)))
   if(m.time>=1.17||abs(c.speed)>1.5||m.riding!==riding)clear(riding)
  }
  if(!move)return
  const m=move,c=m.car.cabin
  // Let an early throttle input accelerate the remaining animation.
  m.time+=dt*(1+5*ramp(abs(c.speed),.25,1.45))
  if(m.time>=m.duration||insideView){
   clear(riding);if(!remote)effect('door');return
  }
  const u=clamp((m.enter?m.time-m.walk:m.duration-m.time)/2.52,0,1)
  if(!remote&&((m.u<.19&&u>=.19)||(m.u>.91&&u<=.91)))effect('latch')
  m.u=u
  // Preserve a leaf that was already open when boarding began. Reversing
  // an unfinished entry also starts from its current hinge angle.
  const outside=ramp(u,.19,.409),inside=1-ramp(u,.711,.931)
  const open=m.enter?lerp(m.initial,1,outside)*inside:outside*lerp(m.initial,1,inside)
  c.pulls.set(m.door,lerp(m.initial,open,ramp(m.time,0,.18)))
 }
 function pose(dt,t,car,seat,cockpit=false){
  const m=move||manual
  if(!m&&!car){
   if(attached)clear()
   return
  }
  car=m?.car||car
  seat=move?.seat??seat
  const c=car.cabin,door=m?.door??seat%c.doors.length,s=door%2?1:-1
  if(figure.parent!==car)car.add(figure)
  attached=true
  figure.name=seat===0?'Driver portrait':'Passenger'
  figure.visible=!cockpit;shadow.visible=false
  if(cockpit)return
  if(look!==actor.look){look=actor.look;solve=arms(figure)}
  const u=move?.u??(manual&&!manual.riding?manual.time/1.17*.4:1)
  const enter=move?.enter??true
  const human=look.model==='human',height=human?actor.height/1.81:1
  const low=clamp((c.wheel.position.y+.465-c.eye.y)/.105,0,1)
  const size=(human?.885:.742)-.058*low
  const seated=manual&&!manual.riding?0:ramp(u,.35,.79)
  const scale=lerp(1,size/height,seated)
  const eye=human?actor.eyeHeight/height-.412:1.868-.431
  const pos=new V(s*abs(c.eye.x),c.eye.y-.065-eye*size,seat===0?c.wheel.position.z+.421:c.eye.z+(seat>=2?.63:0))
  let heading=PI,speed=0,grip=0
  if(move){
   const {walk,path}=move
   const phase=clamp((enter?move.time:move.duration-move.time)/Math.max(.001,walk),0,1)
   const pathPos=path.getPointAt(phase),direction=path.getTangentAt(phase)
   const forward=Math.atan2(direction.x,direction.z)+(enter?0:PI)
   const facing=-s*1.98
   const step=ramp(u,.18,.385)*(1-ramp(u,.4,.68))
   const approachYaw=root.rotation.y-car.rotation.y
   const turn=approachYaw+angle(approachYaw,forward)*ramp(phase,0,.4)
   heading=turn+angle(turn,facing)*ramp(phase,.51,1)
   heading+=angle(heading,PI)*ramp(u,.32,.72)
   speed=2.75*(1-ramp(phase,.77,1))+1.12*step
   pathPos.z+=.245*step
   pathPos.x+=s*.134*step
   pos.lerp(pathPos,1-ramp(u,.405,.78))
   grip=ramp(u,.065,.19)*(1-ramp(u,.247,.365))*(enter?1-move.initial:1)
  }else if(manual&&!manual.riding){
   const target=doorGrip(c,door,false).rim
   const start=root.rotation.y-car.rotation.y
   heading=start+angle(start,-s*1.92)*manual.weight
   pos.copy(manual.local).lerp(target.add(new V(s*.39,-target.y,.235)),manual.weight)
   grip=manual.weight
  }
  const pull=manual?.riding?manual.weight:move?ramp(u,.63,.71)*(1-ramp(u,.875,.98)):0
  // Carry the hip toward the door while the arm takes the load. Wide
  // doors need more lateral travel, especially in the long coupes.
  const reach=pull*ramp(abs(c.doors[door].rotation.y),0,1.125)
  figure.position.copy(pos);figure.scale.setScalar(scale);figure.rotation.set(0,heading,0)
  const drive=drivingSample(t+root.id%5,ramp(-c.speed,0,1.4))
  actor.motion(dt,t,{speed,passage:{u,s,enter,seat,drive,steer:c.steer,brake:clamp(-(c.drive?.ax||0)*.075,0,1),manual:.24*pull+.76*reach,onlyReach:manual&&!manual.riding}})
  const contact=pull||grip?doorGrip(c,door,!!pull):null
  if(contact)solve[s<0?0:1].lean(car,contact.rim,pull||grip)
  for(let i=0;i<2;i++){
   const side=i?1:-1
   if(seat===0)solve[i].reach(car,wheelGrip(c.wheel,side,drive),ramp(u,side===s?.899:.781,side===s?1:.935))
   if(side===s&&(grip||pull))solve[i].reach(car,contact,pull||grip)
  }
 }
 return {start,clear,toggle,update,pose,get active(){return !!(move||manual)},get side(){return move?.s||0},
  get hand(){return manual?.riding?manual.weight:0},get phase(){return move?move.time/move.duration:0}}
}
