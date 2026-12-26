import {playbackFrames} from './trafficFrames.js'
import {boarding} from './boarding.js'
import {serviceModel,serviceDetails} from './serviceVehicles.js'
import {dressCar} from './commuterStyle.js'
import {ride,flashing} from './commuterMotion.js'
import {wipers,roadMist} from './trafficWeather.js'
import {fitLamps,lensCenters,trafficLights} from './trafficLights.js'
import {trafficHorn} from './foley.js'
import {occupant,trafficDriver} from './occupant.js'
import * as T from 'three'
import {crossingPaint} from './verge.js'
import {mergeGeometries} from '../vendor/utils/BufferGeometryUtils.js'
import {populate,moveTraffic,overlaps,incident} from './lanes.js'
import {fleet} from './fleet.js'
import {vanSpec} from './dynamics.js'
import {clamp,hypot,cos,sin,damp} from './layout.js'

const dark=new T.MeshStandardMaterial({color:0x232b30,roughness:.42,metalness:.47})
const stripe=new T.MeshStandardMaterial({color:0xe7e4cc,roughness:.92,polygonOffset:true,polygonOffsetFactor:-2})
const faded=crossingPaint(stripe)
const box=(w,h,d,x,y,z)=>new T.BoxGeometry(w,h,d).translate(x,y,z)
const colors=[0xff2613,0xffa609,0x12ff89]
const lamp=new T.CircleGeometry(.129,24)
function reflector(halo){
 const c=document.createElement('canvas')
 c.width=c.height=128
 const ctx=c.getContext('2d'),g=ctx.createRadialGradient(64,64,0,64,64,64)
 g.addColorStop(0,'#fff')
 g.addColorStop(.38,halo?'#fff5':'#f5f5f5')
 g.addColorStop(1,halo?'#fff0':'#888')
 ctx.fillStyle=g;ctx.fillRect(0,0,128,128)
 if(!halo){
  ctx.fillStyle='white'
  for(let j=0;j<17;j++)for(let i=0;i<17;i++){
   ctx.beginPath();ctx.arc(8*i+4*(j%2),j*8,3,0,Math.PI*2);ctx.fill()
  }
 }
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace
 return t
}
const glass=reflector(false),bloom=reflector(true)
const lens=colors.map(color=>new T.MeshBasicMaterial({color,map:glass,toneMapped:false}))
const halo=colors.map(color=>new T.MeshBasicMaterial({color,map:bloom,toneMapped:false,depthWrite:false,
 transparent:true,opacity:.47,blending:T.AdditiveBlending}))
const unlit=new T.MeshStandardMaterial({color:0x361e1c,roughness:.27})

function junction(flow,floor){
 const group=new T.Group(),faces=[],poles=[]
 group.name='Traffic signals · '+flow.city
 for(const l of flow.lanes){
  if(l.uncontrolled)continue
  const {x,z,yaw}=l.light,root=new T.Group()
  root.position.set(x,floor(x,z)+.016,z);root.rotation.y=yaw;group.add(root)
  const edge=l.width*.5+.32
  const metal=[new T.CylinderGeometry(.061,.082,3.9,12).translate(edge,1.95,0),
   new T.CylinderGeometry(.143,.16,.37,12).translate(edge,.19,0),
   box(.54,1.36,.12,edge,3.29,.07),box(.38,1.24,.22,edge,3.29,.19)]
  const bulbs=[]
  for(let j=0;j<3;j++){
   const y=3.705-j*.415
   metal.push(new T.CylinderGeometry(.159,.173,.21,24,1,true,-1.78,3.56).rotateX(-Math.PI/2).translate(edge,y,.391),
    new T.TorusGeometry(.138,.012,6,24).translate(edge,y,.31))
   const light=new T.Mesh(lamp,unlit)
   const flare=new T.Mesh(new T.PlaneGeometry(.83,.83),halo[j])
   flare.position.z=.024;light.add(flare)
   light.position.set(edge,y,.308);root.add(light);bulbs.push(light)
  }
  const housing=new T.Mesh(mergeGeometries(metal),dark)
  housing.castShadow=true;root.add(housing)
  poles.push({x:x+cos(yaw)*edge,z:z-sin(yaw)*edge})
  const paint=[box(l.width*.92,.01,.32,0,.003,0)]
  if(flow.city!=='Gjlian'){
   const n=Math.floor(l.width/.76)
   for(let i=0;i<n;i++)paint.push(box(.43,.01,2.66,-l.width*.5+.45+i*l.width/n,.003,l.stop-l.cross))
  }
  const markings=new T.Mesh(mergeGeometries(paint),flow.city==='Gumnshita'?faded:stripe)
  markings.receiveShadow=true;root.add(markings)
  faces.push({index:faces.length,bulbs})
 }
 return {group,poles,update(lanes){
  for(const {index,bulbs} of faces)bulbs.forEach((b,i)=>{
   const on=lanes[index].phase===['red','amber','green'][i]
   b.material=on?lens[i]:unlit;b.children[0].visible=on
  })
 }}
}

