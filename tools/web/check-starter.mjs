// Run after building, against the public modules and their real guest adapter.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {current,profile,loadProfiles,saveProfiles} from '../../dist/web/src/characters/profiles.js'
import {CampaignClient} from '../../dist/web/radio/adapter/client.js'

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

const read=path=>readFileSync(new URL('../../'+path,import.meta.url))
const manifest=read('dist/web/src/packs.js').toString()
const path=JSON.parse(manifest.slice('const files='.length,manifest.indexOf('\n}')+2))['openape/art/hero/ape']
assert.ok(path,'Starting model missing from web pack')
assert.deepEqual(gunzipSync(read('dist/web/'+path)),read('assets/openape/art/hero/ape.glb'))
for(const file of ['src/characters/actor.js','src/characters/studio.js','assets/openape/art/hero/rig.js']){
  assert.deepEqual(read('dist/web/'+file),read(file))
}
console.log('Ape starter, model pack, wardrobe and returning player saves passed.')
