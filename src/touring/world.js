import {districts,landscape} from './region.js'
import {distance} from './events.js'
import {paint} from './chart.js'

const normalize=value=>value.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim()
export function worldMap(body,{add,button},{game,items,labels,selection,start,end,atlas,campaign}){
 const here=game.map.name
 const active=selection()
 const destinations=districts.flatMap(({name})=>items(name))
 const region=add(body,'div','','worldRegion')
 const canvas=add(region,'canvas')
 canvas.width=1000;canvas.height=700
 canvas.setAttribute('aria-hidden','true')
 const heading=add(region,'div','','worldHeading')
 add(heading,'small','WORLD MAP   /   03 DISTRICTS')
 add(heading,'h2','Kosovo')
 const compass=add(region,'div','N','north')
 compass.setAttribute('aria-hidden','true')
 const pins=new Map()
 for(const {name,x,y,icon} of districts){
  const b=button(region,'',()=>choose(name),'cityPin')
  b.dataset.city=name
  b.style.left=x/10+'%';b.style.top=y/7+'%'
  b.setAttribute('aria-label',name+(name===here?', you are here':''))
  if(name===here)b.setAttribute('aria-current','location')
  const dot=add(b,'span')
  dot.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icon+'"/></svg>'
  const tag=add(b,'strong',name)
  if(name===here)add(tag,'small','YOU ARE HERE')
  pins.set(name,b)
 }
 add(region,'span','District connections · Not to scale','mapScale')
 const panel=add(body,'div','','worldPanel')
 const title=add(panel,'div','','worldTitle')
 const info=add(title,'small')
 const city=add(title,'h2')
 const text=add(title,'p')
 const actions=add(panel,'div','','worldActions')
 const main=add(actions,'button','','chosen')
 const cancel=button(actions,'End detour',end)
 cancel.hidden=!active
 const search=add(panel,'input','','atlasSearch')
 search.type='search';search.placeholder='Search all districts'
 search.setAttribute('aria-label','Search all districts')
 const caption=add(panel,'div','','worldCaption')
 const list=add(panel,'div','','worldStops')
 let selected
 function choose(name){
  selected=name
  const local=name===here
  for(const [key,b] of pins)b.setAttribute('aria-pressed',key===name)
  landscape(canvas,here,name)
  info.textContent=local?'CURRENT DISTRICT':game.story.frame?'VIA '+here.toUpperCase()+' GATE':'CAMPAIGN DISTRICT'
  city.textContent=name
  text.textContent=local?(active?'Tracking '+active.title:'Choose a stop below or open the street map to place a pin.'):
   game.story.frame?'Walk or drive to the gate. Stop and press E to travel to '+name+'.':
   'Enter a campaign to travel here. Your village progress stays saved.'
  if(!local&&active?.city===name)text.textContent='Tracking '+active.title+' · Press E at the gate for '+name+'.'
  main.textContent=local?'Open local atlas':game.story.frame?'Mark gate · '+Math.round(distance(game.p,game.story.gate))+' m':'Campaign & co-op'
  main.onclick=local?atlas:game.story.frame?()=>start({city:here,...game.story.gate,title:'Gate to '+name,label:'Stop and press E for '+name}):campaign
  search.value=''
  show()
 }
 function show(){
  const q=normalize(search.value)
  const matches=destinations.filter(s=>q?normalize([s.city,s.title,labels[s.type],s.category,s.detail,s.icon==='car'?'car vehicle':''].join(' ')).includes(q):s.city===selected)
  const order=item=>item.icon==='car'?4:item.type==='place'?0:item.type==='radio'?1:2
  matches.sort((a,b)=>order(a)-order(b))
  caption.textContent=(q?'All districts':'Destinations')+'   /   '+matches.length
  list.replaceChildren()
  if(!matches.length)add(list,'p','No matches. Try a district, shop or activity.')
  for(const s of matches){
   const local=s.city===here,locked=!local&&!game.story.frame
   const b=button(list,'',()=>{
    if(!locked)return start(s)
    choose(s.city)
    text.textContent=s.title+' · '+s.detail
    main.focus({preventScroll:true})
   })
   const detail=s.icon==='car'?'Vehicle':s.category||labels[s.type]
   const title=add(b,'span',s.title)
   add(title,'small',(q?s.city+'  ·  ':'')+detail+(s.done?'  ✓':''))
   b.style.setProperty('--stop',paint[s.type])
   const action=locked?'Preview':local?Math.round(distance(game.p,s))+' m':s.type==='radio'?'Follow':'Via gate'
   add(b,'span',action+'   ›')
   b.title=locked?'View '+s.city:s.type==='radio'?'Follow route':s.event?'Track challenge':'Set waypoint'
  }
  list.scrollTop=0
 }
 search.oninput=show
 search.onkeydown=e=>{
  if(e.key==='Escape'&&search.value){e.preventDefault();search.value='';show()}
  if(e.key==='ArrowDown'||e.key==='Enter'){e.preventDefault();list.querySelector('button')?.focus()}
 }
 list.onkeydown=e=>{
  if(e.key!=='ArrowDown'&&e.key!=='ArrowUp')return
  e.preventDefault()
  if(e.key==='ArrowDown')e.target.nextElementSibling?.focus()
  else (e.target.previousElementSibling||search).focus()
 }
 choose(active?.city||here)
}
