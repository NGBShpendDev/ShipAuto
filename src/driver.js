import * as T from 'three'
import {mergeGeometries} from '../vendor/utils/BufferGeometryUtils.js'
import {smooth,angle} from './layout.js'
import {effect} from './foley.js'

const V=T.Vector3
const up=new V(0,1,0)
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
 return car=>{
  if(car!==last){
   for(const {hand,sleeve} of arms){
    hand.removeFromParent();sleeve.removeFromParent()
    if(car)car.add(hand,sleeve)
   }
   last=car
  }
  if(!car)return
  const wheel=car.getObjectByName('Steering')
  for(const {hand,sleeve,s} of arms){
   const a=wheel.rotation.z+s*.44
   hand.rotation.z=a
   hand.position.set(s*.166,0,0).applyQuaternion(hand.quaternion).add(wheel.position)
   const wrist=new V(s*.025,-.055,.075).applyQuaternion(hand.quaternion).add(hand.position)
   const elbow=new V(s*.245,-.22,.365).add(wheel.position)
   const direction=wrist.clone().sub(elbow)
   sleeve.position.copy(elbow)
   sleeve.scale.y=direction.length()/.317
   sleeve.quaternion.setFromUnitVectors(up,direction.normalize())
  }
 }
}

// Animate the visible figure separately from the authoritative seat or foot
// position so that changing seats never sends a moving car into a doorway.
export function passage(actor){
 const figure=actor.figure
 let move=null
 function clear(riding){
  if(move)move.car.cabin.passage=-1
  move=null;figure.position.set(0,0,0);figure.rotation.set(0,0,0)
  actor.root.visible=!riding;actor.shadow.visible=true
 }
 function start(car,seat,foot,enter){
  clear(enter)
  const c=car.cabin
  const local=car.worldToLocal(foot.clone())
  const door=seat>=2&&c.doors.length===4?seat:local.x<0?0:1
  const s=door%2?1:-1
  const hinge=c.doors[door].position
  const rear=door>=2
  const z=rear?hinge.z+.38:c.eye.z-.09
  const outside=new V(hinge.x+s*.47,.016,z+.26)
  const inside=new V(s*Math.abs(c.eye.x),.02,z+.06)
  const distance=outside.distanceTo(local)
  move={car,enter,local,door,s,inside,outside,time:0,duration:1.37+Math.min(.58,distance*.19)}
  c.pulse=0;c.open=false;c.passage=door
  effect('latch')
 }
 function update(dt,t,riding,insideView){
  if(!move)return
  const m=move,{car,s,outside,inside,local,door,enter}=m
  m.time+=dt
  if(m.time>=m.duration||insideView||Math.abs(car.cabin.speed)>1.4){
   clear(riding);effect('door');return
  }
  const u=enter?m.time/m.duration:1-m.time/m.duration
  const approach=smooth(u/.34),slide=smooth((u-.44)/.4),turn=smooth((u-.56)/.31)
  const pos=local.clone().lerp(outside,approach).lerp(inside,slide)
  const crouch=smooth((u-.32)/.28),duck=crouch*(1-smooth((u-.76)/.19))
  const a=Math.atan2(outside.x-local.x,outside.z-local.z)+(enter?0:Math.PI)
  const face=a+angle(a,-s*Math.PI/2)*smooth(u/.37)
  const heading=face+angle(face,Math.PI)*turn
  const seated=u>.825
  actor.root.visible=!seated;actor.shadow.visible=false
  car.cabin.passage=u>.14&&u<.87?door:-1
  if(seated)return
  const world=car.localToWorld(pos)
  figure.position.copy(actor.root.worldToLocal(world))
  figure.rotation.y=car.rotation.y+heading-actor.root.rotation.y
  actor.motion(dt,t,{speed:u<.3?Math.min(2,local.distanceTo(outside)*2.2):0,passage:{s,duck,crouch,u}})
 }
 return {start,clear,update,get active(){return !!move},get side(){return move?.s||0},get phase(){return move?move.time/move.duration:0}}
}
