import {registerHooks} from 'node:module'
import {test} from 'node:test'
import assert from 'node:assert/strict'

registerHooks({resolve(id,context,next){
 return next(id==='three'?new URL('../vendor/three.module.js',import.meta.url).href:id,context)
}})
const T=await import('three')
const {visibility,terrainRange}=await import('../src/visibility.js')

test('matrix and tint survive opposing view and puddle passes',()=>{
 const scene=new T.Scene(),sun=new T.DirectionalLight(),camera=new T.PerspectiveCamera(55,1,.1,90)
 const count=100,mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial(),count)
 mesh.castShadow=true
 scene.add(mesh,sun,sun.target)
 for(let i=0;i<count;i++){
  mesh.setMatrixAt(i,new T.Matrix4().makeTranslation(i%10*2-9,0,Math.floor(i/10)*2-9))
  mesh.setColorAt(i,new T.Color(i,0,0))
 }
 const pass=visibility(scene,sun,[],new T.Group())
 for(let i=0;i<40;i++){
  camera.rotation.y=i*.31
  pass.prepare(camera,i%2===0)
  const visible=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  assert(mesh.count<count&&mesh.count>0)
  const indices=new Set()
  for(let j=0;j<count;j++){
   const p=new T.Vector3().fromArray(mesh.instanceMatrix.array,j*16+12)
   const id=(p.x+9)/2+(p.z+9)*5
   indices.add(id)
   assert.equal(id,mesh.instanceColor.getX(j))
   if(visible.intersectsSphere(new T.Sphere(p,.866)))assert(j<mesh.count)
  }
  assert.equal(indices.size,count)
  pass.restore()
  assert.equal(mesh.count,count)
 }
})
test('offscreen animal casts its shadow into view, reflection skips it, game visibility is restored',()=>{
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(55,1,.1,90)
 const sun=new T.DirectionalLight(),animal=new T.Group()
 animal.name='Hare 1';animal.position.set(6,0,-5);sun.position.set(12,4,0)
 scene.add(animal,sun,sun.target)
 const pass=visibility(scene,sun,[],new T.Group())
 pass.prepare(camera,true);assert(animal.visible);pass.restore()
 pass.prepare(camera,false);assert(!animal.visible);pass.restore()
 assert(animal.visible)
 animal.visible=false
 pass.prepare(camera,true);pass.restore();assert(!animal.visible)
})
test('terrain submission uses whole strips and restores the full draw range',()=>{
 const camera=new T.PerspectiveCamera(55,1,.1,90)
 const g=new T.PlaneGeometry(8,120,4,120).rotateX(-Math.PI/2)
 const mesh=new T.Mesh(g)
 terrainRange(mesh,120,4)
 mesh.onBeforeRender(null,null,camera)
 assert.equal(g.drawRange.start,0)
 assert(g.drawRange.count>=60*4*6&&g.drawRange.count<g.index.count)
 mesh.onAfterRender()
 assert.equal(g.drawRange.count,Infinity)
})

test('house blocks the car in both views while its shadow and panel materials survive',()=>{
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(60,1,.1,100),sun=new T.DirectionalLight()
 const car=new T.Group(),cabin=new T.Group(),tints=[0xb09050,0x665840]
 cabin.name='Cabin'
 car.position.set(23,0,10);car.add(cabin)
 camera.position.set(23,2,30)
 scene.add(car,sun,sun.target)
 for(const [j,name] of ['Graphite','Inlay'].entries()){
  const part=new T.Mesh(new T.BoxGeometry(),new T.MeshStandardMaterial({name,color:tints[j],roughness:.4+j*.1,metalness:.1}))
  part.position.x=j;part.castShadow=true;cabin.add(part)
 }
 const pass=visibility(scene,sun,[car],new T.Group())
 const trim=car.getObjectByName('Trim')
 assert.equal(cabin.children.length,1)
 assert.equal(trim.geometry.index.count,72)
 const {finish,color}=trim.geometry.attributes
 for(let i=0;i<2;i++){
  assert.equal(new T.Color().fromBufferAttribute(color,24*i).getHex(),tints[i])
  assert(Math.abs(finish.getX(24*i)-(.4+i*.1))<.00001)
 }
 pass.prepare(camera,true)
 assert(!camera.layers.test(trim.layers))
 assert(sun.shadow.camera.layers.test(trim.layers))
 pass.restore()
 assert(camera.layers.test(trim.layers))
 pass.prepare(camera,false)
 assert(!car.visible)
 pass.restore()
 assert(car.visible)
})

