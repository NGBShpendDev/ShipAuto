// Close inspection of the same live scene at the normal village spawn.
// These are deliberately placed cameras, separate from the gameplay views.
const fs=require('node:fs')
const assert=require('node:assert/strict')
module.exports=async page=>{
 const folder=process.env.FRAMES||'previews/mahalla'
 fs.mkdirSync(folder,{recursive:true})
 await page.keyboard.press('Escape')
 const result=await page.evaluate(async()=>{
  const {renderer,scene,camera,me}=ship
  const {cameraPass}=await import('/src/optics.js')
  const render=cameraPass(renderer,false)
  window.inspectHouse=(eye,target,fov)=>{
   camera.fov=fov;camera.updateProjectionMatrix()
   camera.position.fromArray(eye);camera.lookAt(...target)
   render(scene,camera)
   return renderer.domElement.toDataURL('image/jpeg',.97).split(',')[1]
  }
  const fur=[]
  me.root.traverse(o=>{
   if(!o.name.startsWith('Guard hairs '))return
   const a=o.geometry.attributes
   let bad=0
   for(let i=0;i<a.position.count;i+=3){
    let total=0
    for(let n=0;n<4;n++){
     total+=a.skinWeight.getComponent(i,n)
     if(!o.skeleton.bones[a.skinIndex.getComponent(i,n)])bad++
    }
    if(!(Math.abs(total-1)<.0001))bad++
   }
   fur.push({count:a.position.count/3,bad,bound:o.skeleton===o.parent.skeleton})
  })
  return fur
 })
 console.log(result)
 assert(result.length===2&&result.every(item=>item.count>5000&&!item.bad&&item.bound))
 for(const [name,eye,target,fov] of [
  ['Portrait',[-1.93,1.81,4.41],[-1.21,1.68,5.43],34],
  ['Leather',[-.63,1.62,6.16],[-1.21,1.43,5.45],37],
  ['Gallery',[-1.94,1.73,.43],[-4,2.36,-5.87],54],
  ['Mahalla',[11.29,3.04,3.15],[-1.4,2.26,-3.4],46],
  ['Rruga',[6.14,1.57,9.63],[10.3,1.64,-11.37],47],
  ['Farmhouse',[17,1.73,12.02],[24,3.15,20],48]
 ]){
  const data=await page.evaluate(input=>inspectHouse(...input),[eye,target,fov])
  fs.writeFileSync(folder+'/'+name+'.jpg',Buffer.from(data,'base64'))
 }
}
