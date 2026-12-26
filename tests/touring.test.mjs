import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {alignment,events,towns,attempt,medal} from '../src/touring/events.js'
import {daily,badges} from '../src/touring/passport.js'
import {career} from '../src/home/career.js'
import {guidance} from '../src/touring/navigation.js'
import {searchPath,footpath} from '../src/phase4/navigation.js'
import {blocked} from '../src/layout.js'
import {canStand} from '../districts/prishtina/index.js'
import {marketBounds} from '../districts/gjlian/market/index.js'
import {hitsShop} from '../src/shops/locations.js'

const read=name=>JSON.parse(readFileSync(new URL('../districts/gjlian/'+name,import.meta.url)))
const walls=marketBounds(read('assets/layout.json').collisions,read('market/bounds.json'))
const result={score:96,splits:[]}
const pose={speed:0,yaw:0,car:'diesel',bumps:0,riding:true}
const p=(event,i=0)=>({...pose,...event.stops[i]})
const one=type=>events.find(e=>e.type===type)

test('All touring stops have clearance including the parking footprint',()=>{
 assert.equal(new Set(events.map(e=>e.id)).size,27)
 for(const {city,type,title,stops,yaw} of events){
  for(const stop of stops){
   const r=type==='memory'?.37:1.06
   for(const d of type==='parking'?[-1.7,0,1.7]:[0]){
    const x=stop.x+d*Math.sin(yaw||0),z=stop.z+d*Math.cos(yaw||0)
    assert(!hitsShop(city,x,z,r))
    assert(city==='Gumnshita'?!blocked(x,z,r):city==='Prishtina'?canStand(x,z,r):
     !walls.some(({min,max})=>x>min[0]-r&&x<max[0]+r&&z>min[2]-r&&z<max[2]+r),title+' · '+stop.label)
   }
  }
 }
})
test('Field notes require leaving the car and interacting within reach',()=>{
 const e=one('memory'),a=attempt(e),here=p(e)
 assert(!a.advance(here,0,true).done)
 here.riding=false
 assert(!a.advance({...here,x:10},0,true).done)
 assert(!a.advance(here,0).done)
 assert(a.advance(here,0,true).done)
})
test('Parking holds reset on motion and allow a precise reverse bay',()=>{
 for(const event of events.filter(e=>e.type==='parking')){
  const a=attempt(event),q={...p(event),yaw:event.yaw+Math.PI}
  assert(!alignment({...q,yaw:q.yaw+1},q,event.yaw).fit)
  assert(!a.advance(q,1.8).done)
  assert(!a.advance({...q,speed:1},.3).done)
  assert(!a.advance(q,.5).done)
  assert.equal(a.advance(q,1.6).score,100)
 }
})
test('Freight checks same vehicle, impact, speed, recovery jumps and stops',()=>{
 const e=one('freight')
 function start(){
  const a=attempt(e)
  a.advance({...p(e),speed:3},0,true)
  assert.equal(a.index,0)
  a.advance(p(e),0,true)
  return a
 }
 assert(start().advance({...p(e),car:'metro'},.1).cancel)
 assert(start().advance(p(e,1),.1).cancel)
 const a=start()
 assert.match(a.advance({...p(e),bumps:1},.1).hint,/86%/)
 for(let i=1;i<3;i++){
  assert(!a.advance({...p(e,i),speed:1},15,true).done)
  assert.equal(a.index,i)
  const hit=a.advance(p(e,i),1,true)
  if(i===2)assert.equal(hit.score,86)
 }
})
test('Rally scoring uses signed splits, penalizing both early and late arrivals',()=>{
 for(const e of events.filter(e=>e.type==='pace')){
  const a=attempt(e)
  a.advance(p(e),0,true)
  let elapsed=0,finish
  for(let i=1;i<e.stops.length;i++){
   const now=e.stops[i].at+(i%2?2:-2)
   finish=a.advance(p(e,i),now-elapsed)
   elapsed=now
  }
  assert.equal(finish.score,80)
  assert.equal(medal(finish.score),'Silver')
  assert.deepEqual(finish.splits.slice(0,2),[2,-2])
 }
})
test('Daily rotation is per district and replay-safe across reloads and local midnight',()=>{
 let raw
 const load=()=>career({storage:{getItem:()=>raw,setItem:(_,v)=>raw=v}})
 const c=load(),date=new Date(2026,11,25,23,59),next=new Date(2026,11,26,0,1)
 for(const city of towns){
  const {jobs}=daily(c.state.tour,city,date)
  assert.equal(jobs.length,3)
  assert(jobs.every(e=>e.city===city))
  const earned=jobs.map(e=>c.completeTour(e,result,date))
  assert.deepEqual(earned.map(r=>r.streak),[false,false,true])
  assert.equal(daily(load().state.tour,city,date).done.length,3)
  for(const e of jobs)assert.equal(load().completeTour(e,result,date).xp,0)
  assert.equal(daily(c.state.tour,city,next).done.length,0)
 }
})
test('Badges combine campaign and tour history and pay once',()=>{
 const c=career({})
 for(const e of events)c.completeTour(e,result)
 assert.equal(c.claimTour('story'),false)
 assert.equal(c.claimTour('radio'),false)
 c.progress('campaign',15)
 c.radio({journal:[],runs:Object.fromEntries(Array.from({length:6},(_,i)=>['route'+i,{wins:1}]))})
 assert.equal(badges(c.state).length,7)
 for(const b of badges(c.state)){
  assert(c.claimTour(b.id))
  assert(!c.claimTour(b.id))
 }
})
test('Career keeps the highest rally score with its splits and one gold upgrade',()=>{
 const c=career({}),e=one('pace')
 c.completeTour(e,{score:68,splits:[-5]})
 assert.equal(c.completeTour(e,{score:92,splits:[1]}).xp,20)
 assert.equal(c.completeTour(e,{score:80,splits:[2]}).xp,0)
 assert.deepEqual(c.state.tour.best[e.id],{score:92,splits:[1]})
})
test('Sliced pedestrian navigation agrees with Auto play and directions use camera heading',()=>{
 const args=[{x:0,z:0},[14,4],1,(x,z)=>x<5||x>7||z>5]
 const search=searchPath(...args)
 let r=search.next()
 assert(!r.done)
 while(!r.done)r=search.next()
 assert.deepEqual(r.value,footpath(...args))
 assert.match(guidance([[0,0],[0,-10],[12,-10]],0),/Right in 10/)
 assert.match(guidance([[0,0],[0,-10],[12,-10]],Math.PI),/Behind/)
})
