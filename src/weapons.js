import {firstPerson,bodyWeapon} from './weaponRig.js'
import {weaponSample} from './characters/weaponPose.js'
import * as T from 'three'
import {damp,clamp} from './layout.js'
import {effect} from './foley.js'

const V=T.Vector3,worldUp=new V(0,1,0)
const material=color=>new T.MeshStandardMaterial({color,roughness:.64})
function part(parent,shape,mat,x,y,z){
 const mesh=new T.Mesh(shape,mat)
 mesh.position.set(x,y,z);parent.add(mesh)
 return mesh
}
// Reusable hinged targets stand in front of the courtyard wall while practising.
function range(parent){
 const dark=material(0x323937),white=material(0xede1ba),red=material(0xbf431e)
 return [-2.94,-1.81,-.68].map((x,i)=>{
  const frame=new T.Group();parent.add(frame)
  frame.position.set(x,0,-2.71)
  const h=[.87,1.29,1.05][i]
  part(frame,new T.BoxGeometry(.48,.058,.41),dark,0,.03,0)
  part(frame,new T.BoxGeometry(.065,h-.28,.067),dark,0,(h-.28)/2,0)
  const pivot=new T.Group();pivot.position.y=h-.29;frame.add(pivot)
  const disc=part(pivot,new T.CylinderGeometry(.278,.278,.04,40),white,0,.29,0)
  disc.rotation.x=Math.PI/2
  for(const [i,mat] of [dark,white,red].entries())part(pivot,new T.CircleGeometry(.218-i*.065,40),mat,0,.29,.021+i*.002)
  return {disc,pivot,down:0}
 })
}

