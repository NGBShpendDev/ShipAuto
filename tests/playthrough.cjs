// Requires the village and campaign servers. This run never writes to ship,
// browser storage, the quest, or any pose. Observe both controls and frames.
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const base=process.env.VILLAGE_URL||'http://127.0.0.1:4178/'
const expected=['call','borrow','detour','ticket','belt','listen','dispatch','peppers','promise','collect','deliver','crowd','cut','play','reply']
async function main(){
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--use-angle=metal','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
 try{
  const p=await browser.newPage({viewport:{width:760,height:480}})
  const errors=[],actions=[],gates=[],stops=[]
  let interrupted=false
  if(process.env.DROP_MOTION) await p.route('**/v1/command',async route=>{
   const request=route.request()
   const cmd=request.method()==='POST'?request.postDataJSON().command:null
   if(!interrupted&&cmd?.type==='drive'&&cmd.pose.district==='Gjlian'&&cmd.pose.speed>7){
    interrupted=true
    await new Promise(resolve=>setTimeout(resolve,1200))
    return route.abort('connectionfailed')
   }
   return route.continue()
  })
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  p.on('response',r=>{if(!r.ok()&&r.status()>=400&&!(r.url().endsWith('/radio/health')&&r.status()===404))errors.push(r.url()+' '+r.status())})
  p.on('request',r=>{
   if(!r.url().endsWith('/v1/command')||r.method()!=='POST')return
   const {command}=r.postDataJSON()
   if(command.type==='interact')actions.push(command.step)
   if(command.type==='travel')gates.push(command.to)
   if(command.type==='radio'){
    if(!command.step)console.log('Stop',command.id,command.step)
    stops.push(command)
   }
   if(['shuttle','restartRoute'].includes(command.type))errors.push(command.type)
  })
  await p.addInitScript(()=>{
   const audit=window.runAudit={distance:0,walk:0,drive:0,steps:[],keys:[],jumps:[],gates:[],dialogue:[],samples:0}
   let last
   function sample(){
    if(!window.ship)return
    const {simTime:t,riding,step,district,campaign}=ship.stats,{x,z}=ship.p
    if(audit.steps.at(-1)!==step)audit.steps.push(step)
    const subtitle=document.querySelector('#dialog [lang=en]')?.textContent
    if(subtitle&&!document.querySelector('#dialog [lang=sq]')?.textContent)audit.missingTranslation=true
    if(subtitle&&!audit.dialogue.includes(subtitle))audit.dialogue.push(subtitle)
    if(last&&district!==last.district)audit.gates.push(district)
    else if(last){
     const d=Math.hypot(x-last.x,z-last.z)
     const seat=riding!==last.riding
     if(d>(seat?3.1:0)+(t-last.t)*(riding||last.riding?24:6.91)+.001) audit.jumps.push({last,x,z,t,d})
     if(!seat){
      audit.distance+=d
      audit[riding?'drive':'walk']+=d
     }
    }
    last={x,z,t,riding,district,campaign}
    audit.samples++
   }
   for(const type of ['keydown','keyup'])addEventListener(type,e=>{
    sample()
    if(!audit.keys.includes(e.code))audit.keys.push(e.code)
   },true)
   requestAnimationFrame(function read(){sample();requestAnimationFrame(read)})
  })
  await p.goto(base+'?watch=1'+(process.env.HIGH?'':'&low'))
  await p.waitForFunction(()=>window.ship?.stats.simTime>0&&document.body.classList.contains('watching'))
  const rate=p.getByLabel('Playback speed')
  await rate.selectOption('.5')
  await p.locator('#pauseRun').click()
  const clock=()=>p.evaluate(()=>ship.stats.simTime)
  const paused=await clock()
  await p.waitForTimeout(400)
  assert.equal(await clock(),paused)
  await rate.selectOption(process.env.RATE||'16')
  await p.locator('#pauseRun').click()
  // Take over on the first instance of each Radio Ura control, even at
  // high speed. Use only the visible buttons. Leave all movement to the game.
  await p.evaluate(()=>{
   const seen=runAudit.handoffs=[]
   function interrupt(){
    const {radio,auto,riding,finished}=ship.stats
    if(finished)return
    requestAnimationFrame(interrupt)
    if(!auto||!radio)return
    const panel=document.querySelector('.routeBook[open]')
    const kind=panel?.dataset.page||(riding&&radio.route==='loop'&&radio.stop===1?'circuit':
      !riding&&radio.route==='seeds'&&radio.stop===1?'walking':null)
    if(!kind||seen.includes(kind))return
    seen.push(kind)
    const toggle=panel?.querySelector('.handoff')
    runAudit.manual=true
    const {route,stop}=radio
    const takeOver=toggle||document.querySelector('#takeOver')
    takeOver.click()
    if(ship.stats.auto||ship.stats.rate!==1)runAudit.badHandoff=kind
    setTimeout(()=>{
     if(ship.stats.radio.route!==route||ship.stats.radio.stop!==stop)runAudit.badHandoff=kind
     const resume=toggle||document.querySelector('#watchRun')
     resume.click()
     runAudit.manual=false
     if(!ship.stats.auto)runAudit.badHandoff=kind
    },250)
   }
   requestAnimationFrame(interrupt)
  })
  const ticker=process.env.TRACE&&setInterval(async()=>{
   const s=await p.evaluate(()=>[Math.floor(ship.stats.simTime),ship.stats.objective||ship.stats.radio?.route||ship.stats.step,ship.stats.radio?.stop,ship.p.x.toFixed(1),ship.p.z.toFixed(1),ship.stats.bumps,document.querySelector('dialog[open]')?.dataset.page,document.querySelector('#campaignStatus')?.textContent].join(' ')).catch(()=>null)
   if(s)console.log(s)
  },10000)
  try{await p.waitForFunction(()=>ship.stats.finished||!ship.stats.auto&&!runAudit.manual||!!runAudit.badHandoff,null,{timeout:Math.max(1200000,3000000/(Number(process.env.RATE)||16))})}finally{clearInterval(ticker)}
  if(!await p.evaluate(()=>ship.stats.finished))throw Error(await p.evaluate(()=>[JSON.stringify(ship.stats.radio),ship.stats.bumps,ship.stats.step,ship.stats.objective,ship.stats.district,ship.p.x,ship.p.z,document.querySelector('#dialog').textContent,document.querySelector('#campaign [role=alert]')?.textContent].join(' ')))
  const result=await p.evaluate(()=>({
   ...runAudit,radio:ship.stats.radio,bumps:ship.stats.bumps,completed:ship.stats.completed,elapsed:ship.stats.simTime,
   label:document.querySelector('#playback output').textContent,storage:Object.keys(localStorage)
  }))
  const {bumps,drive,walk,steps,keys,jumps,dialogue,completed,elapsed,label,storage,samples}=result
  console.log({label,bumps,interrupted,handoffs:result.handoffs,photos:result.radio.photos,stops:stops.length,elapsed:Math.round(elapsed),drive:Math.round(drive),walk:Math.round(walk),samples,actions,gates,lines:dialogue.length,errors})
  if(process.env.DROP_MOTION)assert(interrupted)
  assert.deepEqual(errors,[])
  assert.deepEqual(jumps,[])
  assert.equal(bumps,0)
  assert.deepEqual(steps,[0,1,2,3,4,5])
  assert.equal(completed,17)
  assert.equal(result.radio.clears,18)
  assert.deepEqual(result.handoffs.sort(),['circuit','decision','dial','photo','walking'])
  assert(!result.badHandoff)
  const {routes,chapters,emptyRadio}=await import('../services/campaign/src/radio.ts')
  const tasks=[...routes,...chapters({...emptyRadio(),choices:result.radio.choices})]
  const planned=tasks.flatMap(r=>r.stops.map((_,i)=>r.id+'/'+i))
  assert.deepEqual(stops.map(s=>s.id+'/'+s.step).sort(),planned.sort())
  assert.equal(result.radio.photos,tasks.flatMap(r=>r.stops).filter(s=>s.kind==='photo').length)
  assert.equal(result.radio.choices.length,3)
  assert.match(label,/Complete/)
  assert.deepEqual(gates.slice(0,3),['Prishtina','Gjlian','Gumnshita'])
  assert.deepEqual(result.gates,gates)
  assert.deepEqual(actions.map(x=>['tin','jug'].includes(x)?'detour':x),expected)
  assert(!result.missingTranslation)
  assert.equal(dialogue.length,56)
  assert(drive>1000&&walk>350)
  for(const code of ['KeyW','KeyS','KeyA','KeyD','KeyE','KeyF','ShiftLeft','Space'])assert(keys.includes(code),code)
  assert(!keys.includes('KeyR'))
  assert(!storage.some(key=>/gumnshitaStep|campaign|lastCousin/i.test(key)))
  await p.keyboard.press('p')
  await p.keyboard.press('m')
  const board=p.locator('.routeBook[open]')
  await board.getByRole('button',{name:'Journal'}).click()
  const journal=await board.locator('p[lang=en]').allTextContents()
  assert.deepEqual(journal.reverse(),dialogue.slice(5))
  assert.equal(await board.locator('[lang=sq]').count(),51)
  await board.getByRole('button',{name:'Photos'}).click()
  assert.equal(await board.locator('figure img').count(),result.radio.photos)
  // A selected replay after the finale must resume that job in this room.
  await board.getByRole('button',{name:'Free roam',exact:true}).click()
  await board.locator('article').filter({hasText:'Dead air'}).getByRole('button',{name:'Replay'}).click()
  assert.equal(await p.evaluate(()=>ship.stats.radio.pin),'relay')
  await p.keyboard.press('p')
  await p.waitForFunction(()=>ship.stats.finished||!ship.stats.auto,null,{timeout:Math.max(180000,240000/(Number(process.env.RATE)||16))})
  assert(await p.evaluate(()=>ship.stats.finished))
  assert.deepEqual(stops.slice(planned.length).map(s=>[s.id,s.step,s.lap]),[['relay',0,1],['relay',1,1],['relay',2,1]])
  assert.deepEqual(await p.evaluate(()=>runAudit.jumps),[])
  assert.equal(await p.evaluate(()=>ship.stats.bumps),0)
  assert.deepEqual(errors,[])
  console.log('Bilingual journal, photos and post-finale replay verified')
  await p.locator('#stopRun').click()
  await p.waitForFunction(()=>window.ship&&!location.search.includes('watch')&&!ship.stats.campaign&&ship.stats.step===0)
 }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
