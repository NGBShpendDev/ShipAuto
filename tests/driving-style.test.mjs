import {registerHooks} from 'node:module'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {steady} from '../src/steady.js'
import {styleChain,chainXP} from '../src/touring/style.js'
import {attempt,events,sprintScore,towns} from '../src/touring/events.js'
import {restoreTour} from '../src/touring/passport.js'
import {career} from '../src/home/career.js'
import {roadFeel} from '../src/ui/controller.js'
import {roadTrip} from '../src/phase4/roads.js'

registerHooks({resolve(id,context,next){
 return next(id==='three'?new URL('../vendor/three.module.js',import.meta.url).href:id,context)
}})
const {strikes,flicker}=await import('../src/storm.js')
const {trace}=await import('../src/touring/roadline.js')
const pose=(stop,extra={})=>({x:stop.x,z:stop.z,yaw:0,speed:0,bumps:0,car:'metro',riding:true,...extra})
const run=(pace,ms,seconds)=>{let n=0;for(let t=0;t<seconds*1000;t+=ms)if(pace.sample(ms))n++;return n}

test('Resolution steps down only while it buys frame time, and returns when calm',()=>{
 const pace=steady()
 run(pace,16.7,20)
 assert.equal(pace.scale,1)
 // Fill-limited: time follows the pixel count.
 for(let t=0;t<30000;){const ms=8+22*pace.scale**2;pace.sample(ms);t+=ms}
 assert(pace.scale<1&&pace.scale>=.6)
 assert(8+22*pace.scale**2<22)
 run(pace,16.7,60)
 assert.equal(pace.scale,1)
})
test('A processor limit keeps full detail and loading hitches are ignored',()=>{
 const pace=steady()
 let soft=0
 for(let t=0;t<60000;t+=30){pace.sample(30);if(pace.scale<1)soft+=30}
 assert.equal(pace.scale,1)
 assert(soft<8000,'spent '+soft+' ms below full detail')
 const calm=steady()
 for(let i=0;i<400;i++)calm.sample(i%20?16.6:900)
 assert.equal(calm.scale,1)
})
test('Thunder follows its flash at the speed of sound and only in heavy rain',()=>{
 const dry=strikes(()=>.5)
 for(let i=0;i<4000;i++)assert.equal(dry.advance(.05,.4).strike,null)
 const storm=strikes(()=>.5)
 let t=0,at,gap
 while(gap===undefined&&t<60){
  t+=.05
  const now=storm.advance(.05,1)
  if(now.strike&&at===undefined)at=[t,now.strike.distance]
  if(now.thunder)gap=t-at[0]
 }
 assert(Math.abs(gap-at[1]/340)<.12)
 // At most two peaks in any second.
 let peaks=0
 for(let i=1;i<100;i++)if(flicker(i/100)>flicker((i-1)/100)&&flicker(i/100)>=flicker((i+1)/100))peaks++
 assert(peaks<=1)
})
test('Style chains bank after a pause, multiply by variety and break on impact',()=>{
 const c=styleChain(),drift={speed:14,slide:.8,limit:40},cruise={speed:12,limit:40}
 for(let i=0;i<120;i++)c.advance(1/60,drift)
 const solo=c.points
 assert(solo>120&&solo<170)
 c.advance(1/60,{...cruise,close:[{id:1,relative:24}]})
 c.advance(1/60,cruise)
 assert.equal(c.multiplier,1.5)
 assert.equal(c.label,'Close pass')
 let result
 for(let i=0;i<200&&!result;i++)result=c.advance(1/60,cruise)
 assert(result.banked>solo*1.5)
 for(let i=0;i<120;i++)c.advance(1/60,drift)
 assert(c.advance(1/60,{...drift,impact:true}).lost>100)
 assert.equal(c.points,0)
 // A parked car or one matching our pace is not a close pass.
 c.advance(1/60,{...cruise,close:[{id:2,relative:3}]});c.advance(1/60,cruise)
 assert.equal(c.points,0)
 assert.equal(chainXP(59),0)
 assert.equal(chainXP(1e9),40)
})
test('Career stores the best chain and survives a reload and an older save',()=>{
 let raw=JSON.stringify({xp:500})
 const load=()=>career({storage:{getItem:()=>raw,setItem:(_,v)=>raw=v}})
 const c=load()
 assert.equal(c.state.xp,500)
 assert.equal(c.recordStyle(400),20)
 assert.equal(c.recordStyle(20),0)
 assert.deepEqual(load().state.style,{best:400,chains:1})
 assert.equal(load().state.xp,520)
})
test('Every town has a sprint and a drift trial on connected roads',()=>{
 for(const city of towns)for(const type of ['sprint','drift']){
  const e=events.find(e=>e.city===city&&e.type===type)
  assert(e,city+' '+type)
  let length=0
  for(let i=1;i<e.stops.length;i++){
   const {path}=roadTrip(city,e.stops[i-1],e.stops[i],1)
   for(let j=1;j<path.length;j++)length+=Math.hypot(path[j][0]-path[j-1][0],path[j][1]-path[j-1][1])
   assert(path.length>1)
  }
  if(type==='sprint'){const pace=length/e.gold;assert(pace>9&&pace<24,city+' needs '+pace.toFixed(1)+' m/s over '+length.toFixed(0)+' m')}
 }
})
test('Sprint times a standing start, penalises impacts and keeps its splits',()=>{
 for(const e of events.filter(e=>e.type==='sprint')){
  const a=attempt(e),go=(i,extra)=>pose(e.stops[i],extra)
  a.advance(go(0),0,true)
  assert.equal(a.advance(go(0),2).hint.slice(0,1),'1')
  assert.equal(a.advance(go(0),1.1).line,'Go!')
  let r
  const leg=(e.gold-1)/(e.stops.length-1)
  // Creep between gates so the anti-teleport check sees a real drive.
  for(let i=1;i<e.stops.length;i++){
   const p=e.stops[i-1],q=e.stops[i]
   for(let k=1;k<=400;k++){
    const t=k/400
    r=a.advance({...pose({x:p.x+(q.x-p.x)*t,z:p.z+(q.z-p.z)*t}),speed:15,bumps:i>1?1:0},leg/400)
    assert(!r.cancel,r.cancel)
    if(r.done)break
   }
  }
  assert(r.done)
  assert.equal(r.splits.length,e.stops.length-1)
  assert(r.score>=88&&r.score<=100)
  const kept=restoreTour({best:{[e.id]:{score:r.score,splits:r.splits}}}).best[e.id]
  assert.deepEqual(kept.splits,r.splits)
 }
 assert.equal(sprintScore(20,20),90)
 assert.equal(sprintScore(24,20),70)
})
test('Sprint clears traffic only while running and charges one scrape once',()=>{
 const e=events.find(e=>e.type==='sprint'),a=attempt(e)
 a.advance(pose(e.stops[0]),0);assert.equal(a.closed,false)
 a.advance(pose(e.stops[0]),0,true);assert.equal(a.closed,true)
 a.advance(pose(e.stops[0]),3.1)
 let r
 for(let i=1;i<=30;i++)r=a.advance(pose(e.stops[0],{bumps:i}),1/60)
 assert.match(a.advance(pose(e.stops[0],{bumps:30}),1/60).hint,/\+1 s penalty/)
})
test('Sprint rejects teleports, flight and a false start costs two seconds',()=>{
 const e=events.find(e=>e.type==='sprint')
 const start=()=>{const a=attempt(e);a.advance(pose(e.stops[0]),0,true);return a}
 assert.match(start().advance(pose(e.stops[0],{speed:3}),.1).line,/False start/)
 const a=start();a.advance(pose(e.stops[0]),3.1)
 assert(a.advance(pose(e.stops[1]),.016).cancel)
 const b=start();b.advance(pose(e.stops[0]),3.1)
 assert.match(b.advance(pose(e.stops[0],{height:4}),.016).cancel,/wheels/)
})
test('Drift trial scores slides, drops a chain on impact and needs a real drift',()=>{
 const e=events.find(e=>e.type==='drift')
 const start=()=>{const a=attempt(e);a.advance(pose(e.stops[0]),0,true);return a}
 const drive=(a,extra,seconds)=>{let r;for(let t=0;t<seconds;t+=1/60){r=a.advance(pose(e.stops[0],extra),1/60);if(r.done||r.cancel)return r}return r}
 assert(drive(start(),{speed:12},41).cancel)
 const good=start();drive(good,{speed:14,slide:.8},9)
 const done=drive(good,{speed:12},40)
 assert(done.done&&done.score>=90)
 const hit=start();drive(hit,{speed:14,slide:.8},4)
 assert.match(hit.advance(pose(e.stops[0],{speed:3,bumps:1}),1/60).line,/chain lost/)
 assert(drive(hit,{speed:5,bumps:1},40).cancel)
})
test('The road line rounds corners, starts ahead of the car and stops at the pin',()=>{
 const points=trace([[0,0],[0,-40],[40,-40]])
 assert(points[0].s>=5)
 assert(points.every(p=>Math.hypot(p.dx,p.dz)>.99))
 const corner=Math.min(...points.map(p=>Math.hypot(p.x,p.z+40)))
 assert(corner>1.5&&corner<5)
 assert(points.at(-1).left>=1.4&&points.at(-1).left<4)
 assert(points.length<56)
 assert(trace([[0,0],[0,-900]]).length<=56)
 assert.equal(trace([[0,0],[0,-3]]).length,0)
})
test('Controller road feel is quiet on smooth tarmac and stronger off it',()=>{
 assert.deepEqual(roadFeel({speed:15,rough:false}),[0,0])
 const grass=roadFeel({speed:15,rough:true}),slide=roadFeel({speed:15,rough:false,slide:.8})
 assert(grass[1]>grass[0]&&slide[0]>slide[1])
 assert.deepEqual(roadFeel({speed:0,rough:true}),[0,0])
 assert(Math.max(...roadFeel({speed:60,rough:true,slide:1,spin:3,lock:1},true))<=.7)
})
