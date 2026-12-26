import {driftRate} from './style.js'
import {road} from '../layout.js'

export const towns=['Gumnshita','Prishtina','Gjlian']
const [G,P,J]=towns
export const types={memory:'Field notes',freight:'Fragile freight',parking:'Precision parking',pace:'Pace rally',sprint:'Time sprint',drift:'Drift trial'}
const records=[]
function event(city,type,title,detail,coords,extra={}){
 const id=(city===J?'J':city[0])+type+records.filter(r=>r.city===city&&r.type===type).length
 const stops=coords.map(([x,z,label,at])=>({x,z,label,at}))
 records.push({id,title,city,type,detail,stops,...extra})
}
function note(city,x,z,title,hint,en,sq){
 event(city,'memory',title,hint,[[x,z,title]],{en,sq})
}
note(G,-16,6,'The oven bell','Walk around the back of the garage.',
 'Hava tapped the iron twice for bread. Three times meant someone had brought news.',
 'Hava i binte hekurit dy herë për bukë. Tri herë kur dikush sillte lajme.')
note(G,22,5,'Roll call','Listen by the pasture.',
 'The dog knew every sheep by its bell. I only knew the one that was always late.',
 'Qeni e njihte secilën dele nga zilja. Unë njihja vetëm atë që vonohej gjithmonë.')
note(G,-10,32,'Cold water','Find the spring beyond the last houses.',
 'We chilled the wedding drinks here. The children took turns guarding the bottles.',
 'Këtu i ftohnim pijet e dasmës. Fëmijët i ruanin shishet me radhë.')
note(G,9,-216,'One bar','Follow the road past the ridge.',
 'My father called from this bend every Sunday. This was the only place with a signal.',
 'Babai më telefononte nga kjo kthesë çdo të diel. Vetëm këtu kishte sinjal.')
note(P,0,5,'Under the bridge','Stand beneath the Kurrizi sign.',
 'When the rain came, the whole street would squeeze under the bridge.',
 'Kur binte shi, e gjithë rruga mblidhej nën urë.')
note(P,-4,16,'Coffee on credit','Ask around the café terrace.',
 'Besa never wrote down a debt. She just turned your cup upside down on the shelf.',
 'Besa nuk e shënonte kurrë borxhin. Vetëm ta kthente filxhanin përmbys në raft.')
note(P,35,16,'Linden season','Head east to the trees.',
 'At the first smell of linden, we knew school was nearly out.',
 'Me aromën e parë të blirit e dinim se po mbaronte shkolla.')
note(P,-38,26,'Late shift','Look inside Auto Servis.',
 'The mechanic fixed our antenna with a bicycle spoke. We heard the match in time.',
 'Mekaniku na e ndreqi antenën me një tel biçiklete. E dëgjuam ndeshjen me kohë.')
note(J,-19.6,-24,'Seeds for next year','Visit the market stall.',
 'Rrahman set the best peppers aside for seed. The second best were for us.',
 'Rrahmani i ndante specat më të mirë për farë. Të tjerët ishin për ne.')
note(J,-8,-8,'Five minutes fast','Cross the clock square.',
 'Nobody asked the clockmaker to fix it. We liked arriving early for the bus.',
 'Askush nuk i kërkoi orëndreqësit ta ndreqte. Na pëlqente të vinim herët për autobus.')
note(J,-115,-99,'The orchard radio','Take the track northwest.',
 'The radio hung in an apple tree so both families could hear it across the fence.',
 'Radioja varej në një mollë që të dyja familjet ta dëgjonin përtej gardhit.')
note(J,-58,52,'Last dance','Walk to the community hall.',
 'The musicians packed up, but the dancers kept the beat with their heels.',
 'Muzikantët i mblodhën veglat, por valltarët e mbajtën ritmin me thembra.')

