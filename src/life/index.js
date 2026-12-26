import {clock,booths,front,sundayOnAir} from './calendar.js'
import {kiosk} from './booth.js'
import {walkers,headlines} from './neighbours.js'
import {stories,recording} from './stories.js'
import {nearbyHost} from './studio.js'
import {distance} from '../touring/events.js'

export function neighbourhoodLife(game){
 const {scene,map,p,story,career}=game
 const sky=clock(),stand=kiosk(scene),people=walkers(scene,map,game.occupied)
 const ticker=document.getElementById('bulletin'),time=document.getElementById('time')
 let day=sky.sample(),visits=[],news=[],last,tuned=true,age=0,slot=0,remote=false
 try{tuned=localStorage.getItem('shipauto.bulletin')!=='off'}catch{}
 let features=[],live=false,until=0,station,played=0
 const audio={city:'Gumnshita',phase:day.phase,booth:{distance:100,pan:0}}
 function refresh(){
  const hosts=story.book?.hosts||[],radio=story.active?story.state?.radio:null
  visits=(radio?.support||[]).flatMap(v=>{
   const h=hosts.find(h=>h.name===v.host)
   return h?.district===map.name?[{...v,label:h.offers[v.option]}]:[]
  })
  features=(radio?.reports||[]).map(v=>recording(v.id)).filter(e=>e?.city===map.name)
  news=headlines(map.name,day,visits,radio,career.state.nightShows[map.name])
  const next=stories.find(e=>e.city===map.name&&!features.includes(e)&&career.state.recordings[e.id])
  const tip=stories.find(e=>e.city===map.name&&!career.state.recordings[e.id])
  if(tip)news.unshift(tip.host+' · '+tip.detail+'  I › Street stories')
  if(next)news.unshift(next.title+(story.active?' · Bring the tape to '+booths[map.name].label+' on foot.':' · Saved for the campaign.'))
  for(const e of features)news.unshift(e.host+' · '+e.en)
  slot=0;age=0
 }
 function advance(dt,mode){
  if(mode.home){
   remote=true
   return null
  }
  if(remote){day=sky.jump(mode.night?1336:1122);remote=false}
  day=sky.advance(dt,story.active?story.state.radio?.chapter:null)
  if(time.textContent!==day.display)time.textContent=day.display
  return day
 }
 function draw(dt,t,home,auto){
  const city=map.name,s=booths[city],radio=story.active?story.state.radio:null
  const key=[city,day.phase,day.wet,day.open,radio?.chapter,radio?.choices.length,radio?.support?.length,radio?.reports?.length,story.state?.epoch,story.active].join('/')
  if(key!==last){refresh();last=key}
  const channel=city+'/'+story.state?.epoch
  if(channel!==station){station=channel;played=0;until=0}
  if(features.length>played)until=t+24
  played=features.length
  live=!!played&&(t<until||day.minute%60<12)
  const feature=t<until?features.at(-1):features[Math.floor(day.minute/60)%Math.max(1,played)]
  stand.update(city,map,day,visits,sundayOnAir(radio),p,feature,live,t)
  if(home)stand.root.visible=false
  people(p,t,Math.min(.06,dt),day,visits,home||auto,live)
  audio.city=city;audio.phase=day.phase
  const d=distance(s,p),yaw=game.pose().camera
  audio.booth.live=live
  audio.booth.distance=home?100:d
  audio.booth.pan=((s.x-p.x)*Math.cos(yaw)-(s.z-p.z)*Math.sin(yaw))/Math.max(1,d)
  age+=dt
  if(age>21){slot=(slot+1)%news.length;age=0}
  const show=!home&&!auto&&tuned&&age<7&&(game.pose().riding||d<15)
  ticker.hidden=!show
  if(show){
   const line=live&&d<15?'Live at '+s.label+' · '+feature.title+' with '+feature.host:news[slot]
   if(ticker.lastElementChild.textContent!==line)ticker.lastElementChild.textContent=line
  }
 }
 function context(){
  if(story.active&&!game.pose().riding&&distance(p,front(map.name))<3&&
   stories.some(e=>e.city===map.name&&career.state.recordings[e.id]&&!features.includes(e)))
    return {text:'Enter   ·   Air recording',host:'stories'}
  const h=nearbyHost(game)
  if(h)return {text:'Enter   ·   Talk to '+h.name,host:h.name}
  if(!game.pose().riding&&distance(p,front(map.name))<3)return {text:day.open?'Enter   ·   Sound check':'Enter   ·   Radio desk'}
 }
 return {advance,draw,context,refresh,audio,
  get live(){return live},get day(){return day},get news(){return news},get tuned(){return tuned},
  toggle(){tuned=!tuned;try{localStorage.setItem('shipauto.bulletin',tuned?'on':'off')}catch{}},
  wait(minute){day=sky.jump(minute);refresh();return day},
  rain(){day=sky.rain();refresh();return day.wet}
 }
}
