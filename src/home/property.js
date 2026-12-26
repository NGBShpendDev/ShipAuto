import * as T from 'three'
import {bays} from './parking.js'
import {colors} from './career.js'

// The extension sits on the two sides of the existing workshop. Keep the
// centre lane free for the story's garage return and campaign vehicles.
export function property(scene){
 const root=new T.Group()
 root.name='Family property'
 scene.add(root)
 const parts=new Map(),cube=new T.BoxGeometry(),bulb=new T.SphereGeometry(.5,10,8)
 const paint=color=>new T.MeshStandardMaterial({color})
 const brass=paint(0xe9aa40),wood=paint(0x694932),iron=paint(0x25313a),stone=paint(0x59595a),ivory=paint(0xe6dec2)
 const trim=new T.MeshStandardMaterial({color:0xe4a43f,metalness:.65,roughness:.28})
 const light=new T.MeshBasicMaterial({toneMapped:false}),warm=new T.MeshBasicMaterial({color:0xffefbe,toneMapped:false})
 
 let gate=1
 function put(mat,x,y,z,w,h,d,shape=cube,rz=0){
  const k=gate+'-'+mat.id+'-'+shape.id
  if(!parts.has(k))parts.set(k,{gate,mat,shape,list:[]})
  const obj=new T.Object3D()
  obj.position.set(x,y,z);obj.scale.set(w,h,d);obj.rotation.z=rz;obj.updateMatrix()
  parts.get(k).list.push(obj.matrix)
 }
 for(const [i,{x,z}] of bays.entries()){
  gate=i+1
  const dir=Math.sign(z),width=i<3?2.98:2.57
  put(stone,x,-.052,z,width,.13,5.94)
  for(const side of [-1,1]){
   put(ivory,x+side*(width/2-.095),.018,z,.045,.007,5.65)
   put(brass,x+side*.76,.065,z+dir*2.61,.61,.1,.14)
  }
  // Brass tally on the apron of each space.
  for(let j=0;j<=i;j++)put(light,x+(j-i/2)*.14,.021,z-dir*2.65,.072,.013,.31)
 }
 gate=1
 for(const s of [-1,1]){
  put(iron,-4+s*1.19,1.91,-5.84,.21,.55,.14)
  put(brass,-4+s*1.19,1.91,-5.75,.12,.38,.065)
  for(let k=0;k<4;k++)put(iron,-10.89,1.1+k*.31,s*2.79,.055,.14,.31)
 }
 gate=2
 for(const s of [-1,1]){
  for(let i=1;i<=3;i++){
   const x=-4+s*i*1.53
   put(iron,x,2.08,-4.29,.24,.48,.19)
   put(light,x,2.09,-4.19,.17,.34,.13)
   for(const y of [1.91,2.27])put(brass,x,y,-4.18,.24,.045,.22)
  }
 }
 const porch=new T.PointLight(0xffbe68,0,8)
 porch.position.set(-4,2.42,-3.88);root.add(porch)
 const workshop=new T.PointLight(0xffdeaf,0,7)
 workshop.position.set(-13.4,2.5,0);root.add(workshop)
 gate=3
 for(const s of [-1,1]){
  put(iron,-13.85,2.83,1.66*s,4.5,.13,.27)
  put(warm,-13.85,2.75,1.66*s,4.32,.055,.16)
  put(light,-10.85,1.44,s*2.79,.08,2.4,.09)
 }
 put(iron,-16.48,1.9,0,.12,1.46,3.9)
 for(let i=-7;i<=7;i++){
  const z=i*.236
  put(ivory,-16.385,2.11,z,.065,.63-(i+7)*.023,.047)
  put(brass,-16.36,1.82+(i+7)*.011,z,.09,.23,.085)
 }
 gate=4
 // A framed set of local studio prints on the back wall, above the shelf.
 put(wood,-4,1.13,-13.41,5.6,.11,.33)
 const loader=new T.TextureLoader()
 for(const [i,id] of ['adriatic','diesel','prestige'].entries()){
  const x=-4+(i-1)*1.82
  put(wood,x,1.97,-13.52,1.68,1.04,.1)
  put(brass,x,1.97,-13.46,1.56,.93,.03)
  const map=loader.load('assets/garage/'+id+'.jpg')
  map.colorSpace=T.SRGBColorSpace
  const photo=new T.Mesh(new T.PlaneGeometry(1.5,.845),new T.MeshBasicMaterial({map}))
  photo.position.set(x,1.97,-13.438);photo.userData.gate=4;root.add(photo)
 }
 gate=5
 // Cantilever shade, supported along the existing stone boundary.
 for(const x of [-18.24,-14,-9.76]){
  put(iron,x,1.54,-15.82,.2,3.1,.23)
  put(wood,x,3.08,-12.58,.17,.23,6.66)
 }
 for(let i=0;i<26;i++)put(wood,-14,3.24,-15.81+i*.26,9.22,.11,.21)
 put(iron,-14,3.04,-9.31,9.3,.23,.16)
 put(light,-14,3.04,-9.214,9.1,.055,.04)
 gate=6
 for(let i=0;i<38;i++){
  const x=-8.88+i*.264,y=5.22-.52*Math.abs(Math.sin(i*Math.PI/18.5))
  put(iron,x,y,-3.98,.276,.026,.026,cube,-.088*Math.cos(i*Math.PI/18.5)*Math.sign(Math.sin(i*Math.PI/18.5)))
  put(light,x,y-.078,-3.98,.088,.129,.088,bulb)
 }
 for(let i=0;i<32;i++){
  const z=-7.02+i*.452,y=4.7-1.25*Math.sin(i*Math.PI/31)
  put(iron,5.35,y,z,.022,.022,.47)
  put(light,5.35,y-.11,z,.11,.16,.11,bulb)
 }
 for(const z of [-7.02,6.99])put(wood,5.35,2.35,z,.14,4.7,.14)
 gate=7
 for(const s of [-1,1])put(trim,-10.84,1.41,s*2.95,.09,2.63,.13)
 for(const y of [2.76,3.53])put(trim,-10.78,y,0,.09,.08,4.44)
 gate=8
 put(iron,-4,1.245,-13.22,.45,.12,.29)
 put(trim,-4,1.455,-13.22,.11,.32,.11)
 put(trim,-4,1.77,-13.22,1,1,1,new T.CylinderGeometry(.28,.084,.39,24))
 for(const s of [-1,1])put(trim,-4+s*.26,1.77,-13.22,.82,1,1,new T.TorusGeometry(.152,.023,8,20))
 for(const {gate,mat,shape,list} of parts.values()){
  const group=new T.InstancedMesh(shape,mat,list.length)
  list.forEach((matrix,i)=>group.setMatrixAt(i,matrix))
  group.castShadow=group.receiveShadow=!mat.isMeshBasicMaterial
  group.userData.gate=gate
  root.add(group)
 }
 return function apply(rank,color){
  const stage=rank.level>=20?8:rank.level>=15?7:rank.tier
  for(const part of root.children)if(part.userData.gate)part.visible=stage>=part.userData.gate
  light.color.set(colors[color])
  porch.color.copy(light.color)
  porch.intensity=stage>=2?11:0
  workshop.intensity=stage>=3?15:0
 }
}