test('the radio lamp stays in both passes even if the booth is behind the camera',()=>{
 const scene=new T.Scene(),sun=new T.DirectionalLight(),camera=new T.PerspectiveCamera(55,1,.1,90)
 const root=new T.Group(),booth=new T.Group(),lamp=new T.PointLight()
 root.name='Prishtina';booth.name='Radio Ura · listening post'
 booth.add(lamp);booth.position.set(6,0,15);scene.add(root,booth,sun,sun.target)
 const pass=visibility(scene,sun,[],new T.Group())
 for(const shadow of [false,true]){
  pass.prepare(camera,shadow,root)
  assert(booth.visible)
  pass.restore()
 }
})

test('a city tree outside the view stays in the wind-deformed sun pass only',()=>{
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(55,1,.1,90),sun=new T.DirectionalLight()
 const city=new T.Group(),trees=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial(),2)
 city.name='Prishtina';trees.name='Lindens · Linden';trees.castShadow=true
 trees.customDepthMaterial=new T.MeshDepthMaterial()
 trees.setMatrixAt(0,new T.Matrix4().makeTranslation(5,1,-3))
 trees.setMatrixAt(1,new T.Matrix4().makeTranslation(0,1,-3))
 sun.position.set(12,4,0);city.add(trees);scene.add(city,sun,sun.target)
 const pass=visibility(scene,sun,[],new T.Group())
 pass.prepare(camera,true,city)
 const depth=trees.getObjectByName('Shadow instances')
 assert.equal(trees.count,1);assert.equal(depth.count,2)
 assert.equal(depth.customDepthMaterial,trees.customDepthMaterial)
 assert(!trees.castShadow&&depth.visible&&depth.castShadow)
 assert(!camera.layers.test(depth.layers)&&sun.shadow.camera.layers.test(depth.layers))
 pass.restore()
 assert.equal(trees.count,2);assert(!depth.visible&&trees.castShadow)
})

test('the mirror keeps all reachable pavement samples including ripple offsets',async()=>{
 const {wetRows}=await import('../src/optics.js')
 const eye=new T.PerspectiveCamera(57,16/9,.055,780),v=new T.Vector3()
 let trimmed=false
 for(const x of [-32,-4,10,21,35])for(const pitch of [-.5,.176,.75,1.3])for(const yaw of [0,.3,1.3,3,4.7]){
  eye.position.set(x,-2.45,8)
  eye.rotation.set(pitch,yaw,Math.PI+.036,'YXZ')
  eye.updateMatrixWorld()
  const rows=wetRows(eye,396)
  if(rows<396)trimmed=true
  for(let i=-14;i<=27;i+=1.3)for(let j=-29;j<=29;j+=1.7){
   v.set(i,.004,j).project(eye)
   if(v.z>1||v.z< -1||Math.abs(v.x)>1.086||Math.abs(v.y)>1.142)continue
   assert(Math.min(396,(.5*v.y+.571)*396+1)<=rows)
  }
 }
 assert(trimmed)
})

test('a solid house screens grass until the camera crosses the wall',()=>{
 const scene=new T.Scene(),sun=new T.DirectionalLight(),camera=new T.PerspectiveCamera(68,1,.1,90)
 const g=new T.BoxGeometry(.2,.2,.2)
 g.userData.groundCover=true
 const grass=new T.InstancedMesh(g,new T.MeshStandardMaterial(),2)
 grass.setMatrixAt(0,new T.Matrix4().makeTranslation(23,.25,8))
 grass.setMatrixAt(1,new T.Matrix4().makeTranslation(23,.25,28))
 scene.add(grass,sun,sun.target)
 const pass=visibility(scene,sun,[],new T.Group())
 camera.position.set(23,1.5,32)
 for(let i=0;i<2;i++){
  pass.prepare(camera,true)
  assert.equal(grass.count,1)
  assert.equal(grass.instanceMatrix.array[14],28)
  pass.restore()
  assert.equal(grass.count,2)
 }
 camera.position.set(23,1.5,14)
 pass.prepare(camera,true)
 assert.equal(grass.count,1)
 assert.equal(grass.instanceMatrix.array[14],8)
 pass.restore()
})
