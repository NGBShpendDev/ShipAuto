// Render each pose twice in the same JS task so the weather, frame clock,
// traffic, shadow focus and skeletons are identical. Test-only instrumentation.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist','--use-angle=metal']})
 try{
  const page=await b.newPage({viewport:{width:960,height:540}})
  page.on('pageerror',e=>console.error(e))
  await page.route('**/src/visibility.js',async route=>{
   const response=await route.fetch()
   const body=(await response.text()).replace('return {prepare,restore}','return window.pass={prepare,restore}')
   await route.fulfill({response,body})
  })
  await page.goto('http://127.0.0.1:'+(process.env.PORT||4269)+'/')
  await page.waitForFunction(()=>window.ship?.stats.frames>=4,null,{timeout:120000})
  await page.keyboard.press('w')
  await page.waitForFunction(()=>ship.stats.frames>24)
  if(process.env.NIGHT){
   await page.keyboard.press('n')
   await page.waitForFunction(()=>ship.stats.life.night)
   await page.waitForTimeout(450)
   if(!await page.evaluate(()=>ship.stats.wet))await page.keyboard.press('t')
   await page.waitForTimeout(3000)
   assert(await page.evaluate(()=>ship.stats.night&&ship.stats.wet))
  }
  const report=await page.evaluate(async()=>{
   const {scene,renderer,camera}=ship
   const {cameraPass}=await import('/src/optics.js')
   const render=cameraPass(renderer,false)
   const gl=renderer.getContext(),c=camera.clone()
   function pixels(){
    render(scene,c)
    const {drawingBufferWidth:w,drawingBufferHeight:h}=gl
    const a=new Uint8Array(w*h*4)
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,a)
    return a
   }
   const list=[]
   for(const [x,z,yaw] of [[-1,9,.21],[-1,2,2.89],[10,6,0],[10,-15,-2.4],[16,2,-1.19],[22,11,.11],[22,28,0],[30,-12,1.57]]){
    c.position.set(x,2.1,z);c.rotation.set(-.16,yaw,0,'YXZ')
    const ref=pixels()
    pass.prepare(c,true)
    let image
    try{image=pixels()}finally{pass.restore()}
    let changed=0,worst=0
    for(let i=0;i<ref.length;i+=4){
     const delta=Math.max(...[0,1,2].map(j=>Math.abs(ref[i+j]-image[i+j])))
     if(delta>4)changed++
     worst=Math.max(delta,worst)
    }
    list.push({x,z,changed,worst,pixels:ref.length/4})
   }
   return list
  })
  console.table(report)
  assert(report.every(s=>s.changed/s.pixels<.001))
 }finally{await b.close()}
})()
