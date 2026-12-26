import * as T from 'three'
import {mergeGeometries} from '../vendor/utils/BufferGeometryUtils.js'
import {arms} from './characters/grasp.js'

const V=T.Vector3,up=new V(0,1,0)
const {lerp,smoothstep:ramp}=T.MathUtils
const {sin,cos,PI}=Math
const steel=new T.MeshStandardMaterial({color:0x2e3238,metalness:.78,roughness:.34})
const brass=new T.MeshStandardMaterial({color:0xb58a44,metalness:.73,roughness:.32})
const knit=new T.MeshStandardMaterial({color:0x232628,roughness:.85})
// Tile a fine weave on close-up fabric. Use deterministic grain so the
// gloves retain their texture across camera cuts and frame captures.
const texels=new Uint8Array(128*128*4)
for(let i=0;i<128*128;i++){
 const value=172+((Math.imul(i+19,i*3271+233)>>10)&63)+((i+(i>>7))%2)*18
 texels.set([value,value,value,255],i*4)
}
const grain=new T.DataTexture(texels,128,128)
grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.repeat.set(3,2)
grain.generateMipmaps=true;grain.magFilter=T.LinearFilter;grain.minFilter=T.LinearMipmapLinearFilter;grain.needsUpdate=true
const hide=new T.MeshStandardMaterial({color:0x553c2b,roughness:.67,map:grain,bumpMap:grain,bumpScale:.00016})
const thread=new T.MeshStandardMaterial({color:0xa7885b,roughness:.84})
const cloth=new T.MeshStandardMaterial({color:0x3e4949,roughness:.9,map:grain,bumpMap:grain,bumpScale:.00028})
const ball=new T.SphereGeometry(1,16,10)
function part(parent,geometry,material,x=0,y=0,z=0){
 const mesh=new T.Mesh(geometry,material)
 mesh.position.set(x,y,z);parent.add(mesh)
 return mesh
}
function group(parent,x=0,y=0,z=0){
 const g=new T.Group()
 parent.add(g);g.position.set(x,y,z)
 return g
}

// A close-up glove has a separate index, a thumb pad, and a flexible bank
// of three fingers. Merge the seams and leather pads once for both hands.
function glove(){
 const root=new T.Group(),pieces=new Map()
 function add(parent,material,geometry){
  const id=parent.uuid+material.uuid
  if(!pieces.has(id))pieces.set(id,{parent,material,list:[]})
  pieces.get(id).list.push(geometry)
 }
 function pad(p,m,x,y,z,w,h,d){
  add(p,m,ball.clone().scale(w,h,d).translate(x,y,z))
 }
 function tube(p,m,r,...points){
  const curve=new T.CatmullRomCurve3(points.map(a=>new V(...a)))
  add(p,m,new T.TubeGeometry(curve,points.length*4,r,9))
 }
 const fingers=group(root,.033,0,-.018),index=group(root,.032,.03,-.016)
 fingers.name='Fingers';index.name='Index'
 pad(root,hide,.028,-.009,.012,.021,.05,.05)
 pad(root,knit,.028,-.024,.048,.028,.034,.034)
 pad(root,hide,.034,-.022,.03,.023,.042,.035)
 for(let i=0;i<4;i++){
  const y=.03-i*.019,r=.0108-i*.00043,z=i*.004
  const g=i?fingers:index,h=i?y:0
  pad(root,knit,.043,y,-.012+z,.012,.012,.016)
  tube(g,hide,r,[.006,h,z+.005],[.002,h,z-.012],[-.015,h,z-.024],[-.044,h,z-.026],[-.058,h,z-.017])
  pad(g,knit,-.058,h,z-.015,.011,r,.013)
  tube(root,thread,.00072,[.051,y-.005,-.008+z],[.05,y-.006,.01],[.049,y-.012,.027])
 }
 pad(root,hide,.013,-.008,.043,.024,.032,.021)
 tube(root,hide,.012,[.023,-.013,.044],[.009,.006,.047],[-.012,.019,.036],[-.021,.026,.003])
 tube(root,knit,.0011,[.026,-.02,.06],[.019,-.004,.063],[.003,.016,.052],[-.019,.028,.033])
 tube(root,thread,.00056,[.022,-.018,.062],[.014,-.002,.064],[.002,.014,.054],[-.016,.028,.034])
 pad(root,knit,-.021,.026,.005,.012,.012,.014)
 for(let j=0;j<4;j++)pad(root,knit,.028,-.018+j*.006,.058,.0016,.0016,.0016)
 tube(root,knit,.0013,[.036,-.032,.063],[.049,-.016,.046],[.051,.011,.023])
 for(const {parent,material,list} of pieces.values()){
  part(parent,mergeGeometries(list),material)
  for(const g of list)g.dispose()
 }
 return root
}
const template=glove()
function forearm(stage,s){
 const hand=template.clone(),sleeve=group(stage)
 stage.add(hand);hand.scale.x=s
 hand.name=s<0?'Support glove':'Dominant glove'
 const index=hand.getObjectByName('Index'),fingers=hand.getObjectByName('Fingers')
 const shape=[[.042,0],[.043,.04],[.038,.05],[.046,.061],[.05,.082],[.049,.089],[.054,.099],[.048,.123],[.061,.18],[.059,.212],[.065,.219],[.069,.39]]
 part(sleeve,new T.LatheGeometry(shape.map(v=>new T.Vector2(...v)),24),cloth)
 part(sleeve,new T.CylinderGeometry(.044,.04,.052,30),knit,0,.021)
 part(sleeve,new T.CylinderGeometry(.045,.044,.024,30),hide,0,.026)
 const stitches=Array.from({length:28},(_,i)=>new T.BoxGeometry(.006,.001,.0014).translate(0,.019,.0445).rotateY(2*PI*i/28))
 part(sleeve,mergeGeometries(stitches),thread)
 for(const g of stitches)g.dispose()
 for(const y of [.006,.042,.049]){
  const seam=part(sleeve,new T.TorusGeometry(.043,.00125,6,30),y===.042?thread:hide,0,y)
  seam.rotation.x=PI/2
 }
 return (frame,target,m)=>{
  hand.position.copy(target.position).applyQuaternion(frame.quaternion).add(frame.position)
  hand.quaternion.copy(frame.quaternion).multiply(target.rotation)
  fingers.rotation.y=-target.open*.99
  index.rotation.y=s>0?-.65+.58*m.kick:-.15-target.open*.81
  const wrist=new V(s*.029,-.031,.057).applyQuaternion(hand.quaternion).add(hand.position)
  const direction=target.elbow.clone().sub(wrist)
  sleeve.position.copy(wrist)
  sleeve.scale.y=direction.length()/.39
  sleeve.quaternion.setFromUnitVectors(up,direction.normalize())
 }
}

