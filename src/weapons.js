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
function arm(model,long){
 const group=new T.Group()
 model.rotation.y=(long?1:-1)*Math.PI/2
 group.add(model)
 const knit=material(0x23282b),hide=material(0x3b3833),cuff=material(0x484b42)
 const ball=new T.SphereGeometry(1,16,10)
 function oval(mat,x,y,z,w,h,d){
  const m=part(group,ball,mat,x,y,z)
  m.scale.set(w,h,d);return m
 }
 function grip(x,y,z,s){
  const sleeve=part(group,new T.CylinderGeometry(.067,.038,.43,24),cuff,x+s*.107,y-.161,z+.196)
  sleeve.quaternion.setFromUnitVectors(worldUp,new V(s*.52,-.76,.9).normalize())
  oval(knit,x+s*.023,y-.044,z+.058,.045,.046,.05)
  for(let j=0;j<4;j++){
   const ring=part(group,new T.TorusGeometry(.041+j*.001,.0038,6,24),j===1?hide:knit,x+s*(.038+j*.004),y-.061-j*.006,z+.076+j*.007)
   ring.quaternion.setFromUnitVectors(new V(0,0,1),new V(s*.52,-.76,.9).normalize())
  }
  oval(hide,x+s*.019,y,z,.033,.056,.043)
  for(let i=0;i<4;i++){
   const a=oval(knit,x,y+.03-i*.018,z-.031+i*.004,.032,.011,.016)
   a.rotation.z=s*.15
  }
  oval(hide,x-s*.022,y+.017,z+.016,.016,.015,.042).rotation.x=.22
  oval(knit,x-s*.01,y+.012,z+.04,.033,.02,.023)
  for(let j=0;j<3;j++)oval(knit,x+s*.031,y+.023-j*.016,z+.015,.018,.01,.017)
 }
 if(long){grip(0,.088,.18,1);grip(0,.098,-.104,-1)}
 else grip(0,.046,.066,1)
 const flash=new T.Group();group.add(flash)
 flash.position.set(0,long?.146:.101,long?-.609:-.126)
 const glow=new T.MeshBasicMaterial({color:0xffb243,toneMapped:false})
 for(let i=0;i<7;i++){
  const fire=part(flash,new T.ConeGeometry(.017,.11,6),glow,0,0,-.034)
  fire.rotation.set(-1.58+Math.cos(i*5)*.7,0,Math.sin(i*5)*.7)
 }
 const flare=part(flash,ball,new T.MeshBasicMaterial({color:0xfffee8}),0,0,-.04)
 flare.scale.set(.022,.022,.079)
 const light=new T.PointLight(0xffab49,1.6,1.4);flash.add(light)
 return {group,flash}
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

export function armory({scene,cast,camera,map,garage,send,onPlate}){
 const slots=[
  {label:'SIDEARM',sound:'sidearm',size:12,ammo:12,reserve:60,delay:.19,duration:1.21,range:95,damage:34},
  {label:'WALNUT',sound:'shotgun',size:2,ammo:2,reserve:24,delay:.56,duration:1.75,range:42,damage:19}
 ]
 const stage=new T.Scene(),lens=new T.PerspectiveCamera(61,1,.008,5)
 const sun=new T.DirectionalLight(0xffe2c0,3.1)
 sun.position.set(-1,2,-.5);stage.add(sun,new T.HemisphereLight(0xe4eeff,0xbca886,1.55))
 stage.environment=scene.environment
 const views=cast.weapons.map((o,i)=>arm(o.clone(),!!i))
 for(const {group} of views)stage.add(group)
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
 function equip(id){
  active=id;remaining=zoom=kick=flash=0;aim=queued=false
  hud.hidden=cross.hidden=!id
  views.forEach((v,i)=>v.group.visible=id===i+1)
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
  w.ammo--;shots++;cool=w.delay;flash=.063;kick=1;effect(w.sound)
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
   root.rotation.z=damp(root.rotation.z,r.time>0?(r.down?1.54:.23):0,10,dt)
   if(r.time<-.6){root.rotation.z=0;reactions.delete(root)}
  }
  for(const v of garage)if(v.cabin.repair>0&&(v.cabin.repair-=dt)<=0)v.cabin.health=100
  for(const a of sparks)if(a.spark.visible){
   a.spark.visible=(a.life-=dt)>0;a.v.y-=dt*8
   a.spark.position.addScaledVector(a.v,dt);a.spark.scale.setScalar(Math.max(.01,a.life*4))
  }
  cool=Math.max(0,cool-dt)
  if(!active)return
  const w=slots[active-1]
  if(!enabled){aim=queued=false;return}
  zoom=damp(zoom,aim&&!remaining?1:0,17,dt)
  if(remaining>0){
   remaining=Math.max(0,remaining-dt)
   if(!remaining){
    const n=Math.min(w.reserve,w.size-w.ammo)
    w.ammo+=n;w.reserve-=n;effect('load',.6)
   }
  }
  kick=damp(kick,0,12,dt);flash-=dt;hit-=dt
  if(queued){queued=false;fire()}
  const {group,flash:flare}=views[active-1],long=active===2
  const lower=Math.sin(Math.PI*remaining/w.duration),bob=Math.min(1,motion/4)*(1-zoom)
  group.position.set((long?.182:.121)*(1-zoom)+.008*bob*Math.sin(t*9),
    (long?-.269:-.201)+zoom*(long?.098:.079)-lower*.131+.006*bob*Math.cos(t*18),
    (long?-.594:-.316)+kick*.041+zoom*.031)
  group.rotation.set(kick*(long?.155:.094)-lower*.38,(1-zoom)*(long?.128:.099)+lower*.38,lower*.79)
  flare.visible=flash>0
  cross.classList.toggle('hit',hit>0);cross.style.transform='translate(-50%,-50%) scale('+(1-zoom*.26+kick*.37)+')'
  const status=remaining?'RELOADING':!w.ammo?w.reserve?'R  RELOAD':'REFILL AT FADIL’S':hit>-.76?lastHit:'SCORE  '+points
  hud.textContent=w.label+'    '+w.ammo+' / '+w.reserve+'\n'+status
 }
 function draw(renderer){
  if(!active)return
  lens.aspect=camera.aspect;lens.updateProjectionMatrix()
  const clear=renderer.autoClear
  renderer.autoClear=false;renderer.clearDepth();renderer.render(stage,lens);renderer.autoClear=clear
 }
 function peer(actor,id,shot){
  if(!id&&!actor.hand)return
  if(!actor.hand){
   actor.hand=cast.weapons.map((o,i)=>{
    const v=o.clone();v.rotation.y=i?-Math.PI/2:Math.PI/2
    actor.root.add(v);return v
   })
  }
  actor.hand.forEach((o,i)=>{
   o.visible=id===i+1
   o.position.set(-.24,1.14,i?.69:.44)
   o.rotation.x=shot?-.14:0
  })
 }
 return {equip,draw,tick,refill,reload,peer,get active(){return active},get zoom(){return zoom},
  trigger(){queued=true},aim(value){aim=value},release(){aim=queued=false},
  get stats(){return {active,shots,points,remaining,zoom,...slots[active-1]}}}
}
