import {actor} from '../characters/actor.js'
import {initial,applyPreset} from '../characters/catalog.js'
import {contact} from '../detail.js'
import {angle,clamp} from '../layout.js'
import {distance} from '../touring/events.js'
import {booths,walks} from './calendar.js'

const people=[
 ['Arben',{top:11,topColor:6,cut:17,beard:3,shoes:2,age:65}],
 ['Elira',{frame:1,top:14,topColor:3,cut:15,pack:1,bottom:7,shoes:3}],
 ['Luan',{top:8,topColor:8,cut:1,hat:2,shoes:0,skin:3,neck:4}]
]
export function walkers(scene,map,occupied){
 const pool=[]
 function create(index){
  const [preset,options]=people[index],look=initial('human')
  applyPreset(look,preset)
  const person=actor(scene,null,Object.assign(look,options))
  person.root.pedestrian=true
  person.root.name='Radio Ura · '+preset
  contact(person.root,1.03,.75,.6)
  return {...person,timer:0}
 }
 return function update(p,t,dt,day,visits,away){
  const loc=booths[map.name]
  if(away||distance(p,loc)>47){
   for(const a of pool)a.root.visible=false
   return
  }
  const paths=walks[map.name],count=day.phase==='Late night'&&!day.open?1:day.open||visits.length?3:2
  // Spread initial character setup over several frames.
  if(pool.length<count)pool.push(create(pool.length))
  for(const [i,a] of pool.entries()){
   a.root.visible=i<count
   if(!a.root.visible)continue
   const route=paths[i],last=route.length-1,q=a.root.position
   if(a.city!==map.name){
    a.city=map.name;a.index=i===2?0:1;a.step=1;a.timer=i*1.6
    const [x,z]=route[a.index]
    q.set(x,map.ground(x,z),z)
   }
   if(a.root.combat){
    a.motion(dt,t,{speed:0,combat:a.root.combat,floor:map.ground})
    continue
   }
   const shelter=day.wet||day.open||visits.length>i
   if(day.wet&&a.index<last)a.step=1
   const [x,z]=route[a.index]
   const left=Math.hypot(x-q.x,z-q.z)
   const near=distance(q,p)
   const walking=left>.06&&a.timer<=0&&near>1.48
   const aim=walking?{x,z}:near<4?p:loc
   const turn=angle(a.root.rotation.y,Math.atan2(aim.x-q.x,aim.z-q.z))
   const spin=clamp(turn*5,-3,3)
   a.root.rotation.y+=spin*dt
   let speed=0
   if(walking&&Math.abs(turn)<.45){
    const stride=Math.min(left,dt*(day.wet?1.95:1.28+i*.13))
    const nx=q.x+(x-q.x)*stride/left,nz=q.z+(z-q.z)*stride/left
    const other=pool.some(b=>b!==a&&b.root.visible&&Math.hypot(nx-b.root.position.x,nz-b.root.position.z)<.85)
    if(!other&&!occupied(nx,nz)&&!map.blocked(nx,nz,.27)){
     q.set(nx,map.ground(nx,nz),nz);speed=stride/Math.max(dt,.0001)
    }
   }
   a.timer-=dt
   if(left<.06&&a.timer<=0){
    if(a.index===last){
     a.step=day.wet?0:-1
     a.timer=day.wet?1:shelter?13+i*4:2+i
    }else if(!a.index){a.step=1;a.timer=3+i}
    a.index+=a.step
   }
   const bearing=angle(a.root.rotation.y,Math.atan2(p.x-q.x,p.z-q.z))
   a.motion(dt,t,{speed,turnRate:spin,headingError:turn,lookYaw:near<5?clamp(bearing,-.8,.8):0,floor:map.ground})
  }
 }
}

// Contextual local news stays separate from the queue of story subtitles.
export function headlines(name,day,visits,radio,score){
 const lines=[]
 const [first,second]=booths[name].guests
 if(radio?.chapter>=14)lines.push(radio.choices[3]?'Sunday edition · The phone lines are full.':'Sunday edition · Mira’s letter is on air.')
 if(day.storm)lines.push('Luan · Storm over the pass. The school line is down.')
 if(day.wet)lines.push('Drivers · Wet roads. Leave room to brake.')
 if(score>=70)lines.push(name+' · Sound check passed. Your mix is on the air.')
 for(const v of visits)lines.push(v.host+' · '+v.label+' is open. Thanks to '+v.by+'.')
 if(day.open)lines.push(booths[name].label+' · Sound check open until 01:00.')
 if(!visits.length&&radio)lines.push('Bring a field note to '+first+' or a driving result to '+second+'.')
 if(radio?.choices.length)lines.push(radio.choices[0]?'Kurrizi · Café regulars have the first hour.':'Market · The growers have the first hour.')
 if(radio?.choices.length>=2)lines.push(radio.choices[1]?'Studio · Callers are live tonight.':'Archive · Playing approved recordings.')
 if(radio?.choices.length>=3)lines.push(radio.choices[2]?'Dispatch · The travelling studio is on the road.':'School · The children are running the studio.')
 if(!lines.length)lines.push('Radio Ura · Evening sound check starts at 18:00.')
 return lines
}
