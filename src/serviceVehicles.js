import * as T from 'three'
import {mergeGeometries} from '../vendor/utils/BufferGeometryUtils.js'
import {contact} from './detail.js'
import {commercial} from './trafficRoutes.js'

const ink=0x15202a,black=0x0e1319,ivory=0xf6f2df,teal=0x007974,amber=0xffb724,steel=0x87959c
const enamel=new T.MeshStandardMaterial({vertexColors:true,roughness:.33,metalness:.29})
const glass=new T.MeshStandardMaterial({color:0x243e4c,metalness:.37,roughness:.13,transparent:true,opacity:.57,side:T.DoubleSide,depthWrite:false})
glass.name='Laminated'
const V=T.Vector3
// Bevel the sheet metal then combine static parts with their vertex colours.
// Hinges, tires, mirrors, glass, lamps and signs have independent pivots.
function batch(){
 const parts=[]
 function box(color,x,y,z,w,h,d,r=.013,rx=0){
  const g=new T.BoxGeometry(w,h,d,r?4:1,r?4:1,r?4:1)
  const p=g.attributes.position,n=g.attributes.normal,c=new T.Color(color)
  const rgb=new Float32Array(3*p.count)
  const b=Math.min(w*.48,h*.48,d*.48,r),core=new V(w/2-b,h/2-b,d/2-b),min=core.clone().negate()
  const point=new V(),q=new V()
  for(let i=0;i<p.count;i++){
   if(b){
    point.fromBufferAttribute(p,i);q.copy(point).clamp(min,core)
    point.sub(q).normalize();q.addScaledVector(point,b)
    p.setXYZ(i,q.x,q.y,q.z);n.setXYZ(i,point.x,point.y,point.z)
   }
   c.toArray(rgb,3*i)
  }
  g.setAttribute('color',new T.BufferAttribute(rgb,3))
  parts.push(g.rotateX(rx).translate(x,y,z))
 }
 function finish(parent,name){
  const body=new T.Mesh(mergeGeometries(parts),enamel)
  body.castShadow=body.receiveShadow=true;body.name=name;parent.add(body)
  parts.forEach(g=>g.dispose())
 }
 return {box,finish}
}
const signs=new Map()
function sign(parent,text,fg,bg,w,h,x,y,z,yaw=0,lit=false){
 const key=[text,fg,bg,lit,w,h].join('/')
 if(!signs.has(key)){
  const canvas=document.createElement('canvas');canvas.width=768;canvas.height=Math.round(768*h/w)
  const g=canvas.getContext('2d'),H=canvas.height
  g.fillStyle=bg;g.fillRect(0,0,768,H)
  g.fillStyle=fg;g.textAlign='center';g.textBaseline='middle';g.font='900 '+H*.79+'px Arial'
  g.fillText(text,384,H*.54,724)
  if(lit&&H>95){
   g.fillStyle='#10131566'
   for(let i=0;i<H;i+=5)g.fillRect(0,i,768,1)
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  const mat=lit?new T.MeshBasicMaterial({map,toneMapped:false}):new T.MeshStandardMaterial({map,roughness:.44})
  signs.set(key,new T.Mesh(new T.PlaneGeometry(w,h),mat))
 }
 const mesh=signs.get(key).clone()
 mesh.position.set(x,y,z);mesh.rotation.y=yaw;mesh.name='Route lettering';parent.add(mesh)
}
function lens(root,kind,side,x,y,z,w,h){
 const m=new T.MeshBasicMaterial({color:kind==='Indicator'?0xff9d16:0xffefcf,toneMapped:false})
 const light=new T.Mesh(new T.BoxGeometry(w,h,.026),m)
 if(kind==='Indicator'){m.userData.blinker=side;light.name=kind}
 else light.userData.lamp=kind
 light.position.set(x*side,y,z);root.add(light)
}

export function serviceModel(job,source){
 const spec=commercial[job],bus=job==='bus',half=spec.width/2,end=spec.length/2
 const root=new T.Group(),cab=new T.Group(),body=batch(),box=body.box
 const nose=-end,front=bus?-1.82:-1.66,rear=bus?1.94:1.69,paint=bus?teal:0x124477
 const deck=bus?2.78:2.31,waist=bus?1.15:1.24,top=deck-.18
 const start=nose+.12,back=bus?end-.12:-.77
 const driver=new V(-.49,bus?1.82:1.743,nose+.92)
 cab.name='Cabin';root.add(cab)
 const wheel=source.getObjectByName('Steering').clone()
 wheel.position.set(driver.x,driver.y-.32,driver.z-.41)
 root.add(wheel)
 // Recessed front glazing, A pillars and destination fascia.
 const windshield=new T.PlaneGeometry(2*half-.24,top-waist,20,6)
 const pos=windshield.attributes.position
 for(let j=0;j<pos.count;j++){
  const u=pos.getX(j)/(half-.12),v=pos.getY(j)/(top-waist)+.5
  pos.setXYZ(j,pos.getX(j),waist+v*(top-waist),start+.12*v+.092*u*u)
 }
 windshield.computeVertexNormals()
 cab.add(new T.Mesh(windshield,glass))
 box(black,0,.49,0,1.69,.32,spec.length-.24,.09)
 box(paint,0,.81,nose+.32,2*half-.06,.79,.64,.12)
 box(ink,0,1.15,nose+.49,half*2-.17,.16,.79,.08)
 box(black,0,.52,nose+.064,half*2-.09,.28,.19,.065)
 box(steel,0,.368,nose+.08,half*2-.13,.055,.11)
 box(ink,0,.78,nose+.015,1.06,.46,.066,.03)
 for(let i=0;i<6;i++)box(steel,0,.61+i*.063,nose-.021,1,.014,.018,0)
 box(amber,0,1.04,nose+.006,2*half-.29,.046,.028)
 box(ivory,0,deck,(start+back)/2,2*half-.025,.17,back-start+.12,.08)
 box(ink,0,top+.05,start+.15,2*half-.18,.285,.22,.07)
 if(bus){
  box(steel,0,2.927,.68,1.54,.17,2.5,.077)
  for(let i=0;i<10;i++)box(ink,0,3.018,.26+i*.12,1.16,.01,.055,0)
  box(teal,0,1.39,end-.135,half*2-.02,2.04,.245,.096)
  box(black,0,2.11,end-.048,2.03,1.13,.11,.05)
  box(0x29404b,0,2.06,end+.006,1.86,.79,.033)
  for(let i=0;i<9;i++)box(ink,0,.82+i*.051,end-.006,1.21,.026,.04,0)
  sign(root,'07    QENDËR','#ffbc41','#0a110f',1.7,.223,0,top+.05,start+.032,Math.PI,true)
  sign(root,'07','#ffbc41','#0a110f',.35,.175,.68,2.33,end+.03,0,true)
 }else{
  // Ribbed delivery box with reinforced corners, split doors and latches.
  const span=end+.67,center=end-span/2
  box(ivory,0,1.91,center,2*half,2.04,span,.075)
  box(ink,0,1.4,-.768,1.98,1.73,.1)
  box(paint,0,2.413,-1.12,1.84,.28,.82,.094,-.24)
  for(const side of [-1,1]){
   box(steel,side*(half-.027),1.913,end-.025,.055,2.02,.066)
   box(ink,side*.019,1.91,end,.024,1.99,.022,0)
   box(steel,side*.41,1.925,end+.058,.034,1.89,.034)
   box(black,side*.33,1.39,end+.081,.21,.052,.036)
   for(let i=0;i<3;i++)box(steel,side*(half-.123),1.21+i*.68,end+.024,.225,.079,.045)
   for(let i=0;i<4;i++)box(i%2?ivory:0xea381c,side*(.14+i*.22),.6,end,.21,.11,.046)
   box(amber,side*half,1.36,center,.019,.175,span-.08,0)
   box(paint,side*half,1.21,center,.018,.112,span-.08,0)
   sign(root,'POSTA','#103b68','#f9f6e5',2.77,.71,side*(half+.012),2.2,center,side*Math.PI/2)
   sign(root,'E X P R E S S','#d26d0c','#f9f6e5',1.81,.236,side*(half+.013),1.71,center,side*Math.PI/2)
  }
  box(ink,0,.61,end-.072,half*2,.216,.17,.03)
 }
 box(black,0,.67,driver.z,1.94,.12,1.56)
 // Continuous shoulder rail and separate lower panels around the wheels.
 for(const s of [-1,1]){
  const x=s*(half-.071)
  const boarding=bus&&s>0
  const sill=boarding?start+.21+(back-start-.21)/6:start
  box(black,s*.55,.326,0,.13,.15,spec.length-.24)
  box(paint,x,1.041,(sill+back)/2,.139,.274,back-sill,.033)
  if(boarding){
   const mid=(start+.21+sill)/2
   for(let i=0;i<2;i++){
    box(black,half-.14-i*.26,.36+.2*i,mid,.28,.08,1)
    box(amber,half-.014-i*.26,.394+.2*i,mid,.04,.026,.97)
   }
   box(amber,half-.24,1.4,sill-.04,.032,2,.032)
   box(ink,x,1.484,sill,.13,2.23,.051)
  }
  for(const [a,b] of [[sill,front-.5],[front+.5,rear-.5],[rear+.5,end-.12]]){
   if(b-a<.02)continue
   box(bus?paint:ink,x,.628,(a+b)/2,.135,.585,b-a,.028)
   box(steel,x+s*.074,.395,(a+b)/2,.013,.043,b-a,0)
  }
  box(ink,x,(waist+top)/2,start+.16,.126,top-waist+.13,.108,.04,.097)
  box(ink,s*(half+.094),2.02,nose+.32,.27,.053,.066)
  box(black,s*(half+.218),1.826,nose+.32,.112,.397,.195,.053)
  box(steel,s*(half+.218),1.826,nose+.419,.096,.338,.022)
  box(black,s*.78,.791,nose+.017,.489,.319,.093,.046)
  lens(root,'Headlamp',s,.778,.833,nose-.043,.341,.089)
  lens(root,'StopLamp',s,.91,bus?1.066:.799,end+.028,.14,bus?.355:.117)
  for(const z of [nose-.04,end+.031])lens(root,'Indicator',s,.939,bus&&z>0?.795:.675,z,.112,.056)
  const door=new T.Group()
  door.name=s<0?'Door_FL':'Door_FR';root.add(door)
  const panels=bus?6:1,spacing=(back-start-.21)/panels
  for(let i=0;i<panels;i++){
   const z=start+.21+spacing*(i+.5)
   const gate=bus&&s>0&&i===0
   if(gate)continue
   const window=new T.Mesh(new T.BoxGeometry(.028,top-waist-.058,spacing-.072),glass)
   window.position.set(s*(half-.055),(waist+top)/2,z)
   door.add(window)
   box(black,x,(waist+top)/2,z+spacing*.5,.12,top-waist+.15,.082)
   box(ink,x,top-.21,z,.116,.046,spacing,0)
   if(bus&&i){
    box(ink,s*.67,.893,z,.47,.2,.477,.08)
    box(0x164956,s*.67,1.266,z+.194,.47,.716,.125,.058)
    if(i%2===0)box(amber,s*.37,1.671,z,.031,2.069,.031)
   }
  }
  if(bus){
   const trim=boarding?sill:-2.31
   box(amber,s*half,1.048,(trim+3.27)/2,.021,.049,3.27-trim)
   box(ivory,s*half,.985,(trim+3.27)/2,.021,.04,3.27-trim)
   sign(root,'URA   /   07','#f6eedd','#007974',1.48,.317,s*(half+.012),.719,.15,s*Math.PI/2)
   const leaf=new T.Group(),panel=batch()
   leaf.name='Boarding leaf';leaf.position.set(half+.027,0,start+.21+spacing/2+s*spacing*.25)
   leaf.userData.slide=s
   panel.box(black,0,1.48,0,.057,2.22,spacing*.49)
   panel.box(0x294754,.034,1.747,0,.026,1.49,spacing*.41)
   panel.box(amber,.037,.515,0,.027,.054,spacing*.41)
   panel.finish(leaf,'Door panel');root.add(leaf)
  }
  for(const [axle,z] of [['F',front],['R',rear]]){
   const tire=source.getObjectByName('Wheel_'+axle+(s<0?'L':'R')).clone()
   const radius=bus?.438:.407
   tire.scale.multiplyScalar(radius/tire.userData.radius);tire.userData.radius=radius
   tire.position.set(s*(half-.114),radius,z);root.add(tire)
   const shade=contact(root,.99,1.18,.91)
   shade.position.set(tire.position.x,.018,z)
   box(black,s*(half-.171),.439,z+.516,.273,.427,.04)
  }
 }
 body.finish(root,'Coachwork')
 contact(root,3.9,spec.length*1.37,.9)
 return {model:root,eye:driver}
}

export function serviceDetails(root,v){
 if(v.job==='taxi'){
  const roof=1.557
  const top=batch()
  top.box(ink,0,roof,0,.54,.066,.229,.027)
  top.box(amber,0,roof+.084,0,.498,.141,.178,.046)
  top.finish(root,'Taxi beacon')
  for(const s of [-1,1]){
   sign(root,'TAXI','#161c23','#ffc334',.42,.107,0,roof+.083,.094*s,s===1?0:Math.PI,true)
  }
 }
 if(v.spec.height){
  sign(root,'01  '+(420+v.slot)+'  '+(v.job==='bus'?'UR':'PE'),'#16243e','#eceee9',.511,.118,0,v.job==='bus'?.511:.813,v.spec.length/2+.038)
 }
}
