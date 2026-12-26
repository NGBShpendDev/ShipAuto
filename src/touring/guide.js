import {distance,events,types,medal} from './events.js'
import {badges,daily} from './passport.js'
import {options} from './prefs.js'
import {chart,paint} from './chart.js'
import {postcards} from './postcards.js'
import {neighbourhood} from '../life/studio.js'
import {booths,front} from '../life/calendar.js'
import {shops} from '../shops/locations.js'

function add(parent,kind,text,cls){
 const node=document.createElement(kind)
 if(cls)node.className=cls
 if(text)node.textContent=text
 parent.append(node)
 return node
}
function button(parent,text,handler,cls){
 const b=add(parent,'button',text,cls);b.type='button';b.onclick=handler
 return b
}
const ui={add,button}
const labels={...types,place:'Places',radio:'Radio Ura'}
const place=(title,x,z,detail)=>({title,x,z,detail,type:'place'})

export function guide(game,nav,track,clear,selection){
 const {map,career,p,story}=game
 const dialog=add(document.body,'dialog')
 dialog.id='touring'
 dialog.setAttribute('aria-label','Touring atlas')
 let focus,dispose,tab='Atlas',filter='All',source
 dialog.onclose=()=>{dispose?.();dispose=null;source=null;dialog.replaceChildren()}
 const tour=career.state.tour
 function items(){
  const city=map.name
  const list=events.filter(e=>e.city===city).map(e=>({...e,...e.stops[0],event:e,done:!!tour.best[e.id]}))
  const desk=front(city)
  list.push(place(booths[city].label,desk.x,desk.z,'Radio Ura · Enter on foot for the evening sound check.'))
  for(const h of story.book?.hosts||[])if(h.district===city)list.push(place(h.name,h.x,h.z,h.location+' · Enter on foot to discuss a project.'))
  for(const s of shops[city])list.push(place(s.title,s.x,s.z,s.label+' · E on foot at the entrance'))
  if(city==='Gumnshita')list.push(place('Family home',-4,-7,'H opens your home and career.'),place('Garage',-13,0,'Manage the fleet with H.'),place('Fadil’s shop',24,-10,'B to refill ammunition.'))
  if(story.frame)list.push(place('District gate',story.gate.x,story.gate.z,'Stop and press E to travel.'))
  for(const v of game.cars())list.push(place(v.name,v.x,v.z,'F to board this vehicle.'))
  for(const r of story.book?.localRoutes()||[])list.push({...r,type:'radio',done:!!r.wins})
  return list.sort((a,b)=>distance(a,p)-distance(b,p))
 }
 function atlas(body){
  const strip=add(body,'div','','tourFilters')
  const data=items()
  if(filter!=='All'&&!data.some(e=>e.type===filter))filter='All'
  for(const [id,name] of Object.entries({All:'All',...labels})){
   if(id==='All'||data.some(item=>item.type===id))
    button(strip,name,()=>{filter=id;render()},id===filter?'chosen':'')
  }
  const columns=add(body,'div','','chartGrid')
  const box=add(columns,'div','','chartPane')
  const canvas=add(box,'canvas')
  canvas.setAttribute('aria-label','District map. Drag to pan or pick a destination from the list.')
  const side=add(columns,'section','','chartSide')
  const detail=add(side,'div','','tourDetail'),list=add(side,'div','','tourList')
  const points=data.filter(item=>filter==='All'||item.type===filter)
  const buttons=new Map()
  function pick(item){
   for(const [other,b] of buttons)b.classList.toggle('current',other===item)
   detail.replaceChildren()
   view.show(item)
   if(!item){
    const active=selection()
    add(detail,'small',active?'CURRENT DETOUR':'NORTH UP    /    '+points.length+' STOPS')
    add(detail,'h3',active?.title||map.name)
    add(detail,'p',active?'Your previous objective will resume automatically.':'Drag to pan. Pick a stop or tap the map to drop a pin.')
    if(active)button(detail,'End detour',()=>{clear();dialog.close()},'chosen')
    return
   }
   add(detail,'small',labels[item.type]+'   /   '+Math.round(distance(p,item))+' m')
   add(detail,'h3',item.title)
   add(detail,'p',item.detail)
   if(item.event){
    if(item.event.stops.length>1)add(detail,'p',item.event.stops.map(s=>s.label+(s.at!=null?' ('+s.at+'s)':'')).join(' → '))
    const best=tour.best[item.id]
    if(best&&item.type!=='memory'){
     add(detail,'small',medal(best.score)+'   ·   '+best.score+' / 100')
     if(best.splits.length)add(detail,'p','Splits    '+best.splits.map(n=>(n>0?'+':'')+n.toFixed(1)).join('  ')+' s')
    }
    if(best&&item.type==='memory'){add(detail,'p',item.en);add(detail,'p',item.sq).lang='sq'}
   }
   if(item.type==='place'&&map.blocked(item.x,item.z,.2,.07,true)&&!points.includes(item)){
    add(detail,'p','Outside the walkable area. Choose another spot.')
   }else button(detail,item.type==='radio'?'Follow route':item.type==='place'?'Set waypoint':item.done?'Revisit':'Track challenge',()=>start(item),'chosen')
   button(detail,'Back',()=>pick(null))
  }
  const view=chart(canvas,game,points,pick,nav)
  dispose=view.dispose
  const tools=add(box,'div','','chartTools')
  button(tools,'−',()=>view.zoom(.76));button(tools,'+',()=>view.zoom(1.32));button(tools,'Locate me',()=>pick(null))
  for(const item of points){
   const b=button(list,'',()=>pick(item))
   buttons.set(item,b)
   const dot=add(b,'span',item.done?'✓':'●')
   dot.style.color=paint[item.type]
   const label=add(b,'span',item.title)
   add(label,'small',labels[item.type]+(item.lead?' · Story lead':''))
   add(b,'span',Math.round(distance(p,item))+' m')
  }
  pick(null)
 }
 function start(item){
  if(item.type==='radio'){clear();story.book.trackRoute(item.id)}
  else track(item)
  dialog.close()
 }
 function dailyBoard(body){
  const {done,jobs}=daily(tour,map.name)
  add(body,'h3',map.name+'   /   '+done.length+' of 3 today')
  add(body,'p','Finish all three before local midnight for 100 bonus XP. Each district has its own daily set. Replays count.')
  const cards=add(body,'div','','badgeGrid')
  for(const e of jobs){
   const box=add(cards,'article')
   add(box,'small',types[e.type])
   add(box,'h3',e.title)
   add(box,'p',e.detail)
   button(box,done.includes(e.id)?'✓  Completed · Replay':'Track challenge',()=>start({event:e}),done.includes(e.id)?'':'chosen')
  }
  add(body,'p','Start driving jobs in any car. Use Y at the pickup and delivery points. Parking scores automatically. A new detour replaces the current attempt.')
 }
 function passport(body){
  const n=Object.keys(tour.best).length
  add(body,'h3',n+' / '+events.length+' stops   ·   '+tour.badges.length+' / 7 badges')
  add(body,'p','Each stamp earns 100 XP and unlocks a film, frame or route color. Your home and Radio Ura progress count here too.')
  const grid=add(body,'div','','badgeGrid')
  for(const b of badges(career.state)){
   const box=add(grid,'article')
   const done=tour.badges.includes(b.id)
   add(box,'small',done?'✓   CLAIMED':b.n+' / '+b.target)
   add(box,'h3',b.name);add(box,'p',b.text)
   const bar=add(box,'progress');bar.max=b.target;bar.value=b.n
   if(b.n>=b.target&&!done)button(box,'Claim '+b.perk,()=>{career.claimTour(b.id);render()},'chosen')
   else add(box,'small',b.perk)
  }
  add(body,'h3','Collected field notes')
  const notes=events.filter(e=>e.type==='memory'&&tour.best[e.id])
  if(!notes.length)add(body,'p','Track a field note on the atlas, walk up and press Y.')
  for(const note of notes){
   const card=add(body,'article')
   add(card,'small',note.city+'   /   '+note.title)
   add(card,'p',note.en);add(card,'p',note.sq).lang='sq'
  }
 }
 function render(){
  dispose?.();dispose=null
  dialog.replaceChildren()
  const top=add(dialog,'div','','tourTop')
  const brand=add(top,'div')
  add(brand,'small','SHIPAUTO    /    KOSOVË')
  add(brand,'h2',map.name)
  const nav=add(top,'nav')
  for(const name of ['Atlas','Neighbours','Daily','Passport','Postcards','Settings']){
   const b=button(nav,name,()=>{tab=name;render()},name===tab?'selected':'')
   b.setAttribute('aria-pressed',String(name===tab))
  }
  button(top,'Close  ×',()=>dialog.close())
  const main=add(dialog,'main')
  if(tab==='Atlas')atlas(main)
  if(tab==='Neighbours')neighbourhood(main,ui,game,{track,clear,close:()=>dialog.close(),focus,render})
  if(tab==='Daily')dailyBoard(main)
  if(tab==='Passport')passport(main)
  if(tab==='Postcards')dispose=postcards(main,ui,source,map.name,tour.badges)
  if(tab==='Settings')options(main,ui,tour.badges,game.resize)
 }
 function open(canvas,neighbours){
  focus=neighbours
  source=document.createElement('canvas')
  source.width=canvas.width;source.height=canvas.height
  source.getContext('2d').drawImage(canvas,0,0)
  tab=focus?'Neighbours':'Atlas';filter='All'
  dialog.showModal()
  game.pause()
  render()
  dialog.querySelector('nav .selected').focus()
 }
 return {open,dialog}
}
