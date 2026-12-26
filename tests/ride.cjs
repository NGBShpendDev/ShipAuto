// Run against a disposable local campaign database. Two browser guests
// join a fresh private session and use only the standard keyboard controls.
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
async function main(){
 const {CampaignClient}=await import('../services/campaign/src/client.ts')
 const host=await CampaignClient.create('http://127.0.0.1:8787','private','Dardan')
 const {roomId,code}=host.invite
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--use-angle=metal','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
 const errors=[]
 const join=async name=>{
  const page=await browser.newPage({viewport:{width:800,height:500}})
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto('http://127.0.0.1:4178/?low#campaign='+roomId+'.'+code)
  await page.getByLabel('Cousin name').fill(name)
  await page.getByRole('button',{name:'Join private session'}).click()
  await page.waitForFunction(()=>window.ship?.stats.campaign)
  return page
 }
 const seat=async(p,n)=>{
  await p.keyboard.press('f')
  await p.waitForFunction(i=>ship.stats.seat===i,n)
 }
 const stop=async p=>{
  await p.keyboard.down('Space')
  await p.waitForFunction(()=>Math.abs(ship.stats.speed)<.1)
  await p.keyboard.up('Space')
 }
 try{
  const a=await join('Arta'),b=await join('Bora')
  await a.keyboard.press('e')
  await b.waitForFunction(()=>ship.stats.objective==='borrow')
  await seat(a,0)
  await seat(b,1)
  assert.equal(await a.evaluate(()=>ship.stats.vehicle),'hatchback')
  await a.keyboard.down('s')
  await b.waitForFunction(()=>ship.p.x< -4)
  // Keep backing up until the bumper meets the workbench. Then pull away.
  await a.waitForFunction(()=>ship.stats.bumps>0)
  assert(await a.evaluate(()=>ship.p.x> -14.1&&ship.p.x< -13))
  await a.keyboard.up('s')
  await stop(a)
  await b.waitForFunction(()=>Math.abs(ship.stats.speed)<.15)
  const x=await a.evaluate(()=>ship.p.x)
  await b.waitForFunction(x=>Math.abs(ship.p.x-x)<.2,x)
  await b.reload()
  await b.waitForFunction(()=>window.ship?.stats.seat===1)
  await seat(a,-1)
  await b.waitForFunction(()=>document.querySelector('#prompt').textContent.includes('wheel'))
  await b.keyboard.press('e')
  await b.waitForFunction(()=>ship.stats.driver)
  await b.keyboard.down('w')
  await b.waitForFunction(()=>ship.p.x>0)
  await b.keyboard.up('w')
  await stop(b)
  await seat(b,-1)
  assert.deepEqual(errors,[])
  console.log('Shared objective, reverse through yard, passenger sync, reload, driver handoff and exit passed.')
 }finally{await browser.close();await host.disconnect()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
