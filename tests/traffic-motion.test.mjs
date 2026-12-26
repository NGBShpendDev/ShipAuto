import test from 'node:test'
import assert from 'node:assert/strict'
import {populate,moveTraffic,incident} from '../src/lanes.js'
import {pack,playbackFrames} from '../src/trafficFrames.js'
import {ride,flashing} from '../src/commuterMotion.js'

test('Launches are staggered and steering has a finite rack speed',()=>{
 const w=populate('Prishtina')
 const v=w.cars[0],q=w.cars[1],lane=v.lane
 w.cars=[v,q]
 v.style=0;q.style=1
 for(const car of w.cars){
  const at=lane.stop-car.spec.length/2-.44
  Object.assign(car,lane.pose(at,car.offset),{at,speed:0})
 }
 const starts=new Map()
 for(let i=0;i<360;i++){
  const t=21+i/60,angles=w.cars.map(c=>c.steer)
  moveTraffic(w,1/60,t,[],false)
  w.cars.forEach((car,j)=>{
   if(car.speed>0&&!starts.has(j))starts.set(j,t)
   assert(Math.abs(angles[j]-car.steer)<=1.651/60)
  })
 }
 assert(starts.get(0)>22.1&&starts.get(1)>22.1)
 assert(Math.abs(starts.get(0)-starts.get(1))>.05)
})

test('Blink timing starts with the manoeuvre, stays in sync across peers',()=>{
 const w=populate('Gumnshita'),v=w.cars[0]
 w.time=2.177
 incident(w,v.x,v.z,0,8)
 const player=playbackFrames()
 player.receive(pack(w),0)
 const other=player.sample(0).cars[0]
 for(const t of [2.177,2.34,2.6,3.01])assert.equal(flashing(v,t),flashing(other,t))
 assert(flashing(other,2.177));assert(!flashing(other,2.6))
})

test('Uneven packet timing never reverses motion or extrapolates past a crash',()=>{
 const w=populate('Gumnshita'),reader=playbackFrames()
 let now=0,prev=0
 for(const [i,arrival] of [0,47,108,135,192,259,303,337,415,452].entries()){
  moveTraffic(w,.05,(i+1)*.05,[],false)
  const f=pack(w)
  reader.receive(f,arrival)
  now=arrival
  for(let j=0;j<3;j++){
   const v=reader.sample(now+j*10).cars[0]
   assert(v.travel>=prev&&v.travel<=f.cars[0][5]/1000+.000001)
   prev=v.travel
  }
 }
 const v=w.cars[0]
 w.time+=.05;incident(w,v.x,v.z,0,13)
 reader.receive(pack(w),now+50)
 assert.equal(reader.sample(now+51).cars[0].speed,0)
 assert.equal(reader.sample(now+600).time,.55)
})

test('NPC suspension follows uneven ground, reacts to impact and settles',()=>{
 const w=populate('Gumnshita'),v=w.cars[0]
 const vec=()=>({x:0,y:0,z:0,set(x,y,z){Object.assign(this,{x,y,z})}})
 const body={position:vec(),rotation:vec(),children:[]}
 const wheels=[-1,1].flatMap(x=>[-1,1].map(z=>({position:{x:x*.83,z:z*1.25},rotation:vec(),userData:{radius:.31}})))
 const pose=ride(v.spec,body,wheels)
 const ground=x=>x<v.x?.09:0
 pose(v,0,()=>0)
 pose(v,1/60,ground)
 assert(Math.abs(wheels[0].position.y-wheels[2].position.y)>.03)
 v.signal=-1;v.blinkAt=0
 for(let i=2;i<=24;i++)pose(v,i/60,ground)
 assert(pose(v,.42,ground).glance>.8)
 incident(w,v.x,v.z-2,0,14)
 const hit=pose(v,.45,ground)
 assert(hit.recoil>.5&&Math.abs(body.rotation.x)>.003)
 for(let j=1;j<180;j++)pose(v,.45+j/60,ground)
 assert(hit.recoil<.001&&Math.abs(body.rotation.x)<.004)
})
