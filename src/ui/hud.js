import {symbols} from './activity-icons.js'

// Stateless display conversions, kept independent of the vehicle simulation.
export function instruments(speed,drive,driver,seat){
 const gear=speed<-.1?'R':drive?.gear>0?drive.gear:'N'
 return {
  speed:Math.round(Math.abs(speed)*3.6),
  gear:driver?String(gear):'Seat '+(seat+1),
  load:drive?.redline>0?Math.max(0,Math.min(1,drive.rpm/drive.redline)):0
 }
}

export function objectiveIcon({detour,session,route,step,riding,action,gate,job}){
 if(detour)return 'waypoint'
 if(!session)return !riding&&step>=3?'car':['key','talk','paw','flag','garage'][step]
 if(gate&&job[2]===gate.x&&job[3]===gate.z)return 'travel'
 if(route)return route.icon||'flag'
 if(action==='load'||action==='unload')return job[4]?'courier':'car'
 return action==='mix'?'dial':action||'flag'
}

const icons={
 travel:'M12 22V2m0 2h8l3 3-3 3h-8m0 3H4l-3 3 3 3h8',
 record:'M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zM5 10a7 7 0 0 0 14 0M12 17v5M8 22h8',
 key:'M13 13a6 6 0 1 0-2-2l-9 9v2h5v-3h3v-3z M17 7h.1',
 paw:'M5 14q7-9 14 0c4 6-1 8-5 6q-2-1-4 0c-4 2-9 0-5-6Z M3 8v1M9 4v2M15 4v2M21 8v1',
 car:'M4 11l3-6h10l3 6M3 11h18v7H3z M6 18v2M18 18v2M7 14h.1M17 14h.1',
 garage:'M2 10 12 3l10 7M4 9v12h16V9M8 21v-8h8v8M8 17h8',
 flag:'M5 22V4m0 1c5-6 9 4 15-1v10c-5 5-10-5-15 0',
 waypoint:'M20 10q0 6-8 12-8-6-8-12a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0'
}

// Projection mirrors X behind the camera. Keep the turn direction even at the
// seam and leave enough room for the distance label and the edge chevron.
export function markerPosition({x,y,z},width,height,bounds=[]){
 const behind=z>1,side=behind?(x>0?-1:1):x
 const edge=behind||Math.abs(x)>1-104/width
 const left=Math.max(52,Math.min(width-52,(side+1)*width/2))
 let min=height*.18,max=height*.74
 for(const box of bounds){
  if(!box.width||!box.height||box.left>left+38||box.right<left-38)continue
  if(box.top<height*.15)min=Math.max(min,box.bottom+40)
  else max=Math.min(max,box.top-40)
 }
 const projected=behind?height/2:height*(1-y)/2
 const top=min<=max?Math.max(min,Math.min(max,projected)):(min+max)/2
 return {left,top,edge:edge?(side<0?'left':'right'):''}
}

export function dashboard(){
 const byId=id=>document.getElementById(id)
 const mark=byId('marker'),dial=byId('instruments'),readout=byId('speed').firstElementChild
 // Reading the boxes on resize avoids layout work in the render loop.
 const edges=document.querySelectorAll('#hud header,#hudCorner,#hudCenter,#radar,#tourHint,#instruments')
 let bounds=[]
 const observer=new ResizeObserver(()=>{bounds=Array.from(edges,el=>el.getBoundingClientRect())})
 for(const el of edges)observer.observe(el)
 observer.observe(byId('hud'))
 const meter=byId('revMeter'),gear=byId('gear'),model=byId('driveInfo')
 const text=(el,value)=>{if(el.textContent!==value)el.textContent=value}
 // Match the endpoints of the 88-unit circular arc in index.html.
 const extent=Math.PI-Math.asin(65/88)
 let ticks=''
 for(let i=0;i<=40;i++){
  const angle=extent*(i/20-1)
  const point=r=>[100+Math.sin(angle)*r,99-Math.cos(angle)*r].join(' ')
  ticks+='M'+point(80)+'L'+point(i%5?77:72)
 }
 byId('revTicks').setAttribute('d',ticks)
 return {
  drive(riding,car,speed,driver,seat,vehicle){
   dial.hidden=model.hidden=!riding
   if(!riding)return
   const state=instruments(speed,car.cabin.drive,driver,seat)
   text(readout,String(state.speed))
   text(gear,state.gear)
   text(model,car.spec?.name||vehicle||'Vehicle')
   meter.style.strokeDashoffset=String(100-100*state.load)
   dial.classList.toggle('passenger',!driver)
   dial.classList.toggle('shift',state.load>.89)
   const {blink,damage}=car.cabin
   byId('signals').toggleAttribute('data-left',blink===-1||blink===2)
   byId('signals').toggleAttribute('data-right',blink===1||blink===2)
   text(byId('damage'),damage?'Damage '+damage+'%  ·  G Repair':'')
  },
  marker(projected,metres,type){
   mark.hidden=!projected
   if(!projected)return
   const {left,top,edge}=markerPosition(projected,innerWidth,innerHeight,bounds)
   mark.style.left=left+'px'
   mark.style.top=top+'px'
   if(mark.dataset.edge!==edge)mark.dataset.edge=edge
   if(mark.dataset.type!==type){
    mark.dataset.type=type
    const icon=byId('targetIcon'),activity=symbols[type==='choice'?'talk':type]
    icon.setAttribute('d',activity||icons[type]||icons.flag)
    icon.setAttribute('transform',activity?'translate(5 5) scale(.47)':'translate(8 8)')
    icon.setAttribute('stroke-width',activity?'5':'2.4')
   }
   text(mark.lastElementChild,Math.round(metres)+' m')
  },
  tips(mode,controller=false){
   const tips=byId('tips')
   const id=(controller?'pad-':'')+mode
   if(id===tips.dataset.mode)return
   tips.dataset.mode=id
   tips.innerHTML=(controller?padHints:hints)[mode].map(([key,label])=>'<span><kbd>'+key+'</kbd> '+label+'</span>').join('')
  }
 }
}

const padHints={
 walk:[['LS','Move'],['✕','Interact'],['□','Jump'],['○','Sprint'],['R3','View']],
 eye:[['L2','Focus'],['✕','Interact'],['R3','View']],
 driver:[['R2','Gas'],['L2','Brake'],['R1','Drift'],['△','Exit']],
 passenger:[['R3','View'],['△','Exit']],
 melee:[['R2','Punch'],['□','Kick'],['L2','Block'],['R1','Relax']],
 weapon:[['L2','Aim'],['R2','Fire'],['□','Reload'],['L1','Cycle']],
 home:[['←','Home & friends'],['△','Vehicle']]
}
const hints={
 walk:[['WASD','Move'],['E','Interact'],['V','View'],['C','Wardrobe']],
 eye:[['RMB','Focus'],['Wheel','Zoom'],['V','View']],
 driver:[['Shift','Drift'],['V','View'],['F','Exit']],
 passenger:[['V','View'],['F','Exit']],
 melee:[['K','Punch'],['J','Kick'],['L','Block'],['0','Relax']],
 weapon:[['RMB','Aim'],['LMB','Fire'],['R','Reload'],['0','Holster']],
 home:[['H','Home & friends'],['F','Vehicle']]
}
