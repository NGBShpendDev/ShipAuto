import * as T from 'three'
import {buildings,ground} from './layout.js'

// A sun caster can be behind the player while its shadow is in front. Test
// the entire segment between its bounding sphere and a conservative floor.
// The courtyard is level. On the hills keep extra room for receivers below it.
const sphere=new T.Sphere(),matrix=new T.Matrix4(),direction=new T.Vector3()
function outside(view,ball,drop){
 const p=ball.center,r=ball.radius
 for(const plane of view.planes){
  const d=plane.distanceToPoint(p)
  if(d< -r&&d+drop*direction.dot(plane.normal)< -r)return true
 }
 return false
}

// Opaque side and back walls only. Require the projections of all eight
// corners of a vehicle box to be inside the same wall before hiding it.
const walls=[]
for(const [kind,x,z,rot] of buildings){
 const half=kind==='Shtepia'?5.5:kind==='Kulla'?5:kind==='Dyqan'?4.5:3.5
 const depth=kind==='Garazhi'?3:kind==='Dyqan'?3.5:4
 const h=kind==='Garazhi'?3.48:kind==='Dyqan'?4.1:6
 const y=ground(x,z)
 function wall(axis,at,center,len){
  walls.push({axis,at,center,len:len-.18,y:y-.25,top:y+h})
 }
 for(const s of [-1,1]){
  const closed=kind==='Shtepia'||s===-1
  if(!rot||closed)wall(0,x+s*(rot?depth:half),z,rot?half:depth)
  if(rot||closed)wall(1,z+s*(rot?half:depth),x,rot?depth:half)
 }
}
function hidden(camera,p,rx,rz){
 const eye=camera.position
 loop:for(const w of walls){
  const a=w.axis?eye.z:eye.x,b=w.axis?eye.x:eye.z
  const x=w.axis?p.z:p.x,z=w.axis?p.x:p.z
  const r=w.axis?rz:rx,d=w.axis?rx:rz
  if((a-w.at)*(x-w.at)>=0||Math.abs(x-w.at)<=r||Math.abs(a-w.at)<.05)continue
  for(let i=-1;i<=1;i+=2){
   const t=(w.at-a)/(x+i*r-a)
   if(Math.abs(b+t*(z-b)-w.center)+t*d>w.len ||
      eye.y+t*(p.y-.23-eye.y)<w.y||eye.y+t*(p.y+2.6-eye.y)>w.top)continue loop
  }
  return true
 }
 return false
}

export function visibility(scene,sun,cars,people){
 const skipped=[],view=new T.Frustum(),stock=[],tiles=[]
 const hide=o=>{skipped.push(o);o.visible=false}
 const restore=()=>{for(const o of skipped)o.visible=true;skipped.length=0}
 function register(o){
  if(o.isInstancedMesh&&o.geometry.userData.tileSize){
   o.computeBoundingSphere()
   tiles.push(o)
  }
  if(o.isGroup&&/^(Cow|Sheep|Dog|Hare|Dove) /.test(o.name))stock.push(o)
 }
 scene.children.forEach(register)
 let traffic
 function prepare(camera,shadow){
  camera.updateMatrixWorld()
  view.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  direction.subVectors(sun.target.position,sun.position).normalize()
  const fall=shadow?1/Math.max(.025,-direction.y):0
  function test(o,r,y,drop,car=false){
   if(!o.visible)return
   const p=o.position
   sphere.center.copy(p);sphere.center.y+=y;sphere.radius=r
   const reach=(Math.abs(p.z)<23&&Math.abs(p.x)<28?drop:drop+10)*fall
   if(outside(view,sphere,reach)){hide(o);return}
   if(car&&(!shadow||p.distanceToSquared(sun.target.position)>46*46)){
    const c=Math.abs(Math.cos(o.rotation.y)),s=Math.abs(Math.sin(o.rotation.y))
    if(hidden(camera,p,c*1.35+s*3.1,s*1.35+c*3.1))hide(o)
   }
  }
  for(const o of stock)test(o,2,.8,Math.max(2.3,o.position.y+1))
  for(const o of people.children)test(o,2,1,2.7)
  for(const o of cars)test(o,3.6,1,2.8,true)
  traffic??=scene.getObjectByName('Road traffic')
  if(traffic)for(const o of traffic.children)test(o,3.6,1,2.8,true)
  if(shadow)for(const o of tiles){
   if(!o.visible||!o.castShadow)continue
   sphere.copy(o.boundingSphere);sphere.radius+=.6
   if(outside(view,sphere,28*fall))hide(o)
  }
 }
 return {prepare,restore}
}
