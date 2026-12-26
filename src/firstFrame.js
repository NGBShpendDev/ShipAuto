import {Frustum,Matrix4,Scene} from 'three'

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
