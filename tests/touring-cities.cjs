// Use an isolated browser and move to the gates to exercise both city scenes.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--use-angle=metal']})
 const page=await browser.newPage({viewport:{width:1240,height:800}})
 page.setDefaultTimeout(90000)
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
  await at(-16,6);await key('y')
  await page.waitForFunction(()=>ship.stats.tour.completed===1)
  await at(-5.9,-8.2);await key('Enter');await click('Letter desk')
  await page.waitForFunction(()=>ship.stats.life.projects===1)
  for(const [city,gate,course,note,point,n] of [
   ['Prishtina',[.8664,-117],'Around the block','Under the bridge',[0,5],2],
   ['Gjlian',[0,35],'Market metronome','Seeds for next year',[-19.6,-24],3]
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
   const [x,z,offer,deskX,deskZ]=city==='Prishtina'?[2.1,17.9,'Book swap',4,3]:[-22,-23,'Orchard apples',-19,-9]
   await at(x,z);await key('Enter');await click(offer)
   await page.waitForFunction(k=>ship.stats.life.projects===k,n)
   await at(deskX,deskZ)
   await page.waitForFunction(name=>ship.scene.getObjectByName(name)?.visible,offer)
   await key('Enter');await page.getByRole('button',{name:'Start sound check'}).waitFor()
   await key('i')
   console.log(city,'atlas, rally preview, note, project and local radio booth passed.')
  }
  await key('m');await click('Story')
  await page.getByText('0 / 19 chapters',{exact:true}).waitFor()
  await page.getByText(/Two extra chapters unlocked/).waitFor()
  if(process.env.SHIP_SHOTS)await page.screenshot({path:process.env.SHIP_SHOTS+'/life-unlocked.jpg',quality:90})
  await click('Journal')
  for(const name of ['Letter desk','Book swap','Orchard apples'])assert((await page.locator('.routeContents').innerText()).includes(name))
  console.log('All three district projects unlocked Sunday and reached the journal.')
  assert.deepEqual(errors,[])
 }catch(e){
  console.error(await page.evaluate(()=>[window.ship?.stats?.tour,document.body.innerText.slice(0,700)]))
  throw e
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