function mechanism(model,long){
 const frame=new T.Group(),action=group(frame),rounds=[]
 frame.name=long?'Walnut in hand':'Sidearm in hand'
 model.rotation.y=(long?1:-1)*PI/2
 frame.add(model)
 if(long){
  // The original walnut GLB has separate primitives for the stock, tubes
  // and fore-end. Pivot the latter two around the join, preserving the asset.
  action.name='Walnut hinge'
  action.position.set(0,.123,.146)
  const moving=[]
  model.traverse(o=>{
   if(!o.isMesh)return
   if(!o.geometry.boundingBox)o.geometry.computeBoundingBox()
   const box=o.geometry.boundingBox
   // Keep the decorative pins on the receiver when the tubes rotate.
   if(box.max.x>.02&&box.min.x>-.2)moving.push(o)
  })
  for(const o of moving)action.attach(o)
  const red=new T.MeshStandardMaterial({color:0x8d2920,roughness:.5})
  for(const s of [-1,1]){
   const round=group(action,s*.013,.019,0)
   round.rotation.x=PI/2;rounds.push(round)
   part(round,new T.CylinderGeometry(.009,.009,.049,16),red,0,-.024)
   part(round,new T.CylinderGeometry(.01,.01,.008,16),brass,0,-.003)
   const ring=part(action,new T.TorusGeometry(.0106,.002,6,24),steel,s*.013,.019,.001)
   ring.name='Breech'
  }
 }else{
  action.name='Sidearm magazine'
  part(action,new T.BoxGeometry(.019,.092,.032),steel)
  part(action,new T.BoxGeometry(.025,.009,.04),knit,0,-.044)
  for(let j=0;j<3;j++)part(action,new T.BoxGeometry(.020,.003,.012),brass,0,.032-j*.017,.003)
 }
 const flash=group(frame,0,long?.142:.101,long?-.602:-.124)
 const glow=new T.MeshBasicMaterial({color:0xffb243,toneMapped:false})
 for(let i=0;i<7;i++){
  const fire=part(flash,new T.ConeGeometry(.017,.11,6),glow,0,0,-.034)
  fire.rotation.set(-1.58+cos(i*5)*.7,0,sin(i*5)*.7)
 }
 part(flash,ball,new T.MeshBasicMaterial({color:0xfffee8}),0,0,-.04).scale.set(.022,.022,.079)
 flash.add(new T.PointLight(0xffab49,1.6,1.4))
 return {frame,action,flash,rounds}
}

