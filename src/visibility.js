import * as T from 'three'
import {closedPanels} from './bodywork.js'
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

// Clip vegetation only when the entire wind-padded sphere is behind one
// solid wall and inside all four edges as seen from the current eye.
const screens=walls.map(({axis,at,center,len,y,top})=>{
 const corner=(s,h)=>axis?new T.Vector3(center+s*len,h,at):new T.Vector3(at,h,center+s*len)
 const corners=[corner(-1,y+.34),corner(1,y+.34),corner(1,top-.26),corner(-1,top-.26)]
 const box=new T.Box3().setFromPoints(corners)
 return {corners,box,mid:box.getCenter(new T.Vector3()),planes:corners.map(()=>new T.Plane()),axis,at}
})
const blockers=[]
function projectWalls(eye,view){
 blockers.length=0
 for(const w of screens){
  if(!view.intersectsBox(w.box))continue
  const d=(w.axis?eye.z:eye.x)-w.at
  if(Math.abs(d)<.3)continue
  w.sign=Math.sign(d)
  for(let i=0;i<4;i++){
   const p=w.planes[i].setFromCoplanarPoints(eye,w.corners[i],w.corners[(i+1)%4])
   if(p.distanceToPoint(w.mid)<0)p.negate()
  }
  blockers.push(w)
 }
}
function screened({center:c,radius:r}){
 next:for(let i=0;i<blockers.length;i++){
  const w=blockers[i]
  if(((w.axis?c.z:c.x)-w.at)*w.sign>=-r)continue
  for(let j=0;j<4;j++)if(w.planes[j].distanceToPoint(c)<=r)continue next
  return true
 }
 return false
}

// Geometry and tint stay together when partitioning an opaque batch. All
// instances remain in the buffer for mirrors, photo mode and later passes.
function swapRows(attribute,i,j){
 const a=attribute.array,n=attribute.itemSize
 for(let k=0;k<n;k++){
  const x=i*n+k,y=j*n+k,t=a[x]
  a[x]=a[y];a[y]=t
 }
}

const shadowLayer=3
function patch(mesh){
 const bounds=[],g=mesh.geometry
 mesh.computeBoundingSphere()
 const pad=g.userData.tileSize||mesh.customDepthMaterial||/^(Gallery|Terrace) · /.test(mesh.name) ? .65 : g.userData.groundCover ? .32 : .01
 mesh.boundingSphere.radius+=pad
 for(let i=0;i<mesh.count;i++){
  mesh.getMatrixAt(i,matrix)
  const b=g.boundingSphere.clone().applyMatrix4(matrix)
  b.radius+=pad
  bounds.push(b)
 }
 // Same mesh, material and transforms, with an independent instance list
 // for the light. Otherwise the GPU draws the union twice.
 let depth
 if(mesh.castShadow){
  depth=new T.InstancedMesh(g,mesh.material,mesh.count)
  depth.layers.set(shadowLayer)
  depth.boundingSphere=mesh.boundingSphere.clone()
  depth.castShadow=true
  depth.customDepthMaterial=mesh.customDepthMaterial
  depth.visible=false
  depth.name='Shadow instances'
  depth.matrixAutoUpdate=false
  mesh.add(depth)
 }
 const foliage=!!(g.userData.groundCover||g.userData.tileSize)
 return {mesh,bounds,depth,foliage,cache:g.userData.groundCover?new T.Matrix4():null}
}
function trim(tile,view,sunView,fall,village){
 const {mesh,bounds,depth,foliage,cache}=tile
 // Ground cover never casts shadows or enters the mirror. An identical
 // view can reuse the partition without walking every grass tuft.
 if(cache&&tile.kept!==undefined&&cache.equals(matrix)){
  mesh.count=tile.kept
  return
 }
 let n=0,k=0,changed=false
 const shadow=fall&&depth&&sunView.intersectsSphere(mesh.boundingSphere)
 const data=mesh.instanceMatrix.array
 for(let i=0;i<bounds.length;i++){
  const b=bounds[i]
  if(shadow&&sunView.intersectsSphere(b)&&!outside(view,b,Math.max(0,b.center.y+b.radius+8)*fall)){
   const dst=depth.instanceMatrix.array
   for(let j=0;j<16;j++)dst[16*k+j]=data[16*i+j]
   k++
  }
  if(!view.intersectsSphere(b)||village&&foliage&&screened(b))continue
  if(i!==n){
   bounds[i]=bounds[n];bounds[n]=b
   swapRows(mesh.instanceMatrix,i,n)
   if(mesh.instanceColor)swapRows(mesh.instanceColor,i,n)
   changed=true
  }
  n++
 }
 if(changed){
  mesh.instanceMatrix.needsUpdate=true
  if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
 }
 if(depth&&fall){
  mesh.castShadow=false
  depth.visible=k>0
  depth.count=k
  if(k)depth.instanceMatrix.needsUpdate=true
 }
 mesh.count=n
 if(cache){cache.copy(matrix);tile.kept=n}
}

