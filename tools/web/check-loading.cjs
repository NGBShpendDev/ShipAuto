// Serve dist/web locally and check the menu while a critical asset is held.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const url=new URL(process.env.VILLAGE_URL||'http://127.0.0.1:4178/')
assert(['localhost','127.0.0.1','[::1]'].includes(url.hostname))
async function test(){
  const browser=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist']})
  try{
    const page=await browser.newPage({viewport:{width:2560,height:1440}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
    let release
    const hold=new Promise(resolve=>{release=resolve})
    await page.route('**/packs/people.*.bin',async route=>{
      await hold
      await route.continue()
    })
    await page.goto(url.href,{waitUntil:'domcontentloaded'})
    const play=page.locator('#startGame')
    await play.waitFor({state:'visible',timeout:10000})
    assert.equal(await page.locator('#loading.ready').count(),0)
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    assert.equal(await page.locator('#frontCampaign[data-queued]').count(),1)
    await page.keyboard.press('Escape')
    assert.equal(await page.locator('[data-queued]').count(),0)
    await play.click()
    assert.equal(await page.locator('#startGame[data-queued]').count(),1)
    if(process.env.SHIP_SHOTS)await page.screenshot({path:process.env.SHIP_SHOTS+'/queued.jpg',quality:88})
    release()
    await page.waitForFunction(()=>window.ship?.stats.frames>5&&document.getElementById('loading').hidden,null,{timeout:120000})
    assert.equal(await page.evaluate(()=>window.ship.me.look.model),'ape')
    assert.deepEqual(errors,[])
    console.log('Cold title, keyboard selection, cancellation, queued Play and ape spawn passed.')
  }finally{await browser.close()}
}
test().catch(error=>{console.error(error);process.exitCode=1})
