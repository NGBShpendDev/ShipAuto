import * as T from 'three'
import {damp} from './layout.js'

const V=T.Vector3
// Lamp centre, lens width and rear cluster height. Follow the contour of each scan.
const lamps={
 flaka:[.726,.584,.212,.579],deti:[.725,.617,.184,.582],rrufe:[.736,.546,.17,.60],
 bora:[.51,.78,.14,1.21],shqipe:[.571,.77,.16,1.05],
 silber:[.672,.733,.336,.835],veloce:[.667,.708,.326,.797],moor:[.731,.995,.312,.816],
 diesel:[.561,.69,.31,.744],metro:[.59,.755,.235,.791],regent:[.644,.735,.29,.71],
 adriatic:[.65,.638,.289,.713],velour:[.731,1.04,.293,.818],prestige:[.672,.733,.336,.835]
}
function lens(car,mat,side,x,y,width,back){
 const body=car.getObjectByName('Coachwork'),ray=new T.Raycaster()
 const positions=[],indices=[]
 for(let i=0;i<=8;i++){
  const dx=side*(x+width*(i/8-.5))
  ray.set(new V(dx,y,back*4),new V(0,0,-back))
  const z=ray.intersectObject(body,true)[0]?.point.z
  if(z===undefined)return
  const h=(.013+.009*Math.sin(i*Math.PI/8))
  for(const sign of [-1,1])positions.push(dx,y+sign*h,z+back*.021)
  const a=2*i
  if(i)indices.push(a-2,a-1,a,a,a-1,a+1)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setIndex(indices)
 const strip=new T.Mesh(g,mat)
 strip.userData.lamp=back<0?'Headlamp':mat.name==='Reverse'?'ReverseLamp':'StopLamp'
 car.add(strip)
}
function display(car,width,height,position){
 const c=document.createElement('canvas')
 c.width=768;c.height=Math.round(768*height/width)
 const map=new T.CanvasTexture(c)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const screen=new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({map,toneMapped:false}))
 screen.position.fromArray(position);car.add(screen)
 return {ctx:c.getContext('2d'),map}
}
function cluster(car,instruments,title){
 const [x,y,z]=instruments
 const {ctx:c,map}=display(car,.367,.137,instruments)
 const aux=display(car,.225,.132,[0,y-.088,z+.016])
 const gold=['regent','diesel','Kombi'].includes(car.name)
 const color=gold?'#ffca7a':car.name==='adriatic'?'#ff684d':'#67ddff'
 const b=aux.ctx
 b.fillStyle='#0a131a';b.fillRect(0,0,768,460)
 b.textAlign='center';b.fillStyle=color;b.font='bold 38px sans-serif'
 b.fillText('K O S O V Ë',384,95)
 b.fillStyle='white';b.font='bold 76px sans-serif';b.fillText(title,384,234)
 b.fillStyle=color;b.fillRect(48,306,672,3)
 b.font='bold 41px sans-serif';b.fillText('21.5°     •     AUTO     •     21.5°',384,392)
 let last=''
 function dial(x,value,limit,increment,unit){
  c.save();c.translate(x,146);c.textAlign='center'
  c.lineWidth=5;c.strokeStyle='#415063'
  c.beginPath();c.arc(0,0,130,0,2*Math.PI);c.stroke()
  for(let i=0;i<=40;i++){
   const a=2.27+4.88*i/40
   c.save();c.rotate(a);c.fillStyle=i>34?'#ff5a40':color
   c.fillRect(105,-2,i%5?9:19,i%5?3:6);c.restore()
   if(!(i%5)){
    c.font='bold 19px sans-serif';c.fillStyle='#e1edfb'
    c.fillText(+((i*increment/5).toFixed(2)),85*Math.cos(a),85*Math.sin(a)+7)
   }
  }
  c.fillStyle=color;c.font='bold 20px sans-serif';c.fillText(unit,0,89)
  c.rotate(2.27+4.88*Math.min(value/limit,1));c.fillStyle='#ff5633';c.fillRect(-17,-3,134,6)
  c.fillStyle='#dddee1';c.beginPath();c.arc(0,0,11,0,7);c.fill();c.restore()
 }
 return (speed,lights,door,indicator)=>{
  const km=Math.round(Math.abs(speed)*3.6),d=car.cabin.drive
  const gear=speed<-.1?'R':km?'D'+(d?.gear||1):'P',tach=Math.round((d?.rpm||800)/80)*.08
  const altitude=car.flight?.height.toFixed(1)
  const state=km+gear+lights+door+indicator+'/'+tach+'/'+altitude
  if(last===state)return
  last=state;c.fillStyle='#071018';c.fillRect(0,0,768,300)
  const scale=car.spec?.flight?200:car.spec?.limit>45?320:160
  dial(151,km,scale,scale/8,'km/h')
  if(car.flight)dial(617,car.flight.height,56,7,'m AGL')
  else dial(617,tach,scale>160?10:8,scale>160?1.25:1,'×1000')
  c.textAlign='center';c.fillStyle=color;c.font='bold 34px sans-serif';c.fillText(car.flight?.height?'VTOL':gear,384,49)
  c.fillStyle='white';c.font='bold 90px sans-serif';c.fillText(km,384,134)
  c.font='22px sans-serif';c.fillText('km/h',384,165)
  c.fillStyle=door?'#ff8642':'#79ffa1';c.fillText(door?'DOOR':car.flight?altitude+' m AGL':lights?'LIGHTS':'',384,207)
  c.font='bold 43px sans-serif';c.fillStyle='#62ff96'
  if(indicator===-1||indicator===2)c.fillText('◀',315,57)
  if(indicator>0)c.fillText('▶',453,57)
  map.needsUpdate=true
 }
}