const lane=(z,label,at)=>[road(z),z,label,at]
function haul(city,title,detail,...stops){event(city,'freight',title,detail,stops)}
haul(G,'Porcelain run','Bring Hava’s wedding china up to the ridge.',lane(10,'Courtyard'),lane(-65,'Pine bend'),lane(-119,'Junction'))
haul(G,'Handle with care','Return the glass radio valves to the village.',lane(-174,'Mast'),lane(-91,'Forest road'),lane(-8,'Shop road'))
haul(P,'The last pressing','Deliver a box of test records to the west side.',[19,43,'South boulevard'],[49,-12,'East lane'],[-49,-25,'West lane'])
haul(P,'Glass negatives','Collect the photographer’s plates before dark.',[-49,20,'Workshop road'],[-15,-43,'North lane'],[49,20,'East lane'])
haul(J,'First harvest','Keep the jars of pepper relish upright.',[25,52,'Garden Street'],[64,-29,'East road'],[-37,-52,'Market road'])
haul(J,'On the air','Take a borrowed mixing desk back to the hall.',[0,-35,'Market crossing'],[-64,-23,'Western arcade'],[-45,52,'Hall road'])
function park(city,x,z,yaw,title){
 event(city,'parking',title,'Fit the car inside the lines. Hold still for two seconds. Either direction counts.',[[x,z,title]],{yaw})
}
park(G,6,27,0,'South shoulder')
park(G,road(-117)-5,-117,Math.atan((road(-116)-road(-118))/2),'Ridge stop')
park(P,-38.17,33,0,'Service bay')
park(P,29,-47.5,Math.PI/2,'North kerb')
park(J,67.2,23,0,'Workshop stop')
park(J,-34,55.2,Math.PI/2,'Hall approach')
function pace(city,title,...stops){
 event(city,'pace',title,'Cross each gate on the second shown. Early and late arrivals both cost points.',stops)
}
pace(G,'The long descent',lane(-174,'Mast',0),lane(-118,'Junction',10),lane(-70,'Pine bend',18),lane(-25,'Shop turn',27),lane(12,'Village',33))
pace(P,'Around the block',[12,43,'Boulevard',0],[49,18,'East lane',11],[23,-43,'North lane',24],[-49,-17,'West lane',39],[-12,43,'Boulevard',54])
pace(J,'Market metronome',[0,29,'Garden road',0],[35,52,'Hall turn',10],[64,4,'Workshop',22],[25,-52,'Market road',36],[-35,-52,'Arcade',45],[-64,0,'West crossing',57])
function sprint(city,title,detail,gold,...stops){event(city,'sprint',title,detail,stops,{gold})}
sprint(G,'Ridge dash','Village to the mast. Every impact adds a second.',15,lane(12,'Village'),lane(-25,'Shop turn'),lane(-70,'Pine bend'),lane(-118,'Junction'),lane(-174,'Mast'))
sprint(P,'Kurrizi lap','One full lap of the block. Every impact adds a second.',27,[12,43,'Boulevard'],[49,18,'East lane'],[23,-43,'North lane'],[-49,-17,'West lane'],[-12,43,'Boulevard'])
sprint(J,'Valley run','Flat out through the east valley. Every impact adds a second.',29,[262,48,'Valley Road'],[416,48,'Bus depot'],[526,48,'South bridge'],[636,30,'East relay'],[614,-114,'Mill loop'])
function drift(city,title,detail,x,z,label){event(city,'drift',title,detail,[[x,z,label]],{seconds:40,target:900,range:85})}
drift(G,'Sideways home','Forty seconds of drifting around the village road. An impact breaks the chain.',...lane(-8,'Shop road'))
drift(P,'Rubber on the boulevard','Forty seconds of drifting around the block. An impact breaks the chain.',0,43,'South boulevard')
drift(J,'Garden Street slides','Forty seconds of drifting around the junctions. An impact breaks the chain.',25,52,'Garden Street')
export const events=records
export const distance=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z)
export const medal=n=>n>=90?'Gold':n>=70?'Silver':n>=0?'Bronze':'Unplayed'
export function alignment(p,spot,yaw){
 const a=Math.cos(yaw),b=Math.sin(yaw),dx=p.x-spot.x,dz=p.z-spot.z
 const side=Math.abs(dx*a-dz*b),end=Math.abs(dx*b+dz*a)
 const degrees=Math.acos(Math.min(1,Math.abs(Math.cos(p.yaw-yaw))))*180/Math.PI
 const fit=side<.66&&end<1.15&&degrees<13
 return {fit,degrees,side,end,score:Math.max(0,Math.round(100-34*side-18*end-1.5*degrees))}
}

