import {Frustum,Matrix4,OrthographicCamera,Scene,WebGLRenderTarget} from 'three'

// Submit the expensive programs before the driver needs to draw with them.
// Borrow only renderable references, never reparent objects or change layers.
// Compiling against the active colour target matters for HDR and tone mapping.
export async function firstFrame(renderer,scene,camera,target){
 if(!renderer.extensions.has('KHR_parallel_shader_compile'))return
 scene.updateMatrixWorld()
 const frustum=new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
 const batch=new Scene(),seen=new Set(),textures=new Set()
 scene.traverseVisible(o=>{
  if(!o.isMesh&&!o.isPoints&&!o.isLine)return
  if(seen.has(o.material))return
  if(o.frustumCulled&&!o.isSkinnedMesh&&!frustum.intersectsObject(o))return
  seen.add(o.material)
  batch.children.push(o)
  if(!Array.isArray(o.material))for(const k of ['map','normalMap','roughnessMap','aoMap','alphaMap','bumpMap']){
   const tex=o.material[k]
   if(tex?.isTexture&&!tex.isRenderTargetTexture&&tex.image?.width&&tex.version>0)textures.add(tex)
  }
 })
 const prev=renderer.getRenderTarget()
 let ready
 try{
  if(target)renderer.setRenderTarget(target)
  ready=renderer.compileAsync(batch,camera,scene)
 }finally{renderer.setRenderTarget(prev)}
 // Overlap independent uploads with program linking. Yield regularly so that
 // keyboard input, queued Play and the current progress screen remain live.
 let start=performance.now()
 for(const tex of textures){
  renderer.initTexture(tex)
  if(performance.now()-start>9){
   if(globalThis.scheduler?.yield)await scheduler.yield()
   else await new Promise(resolve=>setTimeout(resolve,0))
   start=performance.now()
  }
 }
 await ready
}

const maps=['map','normalMap','roughnessMap','aoMap','alphaMap','bumpMap','emissiveMap','metalnessMap']
const frame=()=>new Promise(resolve=>setTimeout(resolve,4))
// Every combination that needs its own shader program, once each.
export function variants(root,skip=()=>false){
 const seen=new Set(),list=[]
 const visit=o=>{
  if(skip(o))return
  const m=o.material
  if(m&&(o.isMesh||o.isPoints||o.isLine||o.isSprite)){
   for(const part of Array.isArray(m)?m:[m]){
    const key=[part.uuid,o.isInstancedMesh?1:0,o.instanceColor?1:0,o.isSkinnedMesh?1:0,o.receiveShadow?1:0,o.geometry?.morphAttributes?.position?1:0,...Object.keys(o.geometry?.attributes||{}).sort()].join()
    if(!seen.has(key)){seen.add(key);list.push(o)}
   }
  }
  for(const child of o.children)visit(child)
 }
 visit(root)
 return list
}

// Prepare everything beyond the opening view, a few milliseconds at a time.
// With enter() the lights of the destination decide which programs are built.
export async function warm(renderer,scene,camera,target,root,{skip,enter,slice=5,limit=5000}={}){
 if(!renderer.extensions.has('KHR_parallel_shader_compile'))return 0
 const objects=variants(root,skip),textures=new Set(),waits=[],began=performance.now()
 for(const o of objects)for(const m of [o.material].flat())for(const k of maps){
  const tex=m[k]
  if(tex?.isTexture&&!tex.isRenderTargetTexture&&tex.image?.width&&tex.version>0)textures.add(tex)
 }
 let start=performance.now(),n=0
 while(n<objects.length&&performance.now()-began<limit){
  const batch=new Scene(),group=[]
  // Compile only these materials. Children were listed on their own.
  for(const o of objects.slice(n,n+6)){
   const proxy=Object.create(o,{children:{value:[]}})
   group.push(proxy)
  }
  batch.children.push(...group);n+=6
  const prev=renderer.getRenderTarget(),leave=enter?.()
  try{
   if(target)renderer.setRenderTarget(target)
   waits.push(renderer.compileAsync(batch,camera,scene).catch(()=>{}))
  }finally{renderer.setRenderTarget(prev);leave?.()}
  if(performance.now()-start>slice){await frame();start=performance.now()}
 }
 for(const tex of textures){
  renderer.initTexture(tex)
  if(performance.now()-start>slice){await frame();start=performance.now()}
 }
 await Promise.race([Promise.all(waits),new Promise(resolve=>setTimeout(resolve,limit))])
 return objects.length
}

// Draw a whole district once into a thumbnail so its geometry reaches the
// graphics card behind the cover screen, not on the first turn of the head.
export function prime(renderer,scene,camera,{x=0,z=0,span=800}={}){
 const tiny=new WebGLRenderTarget(8,8),eye=new OrthographicCamera(-span,span,span,-span,1,900)
 eye.position.set(x,500,z);eye.lookAt(x,0,z);eye.updateMatrixWorld()
 const prev=renderer.getRenderTarget(),auto=renderer.shadowMap.autoUpdate
 try{
  renderer.shadowMap.autoUpdate=false
  renderer.setRenderTarget(tiny);renderer.render(scene,eye)
 }finally{
  renderer.setRenderTarget(prev);renderer.shadowMap.autoUpdate=auto;tiny.dispose()
 }
}