// The terrain and road are row-major grids. Clip only complete strips,
// preserving their shared vertices, original normals and both edge rows.
export function terrainRange(mesh,rows,cols){
 const g=mesh.geometry,p=g.attributes.position,v=new T.Vector3(),strips=[]
 for(let i=0;i<rows;i+=12){
  const last=Math.min(i+12,rows),box=new T.Box3()
  for(let j=i*(cols+1);j<(last+1)*(cols+1);j++)box.expandByPoint(v.fromBufferAttribute(p,j))
  strips.push({box,start:i*cols*6,end:last*cols*6})
 }
 const frustum=new T.Frustum()
 mesh.onBeforeRender=(renderer,scene,camera)=>{
  frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  let start=g.index.count,end=0
  for(const s of strips)if(frustum.intersectsBox(s.box)){
   start=Math.min(start,s.start);end=s.end
  }
  g.setDrawRange(start,Math.max(0,end-start))
 }
 mesh.onAfterRender=()=>g.setDrawRange(0,Infinity)
}

// Material islands in an individual rigid part can share one draw. Store
// the original linear albedo, metalness and roughness on the vertices. Keep
// glass, lamps, mapped finishes and dent-exempt fabrics independent.
function batchTrim(root){
 const parents=[]
 root.traverse(o=>{
  if(o.isGroup&&/^(Cabin|Card|Rim|Front_trim|Forged)/.test(o.name))parents.push(o)
 })
 const allowed=/^(Graphite|Inlay|Piping|Satin nickel|Polished alloy|Obsidian|Amber)$/
 const shared=new Map()
 for(const parent of parents){
  const pieces=parent.children.filter(o=>{
   const m=o.material
   return o.isMesh&&o.castShadow&&o.visible&&o.geometry.index&&o.geometry.attributes.normal&&
    !o.children.length&&!o.morphTargetInfluences&&m.isMeshStandardMaterial&&allowed.test(m.name)&&
    !m.map&&!m.normalMap&&!m.metalnessMap&&!m.roughnessMap&&!m.transparent&&!m.vertexColors&&
    !m.emissive.getHex()&&!m.alphaTest&&!m.displacementMap&&m.shadowSide==null
  })
  if(pieces.length<2||pieces.some(o=>o.material.side!==pieces[0].material.side))continue
  const g=new T.BufferGeometry(),v=new T.Vector3(),normal=new T.Matrix3()
  const size=pieces.reduce((n,o)=>n+o.geometry.attributes.position.count,0)
  const points=new Float32Array(size*3),normals=new Float32Array(size*3)
  const colors=new Float32Array(size*3),finish=new Float32Array(size*2),indices=[]
  let offset=0
  for(const o of pieces){
   o.updateMatrix()
   normal.getNormalMatrix(o.matrix)
   const a=o.geometry.attributes,m=o.material
   for(let i=0;i<a.position.count;i++){
    const j=offset+i
    v.fromBufferAttribute(a.position,i).applyMatrix4(o.matrix).toArray(points,j*3)
    v.fromBufferAttribute(a.normal,i).applyNormalMatrix(normal).toArray(normals,j*3)
    m.color.toArray(colors,j*3)
    finish[j*2]=m.roughness;finish[j*2+1]=m.metalness
   }
   for(const i of o.geometry.index.array)indices.push(i+offset)
   offset+=a.position.count
   parent.remove(o)
  }
  for(const [id,attribute] of Object.entries({position:points,normal:normals,color:colors,finish}))
   g.setAttribute(id,new T.BufferAttribute(attribute,id==='finish'?2:3))
  g.setIndex(indices)
  const {side,envMapIntensity}=pieces[0].material
  if(!shared.has(side)){
   const m=new T.MeshStandardMaterial({name:'Interior trim',vertexColors:true,side,envMapIntensity})
   m.onBeforeCompile=s=>{
    s.vertexShader='attribute vec2 finish; varying vec2 surfaceRM;\n'+s.vertexShader
     .replace('#include <begin_vertex>','#include <begin_vertex>\n surfaceRM=finish;')
    s.fragmentShader='varying vec2 surfaceRM;\n'+s.fragmentShader
     .replace('#include <roughnessmap_fragment>','float roughnessFactor=surfaceRM.x;')
     .replace('#include <metalnessmap_fragment>','float metalnessFactor=surfaceRM.y;')
   }
   shared.set(side,m)
  }
  const trim=new T.Mesh(g,shared.get(side))
  trim.name='Trim';trim.castShadow=trim.receiveShadow=true
  parent.add(trim)
 }
}

