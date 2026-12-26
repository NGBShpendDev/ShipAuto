import {events,towns} from './events.js'

export function restoreTour(data){
 const best={}
 for(const {id,type} of events){
  const r=data?.best?.[id]
  if(!Number.isInteger(r?.score)||r.score<0||r.score>100)continue
  const splits=['pace','sprint'].includes(type)&&Array.isArray(r.splits)?r.splits.filter(Number.isFinite).slice(0,6):[]
  best[id]={score:r.score,splits}
 }
 const badges=Array.isArray(data?.badges)?data.badges.filter(id=>typeof id==='string'):[]
 const days={}
 for(const city of towns){
  const day=data?.days?.[city]
  if(Number.isInteger(day?.number)&&Array.isArray(day.done))
   days[city]={number:day.number,done:day.done.filter(id=>typeof id==='string').slice(0,3)}
 }
 return {best,badges,days}
}

export function daily(tour,city,date=new Date()){
 const number=Math.floor(Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86400000)
 const choose=type=>{
  const pool=events.filter(e=>e.city===city&&e.type===type)
  return pool[(number+towns.indexOf(city))%pool.length]
 }
 const jobs=[choose('memory'),choose('freight'),choose(['pace','parking','sprint','drift'][number%4])]
 const day=tour.days[city]
 return {number,jobs,done:day?.number===number?day.done:[]}
}

export function badges(state){
 const {best}=state.tour
 const completed=events.filter(e=>best[e.id])
 const gold=completed.filter(e=>e.type!=='memory'&&best[e.id].score>=90)
 const count=t=>completed.filter(e=>e.type===t).length
 return [
  ['ink','First edition','Collect three field notes',count('memory'),3,'Sepia film'],
  ['driver','Safe hands','Finish four fragile deliveries',count('freight'),4,'Coral GPS'],
  ['kerb','Millimetres','Earn gold at three parking bays',gold.filter(e=>e.type==='parking').length,3,'Ice GPS'],
  ['beat','On the beat','Finish all pace rallies',count('pace'),3,'Night film'],
  ['radio','Local correspondent','Finish six Radio Ura routes and collect six notes',Math.min(6,state.routes.length)+Math.min(6,count('memory')),12,'Silver film'],
  ['story','The living archive','Finish the family tape and collect all field notes',Math.min(15,state.campaign)+count('memory'),27,'Amber GPS'],
  ['all','Across Kosovo','Complete every touring challenge',completed.length,events.length,'Postmark frame']
 ].map(([id,name,text,n,target,perk])=>({id,name,text,n:Math.min(n,target),target,perk}))
}

export function finish(state,e,result,date){
 const tour=state.tour,previous=tour.best[e.id]
 const today=daily(tour,e.city,date)
 const record=!previous||result.score>previous.score
 if(record)tour.best[e.id]={score:result.score,splits:result.splits}
 const bonus=previous&&previous.score<90&&result.score>=90?20:0
 let xp=previous?bonus:e.type==='memory'?25:result.score>=90?85:65
 let streak=false
 if(today.jobs.includes(e)&&!today.done.includes(e.id)){
  const done=[...today.done,e.id]
  tour.days[e.city]={number:today.number,done}
  if(done.length===3){xp+=100;streak=true}
 }
 return {xp,record,streak}
}
