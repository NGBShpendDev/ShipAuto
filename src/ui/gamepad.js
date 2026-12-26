// Standard Gamepad layout. Keep device sampling separate from the DOM and simulation.
export const buttons=['cross','circle','square','triangle','l1','r1','l2','r2','create',
 'options','l3','r3','up','down','left','right','system','touch']
const limit=value=>Number.isFinite(value)?Math.min(1,Math.max(-1,value)):0
export function stick(x,y,dead){
 x=limit(x);y=limit(y)
 const length=Math.hypot(x,y)
 if(length<=dead)return [0,0]
 const gain=(Math.min(1,length)-dead)/((1-dead)*length)
 return [x*gain,y*gain]
}
const trigger=b=>Math.max(0,(limit(b?.value)-.045)/.955)
export function readPad(pad,zone){
 const [x,y]=stick(pad.axes[0],pad.axes[1],zone)
 const [rx,ry]=stick(pad.axes[2],pad.axes[3],zone)
 const down=new Set(buttons.filter((name,i)=>name!=='system'&&pad.buttons[i]?.pressed))
 const gas=trigger(pad.buttons[7]),reverse=trigger(pad.buttons[6])
 const busy=!!(x||y||rx||ry||gas||reverse||down.size)
 const dx=Number(down.has('right'))-Number(down.has('left'))
 const dy=Number(down.has('down'))-Number(down.has('up'))
 const h=dx||dy?dx:x,v=dx||dy?dy:y
 const direction=Math.max(Math.abs(h),Math.abs(v))<.5?null:
  Math.abs(h)>Math.abs(v)?h<0?'left':'right':v<0?'up':'down'
 return {x,y,rx,ry,down,gas,reverse,busy,direction}
}
export function sampler(){
 let index,previous=new Set(),direction,next=0,armed=false
 function reset(){
  index=direction=null;previous.clear();armed=false
 }
 function sample(pads,now,zone){
  const available=Array.from(pads).filter(p=>p?.connected&&p.mapping==='standard')
  const pad=available.find(p=>p.index===index)||available[0]
  if(!pad){reset();return null}
  const input=readPad(pad,zone)
  // Never interpret a held button on discovery, refocus or reconnection as a new press.
  if(pad.index!==index){reset();index=pad.index}
  if(!armed){
   armed=!input.busy
   return {pad,waiting:true}
  }
  const pressed=new Set([...input.down].filter(name=>!previous.has(name)))
  previous=input.down
  let move
  if(input.direction&&(direction!==input.direction||now>=next)){
   move=input.direction
   next=now+(move===direction?110:365)
  }
  direction=input.direction
  return {...input,pad,pressed,move}
 }
 return {sample,reset}
}

// Discrete gameplay commands share the keyboard's existing action handlers.
// Continuous inputs are read directly each simulation step.
export function commands(input,{riding,flight,weapon,melee,context}){
 const keys=[]
 const bind=(name,code)=>{if(input.pressed.has(name))keys.push(code)}
 bind('cross','KeyE')
 bind('triangle','KeyF')
 bind('r3','KeyV')
 bind('up','KeyM')
 bind('down',context?'Enter':'KeyY')
 if(riding){
  bind('left','KeyZ');bind('right','KeyX')
  bind('l3','KeyG');bind('square','KeyO')
  if(!flight)bind('l1','KeyL')
 }else{
  bind('left','KeyH');bind('right','KeyC')
  bind('l3','KeyB')
  bind('r1','Digit3')
  bind('l1','Digit'+(melee?0:(weapon+1)%3))
  bind('square',melee?'KeyJ':weapon?'KeyR':'Space')
  if(melee||weapon)bind('r2','KeyK')
  if(melee)bind('circle','KeyX')
 }
 return keys
}
