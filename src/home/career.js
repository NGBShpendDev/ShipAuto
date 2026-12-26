import {restoreTour,finish,badges} from '../touring/passport.js'
import {fieldSites,countShots} from '../field/atlas.js'
import {stories} from '../life/stories.js'
import {fleet} from '../fleet.js'
import {chainXP} from '../touring/style.js'

const key='shipauto.home.v1'
export const tiers=[
 {level:1,name:'Family tower house (kulla)',perk:'One parking bay and a courtyard spawn'},
 {level:2,name:'Lantern house',perk:'Porch lights, indoor spawn and rest bonus'},
 {level:4,name:'Motor court',perk:'Workshop lights, garage spawn and free service'},
 {level:6,name:'Gallery house',perk:'Framed collection and custom light colors'},
 {level:9,name:'Touring lodge',perk:'Covered parking and eight rested rewards'},
 {level:12,name:'Family estate',perk:'Six parking bays and courtyard lights'}
]
export const milestones=[...tiers,
 {level:15,name:'Master driver',perk:'Gold garage trim and double mileage XP'},
 {level:20,name:'Village legend',perk:'The gold cup on the mantel'}
]
export const maxLevel=milestones.at(-1).level
export const skills=[
 {name:'Touring',description:'Earn 5 more XP every 200 m behind the wheel.'},
 {name:'Precision',description:'Earn 2 more XP for each practice plate you hit.'},
 {name:'Hospitality',description:'Add 5 percentage points to your rested XP bonus.'}
]
export const skillCap=8
export const threshold=level=>(level-1)*(100+10*(level-2))
export function rank(total,property=1){
 let level=1
 while(level<maxLevel&&threshold(level+1)<=total)level++
 const earned=total-threshold(level),needed=threshold(level+1)-threshold(level)
 const tier=Math.max(property,tiers.filter(t=>t.level<=level).length)
 return {level,tier,earned,needed,fraction:level===maxLevel?1:earned/needed,
  title:level>=15?milestones.findLast(t=>t.level<=level).name:tiers[tier-1].name,next:milestones.find(t=>t.level>Math.max(level,tiers[tier-1].level))}
}
export const village=[
 ['House keys',100],['Meet Fadil',90],['Sheep duty',110],['Ridge run',150],['Garage return',180]
]
export const colors=['#ffb860','#75e9d2','#acacff','#ff8176']
export const spawns=['Courtyard','Kulla','Garage']
const count=(n,limit=1e9)=>Number.isSafeInteger(n)&&n>=0?Math.min(n,limit):0
function restore(data,wallet){
 const xp=count(data?.xp),{level,tier}=rank(xp,wallet?.property)
 let available=level-1
 const training=skills.map((_,i)=>{
  const value=count(data?.training?.[i],Math.min(available,skillCap))
  available-=value
  return value
 })
 const bays=Array(6).fill(null)
 const distance={},finishes={}
 // One optional cosmetic preset per vehicle, independent of parking bays.
 for(const car of fleet){
  const i=Array.isArray(data?.bays)?data.bays.indexOf(car.id):-1
  if(i>=0&&i<tier&&(!wallet||wallet.cars.includes(car.id)))bays[i]=car.id
  distance[car.id]=count(data?.distance?.[car.id])
  const finish=data?.finishes?.[car.id],paint=count(finish?.paint)
  if(paint<=7&&(paint||finish?.satin===true))finishes[car.id]={paint,satin:finish.satin===true}
 }
 // Older saves store only consecutive counts. Friends can join mid-story
 // and fill in earlier objectives later, so keep the individual completions.
 const credits={}
 for(const [track,max] of Object.entries({village:5,campaign:15,broadcasts:69})){
  const ids=data?.credits?.[track]
  credits[track]=Array.isArray(ids)?[...new Set(ids.filter(i=>Number.isInteger(i)&&i>=0&&i<max))]:
    Array.from({length:count(data?.[track],max)},(_,i)=>i)
 }
 const surveys={}
 for(const {id} of fieldSites){
  const best=data?.surveys?.[id]
  if(Number.isInteger(best)&&best>0&&best<=100)surveys[id]=best
 }
 const recordings={}
 for(const {id} of stories){
  const best=data?.recordings?.[id]
  if(Number.isInteger(best)&&best>0&&best<=100)recordings[id]=best
 }
 const style={best:count(data?.style?.best),chains:count(data?.style?.chains)}
 return {xp,style,bays,distance,finishes,surveys,recordings,training,tour:restoreTour(data?.tour),spawn:count(data?.spawn,Math.min(2,tier-1)),color:tier>=4?count(data?.color,3):0,
  nightShows:Object.fromEntries(['Gumnshita','Prishtina','Gjlian'].map(c=>[c,count(data?.nightShows?.[c],100)])),
  series:Array.isArray(data?.series)?data.series.filter(id=>typeof id==='string'):[],
  credits,village:credits.village.length,campaign:credits.campaign.length,
  broadcasts:credits.broadcasts.length,routes:Array.isArray(data?.routes)?data.routes.filter(id=>typeof id==='string'):[],
  rested:tier>=2?count(data?.rested,tier>=5?8:5):0,meters:count(data?.meters),
  hits:count(data?.hits),bulls:count(data?.bulls),returns:count(data?.returns)}
}

