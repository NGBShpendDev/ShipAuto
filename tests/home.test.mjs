import {test} from 'node:test'
import assert from 'node:assert/strict'
import {career,rank,threshold,maxLevel} from '../src/home/career.js'
import {bays,clearSpot,driveway} from '../src/home/parking.js'
import {fleet} from '../src/fleet.js'
import {blocked} from '../src/layout.js'

function store(data){
 let text=JSON.stringify(data)
 return {getItem:()=>text,setItem:(_,value)=>{text=value}}
}
test('every level boundary and max rank',()=>{
 for(let n=2;n<=maxLevel;n++){
  const xp=threshold(n)
  assert.equal(rank(xp-1).level,n-1)
  assert.equal(rank(xp).level,n)
  assert.equal(rank(xp).fraction,n===maxLevel?1:0)
 }
 assert.equal(rank(100000).tier,6)
 assert.equal(rank(100000).level,maxLevel)
})
test('existing village save and campaign checkpoints are credited just once',()=>{
 const storage=store(),events=[]
 const c=career({storage,step:5,onReward:e=>events.push(e)})
 assert.equal(c.state.xp,630)
 assert.equal(events.length,0)
 c.progress('campaign',3)
 assert.equal(events.length,1)
 assert.equal(events[0].amount,400)
 const reload=career({storage,step:1})
 reload.progress('village',5)
 reload.progress('campaign',1)
 reload.progress('campaign',3)
 assert.equal(reload.state.xp,1030)
 reload.progress('campaign',15)
 assert.equal(reload.state.xp,2630)
})
test('rest is level gated, persisted and consumed per reward',()=>{
 const storage=store()
 const c=career({storage})
 assert.equal(c.rest(),false)
 c.progress('village',1)
 assert.ok(c.rest())
 assert.equal(c.rest(),false)
 c.plate(false)
 assert.equal(c.state.xp,113)
 const loaded=career({storage})
 assert.equal(loaded.state.rested,4)
 for(let i=0;i<5;i++)loaded.plate(true)
 assert.equal(loaded.state.xp,293)
 assert.equal(loaded.state.rested,0)
 assert.ok(loaded.rest())
})
test('distance, returns and first drives use separate counters',()=>{
 const c=career({storage:store()})
 c.drive('diesel',250)
 assert.equal(c.trip,0)
 for(const car of fleet)for(let i=0;i<50;i++)c.drive(car.id,1)
 assert.equal(c.state.xp,fleet.length*65+200+30*Math.floor(50*fleet.length/200))
 const before=c.state.xp
 c.park()
 c.park()
 assert.equal(c.state.xp,before+90)
 for(let i=0;i<50;i++)c.drive('diesel',1)
 c.resetTrip()
 assert.equal(c.trip,0)
 assert.equal(c.state.distance.diesel,100)
 assert.equal(c.state.xp,before+90)
})
test('invalid progress does not enable upgrades or duplicate reserved cars',()=>{
 const c=career({storage:store({xp:-1,bays:['diesel','diesel','velour'],rested:8,spawn:2})})
 assert.deepEqual(c.state.bays,['diesel',null,null,null,null,null])
 assert.equal(c.state.rested,0)
 assert.equal(c.state.spawn,0)
})
test('each fleet model fits each spot and deliveries reject overlaps',()=>{
 const car=({x,z,yaw})=>({position:{x,z},rotation:{y:yaw}})
 const player={x:-1.21,z:5.45}
 for(const [i,spec] of fleet.entries()){
  for(const pose of [...bays,driveway]){
   assert.ok(clearSpot(pose,i,[],player,blocked),spec.id+' '+JSON.stringify(pose))
   assert.equal(clearSpot(pose,i,[],pose,blocked),false)
   const cars=fleet.map(car)
   cars[(i+1)%fleet.length]=car(pose)
   assert.equal(clearSpot(pose,i,cars,player,blocked),false)
  }
 }
})
test('skill points are earned, capped, persisted and applied to XP',()=>{
 const storage=store()
 const c=career({storage})
 assert.equal(c.train(0,1),false)
 c.progress('village',1)
 assert.ok(c.train(0,1))
 assert.equal(c.mileageXP(),35)
 assert.equal(c.train(1,1),false)
 assert.ok(c.train(0,-1))
 assert.ok(c.train(1,1))
 c.plate(false)
 assert.equal(c.state.xp,112)
 const loaded=career({storage})
 assert.equal(loaded.plateXP(),12)
 loaded.progress('campaign',15)
 for(let i=0;i<8;i++)assert.ok(loaded.train(2,1))
 assert.equal(loaded.train(2,1),false)
 loaded.rest()
 assert.equal(loaded.restRate(),65)
 const initial=loaded.state.xp
 loaded.plate(true)
 assert.equal(loaded.state.xp-initial,37)
})
test('radio story and route rewards survive reconnects without duplicates',()=>{
 const storage=store(),c=career({storage})
 const state={journal:[{},{},{}],runs:{race:{wins:1},courier:{wins:0}}}
 c.radio(state)
 assert.equal(c.state.xp,270)
 const saved=career({storage})
 saved.radio(state)
 assert.equal(saved.state.xp,270)
 state.runs.courier.wins++
 saved.radio(state)
 assert.equal(saved.state.xp,350)
})

test('Radio Ura first clears and story XP survive reload, repetition and checkpoint rewind',()=>{
 const storage=store()
 const c=career({storage})
 const data={runs:{crumbs:{wins:1}},journal:[{},{},{}]}
 c.radio(data)
 assert.equal(c.state.xp,80+120+70)
 const back=career({storage})
 back.radio({runs:{},journal:[]})
 data.runs.crumbs.wins++
 back.radio(data)
 assert.equal(back.state.xp,c.state.xp)
 back.radio({runs:{climb:{wins:1}},journal:[{},{},{},{}]})
 assert.equal(back.state.xp,c.state.xp+120)
})

test('joining mid-story pays only for shared play and earlier jobs remain available',()=>{
 const storage=store()
 const c=career({storage})
 c.progress('village',5,false,4)
 assert.equal(c.state.xp,180)
 assert.deepEqual(c.state.credits.village,[4])
 c.progress('campaign',3,false,2)
 assert.equal(c.state.xp,380)
 const joined={runs:{race:{wins:1}},journal:[{},{},{}]}
 c.radio(joined,joined)
 assert.equal(c.state.xp,380)
 c.radio({runs:{race:{wins:2}},journal:[{},{},{},{}]},joined)
 assert.equal(c.state.xp,500)
 const back=career({storage})
 back.progress('village',5)
 back.progress('campaign',3)
 back.radio(joined)
 assert.equal(back.state.xp,630+400+80+160+70)
 assert.equal(back.state.village,5)
 assert.equal(back.state.campaign,3)
 assert.equal(back.state.broadcasts,4)
})
