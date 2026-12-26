import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {routes,chapters,emptyRadio,motor} from '../services/campaign/src/radio.ts'
import {blocked} from '../src/layout.js'
import {canStand} from '../districts/prishtina/index.js'
import {marketBounds} from '../districts/gjlian/market/index.js'
const read=name=>JSON.parse(readFileSync(new URL('../districts/gjlian/'+name,import.meta.url)))
const collisions=marketBounds(read('assets/layout.json').collisions,read('market/bounds.json'))
test('activity stops and story variants have static ground clearance in every district',()=>{
 const story=[0,1].flatMap(n=>chapters({...emptyRadio(),choices:[n,n,n]}))
 for(const r of [...routes,...story]){
  for(const stop of r.stops){
   const {district,x,z}=stop,radius=motor(stop)?1.1:.34
   const clear=district==='Prishtina'?canStand(x,z,radius):
    district==='Gumnshita'?!blocked(x,z,radius):
    !collisions.some(({min,max})=>x>min[0]-radius&&x<max[0]+radius&&z>min[2]-radius&&z<max[2]+radius)
   assert(clear,r.id+' · '+stop.label)
  }
 }
})
