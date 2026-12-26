import {test} from 'node:test'
import assert from 'node:assert/strict'
import {newWorld,apply} from '../src/world.ts'
import {story} from '../src/campaign.ts'
import {type Route,chapters,emptyRadio,frequency,motor,required,hosts,travelCredit} from '../src/radio.ts'
import {CampaignClient} from '../src/client.ts'
import {launch} from './support.ts'

const actor={id:'b',name:'Bora'}
const report={type:'contribute',host:'Hava',event:'Gmemory0',option:0} as const

test('only one valid report per host on foot, even on a legacy save',()=>{
 const w=newWorld('spring')
 w.poses.b={x:0,z:0,yaw:0,district:'Gumnshita'}
 assert.throws(()=>apply(w,actor,report),{code:'TOO_FAR'})
 w.poses.b={x:-6,z:-9,yaw:0,district:'Gumnshita'}
 for(const event of ['Pmemory0','Gparking1','misc']){
  assert.throws(()=>apply(w,actor,{...report,event}),{code:'BAD_REPORT'})
 }
 assert.throws(()=>apply(w,actor,{...report,option:2 as 0}),{code:'BAD_CHOICE'})
 w.vehicles[0]!.seats[0]='b'
 assert.throws(()=>apply(w,actor,report),{code:'EXIT_FIRST'})
 w.vehicles[0]!.seats[0]=null
 apply(w,actor,report)
 assert.throws(()=>apply(w,actor,{...report,option:1}),{code:'ALREADY_ON_AIR'})
 assert.equal(travelCredit(w.radio!,'Gumnshita'),1)
 assert.equal(chapters(w.radio!).length,12)
})

test('resident paths bypass all five leads and finish both Sunday broadcasts',()=>{
 const outcomes=new Set(),starts=new Set()
 for(const option of [0,1] as const){
  const w=newWorld('spring'),radio=w.radio=emptyRadio()
  w.actors=story(w.detour).flatMap(m=>m.steps.map(()=>actor.name))
  w.ending='village'
  const people=option?[...hosts].reverse():hosts
  for(const h of people){
   const {district,x,z}=h
   w.poses.b={district,x,z,yaw:0}
   apply(w,actor,{type:'contribute',host:h.name,event:h.accepts.at(option?-1:0)!,option})
  }
  assert.equal(chapters(radio).length,14)
  assert.equal(travelCredit(radio,'Gumnshita'),2)
  let gated=0
  for(let i=0;i<14;i++){
   const r:Route=chapters(radio,w.ending)[i]!
   if(r.needs?.length)gated++
   assert.deepEqual(required(radio,r),[])
   if(i===12)starts.add(r.stops[0]!.x)
   for(const [step,stop] of r.stops.entries()){
    const {x,z,district}=stop
    w.poses.b={x,z,district,yaw:0}
    const car=w.vehicles[0]!
    car.seats[0]=motor(stop)?actor.id:null
    if(motor(stop))car.pose=w.poses.b
    apply(w,actor,{type:'radio',id:r.id,step,lap:0,input:stop.kind==='dial'?frequency(r.id,step):option})
   }
   assert.equal(radio.chapter,i+1)
  }
  assert.equal(gated,5)
  assert.equal(radio.journal.length,42)
  assert.equal(radio.choices.length,4)
  outcomes.add(radio.journal.at(-1)!.en)
 }
 assert.equal(starts.size,2)
 assert.equal(outcomes.size,2)
})

test('another cousin sees the project after reconnect and restore',async t=>{
 const {base}=await launch(t)
 const a=await CampaignClient.create(base,'private','Bora')
 const b=await CampaignClient.join(base,a.invite!,'Dren')
 assert.deepEqual(a.state.radio!.support,[])
 await a.send({type:'walk',pose:{x:-6,z:-9,yaw:0,district:'Gumnshita'}})
 await a.send(report)
 await a.send({type:'save'})
 await a.send({type:'walk',pose:{x:24,z:-12,yaw:0,district:'Gumnshita'}})
 await a.send({...report,host:'Fadil',event:'Gshow'})
 const back=await CampaignClient.resume(base,b.credentials)
 assert.equal(back.state.radio!.support!.length,2)
 await a.send({type:'restore'})
 assert.deepEqual(a.state.radio!.support,[{host:'Hava',by:'Bora',option:0,event:'Gmemory0'}])
})
