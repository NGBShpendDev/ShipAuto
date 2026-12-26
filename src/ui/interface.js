import {applyPrefs, options, prefs} from '../touring/prefs.js'
import {choiceKeys} from './menus.js'
import {revealWorld} from './transitions.js'
import {unlock} from '../foley.js'

const $=id=>document.getElementById(id)
const paths={
 play:'M6 3 21 12 6 21Z',
 people:'M14 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M12 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M16 3.3a4 4 0 0 1 0 7.4M17 15a5 5 0 0 1 5 5v1',
 house:'M2 10 12 2 22 10M4 9v12h6v-7h4v7h6V9',
 film:'M2 6q0-2 2-2h16q2 0 2 2v12q0 2-2 2H4q-2 0-2-2ZM10 9l5 3-5 3Z',
 gear:'m10 2-.6 2.5-2 .9L5 4.2 2.5 8.6l2 1.8v3.2l-2 1.8L5 19.8l2.4-1.2 2 .9L10 22h4l.6-2.5 2-.9 2.4 1.2 2.5-4.4-2-1.8v-3.2l2-1.8L19 4.2l-2.4 1.2-2-.9L14 2ZM15.3 12a3.3 3.3 0 1 1-6.6 0 3.3 3.3 0 1 1 6.6 0',
 pad:'M7 6h10c4 0 5 8 5 11 0 4-4 2-6-1H8c-2 3-6 5-6 1S3 6 7 6Zm0 3v4m-2-2h4m6 1h.1m2-2h.1',
 sound:'M3 9v6h4l5 4V5L7 9ZM16 8q4 4 0 8M19 5q7 7 0 14',
 muted:'M3 9v6h4l5 4V5L7 9ZM16 9l6 6m0-6-6 6',
 expand:'M3 9V3h6M15 3h6v6M3 15v6h6M15 21h6v-6',
 shrink:'M9 3v6H3M21 9h-6V3M3 15h6v6m6 0v-6h6',
 close:'M5 5l14 14M19 5 5 19',
 pin:'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0Zm-5 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 shirt:'M8 3q4 6 8 0l6 4-3 5-2-1v10H7V11l-2 1-3-5Z',
 map:'m2 6 7-3 6 3 7-3v15l-7 3-6-3-7 3Zm7-3v15m6-12v15',
 rain:'M5 15a4 4 0 0 1 0-8 7 7 0 0 1 13 1 4 4 0 0 1 0 8M9 14l-2 6m6-6-2 6m6-6-2 6',
 restart:'M3 3v6h6m-6 0a9 9 0 1 1 1 8',
 menu:'M3 6h18M3 12h18M3 18h18',
 back:'M21 12H3m7-7-7 7 7 7'
}
function icon(el,id,label){
 if(label){el.title=label;el.setAttribute('aria-label',label)}
 el.querySelector('.uiIcon')?.remove()
 el.insertAdjacentHTML('afterbegin','<svg class="uiIcon" aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[id]+'"/></svg>')
}
const controls={
 'On foot':[['W A S D','Move'],['Shift','Sprint'],['Space','Jump, vault or catch a ledge'],['W / S','Pull up or drop from a ledge'],['Mouse','Drag to look, click to capture'],['← →','Turn camera'],['V','Change view'],['E','Interact at the gold marker'],['F','Enter a nearby vehicle'],['U','Locate the clothing shop or barber'],['C','Character and wardrobe']],
 Driving:[['W S','Accelerate and reverse'],['A D','Steer'],['Space','Brake'],['Q / Shift','Aircraft · rise or descend to land'],['Shift','Tap in a turn to drift, then countersteer'],['V','Change view'],['B','Hold to look behind'],['O','Doors'],['L','Headlights'],['Z X','Left and right signals'],['J','Hazards'],['G','Repair when stopped'],['R','Recover a village car outside a campaign'],['F','Exit when stopped']],
 'Story & co-op':[['M','Story, routes, journal and photos'],['Q','Follow a nearby route'],['E','Interact or travel at a gate'],['F','Take an available seat'],['E','Take a vacant wheel as a passenger'],['H','Home, garage and friends'],['Tab','World map and destinations'],['I','Local atlas, neighbours and postcards'],['Enter','Talk to a neighbour or use the radio desk'],['Y','Touring action'],['P','Auto play or take over'],['Space','Pause or resume Auto play'],['T','Rain'],['N','Day or night']],
 Melee:[['3','Fighting stance'],['LMB K','Punch'],['J','Front kick'],['RMB L','Hold block'],['A D + X','Dodge left or right'],['0','Relax']],
 'PS5 controller':[
  ['Left stick','Move or steer'],['Right stick','Look around'],['✕','Interact or select'],['△','Enter or exit a vehicle'],
  ['○','Hold to sprint or brake'],['□','Jump, vault or toggle doors while driving'],['R3','Change view'],
  ['R2 L2','Accelerate and brake or reverse'],['R1','Drift or climb in aircraft'],['L1','Lights or descend in aircraft'],
  ['← →','Home and wardrobe or driving signals'],['↑','Story and routes'],['↓','Touring action or talk to a neighbour'],
  ['Create','World map'],['Options','Pause or resume'],['L3','Use shop counter, refill ammo or repair'],
  ['L1','Cycle weapons or holster'],['R1','Toggle melee stance'],['L2 R2','Aim and fire or block and punch'],
  ['□ ○','Reload or kick, dodge in melee'],['D-pad','Navigate menus or adjust sliders'],['L1 R1','Previous or next control'],
  ['○','Back in menus'],['□','Pause or resume Auto play'],['← →','Change Auto play speed'],['✕','Take over from Auto play']
 ],
 Equipment:[['1','Sidearm'],['2','Shotgun'],['0','Holster'],['RMB','Aim'],['LMB K','Fire'],['R','Reload'],['B','Collect ammunition at Fadil’s counter']]
}

function add(parent,tag,text,cls){
 const el=document.createElement(tag)
 if(cls)el.className=cls
 if(text)el.textContent=text
 parent.append(el)
 return el
}
function button(parent,label,action,cls){
 const el=add(parent,'button',label,cls)
 el.onclick=action
 return el
}
function bindings(parent,tab=document.body.classList.contains('usingPad')?'PS5 controller':'On foot'){
 parent.replaceChildren()
 const nav=add(parent,'nav',null,'keyTabs')
 for(const name of Object.keys(controls)){
  const b=button(nav,name,()=>{
   bindings(parent,name)
   parent.querySelector('.chosen').focus({preventScroll:true})
  },name===tab?'chosen':'')
  b.setAttribute('aria-pressed',name===tab)
 }
 if(tab==='PS5 controller')add(parent,'div','','padStatus').setAttribute('role','status')
 const grid=add(parent,'div',null,'bindingGrid')
 for(const [key,description] of controls[tab]){
  const row=add(grid,'div')
  add(row,'span',description)
  const keys=add(row,'div')
  for(const k of key.endsWith('stick')?[key]:key.split(' '))add(keys,'kbd',k)
 }
}

function actionList(nav){
 const select=el=>{
  nav.querySelector('.picked')?.classList.remove('picked')
  el.classList.add('picked')
 }
 for(const b of nav.children){
  b.onpointermove=event=>{
   if((event.movementX||event.movementY)&&document.activeElement!==b)b.focus({preventScroll:true})
  }
  b.onfocus=()=>select(b)
 }
 select(nav.firstElementChild)
 nav.onkeydown=e=>{
  const choices=[...nav.children].filter(b=>!b.hidden&&!b.disabled&&b.getClientRects().length)
  const i=choices.indexOf(e.target)
  if(e.key==='ArrowUp'||e.key==='ArrowDown'){
   e.preventDefault()
   choices[(i+choices.length+(e.key==='ArrowDown'?1:-1))%choices.length].focus()
  }
 }
}

export function gameInterface({progress,resize,story,touring,toggle,preview,step,shared,indoor}){
 const front=$('loading'),menu=$('menu'),guide=$('guide')
 const atTitle=()=>document.body.classList.contains('atTitle')
 for(const el of document.querySelectorAll('[data-icon]'))icon(el,el.dataset.icon)
 for(const list of document.querySelectorAll('.actionList'))actionList(list)
 choiceKeys(guide,'.guideHead [data-guide]')
 choiceKeys(guide,'.keyTabs button')
 choiceKeys(guide,'.routeColors button')
 guide.addEventListener('keydown',e=>e.stopPropagation())
 function showPage(name){
  const body=$('guideContent')
  body.replaceChildren()
  for(const el of guide.querySelectorAll('[data-guide]')){
   el.classList.toggle('chosen',el.dataset.guide===name)
   el.setAttribute('aria-pressed',el.dataset.guide===name)
  }
  guide.dataset.page=name
  body.scrollTop=0
  if(name==='Settings')options(body,{add,button},progress.state.tour.badges,resize)
  else bindings(body)
  if(!guide.open)guide.showModal()
  guide.querySelector('.chosen').focus()
 }
 for(const b of document.querySelectorAll('[data-guide]'))b.onclick=()=>showPage(b.dataset.guide)
 $('guideBack').onclick=()=>guide.close()
 guide.onclose=()=>{soundLabel();$('guideContent').replaceChildren()}
 const sound=$('soundSwitch'),full=$('screenSwitch')
 let previousVolume=prefs.volume||100
 const soundLabel=()=>icon(sound,prefs.volume?'sound':'muted',prefs.volume?'Mute audio':'Enable audio')
 soundLabel()
 sound.onclick=()=>{
  if(prefs.volume)previousVolume=prefs.volume
  prefs.volume=prefs.volume?0:previousVolume
  applyPrefs(true);soundLabel()
 }
 full.hidden=!document.fullscreenEnabled
 full.onclick=async()=>{
  try{
   if(document.fullscreenElement)await document.exitFullscreen()
   else await document.documentElement.requestFullscreen()
  }catch{full.hidden=true}
 }
 document.addEventListener('fullscreenchange',()=>icon(full,document.fullscreenElement?'shrink':'expand',document.fullscreenElement?'Exit fullscreen':'Enter fullscreen'))
 function title(){
  menu.close()
  const r=progress.rank
  $('rankText').textContent='Level '+String(r.level).padStart(2,'0')
  $('rankXP').textContent=r.fraction===1?'MAX':r.earned+' / '+r.needed+' XP'
  $('frontRank').style.setProperty('--earned',r.fraction)
  $('startGame').lastChild.textContent=step()||story.active||front.dataset.entered?'Continue':'Play game'
  document.body.classList.add('atTitle')
  front.hidden=false
  soundLabel()
  $('startGame').focus({preventScroll:true})
 }
 function enter(action){
  unlock()
  front.dataset.entered='yes'
  document.body.classList.remove('atTitle')
  front.hidden=true
  document.activeElement?.blur()
  if(!action)revealWorld()
  action?.()
 }
 $('startGame').onclick=()=>enter()
 $('frontWatch').onclick=()=>enter(()=>$('watchRun').click())
 $('frontCampaign').onclick=()=>enter(()=>$('campaignMenu').click())
 $('frontHome').onclick=$('frontRank').onclick=()=>enter(()=>$('manage').click())
 $('menuButton').onclick=$('dismissMenu').onclick=toggle
 $('toTitle').onclick=title
 $('atlasMenu').onclick=()=>{menu.close();touring.world()}
 function pauseSummary(){
  const rank=progress.rank
  $('pauseRank').textContent='Level '+String(rank.level).padStart(2,'0')+'   /   '+(rank.fraction===1?'Max level':rank.earned+' of '+rank.needed+' XP')
  menu.dataset.scene=story.state?'tape':'village'
  $('pauseTitle').textContent=shared()?'Game menu':'Paused'
  $('pauseDistrict').lastChild.textContent=$('district').textContent
  $('pauseTime').textContent=$('crew').textContent+'   /   '+$('time').textContent
  icon($('campaignMenu'),'people')
  icon($('share'),'people')
  $('pauseJob').textContent=$('title').textContent
  $('pauseSq').textContent=$('titleSq').textContent
  $('pauseSq').lang=$('titleSq').lang
  $('pauseObjective').textContent=$('objective').textContent
  const count=story.state?story.state.quest.completed.length+(story.state.radio?.chapter||0):step()
  const total=story.state?5+(story.book?.chapterCount??20):5
  $('pausePhase').textContent=(story.state?'Chapters':'Village jobs')+'   /   '+count+' of '+total+' complete'
  $('pauseMeter').setAttribute('aria-valuemax',total)
  $('pauseMeter').setAttribute('aria-valuenow',count)
  $('pauseMeter').style.setProperty('--total',total)
  $('pauseMeter').style.setProperty('--completed',count/total)
  $('atlasMenu').hidden=preview||indoor()||!!story.book?.racing
  $('watchMenu').hidden=indoor()
  $('toTitle').hidden=preview||shared()
  $('play').focus()
 }
 // Native dialog keyboard handling takes precedence over driving and shop keys.
 addEventListener('keydown',event=>{
  if($('playerAccount')?.open)return
  if(guide.open)return
  if(!atTitle()&&!menu.open)return
  if(event.key==='F1'){
   event.preventDefault();event.stopPropagation();showPage('Controls');return
  }
  if(!atTitle())return
  if(['KeyW','KeyA','KeyS','KeyD','KeyP','KeyC','KeyI','KeyH','KeyM','Escape','KeyE','KeyF','KeyV','Digit1','Digit2'].includes(event.code)&&!event.ctrlKey&&!event.metaKey&&!event.altKey)enter()
 },true)
 return {
  pauseSummary,
  get visible(){return atTitle()},
  ready(){
   front.classList.add('ready')
   if(atTitle())title()
   else {front.hidden=true;revealWorld()}
  }
 }
}
