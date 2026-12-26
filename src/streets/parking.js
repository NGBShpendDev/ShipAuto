import * as T from 'three'
import {mergeGeometries} from '../../vendor/utils/BufferGeometryUtils.js'
import {contact} from '../detail.js'

// Remove just the background car triangles from the promenade. Retain all
// of the surrounding seating, lamps and street signs in their GLB batches.
export function trimParked(g,sites){
 const p=g.attributes.position,idx=g.index,keep=[]
 if(!idx)return
 for(let j=0;j<idx.count;j+=3){
  const a=idx.getX(j),b=idx.getX(j+1),c=idx.getX(j+2)
  const x=(p.getX(a)+p.getX(b)+p.getX(c))/3
  const z=(p.getZ(a)+p.getZ(b)+p.getZ(c))/3
  const top=Math.max(p.getY(a),p.getY(b),p.getY(c))
  if(top>.02&&top<1.7&&sites.some(v=>Math.abs(v.x-x)<1.18&&Math.abs(v.z-z)<2.32))continue
  keep.push(a,b,c)
 }
 if(keep.length<idx.count)g.setIndex(keep)
}

// Cache closed, stationary variants once. Glass, upholstery and trim are
// combined into a second opaque batch, leaving the textured body intact.
function template(car){
 const shell=[],trim=[]
 let finish
 car.updateMatrixWorld(true)
 const inv=car.matrixWorld.clone().invert()
 car.traverse(o=>{
  const m=o.material
  if(!o.isMesh||!m?.isMeshStandardMaterial||!o.geometry.index)return
  const paint=m.name.includes('finish')
  if(!paint&&!['Laminated','Optics','Obsidian','Polished alloy','Amber'].includes(m.name))return
  const geo=o.geometry.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(inv,o.matrixWorld))
  for(const k of Object.keys(geo.attributes))if(!['normal','position','uv'].includes(k))geo.deleteAttribute(k)
  if(paint&&geo.attributes.uv){
   finish??=m;shell.push(geo)
  }else{
   geo.deleteAttribute('uv')
   const colour=m.name==='Laminated'?new T.Color(0x1e303c):m.color
   const array=new Float32Array(geo.attributes.position.count*3)
   for(let i=0;i<array.length;i+=3)colour.toArray(array,i)
   geo.setAttribute('color',new T.BufferAttribute(array,3));trim.push(geo)
  }
 })
 if(!finish||!trim.length)return
 const body=mergeGeometries(shell),detail=mergeGeometries(trim)
 if(!body||!detail)return
 // Use the city environment instead of the village reflection probe.
 const enamel=new T.MeshStandardMaterial({map:finish.map,normalMap:finish.normalMap,metalness:.37,roughness:.32})
 const chrome=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.24,metalness:.53})
 return [[body,enamel],[detail,chrome]]
}
export function parkFleet(cars){
 const source=['diesel','adriatic','metro'].map(id=>cars.find(c=>c.name===id)?.clone()).filter(Boolean)
 let models
 return function populate(root){
  if(root.name==='Gumnshita'||!source.length)return
  const capital=root.name==='Prishtina'
  const sites=root.userData.collisions.filter(b=>b.kind.toLowerCase()==='parked car')
   .map(({min,max})=>{
    const x=(min[0]+max[0])*.5,z=(min[2]+max[2])*.5
    const yaw=max[0]-min[0]>3?Math.PI*.5:capital&&z<0?Math.PI:0
    return {x,z,yaw}
   })
  models??=source.map(template).filter(Boolean)
  if(!models.length)return
  root.traverse(o=>{
   if(capital&&o.isMesh&&o.name.startsWith('Promenade'))trimParked(o.geometry,sites)
   if(!capital&&o.name.startsWith('Parked cars '))o.visible=false
  })
  const fleet=new T.Group(),sets=[]
  fleet.name='Street parking'
  const matrix=new T.Matrix4(),origin=new T.Object3D()
  const shade=contact(fleet,3.12,5.97,.96)
  fleet.remove(shade)
  for(const [i,parts] of models.entries()){
   const poses=sites.filter((_,k)=>k%models.length===i)
   const group=[]
   for(const [g,m] of [...parts,[shade.geometry,shade.material]]){
    const shadow=m===shade.material
    const batch=new T.InstancedMesh(g,m,poses.length)
    batch.castShadow=batch.receiveShadow=!shadow
    for(const [j,{x,z,yaw}] of poses.entries()){
     origin.position.set(x,capital?.018:x>260?-.043:.162,z)
     origin.rotation.y=yaw+.022*Math.sin(z+x*13)
     origin.updateMatrix();matrix.copy(origin.matrix)
     if(shadow){shade.updateMatrix();matrix.multiply(shade.matrix)}
     batch.setMatrixAt(j,matrix)
     if(m===parts[0][1])batch.setColorAt(j,new T.Color([0xc2c9d3,0xf7dfbe,0x878891,0xffffff][j%4]))
    }
    fleet.add(batch)
    group.push({batch,all:batch.instanceMatrix.array.slice()})
    batch.computeBoundingSphere()
   }
   sets.push({poses,group})
  }
  root.add(fleet)
  const frustum=new T.Frustum(),vp=new T.Matrix4(),ball=new T.Sphere()
  ball.radius=3.3
  return camera=>{
   frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
   for(const {poses,group} of sets){
    let count=0,mask=0
    for(let i=0;i<poses.length;i++){
     const {x,z}=poses[i]
     ball.center.set(x,.8,z)
     // Keep off-camera casters close to the player, as well as cars
     // across the carriageway that appear in a downward reflection.
     if(ball.center.distanceToSquared(camera.position)>144&&!frustum.intersectsSphere(ball))continue
     for(const {batch,all} of group)batch.instanceMatrix.array.set(all.subarray(i*16,i*16+16),count*16)
     mask|=1<<i;count++
    }
    if(group.mask===mask)continue
    group.mask=mask
    for(const {batch} of group){
     batch.count=count
     batch.visible=count>0
     batch.instanceMatrix.needsUpdate=true
    }
   }
  }
 }
}