const rotation=(x,y,z)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z,'YXZ'))
function targets(rig,m,first,grip=-.071){
 const {long,c,load,assist,slide,handling}=m
 const {action}=rig
 const right=new V(0,long?.095:.044,long?.193:.068)
 const left=new V(0,long?.103:.021,long?grip:.036)
 let tilt=long?1.26:.36,open=0
 if(long){
  const fold=ramp(load,.09,.31)*(1-ramp(load,.73,.92))
  action.rotation.x=-.65*fold
  left.sub(action.position).applyQuaternion(action.quaternion).add(action.position)
  const release=ramp(load,.24,.39)*(1-ramp(load,.61,.79))
  const fetch=sin(PI*ramp(load,.31,.61))
  const press=ramp(load,.45,.61)
  const feed=ramp(load,.384,.515)
  const point=new V(-.043-.084*fetch,.144-.118*fetch,.229-.063*press)
  const seated=new V(-.016,.019,.071-.066*press)
  const contact=seated.clone().applyQuaternion(action.quaternion).add(action.position)
  point.lerp(contact,feed)
  for(const [i,round] of rig.rounds.entries()){
   round.visible=load>.38&&load<.76&&i<(m.count??2)
   round.position.copy(point).sub(action.position).applyQuaternion(action.quaternion.clone().invert())
   round.position.x+=.016+(i?1:-1)*.013
  }
  left.lerp(point,release)
  tilt=lerp(tilt,.4,release)-.62*fold
  open=.62*release
 }else{
  const take=ramp(load,.025,.23)*(1-ramp(load,.71,.92))
  const drop=ramp(load,.22,.41)*(1-ramp(load,.49,.71))
  action.position.set(-.084*drop,.043-.145*drop,.066+.045*drop)
  left.x-=.019
  left.lerp(action.position.clone().add(new V(-.003,-.029,.004)),take)
  tilt+=.34*take;open=.33*take
 }
 left.x-=.018*slide*(1-ramp(load,.15,.29))
 if(first)left.add(new V(-.18,-.34,.09).multiplyScalar(1-assist))
 return [-1,1].map(s=>{
  const k=s<0?'l':'r',x=c[k+'radiusx'],y=c[k+'radiusy'],z=c[k+'radiusz']
  const elbow=first?new V(s*(.221+.29*Math.abs(x)),-.45+.28*y,.014-.24*z):
   new V(-s*(.21+.42*Math.abs(x)),-.206+.42*y,.018+.66*z)
  return {position:s<0?left:right,rotation:s<0?rotation(-.06,.08,tilt):rotation(.05,0,-.075),elbow,open:s<0?open:0}
 })
}

export function firstPerson(stage,models){
 const views=models.map((o,i)=>mechanism(o.clone(),!!i))
 const hands=[forearm(stage,-1),forearm(stage,1)]
 for(const {frame} of views)stage.add(frame)
 return (m,t,speed,flash)=>{
  const rig=views[m.id-1],{frame}=rig
  for(const v of views)v.frame.visible=v===rig
  const {up:u,zoom:z,long,raise,roll,kick,settle,recoil,c}=m
  const bob=Math.min(1,speed/4)*(1-z)*u
  const down=1-u,steady=(1-z)*u
  frame.position.set((long?.169:.117)*(1-z)+.008*bob*sin(t*9)+.013*c.twist*steady+.18*m.sweep-.047*raise,
   (long?-.258:-.195)+z*(long?.092:.073)+.005*bob*cos(t*18)+settle*.26-.345*down+(long?.058:.115)*raise+.009*kick,
   (long?-.61:-.349)+kick*.043+z*.027+.061*down-.114*m.reach-(long?.034:.087)*raise)
  frame.rotation.set(recoil-.78*down+.135*raise,(1-z)*(long?.115:.092)+.31*raise-.16*down,roll-.29*down+.07*c.bank*steady,'YXZ')
  rig.flash.visible=flash
  targets(rig,m,true).forEach((target,i)=>hands[i](frame,target,m))
 }
}

