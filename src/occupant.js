import {drivingSample,wheelGrip} from './characters/vehiclePose.js'
import * as T from 'three'
import {mergeGeometries} from '../vendor/utils/BufferGeometryUtils.js'

// Build a seated upper body without changing the live walking skeleton.
// Extract the face in bind space, so walking and door poses cannot leak into it.
function portrait(source){
 const ape=!!source.getObjectByName('BAYC_Head_Cheetah_GEO')
 const eye=source.getObjectByName(ape?'BAYC_Eyes_Heart_GEO':'eye')
 if(!eye||(!ape&&!eye.geometry?.attributes?.position))return null
 const center=ape?new T.Vector3(0,1.868,.136):new T.Box3().setFromBufferAttribute(eye.geometry.attributes.position).getCenter(new T.Vector3())
 const head=new T.Group()
 head.rotation.y=Math.PI
 head.scale.setScalar(ape?.83:.97)
 source.traverse(o=>{
  if(!o.visible||!o.isSkinnedMesh)return
  if(ape?!/^BAYC_(Head|Mouth|Eyes|Hat)/.test(o.name+o.parent.name):!(/^(skin|eye|brow|hair|fineLashes|boxed|pointed|walrus|longBeard)/.test(o.name)))return
  const {attributes,index}=o.geometry,pos=attributes.position,tri=[]
  for(let j=0;j<(index?.count??pos.count);j+=3){
   const i=index?index.getX(j):j
   if(pos.getY(i)<center.y-(ape?.248:.225))continue
   tri.push(i,index?index.getX(j+1):j+1,index?index.getX(j+2):j+2)
  }
  if(!tri.length)return
  const g=new T.BufferGeometry()
  for(const key of ['position','normal','uv','color','tangent'])if(attributes[key])g.setAttribute(key,attributes[key])
  g.setIndex(tri)
  const piece=new T.Mesh(g,o.material)
  piece.position.copy(center).negate();piece.receiveShadow=true
  head.add(piece)
 })
 return head
}

const cloth=[0x273344,0x673126,0x837252,0x253e41].map(color=>new T.MeshStandardMaterial({color,roughness:.92}))
const oval=(x,y,z,w,h,d)=>new T.SphereGeometry(1,16,10).scale(w,h,d).translate(x,y,z)
const jacket=mergeGeometries([oval(0,-.39,.106,.207,.25,.129),oval(0,-.221,.09,.094,.137,.097),
 ...[-1,1].flatMap(s=>[oval(.187*s,-.336,.089,.076,.155,.092)])])

export function occupant(source,index=0){
 const root=new T.Group()
 root.name='Seated driver'
 root.add(new T.Mesh(jacket,cloth[index%4]))
 const head=source&&portrait(source)
 if(head){head.name='Driver portrait';root.add(head)}
 return root
}

// Traffic uses shared, low-detail geometry. Fit each sleeve between the
// recorded elbow and wheel so both arms follow the actual steering angle.
const sleeve=new T.CylinderGeometry(.043,.057,1,10)
const glove=oval(0,0,0,.041,.061,.046)
const leather=new T.MeshStandardMaterial({color:0x412c23})
const up=new T.Vector3(0,1,0)
export function trafficDriver(figure,wheel){
 const head=figure.getObjectByName('Driver portrait')
 const arms=[-1,1].map(s=>{
  const hand=new T.Mesh(glove,leather)
  const arm=new T.Mesh(sleeve,figure.children[0].material)
  const upper=arm.clone()
  figure.add(upper,arm,hand)
  return {s,upper,arm,hand,shoulder:new T.Vector3(.18*s,-.31,.085)}
 })
 return (time,steer,braking,pose)=>{
  const c=drivingSample(time)
  const brace=pose?.brace??Number(braking),glance=pose?.glance||0
  const sway=pose?.sway||0,recoil=pose?.recoil||0
  wheel.rotation.z=steer*1.62
  if(head){
   head.rotation.set(.41-c.nod+.09*brace+.17*recoil,Math.PI+c.gaze+.06+steer*.45+.58*glance,-.45*c.bank-.09*sway,'YXZ')
   head.position.z=-c.lean*.24-.034*brace-.056*recoil
   head.position.x=-c.bank*.085+.038*sway-.02*glance
   head.position.y=-.027*recoil
   figure.children[0].rotation.y=glance*.14
   figure.children[0].position.z=-brace*.017-recoil*.026
  }
  for(const {s,hand,upper,arm,shoulder} of arms){
   const {rim,elbow,a}=wheelGrip(wheel,s,c)
   hand.position.copy(rim).sub(figure.position)
   hand.rotation.z=a
   elbow.sub(figure.position)
   upper.position.lerpVectors(shoulder,elbow,.5)
   upper.scale.y=shoulder.distanceTo(elbow)
   upper.quaternion.setFromUnitVectors(up,elbow.clone().sub(shoulder).normalize())
   arm.position.lerpVectors(elbow,hand.position,.5)
   arm.scale.y=elbow.distanceTo(hand.position)
   arm.quaternion.setFromUnitVectors(up,hand.position.clone().sub(elbow).normalize())
  }
 }
}