export const sprintScore=(seconds,gold)=>Math.max(5,Math.min(100,Math.round(190-100*seconds/gold)))

// Standing start with a three second count. Gates are crossed at full speed.
function sprintRun(event){
 const {stops,gold}=event
 let index=0,car,count=0,seconds=0,penalty=0,prior,struck=-9
 const splits=[]
 function advance(p,dt,press=false){
  const target=stops[index]
  if(car&&car!==p.car)return {cancel:'Sprint ended · stay in the same car'}
  if(!p.car)return {hint:'F  ·  Take the driver’s seat'}
  const d=distance(p,target)
  if(!index){
   if(!car){
    if(d>5)return {hint:'Stop at '+target.label}
    if(Math.abs(p.speed)>=.85)return {hint:'Brake to start'}
    if(!press)return {hint:'Y  ·  Start the countdown'}
    car=p.car;count=3;prior={...p}
    return {line:'Three seconds to go · gold is '+gold+' s',sound:'tick'}
   }
   const before=Math.ceil(count)
   count-=dt
   if(count<=0||Math.abs(p.speed)>1.4){
    const early=count>0
    if(early)penalty+=2
    index=1;prior={...p}
    return {line:early?'False start · +2 s':'Go!',sound:'rank'}
   }
   return {hint:Math.ceil(count)+'  ·  Hold still',...(Math.ceil(count)<before?{sound:'tick'}:{})}
  }
  if(p.height>1.2)return {cancel:'Sprint ended · keep the wheels on the road'}
  if(distance(prior,p)>Math.max(6,dt*75))return {cancel:'Sprint ended · vehicle moved off route'}
  seconds+=dt
  // One scrape can report several contacts. Charge it once.
  const hit=p.bumps>prior.bumps&&seconds-struck>1.2
  if(hit){penalty++;struck=seconds}
  prior={...p}
  const time=seconds+penalty
  if(time>gold*4)return {cancel:'Sprint ended · out of time'}
  if(d<7.5){
   splits.push(+time.toFixed(2))
   if(++index===stops.length)return {done:true,score:sprintScore(time,gold),splits:[...splits],time}
   return {line:stops[index-1].label+' · '+time.toFixed(1)+' s',sound:'tick'}
  }
  return {hint:time.toFixed(1)+' s  ·  Gold '+gold+' s'+(penalty?'  ·  +'+penalty+' s penalty':''),...(hit?{line:'Impact · +1 s'}:{})}
 }
 return {event,advance,get target(){return stops[index]},get index(){return index},get splits(){return splits},
  // Free-roam traffic leaves the course from the countdown to the finish.
  get closed(){return !!car}}
}

// Forty seconds near the start. Linked slides raise the multiplier.
function driftRun(event){
 const [start]=event.stops
 let car,left=event.seconds,total=0,chain=0,held=0,rest=0,bumps=0
 const bonus=()=>1+Math.min(1,held/6)
 const bank=()=>{total+=chain*bonus();chain=held=0}
 function advance(p,dt,press=false){
  if(car&&car!==p.car)return {cancel:'Trial ended · stay in the same car'}
  if(!p.car)return {hint:'F  ·  Take the driver’s seat'}
  const d=distance(p,start)
  if(!car){
   if(d>5)return {hint:'Stop at '+start.label}
   if(Math.abs(p.speed)>=.85)return {hint:'Brake to start'}
   if(!press)return {hint:'Y  ·  Start the clock'}
   car=p.car;bumps=p.bumps
   return {line:'Hold Shift in a turn, then countersteer',sound:'rank'}
  }
  if(d>event.range)return {cancel:'Trial ended · too far from '+start.label}
  left-=dt
  let line,sound
  const gain=driftRate(p.slide||0,p.speed)
  if(p.bumps>bumps){
   bumps=p.bumps
   if(chain>15)line='Impact · chain lost'
   chain=held=0
  }else if(gain){chain+=gain*dt;held+=dt;rest=0}
  else if(chain&&(rest+=dt)>1.3){
   line='+'+Math.round(chain*bonus())+' drift points';sound='tick'
   bank()
  }
  const points=Math.round(total+chain*bonus())
  if(left<=0){
   if(points<45)return {cancel:'Time · no clean drift this run'}
   return {done:true,score:Math.min(100,Math.round(points*90/event.target)),splits:[],points}
  }
  return {line,sound,meter:{value:Math.min(1,points/event.target)},
   hint:left.toFixed(1)+' s  ·  '+points+' / '+event.target+(chain?'  ·  ×'+bonus().toFixed(1):'')}
 }
 return {event,advance,target:start,get index(){return 0},splits:[]}
}

