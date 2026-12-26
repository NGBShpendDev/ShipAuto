// Run after building, against the public modules and their real guest adapter.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {current,profile,loadProfiles,saveProfiles} from '../../dist/web/src/characters/profiles.js'
import {CampaignClient,series} from '../../dist/web/radio/adapter/client.js'

const saved=new Map([['shipauto.home.v1','untouched']])
Object.defineProperty(globalThis,'localStorage',{value:{
  getItem:key=>saved.get(key)??null,
  setItem:(key,val)=>saved.set(key,val)
}})
const model=()=>current(loadProfiles()).model
async function checkFirstSave(){
  const client=await CampaignClient.create('', 'solo', 'Player')
  const resumed=await CampaignClient.resume('',client.credentials)
  assert.deepEqual(resumed.state.cousins[0].look,current(loadProfiles()))
}
assert.equal(model(),'ape')
await checkFirstSave()
const old={active:0,profiles:[profile('Player','human')]}
const loadOld=p=>saved.set('shipauto.characters.v1',JSON.stringify(p))
loadOld(old)
assert.equal(model(),'ape')
await checkFirstSave()
saveProfiles(old)
assert.equal(model(),'human')
await checkFirstSave()
for(const edits of [{name:'Arta'},{purchases:['cap']},{human:{...old.profiles[0].human,hat:1}}]){
  const data={active:0,profiles:[{...old.profiles[0],...edits}]}
  loadOld(data)
  assert.deepEqual(loadProfiles(),data)
}
const multi={active:1,profiles:[profile(),old.profiles[0]]}
loadOld(multi)
assert.deepEqual(loadProfiles(),multi)
assert.equal(saved.get('shipauto.home.v1'),'untouched')

// A pre-series browser save and its checkpoint can both have the old two-car garage.
const solo=await CampaignClient.create('', 'solo', 'Driver')
const {roomId,cousinId}=solo.credentials
const slot='shipauto.web.world.v1.'+roomId
await solo.send({type:'save'})
const legacy=JSON.parse(saved.get(slot))
for(const world of [legacy.world,legacy.checkpoint.world])world.vehicles.length=2
saved.set(slot,JSON.stringify(legacy))
const returning=await CampaignClient.resume('',solo.credentials)
const garage=state=>state.vehicles.map(v=>v.id)
assert.deepEqual(garage(returning.state),garage(solo.state))
assert.deepEqual(garage(await returning.send({type:'restore'})),garage(solo.state))
assert.equal(series.courses.length,9)
for(const course of series.courses){
  const state=await returning.send({type:'grid',course:course.id,pro:true})
  const run=state.series.drivers[cousinId]
  assert.equal(run.id,course.id)
  if(course.airRace||course.gates[1].length===2)assert.equal(run.field.cars.length,2)
  await returning.send({type:'withdraw'})
}
assert.deepEqual(garage((await CampaignClient.resume('',solo.credentials)).state),garage(solo.state))
console.log('Legacy garage, checkpoint restore and nine campaign grids passed.')

const read=path=>readFileSync(new URL('../../'+path,import.meta.url))
const manifest=read('dist/web/src/packs.js').toString()
const path=JSON.parse(manifest.slice('const files='.length,manifest.indexOf('\n}')+2))['openape/art/hero/ape']
assert.ok(path,'Starting model missing from web pack')
assert.deepEqual(gunzipSync(read('dist/web/'+path)),read('assets/openape/art/hero/ape.glb'))
for(const file of ['src/characters/actor.js','src/characters/studio.js','assets/openape/art/hero/rig.js']){
  assert.deepEqual(read('dist/web/'+file),read(file))
}
console.log('Ape starter, model pack, wardrobe and returning player saves passed.')
