import {sampler} from './gamepad.js'
import {prefs} from '../touring/prefs.js'

const $=id=>document.getElementById(id)
const directions={left:[-1,0],right:[1,0],up:[0,-1],down:[0,1]}
const controls='button:enabled, input:enabled, select:enabled, a[href], canvas[tabindex="0"]'
const visible=el=>el.getClientRects().length&&getComputedStyle(el).visibility==='visible'
function focus(el){
 if(!el)return
 el.focus({preventScroll:true})
 el.scrollIntoView({block:'nearest',inline:'nearest'})
}
function neighbour(current,choices,dir){
 const [dx,dy]=directions[dir]
 const a=current.getBoundingClientRect()
 let best=Infinity,result
 for(const b of choices){
  if(b===current)continue
  const r=b.getBoundingClientRect()
  const x=r.left-a.left+(r.width-a.width)/2,y=r.top-a.top+(r.height-a.height)/2
  const along=x*dx+y*dy,across=Math.abs(x*dy-y*dx)
  if(along<2)continue
  const score=along+across*2.8+across*across/along
  if(score<best){best=score;result=b}
 }
 return result
}
function stepRange(el,amount){
 if(el.tagName==='SELECT')el.selectedIndex=Math.min(el.options.length-1,Math.max(0,el.selectedIndex+amount))
 else if(amount>0)el.stepUp()
 else el.stepDown()
 for(const type of ['input','change'])el.dispatchEvent(new Event(type,{bubbles:true}))
}
function back(root){
 if(root.id==='loading')return focus($('startGame'))
 if(root.id==='estate'&&root.hasAttribute('data-paint'))return root.querySelector('[data-action=cancelPaint]').click()
 // Native dialog cancellation respects confirmations, nested panels and pending saves.
 if(root.requestClose)root.requestClose()
 else if(root.dispatchEvent(new Event('cancel',{cancelable:true})))root.close()
}
const arrow=dir=>'Arrow'+dir[0].toUpperCase()+dir.slice(1)
// Controller-only entry for game names and map queries. Account forms stay native.
function typeText(field){
 const dialog=document.createElement('dialog')
 dialog.id='padText'
 const title=field.getAttribute('aria-label')
 dialog.setAttribute('aria-label',title)
 const heading=document.createElement('h2')
 heading.textContent=title
 const value=document.createElement('output')
 value.textContent=field.value
 const grid=document.createElement('div')
 dialog.append(heading,value,grid)
 const add=(text,fn)=>{
  const b=document.createElement('button')
  b.textContent=text;b.onclick=fn;grid.append(b)
  return b
 }
 const insert=text=>{
  if(value.textContent.length<(field.maxLength>0?field.maxLength:60))value.textContent+=text
 }
 for(const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZËÇ0123456789-_'){
  add(letter,()=>insert(value.textContent.length?letter.toLowerCase():letter))
 }
 add('Space',()=>insert(' '))
 add('Delete',()=>value.textContent=value.textContent.slice(0,-1))
 add('Cancel',()=>dialog.close())
 add('Done',()=>{
  field.value=value.textContent
  field.dispatchEvent(new Event('input',{bubbles:true}))
  dialog.close()
 })
 dialog.onclose=()=>dialog.remove()
 dialog.onkeydown=e=>e.stopPropagation()
 document.body.append(dialog)
 dialog.showModal()
}
function menuInput(root,input,dt){
 const {pressed,move,ry}=input
 if(pressed.has('circle')||pressed.has('options'))return back(root)
 if(root.id==='loading'&&pressed.has('square'))return root.querySelector('[data-guide=Controls]').click()
 if(root.id==='touring'&&(pressed.has('create')||pressed.has('touch')))return back(root)
 const active=document.activeElement
 if(ry){
  const pane=active.closest('.worldStops,.tourList,.routeContents,.rows,.carList')||
   root.querySelector('.routeContents,.worldStops,.tourList,#guideContent,main')||root
  pane.scrollTop+=ry*dt*590
 }
 if(!move&&!pressed.size)return
 const choices=Array.from(root.querySelectorAll(controls)).filter(visible)
 if(!choices.length)return
 const i=choices.indexOf(active)
 if(i===-1)return focus(choices.find(b=>b.matches('.chosen,.selected,[autofocus]'))||choices[0])
 if(pressed.has('cross')){
  if(active.matches('#campaignName,input[type=search]'))typeText(active)
  else if(active.matches('button,a,input[type=checkbox],input[type=radio]'))active.click()
  else if(active.tagName==='SELECT')stepRange(active,1)
  else if(active.matches('input'))active.focus()
  return
 }
 if(pressed.has('r1')||pressed.has('l1')){
  const delta=pressed.has('r1')?1:-1
  return focus(choices[(i+delta+choices.length)%choices.length])
 }
 if(active.matches('.chartPane canvas')&&(pressed.has('l2')||pressed.has('r2'))){
  root.querySelectorAll('.chartTools button')[pressed.has('r2')?1:0].click()
  return
 }
 if(!move)return
 const [x,y]=directions[move]
 if(x&&active.matches('input[type=range],select'))return stepRange(active,x)
 if(active.matches('canvas')||y&&active.matches('.actionList button')){
  active.dispatchEvent(new KeyboardEvent('keydown',{key:arrow(move),code:arrow(move),bubbles:true,cancelable:true}))
  return
 }
 focus(neighbour(active,choices,move))
}
// Gravel hums, a slide pulls on the heavy motor and each gear change taps.
export function roadFeel({speed,rough,slide=0,spin=0,lock=0},shift=false){
 const pace=Math.min(1,Math.abs(speed)/18)
 const strong=Math.min(.6,(slide>.25?slide*.42:0)*pace+(rough?.16*pace:0)+lock*.12*pace)
 const weak=Math.min(.7,(rough?.38*pace:0)+Math.max(0,spin-.2)*.35+(slide>.25?.14*pace:0)+(shift?.3:0))
 return [strong,weak]
}
export function controller(game){
 const reader=sampler()
 let current,paused=false,previous=0,mode=false,waiting,device,root,guard=false
 const setMode=value=>{
  if(mode===value)return
  mode=value
  document.body.classList.toggle('usingPad',mode)
  const keys=document.querySelectorAll('.navHelp kbd')
  const labels=mode?['↑','↓','✕','□']:['↑','↓','Enter','F1']
  keys.forEach((k,i)=>k.textContent=labels[i])
  $('levelHud').querySelector('kbd').textContent=mode?'←':'H'
  const shortcut=document.querySelector('.routeChip[data-story]')
  if(shortcut)shortcut.textContent=(mode?'↑':'M')+'   Story & free roam'
  $('watchRun').textContent=mode?'▶  Auto play':'▶  Auto play · P'
  $('takeOver').textContent=mode?'Take over · ✕':'Take over · P'
 }
 const neutral=()=>{current=null;game.release()}
 function reset(){
  reader.reset();neutral();device=null;guard=false
  setMode(false)
  delete document.body.dataset.pad
 }
 addEventListener('blur',()=>{paused=true;reset()})
 addEventListener('focus',()=>{paused=false})
 document.addEventListener('visibilitychange',()=>{if(document.hidden)reset()})
 for(const type of ['keydown','pointerdown','wheel'])addEventListener(type,e=>{
  if(e.isTrusted)setMode(false)
 },true)
 addEventListener('gamepaddisconnected',e=>{if(e.gamepad.index===device?.index)reset()})
 function poll(now){
  if(paused||document.hidden||!navigator.getGamepads)return
  let pads
  try{pads=navigator.getGamepads()}catch{if(device)reset();return}
  const input=reader.sample(pads,now,prefs.deadzone/100)
  if(!input){if(device)reset();return}
  const dt=Math.min(.1,(now-previous)/1000)
  previous=now
  if(input.pad.index!==device?.index||waiting!==input.waiting){
   waiting=input.waiting
   document.body.dataset.pad=waiting?'waiting':'connected'
  }
  device=input.pad
  if(waiting){if(current)neutral();return}
  if(input.busy)setMode(true)
  const modal=document.activeElement.closest('dialog[open]')||document.querySelector('dialog[open]')
  const next=modal||(game.title()?$('loading'):null)
  if(next!==root){
   root=next
   if(current)neutral()
   guard=input.busy&&!input.pressed.size
  }
  if(guard){if(!input.busy)guard=false;return}
  if(root&&root.id!=='shopFloor'){
   if(input.busy&&game.auto()&&root.querySelector('.handoff'))return game.takeOver()
   if(input.busy)menuInput(root,input,dt)
   return
  }
  const wasBusy=current?.busy
  current=input
  if(input.busy||wasBusy){
   if(root)game.shop(input)
   else game.play(input)
  }
 }
 function rumble(strong=.36,weak=.5,duration=105){
  if(!mode||!prefs.rumble)return
  try{
   device?.vibrationActuator?.playEffect?.('dual-rumble',{
    duration,strongMagnitude:strong,weakMagnitude:weak
   })?.catch(()=>{})
  }catch{/* Some browsers expose an actuator without supporting this effect. */}
 }
 // Continuous feel is sampled ten times a second. Impacts take priority.
 let nextFeel=0,shifting=false
 function feel(drive,now){
  const shift=drive.shift>0&&!shifting
  shifting=drive.shift>0
  if(now<nextFeel&&!shift)return
  const [strong,weak]=roadFeel(drive,shift)
  if(strong+weak<.05)return
  nextFeel=now+90
  rumble(strong,weak,shift?70:110)
 }
 return {poll,feel,rumble(){nextFeel=performance.now()+160;rumble()},get input(){return current},get active(){return mode}}
}
