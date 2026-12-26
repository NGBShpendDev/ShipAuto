// Run against the root game with CAMPAIGN_DB=:memory: and a fresh browser profile.
const { chromium }=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--use-angle=metal']})
 const page=await browser.newPage({viewport:{width:1240,height:800}})
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 page.on('response',r=>{if(r.status()>=400)console.error(r.status(),r.url().split('?')[0])})
 page.setDefaultTimeout(35000)
 const press=k=>page.keyboard.press(k)
 const click=name=>page.getByRole('button',{name,exact:true}).first().click()
 const shot=async name=>{if(process.env.SHIP_SHOTS)await page.screenshot({path:process.env.SHIP_SHOTS+'/radio-'+name+'.jpg',quality:85})}
 const place=async(x,z)=>{await page.evaluate(([x,z])=>ship.p.set(x,0,z),[x,z]);await page.waitForTimeout(400)}
 const check=async o=>page.waitForFunction(o=>Object.entries(o).every(([k,v])=>window.ship?.stats.radio?.[k]===v),o)
 const track=async name=>{
  await press('m');await click('Free roam')
  await page.locator('.routeItem').filter({hasText:name}).locator('button').first().click()
 }
 try{
  await page.goto('http://127.0.0.1:'+(process.env.PORT||4396)+'/?low')
  await page.waitForFunction(()=>window.ship?.stats.frames>1)
  await press('m')
  await page.getByLabel('Cousin name').fill('Bora')
  await click('Play solo')
  await check({chapter:0})
  await place(-16,6);await press('q');await check({route:'crumbs'})
  await press('m');await click('Story');await shot('story')
  await click('Free roam');await shot('routes')
  await page.locator('.routeItem').filter({hasText:'A trail of flour'}).locator('button').first().click()
  for(const [i,[x,z]] of [[-16,6],[0,2],[22,5],[18,35]].entries()){
   await place(x,z);await press('e')
   if(i<3)await check({route:'crumbs',stop:i+1})
   else await check({pin:''})
  }
  assert.equal(await page.evaluate(()=>ship.stats.objective),'call')
  await track('Before the village')
  await place(-10,32);await press('e');await click('Save photo');await check({route:'dawn',stop:1})
  await track('Dead air')
  await place(-10,0);await press('e')
  await page.waitForSelector('.routeBook input[type=range]');await shot('dial')
  await page.locator('.routeBook input').evaluate(async input=>{
   const {frequency}=await import('/radio/adapter/radio.js')
   input.value=frequency('relay',0);input.dispatchEvent(new Event('input'))
  })
  await click('Lock signal');await check({route:'relay',stop:1})
  await page.reload();await check({route:'relay',stop:1})
  await press('m');await click('Photos')
  assert.equal(await page.locator('.routeBook img').count(),1)
  await click('Story');await click('Follow story')
  await place(0,0);await press('e')
  await page.waitForFunction(()=>ship.stats.objective==='borrow')
  assert.deepEqual(errors,[])
  console.log('Main game, route handoff, photos, tuning, reload and return to the family story passed.')
 }catch(e){
   console.error(await page.evaluate(()=>[window.ship?.stats?.radio,document.body.innerText.slice(0,900)]))
   await shot('error');throw e
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