export function career({storage,step=0,onReward=()=>{}}){
 let raw
 try{raw=JSON.parse(storage?.getItem(key))}catch{}
 const state=restore(raw,storage?.wallet)
 let saved=true
 const save=()=>{
  try{storage?.setItem(key,JSON.stringify(state));saved=true}catch{saved=false}
 }
 const points=()=>rank(state.xp,storage?.wallet?.property).level-1-state.training.reduce((a,b)=>a+b,0)
 function train(id,change){
  const current=state.training[id]
  if(!Number.isInteger(current)||![-1,1].includes(change))return false
  if(change>0?(!points()||current===skillCap):current===0)return false
  state.training[id]+=change
  save()
  return true
 }
 const restRate=()=>25+5*state.training[2]
 const mileageXP=()=>(30+5*state.training[0])*(rank(state.xp,storage?.wallet?.property).level>=15?2:1)
 const plateXP=()=>10+2*state.training[1]
 function award(label,base,silent=false){
  const before=rank(state.xp,storage?.wallet?.property)
  const bonus=state.rested&&!silent?Math.ceil(base*restRate()/100):0
  if(bonus)state.rested--
  state.xp+=base+bonus
  save()
  if(!silent)onReward({label,amount:base+bonus,bonus,before,after:rank(state.xp,storage?.wallet?.property)})
 }
 function credit(track,from,to){
  const ids=state.credits[track],fresh=[]
  for(let i=from;i<to;i++)if(!ids.includes(i)){ids.push(i);fresh.push(i)}
  state[track]=ids.length
  return fresh
 }
 function progress(track,n,silent=false,from=0){
  const limit=track==='village'?5:15
  let amount=0,label
  for(const i of credit(track,count(from,limit),count(n,limit))){
   const [text,xp]=track==='village'?village[i]:
    (i%3===2?['Mission complete',200]:['Story objective',100])
   amount+=xp;label=text
  }
  if(amount)award(label,amount,silent)
 }
 progress('village',step,true)
 let trip=0,meters=state.meters,distances={...state.distance}
 function drive(id,delta){
  if(!(delta>0&&delta<2))return
  trip+=delta
  meters+=delta
  const mileage=Math.floor(meters/200)>Math.floor(state.meters/200)
  state.meters=Math.floor(meters)
  let mastered=false
  if(Object.hasOwn(distances,id)){
   distances[id]+=delta
   mastered=state.distance[id]<50&&distances[id]>=50
   state.distance[id]=Math.floor(distances[id])
  }
  if(mileage)award('200 m driven',mileageXP())
  if(mastered){
   const all=Object.values(state.distance).every(n=>n>=50)
   award(all?'Full fleet driven':fleet.find(c=>c.id===id).name+' · 50 m',all?265:65)
  }
 }
 function park(){
  if(trip<200)return
  trip=0;state.returns++
  award('Round trip',90)
 }
 function plate(bull){
  state.hits++
  if(bull)state.bulls++
  const set=bull&&state.bulls%5===0
  award(set?'Five bullseyes':bull?'Bullseye':'Plate hit',plateXP()+(bull?10:0)+(set?60:0))
 }
 function rest(){
  const {tier}=rank(state.xp,storage?.wallet?.property)
  if(tier<2||state.rested)return false
  state.rested=tier>=5?8:5
  save()
  return true
 }
 function winSeries(course){
  if(state.series.includes(course.id))return
  state.series.push(course.id)
  award(course.title,100)
 }
 function radio(data,previous){
  if(!data)return
  const scenes=credit('broadcasts',previous?.journal.length??0,count(data.journal.length,69))
  const stops=scenes.length
  const fresh=Object.keys(data.runs).filter(id=>data.runs[id].wins>(previous?.runs[id]?.wins??0)&&!state.routes.includes(id))
  if(!stops&&!fresh.length)return
  const episodes=scenes.filter(i=>i%3===2).length
  state.routes.push(...fresh)
  award(fresh.length?'New route complete':episodes?'Radio Ura · Chapter complete':'Radio Ura',80*fresh.length+40*stops+70*episodes)
 }
 function completeTour(event,result,date){
  const receipt=finish(state,event,result,date)
  if(receipt.xp)award(event.title+(receipt.streak?' · Daily set':''),receipt.xp)
  else save()
  return receipt
 }
 function claimTour(id){
  const b=badges(state).find(b=>b.id===id)
  if(!b||b.n<b.target||state.tour.badges.includes(id))return false
  state.tour.badges.push(id)
  award(b.name,100)
  return true
 }
 function survey(id,score){
  const site=fieldSites.find(s=>s.id===id)
  if(!site||!Number.isInteger(score)||score>100||score<1||score<=(state.surveys[id]||0))return false
  const first=!state.surveys[id]
  state.surveys[id]=score
  if(!first){save();return false}
  const complete=countShots(state.surveys,site.city)===3
  award(complete?site.city+' portfolio':site.title,complete?180:80)
  return complete?'folio':'photo'
 }
 function recordStreet(id,score){
  const story=stories.find(s=>s.id===id)
  if(!story||!Number.isInteger(score)||score<1||score>100||score<=(state.recordings[id]||0))return false
  const fresh=!state.recordings[id]
  state.recordings[id]=score
  if(fresh)award(story.title,110)
  else save()
  return fresh
 }
 // One short award for a banked free-roam chain. Points are capped in style.js.
 function recordStyle(points){
  const xp=chainXP(points)
  if(!xp)return 0
  const record=points>state.style.best
  state.style.chains++
  if(record)state.style.best=points
  award(record?'Best style chain · '+points:'Style chain · '+points,xp)
  return xp
 }
 function recordShow(city,score){
  if(!Object.hasOwn(state.nightShows,city)||!Number.isInteger(score)||score<=state.nightShows[city]||score>100)return false
  const first=state.nightShows[city]<70&&score>=70
  state.nightShows[city]=score
  if(first)award(city+' · Sound check',95)
  else save()
  return first
 }
 return {state,radio,winSeries,survey,recordStreet,recordShow,recordStyle,save,claimTour,completeTour,get saved(){return saved},get rank(){return rank(state.xp,storage?.wallet?.property)},get trip(){return Math.floor(trip)},
  train,points,restRate,mileageXP,plateXP,drive,park,plate,rest,progress,resetTrip(){trip=0}}
}
