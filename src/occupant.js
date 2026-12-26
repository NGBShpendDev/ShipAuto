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
 ...[-1,1].flatMap(s=>[oval(.187*s,-.336,.089,.076,.155,.092),oval(.186*s,-.314,-.119,.063,.069,.201)])])

export function occupant(source,index=0){
 const root=new T.Group()
 root.name='Seated driver'
 root.add(new T.Mesh(jacket,cloth[index%4]))
 const head=source&&portrait(source)
 if(head){head.name='Driver portrait';root.add(head)}
 return root
}

export function seatedPlayer(actor){
 let last,body
 return car=>{
  if(!car){body?.removeFromParent();return}
  if(actor.look!==last){
   body?.removeFromParent()
   body?.getObjectByName('Driver portrait')?.traverse(o=>o.geometry?.dispose())
   body=occupant(actor.figure);last=actor.look
  }
  if(body.parent!==car)car.add(body)
  body.position.copy(car.cabin.eye)
  body.position.z+=.008;body.position.y-=.042
  body.rotation.z=-(car.cabin.drive?.ay||0)*.005
  body.rotation.y=car.cabin.steer*.14
 }
}
