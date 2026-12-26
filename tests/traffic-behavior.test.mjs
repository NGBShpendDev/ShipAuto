import {test} from 'node:test'
import assert from 'node:assert/strict'
import {populate,moveTraffic,incident,overlaps} from '../src/lanes.js'
import {fleet} from '../src/fleet.js'
import {pack,playbackFrames} from '../src/trafficFrames.js'
const step=(flow,objects=[])=>moveTraffic(flow,.05,flow.time+.05,objects,false)
function approach(city,at){
 const f=populate(city),v=f.cars[0],l=v.lane
 f.cars=[v]
 Object.assign(v,l.pose(at,l.track),{offset:l.track,at,speed:9,cooldown:0})
 const obstacle={...l.pose(at+23,l.track),spec:fleet[0],speed:0}
 return {f,v,l,obstacle}
}
for(const [city,at] of [['Gumnshita',41],['Prishtina',37],['Gjlian',73]]){
 test(city+' signals before overtaking and merges after passing',()=>{
  const {f,v,l,obstacle}=approach(city,at)
  let left=0,right=0
  for(let i=0;i<240;i++){
   const previous=v.offset
   step(f,[obstacle])
   if(v.signal===-1)left++
   if(v.signal===1)right++
   assert(!overlaps(obstacle,v.x,v.z,v.spec.width/2))
   assert(Math.abs(previous-v.offset)<.16)
   if(previous>v.offset)assert(left>12)
   if(previous<v.offset)assert(right>12&&v.at>at+29)
  }
  assert(left&&right)
  assert.equal(v.offset,l.track)
  assert.equal(v.signal,0)
 })
}
test('A following car cancels its pass if the gap closes during signalling',()=>{
 const {f,v,l,obstacle}=approach('Gjlian',73)
 step(f,[obstacle])
 assert.equal(v.signal,-1)
 const follower={...l.pose(69,-l.track),spec:fleet[2],speed:12}
 step(f,[obstacle,follower])
 assert.equal(v.signal,0)
 assert.equal(v.offset,l.track)
})
test('No pass into oncoming village traffic',()=>{
 const {f,v,obstacle}=approach('Gumnshita',41)
 const q=populate('Gumnshita').cars[6]
 Object.assign(q,{x:v.x-3,z:v.z-45})
 f.cars.push(q)
 step(f,[obstacle])
 assert(!v.change)
})
test('Waiting horns are rate limited, red lights alone stay quiet',()=>{
 const {f,v,l}=approach('Gumnshita',41)
 const pedestrian={...l.pose(v.at+9),spec:{length:.68,width:.68}}
 for(let i=0;i<95;i++)step(f,[pedestrian])
 assert.equal(v.speed,0);assert.equal(v.horn,1)
 const world=populate('Prishtina')
 for(let i=0;i<600;i++)step(world)
 assert(world.cars.every(car=>!car.horn))
})
test('Crash hazards, witness braking and interpolated snapshots recover together',()=>{
 const {f,v,l}=approach('Gumnshita',62)
 const witness={...v,...l.pose(53),at:53,slot:1}
 f.cars.push(witness)
 incident(f,v.x,v.z+2,0,12)
 assert.equal(v.signal,2);assert.equal(v.speed,0)
 assert(witness.braking&&witness.caution>f.time)
 for(let i=0;i<115;i++)step(f)
 assert.equal(v.signal,0);assert(v.speed>0)
 const world=populate('Gjlian'),reader=playbackFrames()
 step(world);const a=pack(world)
 reader.receive(a,100)
 step(world);reader.receive(pack(world),150)
 const result=reader.sample(175)
 assert.equal(result.time,.075)
 assert(result.cars[0].at>a.cars[0][0]/1000&&result.cars[0].at<world.cars[0].at)
})
test('Long cars keep bumper clearance through the Prishtina bends',()=>{
 const f=populate('Prishtina')
 for(let i=0;i<60*180;i++){
  moveTraffic(f,1/60,(i+1)/60,[],false)
  for(const v of f.cars)for(const q of f.cars){
   if(v===q||Math.abs(v.x-q.x)>6||Math.abs(v.z-q.z)>6)continue
   const r=q.spec.width/2
   for(const d of [-1,1]){
    const u=d*(q.spec.length/2-r)
    assert(!overlaps(v,q.x+u*Math.sin(q.yaw),q.z+u*Math.cos(q.yaw),r))
   }
  }
 }
})