export function fitCar(car,title){
 const {eye,instruments}=car.getObjectByName('Cabin').userData
 const wheel=car.getObjectByName('Steering'),doors=['FL','FR','RL','RR'].map(k=>car.getObjectByName('Door_'+k)).filter(Boolean)
 // Local grip centres travel with the actual hinged leaves.
 const handles=doors.map((leaf,i)=>{
  const s=i%2?1:-1,van=car.name==='Kombi'
  const end=i<2?(doors[i+2]?.position.z??(car.name==='adriatic'?.63:.78)):(car.name==='velour'||car.name==='moor'?.94:Math.abs(leaf.position.x)+.06)
  const span=van?1.22:end-leaf.position.z
  const grip=new V(s*(van?.041:.06),van?.44:wheel.position.y+.049-leaf.position.y,van?1.03:span-.142)
  if(!van){
   const bar=new T.Mesh(new T.CapsuleGeometry(.016,.123,4,10),new T.MeshStandardMaterial({color:0x777a7c,metalness:.75,roughness:.27}))
   bar.name='Exterior handle';bar.rotation.x=Math.PI/2;bar.position.copy(grip)
   leaf.add(bar)
  }
  return {grip,inside:new V(-s*.134,grip.y-.042,span*.58)}
 })
 const draw=cluster(car,instruments,title)
 const glass=[],optics=[]
 car.updateMatrixWorld(true)
 car.traverse(o=>{
  if(o.material?.name==='Laminated'){
   o.castShadow=false;o.material.depthWrite=false;o.material.transparent=true;o.material.side=T.DoubleSide
   glass.push(o)
  }
  if(o.material?.name==='Optics')optics.push(o.material)
 })
 const front=new T.MeshBasicMaterial({color:0xfff8df,toneMapped:false,side:T.DoubleSide})
 const tail=front.clone(),reverse=front.clone()
 reverse.name='Reverse'
 const [x,y,width,h]=lamps[car.name]||[.715,.785,.263,.8]
 const custom=car.getObjectByName('Cabin').userData.atelier
 if(custom){
  car.traverse(o=>{
   const lamp={Daylight:front,Stop:tail,Backup:reverse}[o.material?.name]
   if(lamp)o.material=lamp
  })
 }else if(car.name!=='Kombi'){
  for(const s of [-1,1]){
   lens(car,front,s,x,y,width,-1)
   lens(car,tail,s,x,h,width,1)
   lens(car,reverse,s,x-width*.27,h-.059,width*.4,1)
  }
 }else{
  car.traverse(o=>{
   if(o.material?.name==='VanLamp')o.material=front
   if(o.material?.name==='VanTail')o.material=tail
   if(o.material?.name==='VanReverse')o.material=reverse
  })
 }
 const indicators=[-1,1].map(s=>{
  const mat=new T.MeshBasicMaterial({color:0xff990c,toneMapped:false})
  mat.userData.blinker=s
  const ray=new T.Raycaster()
  if(!car.spec?.flight)for(const end of [-1,1]){
   const y0=end===1?h+.048:y+.044,x0=(x+width*.235)*s
   ray.set(new V(x0,y0,4*end),new V(0,0,-end))
   const hit=ray.intersectObject(car,true).find(v=>v.object.material?.isMeshStandardMaterial)
   if(!hit)continue
   const bar=new T.Mesh(new T.BoxGeometry(.127,.036,.024),mat)
   bar.position.copy(hit.point);bar.position.z+=end*.022
   bar.rotation.y=s*end*.29;bar.name='Indicator'
   car.add(bar)
  }
  const door=doors[s<0?0:1]
  const wing=car.getObjectByName('Cabin').userData.wing
  const repeater=new T.Mesh(new T.BoxGeometry(.115,.011,.015),mat)
  repeater.position.copy(car.name==='Kombi'?new V(s,1.32,-1.884):new V(s*wing[0],wing[1],wing[2]-.102)).sub(door.position)
  door.add(repeater)
  return mat
 })
 const state=car.cabin={glass,damage:0,shake:0,signal:0,blink:0,phase:0,pulls:new Map(),handles,wheel,
  indicate(value){
   if(value===state.signal)return
   state.signal=value;state.phase=0;state.turned=false
  },eye:new V(...eye),doors,lights:false,open:false,pulse:0,braking:false,speed:0,steer:0,
  toggleDoor(){state.pulse=0;state.open=!state.open},
  board(seat){state.pulse=.73;state.door=seat%doors.length;state.open=false},
  update(dt,inside){
   state.shake*=Math.exp(-dt*7)
   state.pulse=Math.max(0,state.pulse-dt)
   if(Math.abs(state.speed)>1.5){state.open=false;state.pulse=0}
   doors.forEach((obj,i)=>{
    const open=state.open||(state.pulse>0&&i===state.door)
    const pull=state.pulls.get(i)
    obj.rotation.y=pull==null?damp(obj.rotation.y,open?(i%2?1:-1)*1.15:0,7,dt):(i%2?1:-1)*1.15*pull
   })
   wheel.rotation.z=state.steer*1.22
   state.blink=state.signal&&state.phase<.37?state.signal:0
   state.phase=(state.phase+dt)%.74
   indicators[0].visible=state.blink===-1||state.blink===2
   indicators[1].visible=state.blink>0
   for(const o of glass)o.visible=!inside&&!o.broken
   for(const mat of optics)mat.emissiveIntensity=state.lights?4:.08
   front.visible=state.lights||custom||car.name==='Kombi'
   front.color.setHex(state.lights?0xfffce1:custom?0xa4c7db:0x978777)
   tail.color.setHex(state.braking?0xff371e:state.lights?0xe50804:0x630905)
   reverse.visible=state.speed<-.3
   draw(state.speed,state.lights,state.open||state.pulse>0||state.pulls.size>0,state.blink)
  },x,y}
 state.update(0,false)
}

