// Exercise the full game. No low preset, altered game speed or simulated rAF.
// Set FRAMES to a new directory and PORT to the active collection server.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs')
const out=process.env.FRAMES||'previews/night-drive'
fs.mkdirSync(out,{recursive:true})
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist','--use-angle=metal']})
 const p=await b.newPage({viewport:{width:2560,height:1440},deviceScaleFactor:1})
 const errors=[],log=[]
 p.setDefaultTimeout(100000)
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 p.on('console',m=>{if(m.type()==='error'){console.error(m.text().slice(-450));errors.push(m.text().slice(0,100))}})
 const key=k=>p.keyboard.press(k),click=name=>p.getByRole('button',{name,exact:true}).first().click()
 const at=async(x,z)=>{await p.evaluate(([x,z])=>ship.p.set(x,0,z),[x,z]);await p.waitForTimeout(900)}
 try{
 await p.goto('http://127.0.0.1:'+(process.env.PORT||4269)+'/')
 await p.waitForFunction(()=>window.ship?.stats.frames>=4)
 await key('w');await p.waitForFunction(()=>ship.stats.frames>60)
 const info=await p.evaluate(()=>{
  const r=ship.renderer,gl=r.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info')
  window.samples=[]
  const render=r.render
  r.render=function(s,c){
   const n=r.info.render,b=n.calls,t=n.triangles,start=performance.now(),target=r.getRenderTarget()
   render.apply(this,arguments)
   if(s===ship.scene){
    samples.push({main:c===ship.camera,ms:performance.now()-start,draws:n.calls-b,tris:n.triangles-t,width:target?.width,height:target?.height,samples:target?.samples})
   }
  }
  return {gpu:ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),width:gl.drawingBufferWidth,height:gl.drawingBufferHeight,aa:gl.getContextAttributes().antialias,shadow:r.shadowMap.enabled}
 })
 console.log(info)
 assert(info.width===2560&&info.height===1440&&info.aa&&info.shadow)
 async function run(name,walk=false){
  if(walk)await p.keyboard.down('w')
  const data=await p.evaluate(async ms=>{
   const next=()=>new Promise(requestAnimationFrame)
   let last=await next(),start=last,frames=ship.stats.frames,from=ship.p.clone(),gaps=[],wet=true
   samples.length=0
   do{
    const now=await next()
    gaps.push(now-last)
    last=now
    wet&&=ship.stats.wet&&ship.stats.night
   }while(last-start<ms)
   const count=ship.stats.frames-frames
   gaps.sort((a,b)=>a-b)
   const num=n=>+n.toFixed(2)
   function budget(set){
    if(!set.length)return
    const mean=k=>num(set.reduce((sum,o)=>sum+o[k],0)/set.length)
    return {n:set.length,cpu:mean('ms'),draws:mean('draws'),triangles:mean('tris'),buffer:[set[0].width,set[0].height,set[0].samples]}
   }
   return {district:ship.stats.district,wetNight:wet,fps:num(1000*count/(last-start)),count,metres:num(from.distanceTo(ship.p)),
    p95:num(gaps[Math.floor(gaps.length*.95)]),p99:num(gaps[Math.floor(gaps.length*.99)]),over25:gaps.filter(x=>x>25).length,
    main:budget(samples.filter(v=>v.main)),other:budget(samples.filter(v=>!v.main))}
  },walk?2300:Number(process.env.MS||5000))
  if(walk)await p.keyboard.up('w')
  log.push({name,...data});console.log(name,JSON.stringify(data))
  fs.writeFileSync(out+'/timing.json',JSON.stringify({info,log},null,2))
  assert.deepEqual(data.main.buffer,[2560,1440,2])
  if(name!=='Day')assert(data.wetNight)
  await p.screenshot({path:out+'/'+name+'.jpg',quality:92})
  if(process.env.PROFILE&&!walk)await require('./night-profile.cjs')(p,name,out)
 }
 async function rain(){
  if(!await p.evaluate(()=>ship.stats.night))await key('n')
  await p.waitForFunction(()=>ship.stats.night&&ship.stats.life.night)
  await p.waitForTimeout(450)
  if(!await p.evaluate(()=>ship.stats.wet))await key('t')
  await p.waitForFunction(()=>ship.stats.wet&&ship.stats.night)
  await p.waitForTimeout(3000)
 }
 await run('Day')
 await rain()
 await run('Yard')
 await run('Walk',true)
 await at(21.5,8.4)
 await run('Pasture')
 await at(10,6)
 await run('Road')
 if(!process.env.VILLAGE){
  await key('m');await p.getByLabel('Cousin name').fill('Dren');await click('Play solo')
  await p.waitForFunction(()=>!!ship.stats.radio)
  for(const [city,gate,point] of [['Prishtina',[.8664,-117],[0,5]],['Gjlian',[0,35],[-19.6,-24]]]){
   await at(...gate)
   await p.waitForFunction(()=>document.querySelector('#prompt').textContent.includes('minibus'))
   await key('e');await click(city)
   await p.waitForFunction(city=>ship.stats.district===city&&!document.querySelector('dialog[open]')&&document.querySelector('#district').textContent===city.toUpperCase(),city)
   await at(...point)
   await rain();await run(city);await run(city+'Walk',true)
  }
 }
 assert.deepEqual(errors,[])
 }catch(e){console.error(await p.evaluate(()=>[window.ship?.stats?.district,document.body.innerText.slice(0,460)]));throw e}
 finally{await b.close()}
})()
