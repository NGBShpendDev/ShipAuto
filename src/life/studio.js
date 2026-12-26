import {folioId,countShots} from '../field/atlas.js'
import {booths,front} from './calendar.js'
import {events,distance} from '../touring/events.js'

export const showId=city=>(city==='Gjlian'?'J':city[0])+'show'
export const hasResult=(career,id)=>!!career.state.tour.best[id]||
 Object.keys(booths).some(city=>id===folioId(city)?countShots(career.state.surveys,city)===3:id===showId(city)&&career.state.nightShows[city]>=70)
export function nearbyHost(game){
 const {map,p,story}=game
 if(game.pose().riding)return
 return story.book?.hosts.find(h=>h.district===map.name&&distance(p,h)<4.25)
}
const message={
 Hava:'The first listeners',Fadil:'The storm route',Besa:'Names behind the numbers · Café regulars',
 Luan:'Last bus to Prishtina',Sage:'Names behind the numbers · Farmers',Teuta:'Permission to play'
}
const mixNames=['Voices','Street','Room']
export function scoreTake(values,targets){
 return Math.max(0,Math.round(100-values.reduce((sum,v,i)=>sum+Math.abs(v-targets[i]),0)*1.4))
}
function consoleGame(box,{add,button},game){
 const {career,map,life}=game,city=map.name
 const title=add(box,'h3','Sound check · '+city)
 const note=add(box,'p','Use the three faders to put the white needles inside the gold bands. Print three takes. Average 70 for a station credit.')
 const desk=add(box,'div','','mixDesk')
 const status=add(box,'output')
 let sliders=[],targets=[],scores=[]
 function next(){
  title.textContent='Sound check   /   Take '+(scores.length+1)+' of 3'
  desk.replaceChildren()
  targets=mixNames.map(()=>15+Math.floor(Math.random()*71))
  sliders=mixNames.map((name,i)=>{
   const label=add(desk,'label',name)
   const meter=add(label,'span')
   meter.style.setProperty('--target',targets[i]+'%')
   const needle=add(meter,'b')
   const slider=add(label,'input')
   slider.type='range';slider.min=0;slider.max=100;slider.value=targets[i]>50?25:75
   slider.oninput=()=>{needle.style.left=slider.value+'%';meter.classList.toggle('locked',Math.abs(slider.value-targets[i])<=6)}
   slider.oninput()
   return slider
  })
 }
 const submit=button(box,'Print take',()=>{
  if(scores.length===3){scores=[];status.textContent='';note.hidden=false;submit.textContent='Print take';next();return}
  scores.push(scoreTake(sliders.map(n=>+n.value),targets))
  status.textContent='Takes   '+scores.join('  ·  ')
  if(scores.length<3)return next()
  const n=Math.round(scores.reduce((a,b)=>a+b,0)/3)
  const paid=career.recordShow(city,n)
  desk.replaceChildren();note.hidden=true
  title.textContent=n+' / 100   ·   '+(n>=70?'Ready for air':'Try another mix')
  add(desk,'p',n>=70?'Bring the mix to '+booths[city].guests[1]+' in a campaign.'+(paid?'   +95 XP':''):'Aim for the middle of each gold band.')
  submit.textContent='Mix again'
  life.refresh()
 },'chosen')
 next()
}