// Share the original undamaged meshes and atlases. Each commuter has its own
// lamp materials, occupant, steering pivots and wheel transforms.
function commuter(source,v,eye,driver,guest,handles){
 const root=source.clone(),wheels=[],front=[],tail=[],indicators=[],doors=[],glass=[],optics=[]
 root.name='Commuter · '+v.spec.name
 root.userData.slot=v.slot
 root.traverse(o=>{
  if(o.name.startsWith('Wheel_'))wheels.push(o)
  if(o.material?.userData.blinker)indicators.push(o.material=o.material.clone())
  if(o.name.startsWith('Door_'))doors.push(o)
  if(o.material?.name==='Laminated')glass.push(o)
  if(o.material?.name==='Optics')optics.push(o.material=o.material.clone())
  if(o.userData.lamp==='Headlamp')front.push(o.material=o.material.clone())
  if(o.userData.lamp==='StopLamp')tail.push(o.material=o.material.clone())
  if(o.material?.isMeshBasicMaterial&&o.material.map&&!o.material.transparent&&o.name!=='Route lettering')o.visible=false
 })
 const figure=driver.clone()
 figure.position.copy(eye);figure.position.y-=.038
 root.add(figure)
 root.spec=v.spec
 root.cabin={eye,glass,doors,handles,pulls:new Map(),wheel:root.getObjectByName('Steering'),speed:0,steer:0,damage:0,shake:0}
 const leaves=root.children.filter(o=>o.userData.slide)
 for(const leaf of leaves)leaf.userData.closed=leaf.position.z
 serviceDetails(root,v)
 fitLamps(root,v.spec.id)
 const style=dressCar(root,v,figure,guest)
 return {root,front,tail,figure,indicators,optics,lamps:lensCenters(root),wipe:wipers(root),
  leaves,style,passenger:root.getObjectByName('Front passenger'),ride:ride(v.spec,root,wheels),drive:trafficDriver(figure,root.cabin.wheel)}
}

