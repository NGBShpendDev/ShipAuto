// Start the full game with server.mjs and run this test with Playwright installed.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {randomBytes}=require('node:crypto')
const url='http://127.0.0.1:'+(process.env.PORT||4178)+'/?low#'+randomBytes(12).toString('hex')
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--use-angle=metal','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
  try{
    const errors=[]
    async function join(){
      const page=await browser.newPage({viewport:{width:1280,height:800}})
      page.on('pageerror',e=>{errors.push(e.message);console.error(e)})
      page.setDefaultTimeout(60000)
      await page.goto(url)
      await page.waitForFunction(()=>window.ship?.stats.frames>2)
      return page
    }
    const observer=await join(),p=await join()
    await observer.waitForFunction(()=>ship.stats.peers===1)
    const key=k=>p.keyboard.press(k)
    const click=k=>p.locator('[data-do="'+k+'"]').first().click()
    const saved=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('shipauto.characters.v1')))
    const open=async kind=>{
      await p.evaluate(async kind=>{
        const {shops}=await import('/src/shops/locations.js')
        const {x,z}=shops.Gumnshita.find(s=>s.kind===kind)
        ship.p.set(x,0,z)
      },kind)
      await p.waitForFunction(name=>document.querySelector('#prompt').textContent.includes(name),kind==='clothing'?'FIJE':'TEHU')
      await key('e')
      await p.waitForSelector('#studio[open][data-shop='+kind+']')
    }
    // Detect the hat's actual leather finish on the remote player's new mesh.
    function seesHat(){
      const root=ship.scene.children.find(o=>o!==ship.me.root&&o.name==='Player:ape')
      let found=false
      root?.traverse(o=>{
        if(!o.isMesh||!o.material.vertexColors)return
        const rgb=o.geometry.attributes.color
        if(rgb&&o.material.color.clone().fromBufferAttribute(rgb,0).getHexString()==='8a583e')found=true
      })
      return found
    }
    const original=await observer.evaluate(()=>ship.me.look)
    await open('clothing')
    await click('category:Gear')
    await p.waitForTimeout(500)
    assert.equal(await observer.evaluate(seesHat),false)
    await key('Escape')
    assert.equal(await saved(),null)
    await open('clothing')
    await click('purchase')
    await click('category:Gear')
    await click('purchase')
    await observer.waitForFunction(seesHat)
    await click('try:1')
    await click('purchase')
    await click('try:3')
    await click('purchase')
    await click('try:2')
    assert(await p.locator('[data-do=purchase]').isDisabled())
    await key('Escape')
    assert.equal((await saved()).profiles[0].spent,455)
    await key('c')
    await click('add')
    await click('apply')
    await open('barber')
    await click('try:2')
    await click('purchase')
    await click('category:Beards')
    await click('try:3')
    await click('shade:2')
    await click('purchase')
    await key('Escape')
    await observer.waitForFunction(()=>ship.scene.children.some(o=>o.name==='Player:human'&&o.getObjectByName('hair16')&&o.getObjectByName('Facial hair')))
    assert.deepEqual(await observer.evaluate(()=>ship.me.look),original)
    await p.reload()
    await p.waitForFunction(()=>window.ship?.stats.peers===1)
    const {profiles}=await saved()
    assert.equal(profiles[0].spent,455)
    assert.equal(profiles[1].spent,80)
    assert.equal(profiles[1].human.cut,22)
    assert.equal(profiles[1].human.beardColor,2)
    assert.deepEqual(await p.evaluate(()=>ship.me.look),profiles[1].human)
    assert.deepEqual(errors,[])
    console.log('Private previews, gear and barber sync, profile balances and reload passed.')
  }finally{await browser.close()}
})()
