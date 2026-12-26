const {chromium}=require('playwright')
const {randomBytes}=require('node:crypto')
const assert=require('node:assert/strict')
const base='http://127.0.0.1:'+process.env.PORT+'/?low'
const name='P'+randomBytes(5).toString('hex'),password=randomBytes(10).toString('hex')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--use-angle=metal']})
 const errors=[]
 try{
  async function device(signup){
   const p=await browser.newPage({viewport:{width:1180,height:770}})
   p.on('pageerror',e=>{console.log(e.message.slice(0,180));errors.push(e.message)})
   p.setDefaultTimeout(95000)
   if(signup)await p.addInitScript(()=>{
    localStorage.setItem('shipauto.home.v1',JSON.stringify({xp:800,color:2,credits:{village:[0]},bays:['diesel']}))
    localStorage.gumnshitaStep='1'
   })
   await p.goto(base)
   await p.waitForFunction(()=>window.ship?.stats.frames>1)
   await p.keyboard.press('h')
   await p.locator('#estate [data-player]').click()
   if(signup){
    await p.click('#playerAccount [data-do=create]')
    await p.check('#playerAccount [name=import]')
   }
   await p.fill('#playerForm [name=name]',name)
   await p.fill('#playerForm [name=password]',password)
   await Promise.all([p.waitForEvent('load'),p.click('#playerForm button.solid')])
   await p.waitForFunction(()=>window.ship?.stats.frames>1)
   assert.equal(await p.evaluate(()=>ship.stats.xp),800)
   return p
  }
  const a=await device(true)
  console.log('Registered and copied guest progress')
  await a.keyboard.press('h')
  await a.click('#estate [data-action="color:1"]')
  await a.click('#estate nav [data-action=Garage]')
  await a.click('#estate [data-action="car:1"]')
  await a.click('#estate [data-action=park]')
  await a.click('#estate [data-player]')
  await a.click('#playerAccount [data-do=sync]')
  await a.waitForFunction(()=>document.querySelector('#playerAccount [data-save-status]')?.innerText.startsWith('Synced'))
  await a.close()
  const b=await device(false)
  assert.equal(await b.evaluate(()=>localStorage.getItem('shipauto.home.v1')),null)
  assert.equal(await b.evaluate(()=>ship.cars[1].position.x),-14)
  await b.keyboard.press('h')
  assert.ok(await b.locator('#estate [data-action="color:1"] svg').count())
  assert.deepEqual(errors,[])
  console.log('Second browser restored XP, upgraded property, both cars and accent lighting')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