export function traffic(scene,garage,map,residents){
 const drivers=['Dren','Luan'].map((name,i)=>occupant(residents.getObjectByName(name),i+1))
 const group=new T.Group(),pool=[],cache=new Map()
 group.name='Road traffic';scene.add(group)
 const templates=garage.slice(0,-1).map(car=>({model:car.clone(),eye:car.cabin.eye,handles:car.cabin.handles}))
 const travellers=boarding(scene)
 const remote=playbackFrames()
 const mist=roadMist(scene),lighting=trafficLights(scene)
 let flow,signals,nearby,shared=false
 function receive(frame){
  if(frame.city!==map.name)return
  remote.receive(frame,performance.now())
  shared=true
 }
 function disconnect(){
  shared=false;remote.clear();flow=null
 }
 function switchCity(){
  if(signals)signals.group.visible=false
  if(!cache.has(map.name)){
   flow=populate(map.name)
   const next=junction(flow,map.ground)
   cache.set(map.name,{...next,flow});scene.add(next.group)
  }
  signals=cache.get(map.name);flow=signals.flow;signals.group.visible=true
 }
 // Clear the solo course during an event. Once it ends, bring traffic
 // back outside the immediate braking zone, never inside the player's car.
 const diverted=new Set()
 function tick(dt,time,p,riding,wet,closed=false,minute){
  if(flow?.city!==map.name){diverted.clear();switchCity()}
  if(shared){
   diverted.clear()
   const world=remote.sample(performance.now())
   if(world?.city===map.name)flow=world
   return
  }
  if(closed)for(const v of flow.cars)diverted.add(v)
  else for(const v of diverted)if(hypot(v.x-p.x,v.z-p.z)>30)diverted.delete(v)
  const targets=[]
  if(!riding)targets.push({x:p.x,z:p.z,spec:{length:.68,width:.68},yaw:0})
  garage.forEach((v,i)=>{
   if(v.visible&&!(v.flight?.height>2.2))
    targets.push({x:v.position.x,z:v.position.z,yaw:v.rotation.y,speed:v.cabin.speed,spec:v.spec||fleet[i]||vanSpec})
  })
  moveTraffic(flow,dt,time,targets,wet,minute,[p])
 }
 function draw(p,night,yaw,inside,damage,rain=0,height=900){
  if(!flow)return
  mist.begin(flow);lighting.begin();travellers.begin()
  signals.update(flow.lanes)
  for(const obj of pool)obj.root.visible=false
  nearby=null
  for(const v of flow.cars){
   if(diverted.has(v))continue
   const dx=v.x-p.x,dz=v.z-p.z,dist=hypot(dx,dz)
   if(v.heard!==undefined&&v.heard!==v.horn)
    trafficHorn(v.id,clamp((dx*cos(yaw)-dz*sin(yaw))/8,-1,1),dist,inside)
   v.heard=v.horn
   if(dist>92)continue
   if(dist<26&&(!nearby||dist<nearby.dist))nearby={dist,id:v.spec.height?'van':v.spec.id,speed:v.speed,pan:clamp((dx*cos(yaw)-dz*sin(yaw))/8,-1,1)}
   let obj=pool.find(q=>q.root.userData.slot===v.slot&&q.id===v.id&&q.job===v.job)
   if(!obj){
    const t=v.spec.height?(templates[v.job]??=serviceModel(v.job,templates[3].model)):templates[v.id]
    const i=v.job==='park'?1:(v.slot+v.id)%2
    obj=commuter(t.model,v,t.eye,drivers[i],drivers[1-i],t.handles);obj.id=v.id;obj.job=v.job;group.add(obj.root);pool.push(obj)
   }
   const {root,front,tail,indicators}=obj
   const flash=flashing(v,flow.time)
   for(const m of indicators)m.visible=flash&&(v.signal===2||v.signal===m.userData.blinker)
   obj.figure.visible=dist<32
   const pose=obj.ride(v,flow.time,map.ground)
   if(obj.figure.visible)obj.drive(flow.time+v.slot*.77,pose.steer,v.braking,pose)
   obj.style(flow.time,dist,pose)
   travellers.update(obj,v,dist)
   obj.wipe(flow.time,v.slot,rain,dist)
   mist.emit(v,pose.contacts,rain,dist)
   root.visible=true
   if(obj.subject!==v||obj.crashes!==v.crashes){
    if(obj.subject?.dent)damage.restore(root)
    if(v.dent)damage.hit(root,...v.dent,false)
    obj.subject=v;obj.crashes=v.crashes
   }
   const dt=flow.time-obj.time
   obj.brake=dt>=0&&dt<.3?damp(obj.brake,+v.braking,v.braking?34:17,dt):+v.braking
   obj.time=flow.time
   const dipped=Math.max(night,rain*.56)
   for(const m of obj.optics)m.emissiveIntensity=.08+dipped*2.4
   for(const m of front){
    m.visible=dipped>.09
    m.color.setHex([0,4,5].includes(v.id)?0xffe4ac:0xeaf6ff).multiplyScalar(.46+.54*dipped)
   }
   for(const m of tail)m.color.setRGB(.085+.29*dipped+.85*obj.brake,.002+.021*obj.brake,.001+.004*obj.brake)
   lighting.add(v,obj.lamps,root,obj.brake,night,rain,dist,map.ground)
  }
  mist.end(night,height);lighting.end();travellers.end()
 }
 function hit(x,z,r){
  return flow?.cars.some(v=>!diverted.has(v)&&overlaps(v,x,z,r))||signals?.poles.some(p=>hypot(x-p.x,z-p.z)<r+.11)
 }
 return {tick,draw,hit,receive,disconnect,
  get poles(){return signals?.poles||[]},diverted:v=>diverted.has(v),get shared(){return shared},
  react(x,z,slot,force){if(flow&&!shared)incident(flow,x,z,slot,force)},
  get flow(){return flow},get nearby(){return nearby}}
}