// Pool the two beams across the fleet so switching cars never changes the shader.
export function beams(scene){
 const pair=[-1,1].map(()=>{
  const light=new T.SpotLight(0xffedd1,0,88,.54,.85,.9)
  scene.add(light,light.target)
  return light
 })
 return car=>pair.forEach((light,i)=>{
  light.intensity=car?150:0
  if(!car)return
  const s=i?1:-1,{x,y}=car.cabin
  car.localToWorld(light.position.set(s*x,y,-1.97))
  car.localToWorld(light.target.position.set(s*1.6,-.6,-21))
 })
}

// One wide rear view supplies all three mirrors. Only the occupied car needs it.
export function mirrors(renderer,scene,low,culling,district){
 const target=new T.WebGLRenderTarget(low?480:768,low?96:144)
 const camera=new T.PerspectiveCamera(32,target.width/target.height,.15,300)
 const mat=new T.MeshBasicMaterial({map:target.texture,toneMapped:false,color:0xd5e5ea})
 let current=null,next=0
 function panel(parent,loc,width,height,center,span){
  const geo=new T.PlaneGeometry(width,height),uv=geo.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setX(i,center+(.5-uv.getX(i))*span)
  const m=new T.Mesh(geo,mat)
  m.position.copy(loc);parent.add(m)
  return m
 }
 return (car,time)=>{
  if(current!==car){
   if(current)for(const m of current.cabin.mirrors)m.visible=false
   current=car;next=0
   if(car){
    const c=car.cabin
    if(!c.mirrors){
     const {mirror,wing}=car.getObjectByName('Cabin').userData
     const center=new V(...mirror)
     if(car.name==='Kombi')center.add(new V(0,.23,-1.04))
     c.mirrors=[panel(car,center,.209,.053,.5,.66)]
     for(const s of [-1,1]){
      const d=c.doors[s===-1?0:1]
      const pos=car.name==='Kombi'?new V(s,1.32,-1.758):new V(s*wing[0],wing[1],wing[2])
      c.mirrors.push(panel(d,pos.sub(d.position),.147,.076,.5-s*.322,.326))
     }
    }
    for(const m of c.mirrors)m.visible=true
   }
  }
  if(!current||time<next)return false
  next=time+(low?.16:.085)
  car.localToWorld(camera.position.set(0,car.cabin.eye.y,.45))
  camera.quaternion.copy(car.quaternion)
  camera.rotateY(Math.PI);camera.rotateX(-.065)
  const auto=renderer.shadowMap.autoUpdate
  car.visible=false
  try{
   renderer.shadowMap.autoUpdate=false
   renderer.setRenderTarget(target)
   // Only draw what the glass can show. Shadows keep the main view's map.
   culling?.prepare(camera,false,district(),undefined,true)
   renderer.render(scene,camera)
   return true
  }finally{
   culling?.restore()
   renderer.setRenderTarget(null);renderer.shadowMap.autoUpdate=auto;car.visible=true
  }
 }
}