// Visuals live outside the skinned mesh so changing clothes can replace
// the armature without cloning or disposing the shared weapon geometry.
export function bodyWeapon(actor,models){
 const anchor=group(actor.root),views=models.map((o,i)=>mechanism(o.clone(),!!i))
 for(const v of views){
  // The glowing cone is enough outdoors. Adding a light to the world for each
  // shot would rebuild every lit material on the first pull of the trigger.
  v.flash.remove(...v.flash.children.filter(o=>o.isLight))
  anchor.add(v.frame)
 }
 anchor.name='Held equipment'
 let solve,look,limits
 return (m,flash)=>{
  anchor.visible=!!m
  if(!m)return
  if(actor.look!==look){
   look=actor.look;solve=arms(actor.figure)
   limits=['l','r'].map(k=>{
    const chain=['upperarm','lowerarm','hand','middle_01'].map(n=>actor.figure.getObjectByName(n+'_'+k))
    const [a,b,c,d]=chain.map(o=>o.getWorldPosition(new V()))
    return {joint:chain[0],span:a.distanceTo(b)+b.distanceTo(c)+c.distanceTo(d)-.016}
   })
  }
  const {long,up:u,zoom:z,pitch,raise,roll,carry,assist,recoil,kick,settle}=m
  const rig=views[m.id-1],{frame}=rig
  for(const v of views)v.frame.visible=v===rig
  rig.flash.visible=flash
  const h=look.model==='ape'?1.51:actor.eyeHeight-.19
  const scale=h/1.51
  const drop=1-u
  anchor.position.set(0,h,0)
  anchor.rotation.set(-pitch*u,PI,0,'YXZ')
  frame.position.set(.134+.15*drop+.23*m.sweep-.053*z-.06*raise,
   -.104+.143*z-.389*drop-.087*raise+settle,
   -(long?.584:.51)*scale-.037*z+.34*drop-.29*m.reach+.05*kick+.08*raise)
  frame.rotation.set(-1.04*drop-.142*(1-z)+recoil+.08*raise+(long?.075*z:0),-.13*drop+.24*raise+(long?.05*z:0),roll-.19*drop,'YXZ')
  // Slide along the wooden fore-end for shorter arms. At steep camera
  // pitches project the whole prop into the shared reach of both arms.
  if(long){
   // Rotate the long prop about the shoulder pocket so raising it doesn't
   // lift the butt through the character's neck.
   const shoulder=actor.root.worldToLocal(limits[1].joint.getWorldPosition(new V()))
   shoulder.x*=.84
   shoulder.y+=.013+.01*z
   shoulder.z+=.078-.029*kick
   const pocket=shoulder.sub(anchor.position).applyQuaternion(anchor.quaternion.clone().invert())
   const butt=new V(0,.068,.576).applyQuaternion(frame.quaternion)
   frame.position.lerp(pocket.sub(butt),u*(1-.54*raise))
  }
  const grip=T.MathUtils.clamp(.828-limits[0].span,-.067,.104)
  const contacts=targets(rig,m,false,grip)
  const toRoot=v=>v.applyQuaternion(frame.quaternion).add(frame.position).applyQuaternion(anchor.quaternion).add(anchor.position)
  const origin=new V(0,h-.25,0)
  const grips=contacts.map(({position,rotation,elbow},i)=>{
   const s=i?1:-1
   const q=anchor.quaternion.clone().multiply(frame.quaternion).multiply(rotation)
   const rim=toRoot(position.clone().add(new V(s*.019,-.005,-.016).applyQuaternion(rotation)))
   const wrist=rim.clone().add(new V(s*.017,-.024,.091).applyQuaternion(q))
   elbow.multiplyScalar(scale).add(origin)
   const weight=i?carry:assist
   const shoulder=actor.root.worldToLocal(limits[i].joint.getWorldPosition(new V()))
   return {rim,wrist,elbow,tangent:up.clone().applyQuaternion(q),weight,shoulder}
  })
  const shift=new V(),delta=new V()
  for(let pass=0;pass<2;pass++)for(const [i,g] of grips.entries()){
   delta.copy(g.rim).add(shift).sub(g.shoulder)
   const excess=delta.length()-limits[i].span
   if(excess>0)shift.addScaledVector(delta.normalize(),-excess*g.weight)
  }
  for(const [i,g] of grips.entries()){
   g.rim.add(shift);g.wrist.add(shift)
   solve[i].reach(actor.root,g,g.weight)
  }
  frame.position.add(shift.applyQuaternion(anchor.quaternion.clone().invert()))
  return grips
 }
}