// The flock uses the same body, head and limb meshes with a different
// animated transform per animal. Keep the original pose graph for gameplay
// and pack just the visible transforms for each render pass.
function herdDraws(scene,stock){
 const byGeometry=new Map(),groups=[]
 const mv=new T.Matrix4(),normal=new T.Matrix3()
 const depthMaterial=new T.MeshDepthMaterial()
 depthMaterial.onBeforeCompile=s=>{
  s.vertexShader=s.vertexShader.replace('#include <project_vertex>',`
   vec4 mvPosition=instanceMatrix*vec4(transformed,1.);
   gl_Position=projectionMatrix*mvPosition;`)
 }
 for(const parent of stock){
  if(!/^(Cow|Sheep) /.test(parent.name))continue
  for(const part of parent.children){
   if(!part.isMesh||!part.geometry.hasAttribute('coatPos')||part.material.transparent)continue
   if(!byGeometry.has(part.geometry))byGeometry.set(part.geometry,[])
   byGeometry.get(part.geometry).push(part)
  }
 }
 const batches=[]
 for(const [g,parts] of byGeometry){
  const source=parts[0]
  if(parts.length<2||parts.some(o=>o.material!==source.material))continue
  const views=new T.InstancedBufferAttribute(new Float32Array(parts.length*16),16).setUsage(T.DynamicDrawUsage)
  const normals=new T.InstancedBufferAttribute(new Float32Array(parts.length*9),9).setUsage(T.DynamicDrawUsage)
  g.setAttribute('flockView',views)
  g.setAttribute('flockNormal',normals)
  const mesh=new T.InstancedMesh(g,source.material,parts.length)
  mesh.name='Herd '+source.name
  mesh.receiveShadow=true
  const depth=new T.InstancedMesh(g,source.material,parts.length)
  depth.customDepthMaterial=depthMaterial
  depth.name='Herd shadow '+source.name
  depth.castShadow=true
  depth.layers.set(shadowLayer)
  for(const o of [mesh,depth]){
   o.instanceMatrix.setUsage(T.DynamicDrawUsage)
   o.frustumCulled=false
   o.matrixAutoUpdate=false
   o.visible=false
   scene.add(o)
  }
  if(!g.boundingSphere)g.computeBoundingSphere()
  batches.push({parts,mesh,depth,views,normals,local:g.boundingSphere})
  for(const part of parts)if(!groups.includes(part.parent))groups.push(part.parent)
 }
 const bound=new T.Sphere()
 return {draw(view,sunView,shadow,hide,camera,light){
  for(const group of groups)if(group.visible)group.updateMatrixWorld(true)
  for(const {parts,mesh,depth,views,normals,local} of batches){
   let n=0,k=0
   for(const part of parts){
    if(!part.parent.visible||!part.visible)continue
    bound.copy(local).applyMatrix4(part.matrixWorld)
    if(part.layers.mask===1&&view.intersectsSphere(bound)){
     mv.multiplyMatrices(camera.matrixWorldInverse,part.matrixWorld).toArray(views.array,n*16)
     normal.getNormalMatrix(mv).toArray(normals.array,n*9)
     mesh.setMatrixAt(n++,part.matrixWorld)
    }
    if(shadow&&part.castShadow&&sunView.intersectsSphere(bound))
     depth.setMatrixAt(k++,mv.multiplyMatrices(light.matrixWorldInverse,part.matrixWorld))
    hide(part)
   }
   mesh.count=n;depth.count=k
   if(n){views.needsUpdate=normals.needsUpdate=mesh.instanceMatrix.needsUpdate=true;mesh.visible=true}
   if(k){depth.instanceMatrix.needsUpdate=true;depth.visible=true}
  }
 },restore(){
  for(const {mesh,depth} of batches)mesh.visible=depth.visible=false
 }}
}

