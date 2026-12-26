// Measure presented gameplay frames at full drawing-buffer resolution.
// Run with PORT=4269 node tests/framebudget.cjs and a running workspace server.
const {chromium}=require('playwright')
const fs=require('node:fs')
const assert=require('node:assert/strict')
const out=process.env.FRAMES||'previews/wildlife'
fs.mkdirSync(out,{recursive:true})
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist','--use-angle=metal']})
 try{
 const page=await b.newPage({viewport:{width:2560,height:1440},deviceScaleFactor:1})
 const errors=[]
 page.on('response',r=>{if(r.status()>=400)console.error(r.status(),r.url())})
 page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
 page.on('console',m=>{if(m.type()==='error'){console.error(m.text().slice(-900));errors.push(m.text().slice(0,160))}})
 if(process.env.REFERENCE){
  // Replay the very same workspace and actors without visibility optimizations.
  assert(process.env.FRAMES,'Choose a separate FRAMES folder for the reference pass')
  await page.route('**/src/visibility.js',r=>r.fulfill({contentType:'text/javascript',
   body:'export function terrainRange(){}; export function visibility(){return {prepare(){},restore(){}};}; export function batchShadows(){}'}))
 }
 await page.goto('http://127.0.0.1:'+(process.env.PORT||4269)+'/')
 await page.waitForFunction(()=>window.ship?.stats.frames>=4,null,{timeout:120000})
 await page.keyboard.press('w')
 await page.waitForFunction(()=>window.ship?.stats.frames>55,null,{timeout:120000})
 const info=await page.evaluate(()=>{
  const {renderer:r,scene:s}=ship,gl=r.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info')
  const main=r.render.bind(r)
  const totals={}
  r.render=(scene,camera)=>{
   const kind=scene!==s?'post':camera===ship.camera?'scene':'extra',n=r.info.render
   const c=n.calls,t=n.triangles,at=performance.now()
   main(scene,camera)
   const v=totals[kind]??={ms:0,n:0,c:0,t:0}
   v.ms+=performance.now()-at;v.n++;v.c+=n.calls-c;v.t+=n.triangles-t
  }
  window.totals=totals
  return {width:gl.drawingBufferWidth,height:gl.drawingBufferHeight,GPU:ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),aa:gl.getContextAttributes().antialias,shadows:r.shadowMap.enabled}
 })
 console.log(info)
 assert(info.width===2560&&info.height===1440&&info.shadows)
 const log=[]
 async function measure(view,ms=4500){
  const result=await page.evaluate(async ms=>{
   for(const k in totals)delete totals[k]
   const start=performance.now(),f=ship.stats.frames
   let prev=start,gaps=[]
   while(performance.now()-start<ms){
    await new Promise(requestAnimationFrame)
    const now=performance.now()
    gaps.push(now-prev);prev=now
   }
   const fps=(ship.stats.frames-f)*1000/(prev-start)
   gaps.sort((a,b)=>a-b)
   const renders={}
   for(const [k,v] of Object.entries(totals))renders[k]=[+(v.ms/v.n).toFixed(2),Math.round(v.c/v.n),Math.round(v.t/v.n)]
   return {fps:+fps.toFixed(2),frames:ship.stats.frames-f,p95:+gaps[Math.floor(gaps.length*.95)].toFixed(2),over25:gaps.filter(n=>n>25).length,renders}
  },ms)
  console.log(view,JSON.stringify(result))
  log.push({view,...result})
  await page.screenshot({path:out+'/'+view+'.jpg',quality:94})
 }
 await measure('Yard')
 await page.keyboard.down('w')
 await measure('Approach',2200)
 await page.keyboard.up('w')
 await page.evaluate(()=>{
  ship.p.set(21.5,0,8.4)
  dispatchEvent(new MouseEvent('mousemove',{buttons:1,movementX:69}))
 })
 await page.waitForTimeout(1200)
 await measure('Pasture')
 await page.evaluate(()=>ship.p.set(10,0,6))
 await page.waitForTimeout(900)
 await measure('Street')
 await page.keyboard.press('n')
 await page.waitForFunction(()=>ship.stats.life.night)
 await page.waitForTimeout(350)
 if(!await page.evaluate(()=>ship.stats.wet))await page.keyboard.press('t')
 await page.waitForTimeout(2400)
 assert(await page.evaluate(()=>ship.stats.wet&&ship.stats.night))
 await measure('NightRain')
 fs.writeFileSync(out+'/frames.json',JSON.stringify({reference:!!process.env.REFERENCE,info,log},null,2))
 assert.deepEqual(errors,[])
 }finally{await b.close()}
})()
