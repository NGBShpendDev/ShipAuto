import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {hosts,chapters,routes,emptyRadio} from '../services/campaign/src/radio.ts'
import {events,towns} from '../src/touring/events.js'
import {atBooth,booths,front,clock,walks} from '../src/life/calendar.js'
import {showId,hasResult,scoreTake} from '../src/life/studio.js'
import {career} from '../src/home/career.js'
import {blocked} from '../src/layout.js'
import {canStand} from '../districts/prishtina/index.js'
import {marketBounds} from '../districts/gjlian/market/index.js'
import {hitsShop} from '../src/shops/locations.js'
const read=name=>JSON.parse(readFileSync(new URL('../districts/gjlian/'+name,import.meta.url)))
const walls=marketBounds(read('assets/layout.json').collisions,read('market/bounds.json'))
function clear(city,x,z,r){
 if(hitsShop(city,x,z,r))return false
 if(city==='Prishtina')return canStand(x,z,r)
 if(city==='Gumnshita')return !blocked(x,z,r)
 return !walls.some(({min,max})=>x>min[0]-r&&x<max[0]+r&&z>min[2]-r&&z<max[2]+r)
}
test('all '+events.length+' results and three evening shows have a local recipient',()=>{
 const ids=[...events.map(e=>e.id),...towns.map(showId)]
 assert.deepEqual(hosts.flatMap(h=>h.accepts).sort(),ids.sort())
 for(const e of events)assert(hosts.some(h=>h.district===e.city&&h.accepts.includes(e.id)))
})
test('full day forecast, evening shift, override expiry and scripted storm',()=>{
 const sky=clock(1079)
 assert(!sky.sample().open)
 assert(sky.advance(2).open)
 assert(sky.rain().wet)
 assert(!sky.advance(125).wet)
 assert(sky.advance(0,9).storm)
 assert(sky.advance(0,9).wet)
 assert(!sky.advance(0,10).wet)
 assert(sky.jump(1439).night)
 assert.equal(sky.advance(2).display,'00:00')
 assert(!sky.jump(60).open)
 assert(sky.jump(300).wet)
 assert(!sky.jump(365).wet)
})
test('station credits persist and pay once per district',()=>{
 let raw
 const load=()=>career({storage:{getItem:()=>raw,setItem:(_,v)=>raw=v}})
 const c=load()
 assert.equal(scoreTake([30,50,80],[30,50,80]),100)
 assert.equal(scoreTake([0,0,0],[60,40,70]),0)
 for(const city of towns){
  assert(!c.recordShow(city,69))
  assert(!hasResult(c,showId(city)))
  assert(c.recordShow(city,70))
  assert(!c.recordShow(city,92))
  assert(hasResult(load(),showId(city)))
 }
 assert.equal(load().state.xp,285)
})
for(const city of towns){
 test(city+' booth and pedestrian paths clear the scenery',()=>{
  const s=booths[city],door=front(city)
  assert(clear(city,door.x,door.z,.4)&&!atBooth(city,door,.4),'door')
  for(let a=-1.5;a<=1.5;a+=.25)for(const b of [-.45,0,.45]){
   const x=s.x+a*Math.cos(s.yaw)+b*Math.sin(s.yaw),z=s.z-a*Math.sin(s.yaw)+b*Math.cos(s.yaw)
   assert(clear(city,x,z,.05),'stand '+[x,z])
  }
  for(const path of walks[city])for(let i=1;i<path.length;i++)for(let j=0;j<=40;j++){
   const [x,z]=path[i].map((v,k)=>v+(path[i-1][k]-v)*j/40)
   assert(clear(city,x,z,.27)&&!atBooth(city,{x,z},.27),'walk '+[x,z])
  }
 })
}
test('booths preserve original routes and tours',()=>{
 for(const r of [...routes,...chapters(emptyRadio()),...events])for(const p of r.stops)
  assert(!atBooth(r.city||p.district,p,.36),r.id)
})
