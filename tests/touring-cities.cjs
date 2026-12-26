// Use an isolated browser and move to the gates to exercise both city scenes.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--use-angle=metal']})
 const page=await browser.newPage({viewport:{width:1240,height:800}})
 page.setDefaultTimeout(45000)
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.error(e)})
 const key=k=>page.keyboard.press(k)
 const click=name=>page.getByRole('button',{name,exact:true}).first().click()
 const at=async(x,z)=>{await page.evaluate(([x,z])=>ship.p.set(x,0,z),[x,z]);await page.waitForTimeout(550)}
 try{
  await page.goto('http://127.0.0.1:'+process.env.PORT+'/?low')
  await page.waitForFunction(()=>window.ship?.stats.frames>4)
  await key('m');await page.getByLabel('Cousin name').fill('Dren');await click('Play solo')
  await page.waitForFunction(()=>!!ship.stats.radio)
  for(const [city,gate,course,note,point,n] of [
   ['Prishtina',[.8664,-117],'Around the block','Under the bridge',[0,5],1],
   ['Gjlian',[0,35],'Market metronome','Seeds for next year',[-19.6,-24],2]
  ]){
   await at(...gate)
   await page.waitForFunction(()=>document.querySelector('#prompt').textContent.includes('minibus'))
   await key('e');await click(city)
   await page.waitForFunction(d=>ship.stats.district===d&&!document.querySelector('dialog[open]')&&document.querySelector('#district').textContent===d.toUpperCase(),city)
   await page.waitForTimeout(500)
   await key('i');await click('Pace rally')
   await page.locator('.tourList button').filter({hasText:course}).click()
   if(process.env.SHIP_SHOTS)await page.screenshot({path:process.env.SHIP_SHOTS+'/tour-'+city+'.jpg',quality:90})
   await click('Field notes')
   await page.locator('.tourList button').filter({hasText:note}).click()
   await click('Track challenge');await at(...point);await key('y')
   await page.waitForFunction(k=>ship.stats.tour.completed===k,n)
   console.log(city,'atlas, rally preview and field note passed.')
  }
  assert.deepEqual(errors,[])
 }catch(e){
  console.error(await page.evaluate(()=>[window.ship?.stats?.tour,document.body.innerText.slice(0,700)]))
  throw e
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
