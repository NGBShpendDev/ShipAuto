// Isolated solo fixture. Complete the family tape via service commands,
// then cross the chapter boundary and play Radio Ura through normal UI.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--use-angle=metal']})
 const p=await browser.newPage({viewport:{width:1200,height:780}})
 p.setDefaultTimeout(30000)
 const errors=[]
 p.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
 const press=k=>p.keyboard.press(k)
 const button=b=>p.getByRole('button',{name:b,exact:true}).first().click()
 const snap=async tag=>{if(process.env.SHIP_SHOTS)await p.screenshot({path:process.env.SHIP_SHOTS+'/radio-'+tag+'.jpg',quality:88})}
 const at=async(x,z)=>{
  await p.evaluate(([x,z])=>ship.p.set(x,0,z),[x,z])
  await p.waitForTimeout(300)
 }
 const check=o=>p.waitForFunction(o=>Object.entries(o).every(([k,v])=>window.ship?.stats?.radio?.[k]===v),o)
 try{
  const base='http://127.0.0.1:'+(process.env.PORT||4396)
  await p.goto(base+'/src/phase4/campaign.css')
  await p.evaluate(async()=>{
    const {CampaignClient,places}=await import('/radio/adapter/client.js')
    const {remember}=await import('/src/phase4/panel.js')
    const c=await CampaignClient.create(location.origin+'/radio','solo','Bora')
    const send=data=>c.send(data)
    const walk=place=>send({type:'walk',pose:{...places[place],yaw:0}})
    const step=()=>send({type:'interact',step:c.state.quest.active.objective.id,choice:'voices'})
    const drive=place=>send({type:'drive',vehicle:'hatchback',pose:{...places[place],yaw:0}})
    const enter=()=>send({type:'enter',seat:0,vehicle:'hatchback'})
    await step();await walk('shop');await step()
    await walk(c.state.quest.active.objective.place);await step()
    await walk('home');await enter();await drive('junction');await send({type:'exit'});await step()
    await enter();await send({type:'travel',to:'Prishtina'});await send({type:'exit'})
    for(const loc of ['kurrizi','studio','terminal']){await walk(loc);await step()}
    await enter();await send({type:'travel',to:'Gjlian'});await drive('market');await send({type:'exit'});await step()
    await walk('hall');await step()
    await walk('market');await enter();await drive('hall');await step();await drive('station')
    await send({type:'travel',to:'Gumnshita'});await drive('school');await step();await send({type:'exit'})
    await step();await walk('shop');await step();await walk('school');await step();await walk('home')
    remember(c);await c.disconnect()
  })
  await p.goto(base+'/?low')
  await p.waitForFunction(()=>window.ship?.stats.objective==='reply')
  await press('e');await check({route:'ringback',scene:0})
  await at(0,2);await press('e');await check({scene:1})
  await at(-10,0);await press('e');await check({scene:2})
  await at(18,35);await press('e')
  await p.locator('.routeBook input').evaluate(async input=>{
    const {frequency}=await import('/radio/adapter/radio.js')
    input.value=frequency('ringback',2);input.dispatchEvent(new Event('input'))
  })
  await button('Lock signal');await check({chapter:1,route:'crumbs'})
  await press('m');await button('Story')
  await snap('leads')
  await p.locator('.routeGrid .routeItem').nth(1).getByRole('button').first().click()
  await check({route:'dawn'})
  await press('m');await button('Free roam')
  await p.locator('.routeItem').filter({hasText:'Shepherd'}).locator('button').first().click()
  await at(22,5);await press('e');await check({route:'foot',stop:1})
  for(const [i,[x,z]] of [[0,2],[-16,6],[-10,32]].entries()){
    await at(x,z)
    await check(i===2?{route:'crumbs'}:{route:'foot',stop:i+2})
  }
  for(const [i,[x,z]] of [[-16,6],[0,2],[22,5],[18,35]].entries()){
    await at(x,z);await press('e')
    await check(i===3?{route:'signatures'}:{route:'crumbs',stop:i+1})
  }
  await snap('chapter')
  assert.deepEqual(errors,[])
  console.log('Act I → Radio Ura, alternative leads, automatic race stops and chapter unlock passed.')
 } catch(e){
   console.error(await p.evaluate(()=>[window.ship?.stats.radio,document.body.innerText.slice(0,700)]))
   await snap('failed');throw e
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