export function visibility(scene,sun,cars,people){
 for(const car of cars)batchTrim(car)
 // A vehicle hidden behind masonry can still cast a visible shadow.
 // Use a shadow-only layer only for the duration of the main pass.
 const casters=[],panels=closedPanels(shadowLayer)
 sun.shadow.camera.layers.enable(shadowLayer)
 function shadowOnly(o){
  if(o.isMesh&&o.layers.mask===1){
   o.layers.set(shadowLayer)
   casters.push(o)
  }
 }
 const skipped=[],view=new T.Frustum(),stock=[],tiles=[]
 const hide=o=>{skipped.push(o);o.visible=false}
 const restore=()=>{
  herd.restore()
  panels.restore()
  for(const o of skipped)o.visible=true
  skipped.length=0
  for(const o of casters)o.layers.set(0)
  casters.length=0
  for(const {mesh,bounds,depth} of active){
   mesh.count=bounds.length
   if(depth){mesh.castShadow=true;depth.visible=false}
  }
 }
 function register(o){
  if(o.isInstancedMesh&&o.count>1&&!o.userData.swing&&!o.material.transparent)tiles.push(patch(o))
  if(o.isGroup&&/^(Cow|Sheep|Dog|Hare|Dove) /.test(o.name))stock.push(o)
 }
 scene.children.forEach(register)
 const herd=herdDraws(scene,stock)
 const districts=new WeakMap()
 let traffic,active=tiles
 function cityBatches(root){
  if(!districts.has(root)){
   const batches=[]
   root.updateMatrixWorld(true)
   // Parking manages its own changing instance buffers. Only reorder
   // fixed, world-space batches from the district geometry.
   for(const item of root.children){
    // Balcony pots refill their own visible prefix as the player moves.
    if(item.name==='Gallery · balcony flowers')continue
    if(!['Gjlian center','Countryside'].includes(item.name)&&!/^(Linden|Gallery · |Terrace · )/.test(item.name))continue
    item.traverseVisible(o=>{
     if(o.isInstancedMesh&&o.count>1&&!o.material.transparent&&o.matrixWorld.equals(identity))batches.push(o)
    })
   }
   const list=batches.map(patch)
   list.patrons=root.getObjectByName('Gjlian • market patrons')
   districts.set(root,list)
  }
  return districts.get(root)
 }
 const identity=new T.Matrix4()
 function prepare(camera,shadow,root,projection=camera.projectionMatrix,glance=false){
  const village=!root||root.name==='Gumnshita'
  // Street planting is installed after the village has been grouped.
  // Pick up only its immutable batches, never traffic or live effect pools.
  if(village&&root&&!districts.has(root)){
   for(const o of root.children)if(o.name==='Gallery · ivy and geraniums'||o.name==='Gallery · masonry and fittings')register(o)
   districts.set(root,tiles)
  }
  active=village?tiles:cityBatches(root)
  camera.updateMatrixWorld()
  view.setFromProjectionMatrix(matrix.multiplyMatrices(projection,camera.matrixWorldInverse))
  direction.subVectors(sun.target.position,sun.position).normalize()
  const fall=shadow?1/Math.max(.025,-direction.y):0
  if(shadow){
   sun.updateMatrixWorld()
   sun.target.updateMatrixWorld()
   sun.shadow.updateMatrices(sun)
  }
  const sunView=sun.shadow.getFrustum()
  function test(o,r,y,drop,car=false){
   if(!o.visible)return
   const p=o.position
   sphere.center.copy(p);sphere.center.y+=y;sphere.radius=r
   const flat=village?Math.abs(p.z)<23&&Math.abs(p.x)<28:Math.abs(p.x)<73&&Math.abs(p.z)<65
   const reach=(flat?drop:drop+10)*fall
   if(!view.intersectsSphere(sphere)){
    if(!shadow||!sunView.intersectsSphere(sphere)||outside(view,sphere,reach))hide(o)
    else o.traverseVisible(shadowOnly)
    return
   }
   if(car)panels.prepare(o,hide)
   if(village&&car&&!o.cabin?.doors?.some(door=>Math.abs(door.rotation.y)>.02)){
    const c=Math.abs(Math.cos(o.rotation.y)),s=Math.abs(Math.sin(o.rotation.y))
    if(hidden(camera,p,c*1.35+s*3.1,s*1.35+c*3.1)){
     if(!shadow)hide(o)
     else o.traverseVisible(shadowOnly)
    }
   }
  }
  if(village)for(const o of stock)test(o,2,.8,Math.max(2.3,o.position.y+1))
  for(const o of people.children)test(o,2,1,2.7)
  if(active.patrons)for(const o of active.patrons.children)test(o,1.7,1,2.45)
  // The radio booth and walkers share a name prefix. The booth is wider
  // than a person and already hides itself at a distance.
  for(const o of scene.children){
   if(o.name.startsWith('Radio Ura · ')&&o.name!=='Radio Ura · listening post')test(o,2,1,2.7)
  }
  if(village)for(const o of cars)test(o,3.6,1,2.8,true)
  traffic??=scene.getObjectByName('Road traffic')
  if(traffic)for(const o of traffic.children){
   if(o.spec?.height)test(o,4.4,1.5,3.4,true)
   else test(o,3.6,1,2.8,true)
  }
  if(village){
   herd.draw(view,sunView,shadow,hide,camera,sun.shadow.camera)
   projectWalls(camera.position,view)
  }
  for(const tile of active){
   const o=tile.mesh
   if(!o.visible)continue
   if(!view.intersectsSphere(o.boundingSphere)&&
     !(shadow&&o.castShadow&&sunView.intersectsSphere(o.boundingSphere))){hide(o);continue}
   // A mirror faces the other way. Reordering instances for it, then back
   // for the main view, uploads every buffer twice and costs more than it saves.
   if(glance)continue
   trim(tile,view,sunView,fall,village)
   if(!o.count&&!tile.depth?.visible)hide(o)
  }
 }
 return {prepare,restore}
}