export function armory({scene,cast,camera,map,garage,send,onPlate,onReaction}){
 const slots=[
  {label:'SIDEARM',sound:'sidearm',size:12,ammo:12,reserve:60,delay:.19,duration:1.21,range:95,damage:34},
  {label:'WALNUT',sound:'shotgun',size:2,ammo:2,reserve:24,delay:.56,duration:1.75,range:42,damage:19}
 ]
 const stage=new T.Scene(),lens=new T.PerspectiveCamera(61,1,.008,5)
 const sun=new T.DirectionalLight(0xffe2c0,3.1)
 sun.position.set(-1,2,-.5);stage.add(sun,new T.HemisphereLight(0xe4eeff,0xbca886,1.55))
 stage.environment=scene.environment
 const view=firstPerson(stage,cast.weapons)
 const stand=new T.Group();scene.add(stand)
 const targets=range(stand),ray=new T.Raycaster()
 const sparks=[],impacts=[],reactions=new Map()
 const hot=new T.MeshBasicMaterial({color:0xffbd56,toneMapped:false})
 const ash=material(0x1c1611)
 for(let i=0;i<48;i++){
  const spark=part(scene,new T.SphereGeometry(.014,5,4),hot,0,0,0)
  spark.visible=false;sparks.push({spark,v:new V(),life:0})
  const mark=new T.Mesh(new T.CircleGeometry(.024,9),ash)
  impacts.push(mark)
 }
 let active=0,remaining=0,cool=0,flash=0,kick=0,zoom=0,hit=0,points=0,shots=0,aim=false,queued=false
 let spent=0,particle=0,lastHit='',district=map.name
 const hud=document.getElementById('weapon'),cross=document.getElementById('crosshair')
 let held=0,drawTime=0,stow=0,shot=1,shoulder=false
 let pose=null
 function equip(id,animate=false){
  if(id===active&&id)return
  const previous=held
  active=id;remaining=zoom=kick=flash=0;aim=queued=false;shot=1
  hud.hidden=cross.hidden=!id
  if(!id)shoulder=false
  if(previous&&(id||animate)&&previous!==id){
   stow=.001
  }else{
   held=id;drawTime=stow=0
   if(!id)pose=null
  }
 }
 function reload(){
  const w=slots[active-1]
  if(!w||remaining||!w.reserve||w.ammo===w.size)return
  remaining=w.duration;effect('load')
 }
 function refill(){
  for(const [i,w] of slots.entries())w.reserve=[60,24][i]
 }
 function sparkAt(point){
  for(let i=0;i<5;i++){
   const a=sparks[particle++%sparks.length];a.life=.14+Math.random()*.13
   a.spark.position.copy(point);a.spark.visible=true
   a.v.set(Math.random()*3-1.5,Math.random()*2.6,Math.random()*3-1.5)
  }
 }
 function trace(dir,w){
  ray.set(camera.position,dir);ray.far=w.range
  const end=new V()
  // The collision map covers architecture and terrain. Test props and actors separately.
  for(let d=.04;d<w.range;d+=.085){
   ray.ray.at(d,end)
   const y=end.y-map.ground(end.x,end.z)
   if(y<=0||map.blocked(end.x,end.z,.018,y,true)){ray.far=d;break}
  }
  let object=null,what='',surface=null
  function accept(type,item,contact){
   if(!contact||contact.distance>ray.far)return
   object=item;what=type;surface=contact;ray.far=contact.distance
  }
  if(stand.visible)for(const t of targets)if(!t.down)accept('plate',t,ray.intersectObject(t.disc,false)[0])
  for(const root of cast.people.group.children){
   if(!root.visible)continue
   const box=new T.Box3(new V(-.29,0,-.21),new V(.29,1.78,.21)).translate(root.position)
   const p=ray.ray.intersectBox(box,new V())
   if(p)accept('resident',root,{point:p,distance:p.distanceTo(camera.position)})
  }
  for(const v of garage){
   if(!v.visible||ray.ray.distanceSqToPoint(v.position)>12)continue
   const contact=ray.intersectObject(v,true).find(h=>h.object.visible&&h.object.material?.isMeshStandardMaterial)
   accept('car',v,contact)
  }
  if(ray.far>=w.range)return
  ray.ray.at(ray.far-.025,end)
  if(what){
   hit=.22
   if(what==='plate'){
    object.down=2.5;effect('steel')
    const bull=surface.point.distanceTo(object.disc.getWorldPosition(new V()))<.099
    onPlate?.(bull)
    points+=bull?100:50;lastHit=bull?'BULLSEYE  +100':'PLATE  +50'
   }else if(what==='resident'){
    const r=reactions.get(object)||{health:100}
    if(!r.down){
     r.health=Math.max(0,r.health-w.damage)
     r.down=r.health===0;r.time=r.down?4:.42
     reactions.set(object,r)
     onReaction?.(object,r.down)
    }
    lastHit=r.down?'DOWN':object.name.toUpperCase()+'  '+r.health+'%'
    return
   }else{
    const c=object.cabin
    c.health=Math.max(0,(c.health??100)-w.damage*.38)
    c.repair=12
    lastHit=c.health?'BODY  '+Math.round(c.health)+'%':'ENGINE STALLED'
   }
  }
  sparkAt(end)
  const mark=impacts[spent++%impacts.length]
  scene.add(mark)
  mark.position.copy(end);mark.lookAt(camera.position)
  if(what==='car'){
   surface.object.attach(mark)
  }
 }
 function fire(){
  const w=slots[active-1]
  if(!w||remaining||cool>0)return
  if(!w.ammo){effect('empty');reload();return}
  w.ammo--;shots++;cool=w.delay;flash=.063;shot=0;kick=1;effect(w.sound)
  // Movement and door animation run before rendering. Query this frame's transforms.
  stand.updateWorldMatrix(true,true)
  for(const v of garage)if(v.visible)v.updateWorldMatrix(true,true)
  const dir=camera.getWorldDirection(new V())
  const right=new V().crossVectors(dir,worldUp).normalize(),up=new V().crossVectors(right,dir)
  const count=active===1?1:9
  for(let i=0;i<count;i++){
   const a=i*2.4,r=Math.sqrt(i/count)*(aim?.038:.067)
   trace(dir.clone().addScaledVector(right,r*Math.cos(a)).addScaledVector(up,r*Math.sin(a)).normalize(),w)
  }
  send({action:'shot',weapon:active})
 }
 function tick(dt,t,motion,enabled){
  if(district!==map.name){
   district=map.name;for(const mark of impacts)mark.removeFromParent()
   for(const root of reactions.keys())root.rotation.z=0
   reactions.clear()
  }
  stand.visible=!!active&&map.name==='Gumnshita'
  for(const a of targets){
   a.down=Math.max(0,a.down-dt)
   a.pivot.rotation.x=damp(a.pivot.rotation.x,a.down?-1.57:0,12,dt)
  }
  for(const [root,r] of reactions){
   r.time-=dt
   const lean=onReaction?(r.time>(r.down?3.79:.21)?.085:0):r.time>0?(r.down?1.54:.23):0
   root.rotation.z=damp(root.rotation.z,lean,10,dt)
   if(r.time<-.6){root.rotation.z=0;reactions.delete(root)}
  }
  for(const v of garage)if(v.cabin.repair>0&&(v.cabin.repair-=dt)<=0)v.cabin.health=100
  for(const a of sparks)if(a.spark.visible){
   a.spark.visible=(a.life-=dt)>0;a.v.y-=dt*8
   a.spark.position.addScaledVector(a.v,dt);a.spark.scale.setScalar(Math.max(.01,a.life*4))
  }
  cool=Math.max(0,cool-dt)
  if(!held)return
  if(stow){
   stow=Math.min(1,stow+dt/(active?.184:.39))
   pose=weaponSample(held,t,{stow})
   if(active)view(pose,t,motion,false)
   if(stow===1){
    held=active;stow=drawTime=0
    if(!active)pose=null
   }
   return
  }
  const w=slots[active-1]
  if(!enabled){aim=queued=false;return}
  drawTime=Math.min(1,drawTime+dt*(queued?4.6:active===1?2.54:2.05))
  zoom=damp(zoom,aim&&!remaining?1:0,17,dt)
  shot=Math.min(1,shot+dt/(active===1?.226:.392))
  if(remaining>0){
   remaining=Math.max(0,remaining-dt)
   if(!remaining){
    const n=Math.min(w.reserve,w.size-w.ammo)
    w.ammo+=n;w.reserve-=n;effect('load',.6)
   }
  }
  kick=damp(kick,0,12,dt);flash-=dt;hit-=dt
  if(queued&&drawTime>=.86){queued=false;fire()}
  pose=weaponSample(held,t,{draw:drawTime,zoom,shot,load:remaining?1-remaining/w.duration:0})
  pose.count=Math.min(w.reserve,w.size-w.ammo)
  view(pose,t,motion,flash>0)
  cross.classList.toggle('hit',hit>0);cross.style.transform='translate(-50%,-50%) scale('+(1-zoom*.26+kick*.37)+')'
  const status=remaining?'RELOADING':!w.ammo?w.reserve?'R  RELOAD':'REFILL AT FADIL’S':hit>-.76?lastHit:'SCORE  '+points
  hud.textContent=w.label+'    '+w.ammo+' / '+w.reserve+'\n'+status
 }
 function draw(renderer){
  if(!active||shoulder)return
  lens.aspect=camera.aspect;lens.updateProjectionMatrix()
  const clear=renderer.autoClear
  renderer.autoClear=false;renderer.clearDepth();renderer.render(stage,lens);renderer.autoClear=clear
 }
 // Solve after the normal locomotion pass. A new armature after a wardrobe
 // swap rebinds the shoulder, elbow and palm references on the next frame.
 function move(actor,dt,t,state,pitch,remote){
  let m=pose,flashing=flash>0
  if(remote){
   const id=remote.weapon||0
   const r=actor.gesture??={id:0,draw:0,shot:1,fire:remote.fire||0,zoom:0,load:0,stow:0}
   if(id!==r.id){
    if(id){r.id=id;r.stow=r.draw=r.load=0;r.shot=1}
    else if(!r.stow)r.stow=.001
   }
   if(r.stow&&(r.stow+=dt/.39)>=1){r.id=r.stow=0}
   if(r.fire!==(remote.fire||0)){r.fire=remote.fire||0;r.shot=0}
   else r.shot=Math.min(1,r.shot+dt/(r.id===1?.226:.392))
   r.draw=Math.min(1,r.draw+dt*2.5)
   r.zoom=damp(r.zoom,remote.zoom||0,22,dt)
   r.load=remote.loading||0
   pitch=remote.pitch||0
   m=r.id?weaponSample(r.id,t,r):null
   flashing=r.shot<.21
  }
  if(m){
   m.pitch=pitch
   state.weapon=m
   actor.weaponRig??=bodyWeapon(actor,cast.weapons)
  }
  const step=actor.motion(dt,t,state)
  actor.weaponRig?.(m,flashing)
  return step
 }
 return {equip,draw,tick,refill,reload,move,get active(){return active},get zoom(){return zoom},
  get shoulder(){return shoulder},toggleView(){shoulder=!shoulder},
  get loading(){return active&&remaining?1-remaining/slots[active-1].duration:0},
  trigger(){queued=true},aim(value){aim=value},release(){aim=queued=false},
  get stats(){return {active,shots,points,remaining,zoom,...slots[active-1]}}}
}
