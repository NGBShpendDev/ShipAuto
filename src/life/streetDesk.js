import {stories,assignment,recording} from './stories.js'
import {front} from './calendar.js'
import {distance,towns} from '../touring/events.js'

export function streetDesk(body,{add,button},game,{track,clear,close,render}){
 const {map,story,career,p,life}=game,city=map.name
 const scores=career.state.recordings,desk=front(city)
 const reports=story.book?.reports||[]
 const aired=new Set(reports.map(r=>recording(r.id)?.city))
 const here=distance(p,desk)<3&&!game.pose().riding
 const head=add(body,'section','','streetHead')
 const intro=add(head,'div')
 add(intro,'small','RADIO URA    /    FIELD UNIT    ·    '+life.day.display)
 add(intro,'h3','Street stories')
 add(intro,'p',story.active?aired.size===3?'A street on every line is in the programme. Your first report from each district sets the route.':
  'Air one recording from each district to unlock a bonus chapter. Each report also counts toward the local shuttle.':
  'Take a recorder out into the streets. Your recordings stay with you when you start a campaign with M.')
 const dial=add(head,'div','','airCount')
 for(const name of towns){
  const row=add(dial,'div')
  const cut=stories.filter(e=>e.city===name&&scores[e.id]).length
  add(row,'span',name)
  add(row,'b',aired.has(name)?'●  ON AIR':cut?cut+' READY':'—')
  row.classList.toggle('aired',aired.has(name))
 }
 const grid=add(body,'div','','streetGrid')
 const launch=item=>{track(item);close()}
 const lead=stories.find(e=>e.host===story.book?.lead)
 if(lead&&lead.city!==city&&!reports.some(a=>a.id===lead.id)){
  const route=add(body,'div','','streetActions')
  body.insertBefore(route,grid)
  add(route,'p',lead.host+' · '+lead.title+' can help with '+lead.lead+'.')
  const ready=scores[lead.id]
  button(route,ready?'Find desk in '+lead.city:'Track in '+lead.city,()=>launch(ready?
   {...front(lead.city),city:lead.city,type:'place',label:'Enter  ·  Air '+lead.title}:
   {...lead.stops[0],event:lead,city:lead.city,title:lead.title}),'chosen')
  route.style.marginBottom='16px'
 }
 for(const e of stories.filter(e=>e.city===city)){
  const job=assignment(e,story.state?.radio,life.day)
  const card=add(grid,'article')
  const r=reports.find(a=>a.id===e.id),score=scores[e.id]
  const top=add(card,'div','','streetMeta')
  add(top,'small',e.host.toUpperCase()+'   /   '+(e.motor?'DRIVING':'ON FOOT'))
  add(top,'b',r?'ON AIR  ·  '+r.by:score?'BEST  '+score+' / 100':'+110 XP')
  add(card,'h3',e.title)
  add(card,'p',e.detail)
  const route=add(card,'ol')
  for(const q of job.stops){
   const row=add(route,'li',q.label)
   if(!e.stops.includes(q))add(row,'small','Extra stop')
  }
  add(card,'small',(story.book?.lead===e.host?'Current lead':'Story link')+'   /   '+e.lead)
  if(score){
   add(card,'p',e.en)
   add(card,'p',e.sq,'translation').lang='sq'
  }
  const actions=add(card,'div','','streetActions')
  if(score&&!r&&story.active&&story.book?.canAir){
   if(here)button(actions,'Air '+e.title,async()=>{
    for(const b of body.querySelectorAll('button'))b.disabled=true
    const ok=await story.book.airReport(e.id)
    if(!body.isConnected)return
    if(ok){clear();life.refresh();close()}
    else{render();add(document.querySelector('#touring main'),'p','Check the room and return to the desk on foot.')}
   },'chosen')
   else button(actions,'Find radio desk',()=>launch({...desk,type:'place',label:'Enter  ·  Air your recording'}),'chosen')
  }
  button(actions,score?'Replay':'Start '+e.title,()=>launch({event:e}),score?'':'chosen')
 }
 const foot=add(body,'div','','streetActions')
 add(foot,'p','Press Y at a pickup or drop-off. Your previous objective returns when you finish or cancel.')
 button(foot,'End detour',()=>{clear();close()})
}
