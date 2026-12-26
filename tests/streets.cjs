// Run via node tests/radio-check.mjs streets. Only the test browser is moved.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const out=process.env.STREET_DIR
if(out)fs.mkdirSync(out,{recursive:true})
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist','--use-angle=metal','--enable-unsafe-swiftshader']})
 const page=await b.newPage({viewport:{width:1360,height:800}})
 page.setDefaultTimeout(120000)
 const errors=[]
 page.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
 page.on('console',m=>{if(m.type()==='error'){console.error(m.text().slice(-1000));errors.push(m.text().slice(0,100))}})
 const key=k=>page.keyboard.press(k)
 const place=async(x,z)=>{await page.evaluate(([x,z])=>ship.p.set(x,0,z),[x,z]);await page.waitForTimeout(320)}
 const click=name=>page.getByRole('button',{name,exact:true}).first().click()
 const report={}
 async function frame(name,x,z,yaw,pitch,night=false,wet=false){
  await page.evaluate(async()=>{
   const n=ship.stats.frames
   while(ship.stats.frames<n+12)await new Promise(requestAnimationFrame)
  })
  await place(x,z)
  const state=await page.evaluate(()=>({view:ship.stats.eyeView,night:ship.stats.night}))
  for(let i=0;i<4&&night!==await page.evaluate(()=>ship.stats.night);i++){await key('n');await page.waitForTimeout(350)}
  if(await page.evaluate(()=>ship.stats.wet)!==wet)await key('t')
  if(state.view)await key('v')
  for(let i=0;i<4&&!await page.evaluate(()=>ship.stats.eyeView);i++){await key('v');await page.waitForTimeout(200)}
  await page.evaluate(([yaw,pitch])=>{
   for(let i=0;i<12;i++){
    const d=ship.stats.yaw-yaw
    dispatchEvent(new MouseEvent('mousemove',{buttons:1,movementX:Math.round(Math.atan2(Math.sin(d),Math.cos(d))/.003),movementY:i?0:Math.round((pitch-.065)/.0023)}))
   }
  },[yaw,pitch])
  await page.waitForFunction(([n,w])=>ship.stats.night===n&&ship.stats.wet===w&&ship.stats.eyeView,[night,wet],{timeout:8000})
  report[name]=await page.evaluate(async()=>{
   const {renderer:r}=ship,frames=[],calls=[],tris=[]
   const start=ship.stats.simTime
   let now=performance.now()
   while(frames.length<16){
    const then=await new Promise(requestAnimationFrame)
    if(ship.stats.simTime-start>1.2){
     frames.push(then-now);calls.push(r.info.render.calls);tris.push(r.info.render.triangles)
    }
    now=then
   }
   const med=a=>a.sort((x,y)=>x-y)[a.length>>1]
   return {panes:ship.scene.getObjectByName(ship.stats.district)?.userData.streetPanes,ms:+med(frames).toFixed(1),calls:med(calls),triangles:med(tris)}
  })
  if(out)await page.screenshot({path:out+'/'+name+'.jpg',quality:94})
  console.log(name,report[name])
 }
 try{
  await page.goto('http://127.0.0.1:'+process.env.PORT+'/?play'+(process.env.LOW?'&low':''))
  await page.waitForFunction(()=>window.ship?.stats.frames>=3)
  if(await page.locator('#startGame').isVisible())await page.locator('#startGame').click()
  await page.addStyleTag({content:'body>*:not(canvas,dialog){visibility:hidden!important} dialog *{visibility:visible!important}'})
  await key('m');await page.getByLabel('Cousin name').fill('Ada');await click('Play solo')
  await page.waitForFunction(()=>!!ship.stats.radio)
  await frame('village',.6,2.4,.38,-.085)
  await frame('courtyard',.6,2.4,.38,-.085,true,true)
  for(const [city,x,z] of [['Prishtina',.8664,-117],['Gjlian',0,35]]){
   console.log('gate',city);await place(x,z)
   await page.waitForFunction(()=>document.querySelector('#prompt').textContent.includes('minibus'))
   await key('e');await click(city);console.log('loading',city)
   await page.waitForFunction(d=>ship.stats.district===d&&!document.querySelector('dialog[open]')&&document.querySelector('#district').textContent===d.toUpperCase(),city)
   if(city==='Prishtina'){
    await frame('passage',-1.6,29,-.18,-.1)
    await frame('dardania',-3,46.8,-.63,-.21)
    await frame('after-dark',-3,46.8,-.63,-.21,true,true)
    await frame('cafe',-1.6,29,-.18,-.1,true,true)
   }else{
    await frame('square',-9,4,.72,-.09)
    await frame('boulevard',4.1,12,-.65,-.13,true,true)
   }
  }
  if(out)fs.writeFileSync(out+'/capture.json',JSON.stringify(report,null,2)+'\n')
  assert.deepEqual(errors,[])
 }catch(e){console.log(await page.evaluate(()=>[ship?.stats.district,ship?.stats.life,ship?.stats.eyeView,ship?.stats.yaw,document.querySelector('dialog[open]')?.innerText]));throw e}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
