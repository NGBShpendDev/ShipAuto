// Run against the root game with CAMPAIGN_DB=:memory: and a fresh browser profile.
const { chromium }=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--use-angle=metal']})
 const page=await browser.newPage({viewport:{width:1240,height:800}})
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 page.on('response',r=>{if(r.status()>=400)console.error(r.status(),r.url().split('?')[0])})
 page.setDefaultTimeout(90000)
 const press=k=>page.keyboard.press(k)
 const click=name=>page.getByRole('button',{name,exact:true}).first().click()
 const shot=async name=>{if(process.env.SHIP_SHOTS)await page.screenshot({path:process.env.SHIP_SHOTS+'/life-'+name+'.jpg',quality:85})}
 const place=async(x,z)=>{await page.evaluate(([x,z])=>ship.p.set(x,0,z),[x,z]);await page.waitForTimeout(400)}
 page.on('console',m=>{if(m.type()==='error'&&/shader|webgl/i.test(m.text()))errors.push(m.text())})
 const boot=()=>page.waitForFunction(()=>window.ship?.stats.frames>1)
 try{
  await page.goto('http://127.0.0.1:'+process.env.PORT+'/?low')
  await boot()
  await press('n')
  await page.waitForFunction(()=>ship.stats.night)
  await press('t')
  await page.waitForFunction(()=>ship.stats.wet)
  await press('n');await press('i');await click('Neighbours');await shot('desk');await press('i')
  await place(-16,6);await press('y')
  await page.waitForFunction(()=>ship.stats.tour.completed===1)
  await press('m');await page.getByLabel('Cousin name').fill('Bora');await click('Play solo')
  await page.waitForFunction(()=>!!ship.stats.radio)
  await place(-5.9,-8.2);await press('Enter')
  await page.waitForSelector('.talking')
  await shot('neighbours');await click('Bread exchange')
  await page.waitForFunction(()=>ship.stats.life.projects===1&&ship.scene.getObjectByName('Bread exchange')?.visible)
  await place(-13.7,4.5)
  await page.evaluate(()=>{
   for(let i=0;i<12;i++){
    const offset=ship.stats.yaw-Math.PI
    dispatchEvent(new MouseEvent('mousemove',{buttons:1,movementX:Math.round(Math.atan2(Math.sin(offset),Math.cos(offset))/.003)}))
   }
  })
  if(!await page.evaluate(()=>ship.stats.eyeView))await press('v')
  await page.waitForTimeout(1400)
  await shot('booth')
  await press('n')
  await page.waitForFunction(()=>!document.querySelector('#dialog').textContent.trim()||parseFloat(getComputedStyle(document.querySelector('#dialog')).opacity)<.1||ship.stats.life.minute>1343)
  await shot('night')
  await press('n')
  await place(-13.7,6.1)
  const before=await page.evaluate(()=>ship.stats.xp)
  await press('Enter');await click('Start sound check')
  await shot('mix')
  for(let i=0;i<3;i++){
   await page.locator('.mixDesk input').evaluateAll(inputs=>inputs.forEach(el=>{
    el.value=parseFloat(el.parentElement.querySelector('span').style.getPropertyValue('--target'))
    el.dispatchEvent(new Event('input'))
   }))
   await click('Print take')
  }
  assert.equal(await page.evaluate(()=>ship.stats.xp),before+95)
  await press('i')
  await place(24,-11);await press('Enter');await click('School van')
  await page.waitForFunction(()=>ship.stats.life.projects===2)
  await page.reload();await boot()
  await page.waitForFunction(()=>ship.stats.life.projects===2)
  assert.equal(await page.evaluate(()=>ship.stats.xp),before+95)
  await press('m');await click('Story');await click('Meet the neighbours')
  await page.waitForSelector('.neighbourTop');await press('i')
  assert.deepEqual(errors,[])
  console.log('Checked clock, rain, passport carry-over, booth, recording, two projects and reload.')
 }catch(e){
  await shot('error');console.error(await page.evaluate(()=>[document.body.innerText.slice(-470),window.ship?.stats.life]));throw e
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
