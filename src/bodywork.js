import * as T from 'three'
import {mergeGeometries} from '../vendor/utils/BufferGeometryUtils.js'

// Closed door pivots in the fleet GLBs cancel their panel offsets exactly.
// Share the original local coordinates (including paint and grime UVs).
// Never merge glass, wheels, steering, dashboard, handles or moving lights.
const identity=new T.Matrix4()
const cache=new WeakMap()
function joined(parts,shadow){
 const first=parts[0].geometry
 let variants=cache.get(first)
 if(!variants)cache.set(first,variants=new Map())
 const key=(shadow?'depth':'colour')+parts.map(o=>o.geometry.id).join(',')
 if(variants.has(key))return variants.get(key)
 const geometries=parts.map(({geometry:g})=>{
  if(!shadow)return g
  // The GLBs interleave attributes, while the fitted cabin trim does not.
  const p=g.attributes.position
  const xyz=new T.BufferAttribute(new Float32Array(p.count*3),3)
  for(let i=0;i<p.count;i++)xyz.setXYZ(i,p.getX(i),p.getY(i),p.getZ(i))
  return new T.BufferGeometry().setIndex(g.index).setAttribute('position',xyz)
 })
 const geometry=mergeGeometries(geometries)
 if(geometry)geometry.computeBoundingSphere()
 variants.set(key,geometry)
 return geometry
}
function build(root,layer){
 const sets=new Map(),all=[],path=new T.Matrix4()
 for(const block of root.children){
  if(!/^(Door_|Cabin|Coachwork|Front_trim|Fascia)/.test(block.name))continue
  block.traverseVisible(o=>{
   const m=o.material
   if(!o.isMesh||o.children.length||!o.castShadow||!o.receiveShadow||!m?.isMeshStandardMaterial||
      !o.geometry.index||o.morphTargetInfluences||o.isSkinnedMesh||o.customDepthMaterial||
      m.side!==T.DoubleSide||m.shadowSide!=null||m.transparent||m.alphaTest||m.displacementMap)return
   path.identity()
   for(let node=o;node!==root;node=node.parent){
    node.updateMatrix()
    path.premultiply(node.matrix)
   }
   if(!path.equals(identity))return
   const key=m.id+':'+Object.keys(o.geometry.attributes).sort().join(',')
   if(!sets.has(key))sets.set(key,[])
   sets.get(key).push(o)
  })
 }
 const group=new T.Group()
 group.name='Closed panels'
 for(const parts of sets.values()){
  if(parts.length<2)continue
  const g=joined(parts,false)
  if(!g)continue
  const shell=new T.Mesh(g,parts[0].material)
  shell.receiveShadow=true
  shell.matrixAutoUpdate=false
  group.add(shell)
  all.push(...parts)
 }
 if(!all.length)return
 const hull=joined(all,true)
 if(!hull)return
 const depth=new T.Mesh(hull,new T.MeshBasicMaterial({side:T.DoubleSide}))
 depth.castShadow=true
 depth.layers.set(layer)
 depth.matrixAutoUpdate=false
 group.add(depth)
 return {group,all}
}

export function closedPanels(layer){
 const fleet=new WeakMap(),attached=[]
 return {
  prepare(root,hide){
   const c=root.cabin
   if(!c?.doors?.length||c.panels||c.damage||root.name==='Kombi'||
    c.doors.some(d=>d.rotation.y!==0||!d.visible))return
   if(!fleet.has(root))fleet.set(root,build(root,layer))
   const batch=fleet.get(root)
   if(!batch||batch.all.some(o=>!o.visible))return
   for(const o of batch.all)hide(o)
   // Only attach during rendering, so collisions, cloning, seat entry and
   // paint selection always see the unmodified scene graph between passes.
   root.updateWorldMatrix(true,false)
   root.add(batch.group)
   batch.group.updateMatrixWorld(true)
   attached.push(batch.group)
  },
  restore(){
   for(const group of attached)group.removeFromParent()
   attached.length=0
  }
 }
}
