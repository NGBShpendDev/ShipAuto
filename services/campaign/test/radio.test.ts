import {test} from 'node:test'
import assert from 'node:assert/strict'
import {newWorld,apply} from '../src/world.ts'
import {story} from '../src/campaign.ts'
import {chapters,emptyRadio,frequency,motor,required,routes,rating} from '../src/radio.ts'
import type {Route, Run} from '../src/radio.ts'
import {CampaignClient} from '../src/client.ts'
import {launch} from './support.ts'

const player={id:'b',name:'Bora'}
function fixture(){
 const world=newWorld('spring')
 world.poses.b={district:'Gumnshita',x:0,z:0,yaw:0}
 const car=world.vehicles[0]!
 let now=1000
 function play(task:Route,index:number,choice=0,lap=0){
   const stop=task.stops[index]!
   const pose={x:stop.x,z:stop.z,district:stop.district,yaw:0}
   world.poses.b=pose
   car.seats[0]=motor(stop)?player.id:null
   if(motor(stop))car.pose=pose
   const input=stop.kind==='dial'?frequency(task.id,index):choice
   apply(world,player,{type:'radio',id:task.id,step:index,lap,input},now+=3000)
 }
 function finish(id:string,lap=0){
   const task=routes.find(r=>r.id===id)!
   task.stops.forEach((_,i)=>play(task,i,0,lap))
 }
 return {world,play,finish}
}
test('each of the eight Radio Ura decision paths completes after five open-world leads',()=>{
 const endings=new Set<string>()
 for(let path=0;path<8;path++){
  const {world,play,finish}=fixture()
  const radio=world.radio=emptyRadio()
  world.ending=path%2?'voices':'village'
  const ids=new Set(story(world.detour).map(m=>m.id))
  const first=chapters(radio)[0]!
  assert.throws(()=>play(first,0),{code:'LOCKED'})
  finish('crumbs') // earned in the first act
  world.actors=story(world.detour).flatMap(m=>m.steps.map(()=>player.name))
  for(let i=0;i<12;i++){
    const chapter=chapters(radio,world.ending)[i]!
    assert(!ids.has(chapter.id))
    ids.add(chapter.id)
    const leads=required(radio,chapter)
    if(leads.length){
      assert.throws(()=>play(chapter,0),{code:'LOCKED'})
      finish(leads[path%2]!)
    }
    for(let j=0;j<3;j++){
      const choice=(path>>radio.choices.length)&1
      play(chapter,j,choice)
      const line=radio.journal.at(-1)!
      assert(line.en&&line.sq&&line.en!==line.sq)
    }
    assert.equal(radio.chapter,i+1)
  }
  assert.equal(ids.size,17)
  assert.equal(Object.keys(radio.runs).length,5)
  assert.equal(radio.journal.length,36)
  assert.equal(radio.choices.length,3)
  endings.add(radio.journal.at(-1)!.en)
  assert.throws(()=>play(first,0),{code:'LOCKED'})
 }
 assert.equal(endings.size,2)
})
test('all 18 activities replay after the finale and track fastest times',()=>{
 const {world,finish}=fixture()
 world.radio=emptyRadio()
 world.radio.chapter=12
 assert.equal(new Set(routes.map(r=>r.id)).size,18)
 for(const r of routes){
  finish(r.id);finish(r.id,1)
  const result:Run=world.radio.runs[r.id]!
  assert.equal(result.wins,2)
  assert.equal(result.next,0)
  if(r.par)assert.equal(result.best,(r.stops.length-1)*3000)
 }
 assert.equal(rating(world.radio,'Gjlian'),6)
})
test('wrong frequency, vehicle swaps, moving deliveries, stale stops and unearned travel are rejected',()=>{
 const {world,play}=fixture()
 const cmd={type:'radio',id:'mail',step:0,lap:0} as const
 assert.throws(()=>apply(world,player,{type:'shuttle',to:'Prishtina'}),{code:'LOCKED'})
 assert.throws(()=>apply(world,player,cmd),{code:'TOO_FAR'})
 world.poses.b={district:'Gumnshita',x:-10,z:0,yaw:0}
 assert.throws(()=>apply(world,player,{...cmd,id:'relay',input:0}),{code:'OFF_AIR'})
 play(routes.find(r=>r.id==='mail')!,0)
 assert.throws(()=>apply(world,player,cmd),{code:'WRONG_STEP'})
 const next={...cmd,step:1}
 world.poses.b={district:'Gumnshita',x:1,z:-117,yaw:0,speed:4}
 assert.throws(()=>apply(world,player,next),{code:'BRAKE'})
 world.vehicles[0]!.seats[0]=null
 world.vehicles[1]!.seats[0]='b'
 assert.throws(()=>apply(world,player,next),{code:'ROUTE_CAR'})
})
test('shared routes persist across reconnect and restore, with district travel rewards',async t=>{
 const {base}=await launch(t)
 const a=await CampaignClient.create(base,'private','Bora')
 const b=await CampaignClient.join(base,a.invite!,'Dren')
 const clear=async(id:string)=>{
   const stops=routes.find(r=>r.id===id)!.stops
   for(const [step,{district,x,z}] of stops.entries()){
     const actor=step%2?a:b
     await actor.send({type:'walk',pose:{district,x,z,yaw:0}})
     await actor.send({type:'radio',id,step,lap:0})
   }
 }
 await clear('crumbs')
 await a.send({type:'save'})
 await clear('dawn')
 const back=await CampaignClient.resume(base,b.credentials)
 assert.equal(rating(back.state.radio!,'Gumnshita'),2)
 await back.send({type:'walk',pose:{district:'Gumnshita',x:1,z:-117,yaw:0}})
 await back.send({type:'travel',to:'Prishtina'})
 await back.send({type:'shuttle',to:'Gumnshita'})
 assert.equal(back.state.cousins[1]!.pose.district,'Gumnshita')
 await a.send({type:'restore'})
 assert.equal(rating(a.state.radio!,'Gumnshita'),1)
 assert.equal(a.state.quest.active!.objective.id,'call')
})