export function neighbourhood(body,ui,game,{track,clear,close,focus,render}){
 const {add,button}=ui,{map,p,story,career,life}=game
 const city=map.name,radio=story.state?.radio,hosts=story.book?.hosts||[]
 const day=life.day,local=booths[city],stop=front(city)
 const desk=distance(p,stop)<3&&!game.pose().riding
 function follow(item){track(item);close()}
 const row=add(body,'div','','neighbourTop')
 const heading=add(row,'div')
 add(heading,'small','RADIO URA    /    '+day.phase.toUpperCase()+'    ·    '+day.display)
 add(heading,'h3',local.label)
 add(heading,'p',day.forecast+'   ·   Sound check 18:00 – 01:00')
 const best=career.state.nightShows[city]
 if(best)add(heading,'small','Best mix   '+best+' / 100   ·   '+(best>=70?'Station credit earned':'Target 70'))
 const actions=add(row,'div')
 if(desk&&day.open)button(actions,'Start sound check',()=>{
  body.replaceChildren()
  consoleGame(body,ui,game)
  button(body,'Back to neighbours',render)
 },'chosen')
 else button(actions,desk?'Wait until 18:00':'Find radio desk',()=>{
  if(!desk)return follow({...stop,type:'place'})
  life.wait(1080);render()
 },'chosen')
 button(actions,life.tuned?'Mute updates':'Tune in',()=>{life.toggle();render()})
 const feed=add(body,'div','','lifeNews')
 for(const news of life.news)add(feed,'div',news)
 if(!story.active){
  add(body,'p','Press M to start or resume a campaign. Your saved field notes, drives and sound checks count when you meet the six neighbours.')
  button(body,'Story & free roam',()=>{close();story.routes()},'chosen')
  return
 }
 if(!hosts.length){
  add(body,'p','This session is running an older campaign service. Open Play Kosova Nights for neighbourhood projects.')
  return
 }
 const support=radio.support||[]
 const met=new Set(support.map(v=>hosts.find(h=>h.name===v.host).district))
 add(body,'h3','Sunday edition   ·   '+met.size+' / 3 districts')
 add(body,'p',(met.size===3?'Two extra chapters unlocked after Radio Ura.':'Start one project per district to unlock two chapters after Radio Ura.')+' Each project counts toward the local shuttle. Your choice is shared by the whole room.')
 const grid=add(body,'div','','badgeGrid')
 const priority=h=>h.name===focus?-5:h.district===city?-2:0
 for(const h of [...hosts].sort((a,b)=>priority(a)-priority(b))){
  const card=add(grid,'article'),visit=support.find(v=>v.host===h.name)
  const local=h.district===city,here=local&&distance(p,h)<4.25&&!game.pose().riding
  const option=visit?.option
  const line=visit?h.replies[option]:h.invitation
  if(here||h.name===focus)card.classList.add('talking')
  add(card,'small',h.district.toUpperCase()+'   /   '+h.location)
  add(card,'h3',h.name+(visit?'  ·  ✓':''))
  add(card,'p',line[0]);add(card,'p',line[1],'translation').lang='sq'
  add(card,'small',(story.book.lead===h.name?'CURRENT LEAD   /   ':'')+message[h.name])
  if(visit){
   add(card,'p',h.offers[option]+'   ·   '+visit.by)
   if(local)button(card,'See project',()=>follow({...stop,type:'place'}))
   continue
  }
  const jobs=events.filter(e=>h.accepts.includes(e.id))
  const portfolio=folioId(h.district)
  const item=h.accepts.includes(portfolio)&&hasResult(career,portfolio)?portfolio:h.accepts.find(id=>hasResult(career,id))
  if(!local){
   button(card,'Mark district gate',()=>follow({...story.gate,type:'place',title:'E · Travel to '+h.district}))
  }else if(!item){
   add(card,'p',h.accepts[0].includes('memory')?'Collect a field note or complete the local butterfly portfolio.':'Complete local freight, parking, a rally or a sound check.')
   const next=jobs.sort((a,b)=>distance(p,a.stops[0])-distance(p,b.stops[0]))[0]
   button(card,'Track '+next.title,()=>follow({event:next}))
  }else if(!here){
   add(card,'p','Ready · Meet '+h.name+' on foot. Press Enter to talk.')
   button(card,'Find '+h.name,()=>follow({...h,title:h.name+' · '+h.location,type:'place'}),'chosen')
  }else{
   add(card,'p','Bring '+(item===portfolio?'your butterfly portfolio':jobs.find(e=>e.id===item)?.title||'your sound check')+' to the programme.')
   h.offers.forEach((text,i)=>button(card,text,async()=>{
    const buttons=body.querySelectorAll('button')
    for(const b of buttons)b.disabled=true
    const ok=await story.book?.contribute(h.name,item,i)
    if(ok){clear();close();life.refresh()}
    else{
     for(const b of buttons)b.disabled=false
     add(card,'p','The room changed. Reopen Neighbours and try again.')
    }
   },i?'':'chosen'))
  }
 }
}
