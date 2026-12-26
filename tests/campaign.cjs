// Run with the village server on 4178, port 8787 free, and the adapter built.
// The test owns only its temporary database and the service processes it launches.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {spawn}=require('node:child_process')
const {once}=require('node:events')
const {mkdtemp,rm}=require('node:fs/promises')
const {tmpdir}=require('node:os')
const {join}=require('node:path')
const base='http://127.0.0.1:4178/'
const errors=[]
let service,browser,folder
async function start(){
  service=spawn(process.execPath,['src/main.ts'],{
    cwd:join(__dirname,'../services/campaign'),
    env:{...process.env,CAMPAIGN_DB:join(folder,'run.sqlite'),PORT:'8787',CAMPAIGN_HOST:'127.0.0.1',CAMPAIGN_ORIGINS:base.slice(0,-1)},
    stdio:['ignore','pipe','inherit']
  })
  await new Promise((resolve,reject)=>{
    service.stdout.once('data',resolve)
    service.once('exit',()=>reject(new Error('Campaign server startup failed. Is 8787 free?')))
  })
}
async function stop(){
  if(service&&service.exitCode===null&&service.signalCode===null){
    const done=once(service,'exit')
    service.kill('SIGTERM')
    await done
  }
}
async function open(url){
  const p=await browser.newPage({viewport:{width:1180,height:760}})
  p.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
  p.on('response',r=>{if(r.status()>=400)console.error(r.status(),r.url().split('?')[0])})
  p.setDefaultTimeout(18000)
  await p.goto(url)
  await p.waitForFunction(()=>!!window.ship)
  return p
}
const press=(p,k)=>p.keyboard.press(k)
const wait=async(p,match)=>{
  try {await p.waitForFunction(m=>Object.entries(m).every(([k,v])=>ship.stats[k]===v),match)}
  catch(e){console.error('Expected',match,'saw',await p.evaluate(()=>[ship.stats,document.querySelector('#prompt').textContent,document.querySelector('#campaignStatus').textContent,document.querySelector('#dialog').textContent]));throw e}
}
const click=(p,name)=>p.getByRole('button',{name,exact:true}).click()
const menu=async p=>{await press(p,'Escape');await p.locator('#campaignMenu').click()}
const place=async(p,{x,z})=>{
  // Same fixture as tests/play.cjs. Move between waypoints without mutating quest state.
  await p.evaluate(({x,z})=>(ship.stats.driver?ship.car.position:ship.p).set(x,0,z),{x,z})
  await p.waitForTimeout(180)
}
const interact=async(p,at,next)=>{
  await place(p,at)
  await press(p,'e')
  await wait(p,{objective:next})
}
const travel=async(p,city)=>{
  await press(p,'e');await click(p,city)
  await wait(p,{district:city})
  await p.waitForTimeout(220)
}
const photo=async(p,name)=>{if(process.env.SHIP_SHOTS)await p.screenshot({path:join(process.env.SHIP_SHOTS,name+'.jpg'),quality:84})}
async function test(){
  folder=await mkdtemp(join(tmpdir(),'ship-campaign-'))
  await start()
  browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--use-angle=metal','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
  const {places}=await import('../services/campaign/src/campaign.ts')
  const {jobs}=await import('../src/layout.js')
  const host=await open(base+'?low')
  for(let i=0;i<5;i++){
    if(i===3){await place(host,{x:2.2,z:1.93});await press(host,'f');await wait(host,{driver:true})}
    await place(host,{x:jobs[i][2],z:jobs[i][3]})
    await press(host,'e')
    await wait(host,{step:i+1})
  }
  await press(host,'e')
  await host.getByLabel('Cousin name').fill('Bora')
  await photo(host,'lobby')
  await click(host,'Host private session')
  await wait(host,{campaign:true,objective:'call',riding:false})
  await menu(host)
  await click(host,'Copy invite link')
  const invite=await host.locator('#campaign input[readonly]').inputValue()
  assert.match(invite,/#campaign=/)
  await click(host,'Resume')
  const guest=await open(invite)
  await guest.getByLabel('Cousin name').fill('Luan')
  await click(guest,'Join private session')
  await wait(guest,{campaign:true,objective:'call'})
  await wait(host,{peers:1})
  // Fill the remaining seats using two independent adapter identities. The
  // rendered clients should show all four, even before anyone moves.
  const extra=await host.evaluateHandle(async link=>{
    const base='http://127.0.0.1:8787'
    const {CampaignClient}=await import(base+'/adapter/client.js')
    const [roomId,code]=new URL(link).hash.slice(10).split('.')
    return Promise.all(['Dren','Era'].map(n=>CampaignClient.join(base,{roomId,code},n)))
  },invite)
  await wait(guest,{peers:3})
  await wait(host,{peers:3})
  await extra.evaluate(clients=>Promise.all(clients.map(c=>c.disconnect())))
  await extra.dispose()
  await wait(host,{peers:1})
  await menu(guest)
  assert.equal(await guest.getByText('Save checkpoint').count(),0)
  await click(guest,'Resume')
  await interact(guest,places.home,'borrow')
  await wait(host,{objective:'borrow'})
  await photo(host,'first-subtitle')
  await place(host,places.shop);await press(host,'e')
  await guest.waitForFunction(()=>['tin','jug'].includes(ship.stats.objective))
  const step=await guest.evaluate(()=>ship.stats.objective)
  await interact(guest,step==='tin'?places.oven:places.spring,'ticket')
  await wait(host,{objective:'ticket'})
  console.log('Tutorial, invite, host-only controls, shared dialogue and Fadil branch passed.')
  for(const [p,seat] of [[host,0],[guest,1]]){
    await place(p,{x:-2.4,z:2})
    await press(p,'f');await wait(p,{seat,vehicle:'van'})
  }
  await host.keyboard.down('w');await host.waitForTimeout(600);await host.keyboard.up('w')
  await guest.waitForFunction(()=>ship.stats.speed>0.5)
  await host.keyboard.down('Space');await host.waitForTimeout(900);await host.keyboard.up('Space')
  await photo(host,'van')
  await press(host,'f');await wait(host,{riding:false})
  await guest.waitForFunction(()=>document.querySelector('#prompt').textContent.includes('wheel'))
  await press(guest,'e');await wait(guest,{driver:true})
  await press(guest,'f');await wait(guest,{riding:false})
  await place(host,{x:-13.28,z:1.93})
  await press(host,'f');await wait(host,{vehicle:'hatchback',driver:true})
  await place(host,places.junction);await press(host,'f');await wait(host,{riding:false})
  await interact(host,places.junction,'belt')
  await press(host,'f');await wait(host,{driver:true})
  await place(guest,places.junction);await press(guest,'f');await wait(guest,{seat:1})
  await travel(host,'Prishtina');await wait(guest,{district:'Prishtina',seat:1})
  await photo(host,'prishtina')
  await menu(host);await click(host,'Save checkpoint')
  await host.getByText('Restore checkpoint').waitFor()
  await photo(host,'controls')
  await click(host,'Resume')
  await stop()
  await host.getByText('Reconnecting…').waitFor()
  await start()
  await host.waitForFunction(()=>!document.querySelector('#campaignStatus').textContent)
  await guest.waitForFunction(()=>!document.querySelector('#campaignStatus').textContent)
  await guest.reload()
  await guest.waitForFunction(()=>window.ship?.stats.seat===1)
  await press(guest,'f');await wait(guest,{riding:false})
  await interact(guest,places.kurrizi,'listen')
  await wait(host,{objective:'listen'})
  await menu(host);await click(host,'Restore checkpoint');await click(host,'Confirm')
  await wait(guest,{objective:'belt',epoch:1,seat:-1})
  await wait(host,{objective:'belt',epoch:1,seat:-1})
  await click(host,'Resume')
  console.log('Both vehicles, driver handoff, passenger travel, service restart, browser reload and checkpoint restore passed.')
  await interact(host,places.kurrizi,'listen')
  await interact(host,places.studio,'dispatch')
  await interact(host,places.terminal,'peppers')
  await press(host,'f');await wait(host,{driver:true})
  await travel(host,'Gjlian')
  await host.keyboard.down('w')
  await host.waitForFunction(()=>ship.p.z > -192.75)
  await host.keyboard.up('w')
  await host.keyboard.down('Space');await host.waitForTimeout(1000);await host.keyboard.up('Space')
  await place(host,places.market);await press(host,'f');await wait(host,{riding:false})
  await photo(host,'gjlian')
  await interact(host,places.market,'promise')
  await press(host,'f');await wait(host,{driver:true})
  await place(host,places.hall);await press(host,'f');await wait(host,{riding:false})
  await interact(host,places.hall,'collect')
  await press(host,'f');await wait(host,{driver:true})
  await interact(host,places.hall,'deliver')
  await host.getByText('Speaker aboard · hatchback').waitFor()
  await place(host,places.station);await travel(host,'Gumnshita')
  await interact(host,places.school,'crowd')
  await press(host,'f');await wait(host,{riding:false})
  await interact(host,places.school,'cut')
  await place(host,places.shop);await press(host,'e');await click(host,'Village sounds')
  await wait(host,{objective:'play'})
  await interact(host,places.school,'reply')
  await place(host,places.home);await press(host,'e')
  await guest.waitForFunction(()=>ship.stats.campaign&&!ship.stats.objective)
  await menu(host);await host.getByText(/5 \/ 5 missions/).waitFor()
  await click(host,'Read journal')
  assert.equal(await host.locator('#campaign small').count(),15)
  await click(host,'Back')
  await host.locator('.household').filter({hasText:'Luan'}).getByRole('button',{name:'Remove'}).click()
  await click(host,'Confirm')
  await guest.getByRole('heading',{name:'Session closed'}).waitFor()
  await click(guest,'Back to village')
  await guest.waitForFunction(()=>window.ship&&!ship.stats.campaign)
  await click(host,'Leave session')
  await host.waitForFunction(()=>window.ship&&!ship.stats.campaign)
  await menu(host);await host.getByLabel('Cousin name').fill('Drita')
  await click(host,'Play solo');await wait(host,{campaign:true,objective:'call'})
  await host.reload();await host.waitForFunction(()=>window.ship?.stats.objective==='call')
  assert.deepEqual(errors,[])
  console.log('All five missions, city renders, cargo, final mix, journal, disconnect and solo resume passed.')
}
test().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{
  await browser?.close();await stop()
  if(folder)await rm(folder,{recursive:true,force:true})
})
