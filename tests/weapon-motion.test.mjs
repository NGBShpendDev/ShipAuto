import {registerHooks} from 'node:module'
import {readFile} from 'node:fs/promises'
import {test} from 'node:test'
import assert from 'node:assert/strict'

registerHooks({resolve(id,context,next){
  return next(id==='three'?new URL('../vendor/three.module.js',import.meta.url).href:id,context)
}})
globalThis.self=globalThis
globalThis.createImageBitmap=async()=>({})
const T=await import('three')
const {GLTFLoader}=await import('../vendor/loaders/GLTFLoader.js')
const {Rig}=await import('../assets/openape/art/hero/rig.js')
const {apeMotion}=await import('../src/characters/locomotion.js')

async function load(id){
  const bytes=await readFile(new URL('../assets/'+id+'.glb',import.meta.url))
  const {scene:root,animations}=await new GLTFLoader().parseAsync(
    bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'')
  return {root,animations}
}
const position=(root,name)=>root.getObjectByName(name).getWorldPosition(new T.Vector3())
const {weaponSample}=await import('../src/characters/weaponPose.js')
const {bodyWeapon}=await import('../src/weaponRig.js')
const {actor}=await import('../src/characters/actor.js')
const {initial}=await import('../src/characters/catalog.js')
const models=await Promise.all(['sidearm','walnut'].map(async id=>(await load('collection/'+id)).root))
for(const name of ['ape','razz','tall','short']){
 test(name+' follows both weapon grips through aim, recoil and reload',async()=>{
  let a
  if(name==='ape'||name==='razz'){
   const {root:figure}=await load(name==='ape'?'openape/art/hero/ape':'openape/razz')
   const root=new T.Group()
   root.add(figure)
   a={figure,root,look:{model:'ape'},motion:apeMotion(new Rig(figure),root)}
  }else a=actor(new T.Scene(),null,{...initial('human'),frame:name==='short'?1:0,height:name==='short'?1:99})
  const update=bodyWeapon(a,models)
  a.root.position.set(1,0,-3)
  a.root.rotation.y=1.85
  for(const id of [1,2]){
   for(const key of ['draw','zoom','shot','load','stow','pitch']){
    const max=[0,0]
    for(let i=0;i<=60;i++){
     const t=i/60,m=weaponSample(id,t,{pitch:.16,[key]:key==='pitch'?2.76*t-1.38:t})
     a.motion(1/60,t,{speed:1.9,weapon:m})
     update(m,key==='shot'&&i<5).forEach(({rim,weight},j)=>{
      if(weight<1)return
      const world=position(a.root,'middle_01_'+(j?'r':'l'))
      const error=a.root.worldToLocal(world).distanceTo(rim)
      max[j]=Math.max(max[j],error)
     })
    }
    for(const error of max)assert(error<.001,name+' '+id+' '+key+' contact error '+error)
   }
  }
 })
}

test('shot response settles and reload returns both grips to the ready pose',()=>{
 for(const id of [1,2]){
  const sample=opt=>weaponSample(id,0,opt)
  const start=sample({shot:0}),peak=sample({shot:.21}),end=sample({shot:1})
  assert(Math.abs(start.recoil)<.001&&peak.recoil>.09&&end.recoil===0)
  for(const key of ['roll','raise','slide','handling']){
   assert(sample({load:.42})[key]>0)
   assert.equal(sample({load:1})[key],0)
  }
 }
})
