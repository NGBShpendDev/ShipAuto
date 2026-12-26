import * as T from 'three'
import {registration} from './collection.js'
import {headgear} from './characters/gear.js'
import {joint,finish} from './characters/shapes.js'

const shades=[0x6a899c,0x384854,0xc6b89d,0x315651,0xa7abac,0x7a3431,0x323c5d,0xeee5ca,0x483e39]
const belt=new T.MeshStandardMaterial({color:0x242627,roughness:.86})
const webbing=new T.BoxGeometry(.048,.5,.009)
function buckle(figure,side,seed){
 const band=new T.Mesh(webbing,belt)
 band.position.set(0,-.412,-.052);band.rotation.z=-side*.68
 band.name='Shoulder belt';figure.add(band)
 // Both portrait meshes were fitted to hats in their walking rigs.
 const head=figure.getObjectByName('Driver portrait')
 if(head){
  const cap=joint(head,0,-.004,-.081)
  cap.scale.set(.76,.76,.82)
  headgear(cap,{hat:seed%3===1?2:1,hatColor:1+seed%8,glasses:seed%4===1?2:0})
  finish(cap)
 }
}

// Retain the finish shader, baked detail, shared maps and reflection probe.
// Tint only panel paint. Rubber, wheel faces, emblems and glass stay intact.
export function dressCar(root,v,figure,guest){
 const seed=v.slot*7+v.id*3
 const shade=new T.Color(v.job==='taxi'?0xffb708:shades[seed%shades.length])
 const plate=root.children.find(o=>o.userData.registration)
 if(plate)root.remove(plate)
 const number=100+(v.slot*157+v.id*43)%900
 const suffix=String.fromCharCode(65+v.slot%22,65+(v.id*3+v.slot)%24)
 registration(root,v.spec.id,'0'+(1+seed%7)+'  '+number+'  '+suffix)
 const materials=new Map()
 root.traverse(o=>{
  const src=o.material
  if(!src?.name.includes('finish')||o.name.startsWith('Wheel_'))return
  if(!materials.has(src)){
   const m=src.clone()
   m.customProgramCacheKey=()=>v.job==='taxi'?'cab-paint':'commuter-paint'
   m.onBeforeCompile=(shader,renderer)=>{
    src.onBeforeCompile(shader,renderer)
    shader.uniforms.enamel={value:shade}
    shader.fragmentShader='uniform vec3 enamel;\n'+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
     float commuterPanel=paint*smoothstep(.022,.12,bright)*(1.-smoothstep(.75,1.,bright)*.52);
     diffuseColor.rgb=mix(diffuseColor.rgb,enamel*(${v.job==='taxi'?'.46+1.08':'.14+.73'}*bright)*(.69+.31*diffuseColor.g),commuterPanel*.83);
     #include <roughnessmap_fragment>`)
   }
   materials.set(src,m)
  }
  o.material=materials.get(src)
 })
 buckle(figure,-1,seed)
 const passenger=(!v.spec.height&&(v.job==='taxi'||v.job!=='park'&&(v.slot%4===0||v.slot%7===2)))?guest.clone():null
 if(passenger){
  passenger.name='Front passenger'
  passenger.position.copy(figure.position)
  passenger.position.x*=-1;passenger.position.y-=.033
  buckle(passenger,1,seed+5)
  root.add(passenger)
 }
 const head=passenger?.getObjectByName('Driver portrait')
 return (t,dist,motion)=>{
  for(const [src,m] of materials)m.envMapIntensity=src.envMapIntensity
  if(!passenger)return
  passenger.visible=dist<25
  if(!head||!passenger.visible)return
  const look=Math.max(0,Math.cos(t*.91+seed))**5
  head.rotation.set(.03+.04*Math.sin(t*1.83)+motion.brace*.11,Math.PI+.58*look+.13*Math.cos(t*.82),.038*Math.sin(t*1.44),'YXZ')
  head.position.z=-motion.brace*.04-motion.recoil*.07
  head.position.x=.023*motion.sway
 }
}