// Local challenges use simulation time. Menus and cutaways never spend a split.
export function attempt(event){
 if(event.type==='sprint')return sprintRun(event)
 if(event.type==='drift')return driftRun(event)
 const {type,stops}=event
 let index=0,car,seconds=0,hold=0,condition=100,prior,penalty=0
 const splits=[]
 const result=score=>({done:true,score,splits:[...splits]})
 function advance(p,dt,press=false){
  const target=stops[index],d=distance(p,target)
  if(type==='memory'){
   if(d>2.9)return {hint:'Approach on foot'}
   if(p.riding)return {hint:'F  ·  Step outside'}
   return press?result(100):{hint:'Y  ·  Collect field note'}
  }
  if(car&&car!==p.car)return {cancel:'Drive ended · stay in the same car'}
  if(!p.car){hold=0;return {hint:'F  ·  Take the driver’s seat'}}
  if(type==='parking'){
   if(d>5){hold=0;return {hint:'Park inside the marked bay'}}
   const a=alignment(p,target,event.yaw)
   hold=a.fit&&Math.abs(p.speed)<.22?hold+dt:0
   if(hold>=2)return result(a.score)
   return {hint:hold?'Hold still  ·  '+(2-hold).toFixed(1)+' s':Math.round(a.degrees)+'°  ·  '+a.side.toFixed(1)+' m across  ·  '+a.end.toFixed(1)+' m along'+(a.fit?'  ·  Brake':'')}
  }
  const stopped=Math.abs(p.speed)<.85
  if(!index){
   if(d>5)return {hint:'Stop at '+target.label}
   if(!stopped)return {hint:'Brake to start'}
   if(!press)return {hint:'Y  ·  '+(type==='freight'?'Load cargo':'Start clock')}
   car=p.car;index++;prior={...p}
   return {line:type==='freight'?'Loaded · avoid hard braking and impacts':'Clock running · follow the target times'}
  }
  if(distance(prior,p)>Math.max(5,dt*55))return {cancel:'Drive ended · vehicle moved off route'}
  seconds+=dt
  const impact=p.bumps>prior.bumps
  if(type==='freight'){
   const shock=Math.max(0,Math.abs(p.speed-prior.speed)-dt*8)
   condition=Math.max(0,condition-(impact?14:2*shock)-Math.max(0,Math.abs(p.speed)-14)*dt*1.4)
   if(!condition)return {cancel:'Cargo damaged · try this run again'}
   prior={...p}
   if(d<5&&stopped&&press){
    if(++index===stops.length)return result(Math.round(condition))
    return {line:'Delivery signed · next stop '+stops[index].label}
   }
   const hint=d<5?(stopped?'Y  ·  Deliver':'Brake'):Math.abs(p.speed)>14?'Slow down':'Keep below 50 km/h'
   return {hint:Math.ceil(condition)+'% intact  ·  '+hint}
  }
  prior={...p}
  const diff=seconds-target.at
  if(d<5){
   penalty+=Math.abs(diff)
   splits.push(+diff.toFixed(2))
   if(++index===stops.length)return result(Math.max(0,Math.round(100-penalty*10/splits.length)))
   return {line:Math.abs(diff).toFixed(1)+' s '+(diff<0?'early':'late')+' · next gate at '+stops[index].at+' s'}
  }
  return {hint:seconds.toFixed(1)+' s  /  '+target.at+' s   ·   '+(diff<0?'Due in ':'Late by ')+Math.abs(diff).toFixed(1)+' s'}
 }
 return {event,advance,get target(){return stops[index]},get index(){return index},get splits(){return splits}}
}
