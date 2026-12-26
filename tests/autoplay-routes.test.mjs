import assert from 'node:assert/strict'
import test from 'node:test'
import {blocked} from '../src/layout.js'
import {footpath} from '../src/phase4/navigation.js'
import {roadTrip} from '../src/phase4/roads.js'
import {hitsShop} from '../src/shops/locations.js'
import {gateways,places} from '../services/campaign/src/campaign.ts'
import {motor,radius,routes} from '../services/campaign/src/radio.ts'

test('the long walk from the overlook to the oven clears the village walls',()=>{
  const start={x:8.18,z:-211.65}
  const {x,z}=routes.find(r=>r.id==='crumbs').stops[0]
  const clear=(x,z,pad)=>!blocked(x,z,.31+pad)&&!hitsShop('Gumnshita',x,z,.31+pad)
  const path=footpath(start,[x,z],2.6,clear)
  let [u,v]=[start.x,start.z]
  for(const [a,b] of path){
    const count=Math.ceil(Math.hypot(a-u,b-v)/.1)
    for(let i=1;i<=count;i++)assert(clear(u+(a-u)*i/count,v+(b-v)*i/count,0))
    u=a;v=b
  }
  assert(Math.hypot(x-u,z-v)<2.6)
})

test('each district gate connects to every local courier and race beacon',()=>{
  for(const stop of routes.flatMap(r=>r.stops).filter(motor)){
    const city=stop.district,gate=places[gateways[city]]
    if(Math.hypot(stop.x-gate.x,stop.z-gate.z)<radius(stop))continue
    let trip=roadTrip(city,gate,stop,radius(stop))
    if(trip.reverse){
      const [x,z]=trip.path.at(-1)
      trip=roadTrip(city,{x,z},stop,radius(stop))
    }
    const [x,z]=trip.path.at(-1)
    assert(Math.hypot(x-stop.x,z-stop.z)<radius(stop),stop.label)
    assert(trip.path.every(p=>p.every(Number.isFinite)))
  }
})
