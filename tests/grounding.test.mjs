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

for(const speed of [1.4,2.92,6.9]){
 test('OpenApe support at '+speed+' m/s',async()=>{
  const {root}=await load('openape/art/hero/ape'),rig=new Rig(root),move=apeMotion(rig,root)
  const ankles=['foot_l','foot_r'].map(name=>({name,travel:0,n:0,worst:0}))
  for(let i=0;i<480;i++){
   root.position.z+=speed/60
   move(1/60,i/60,{speed,floor:()=>0})
   root.updateMatrixWorld(true)
   for(const foot of ankles){
    const {name,last}=foot,a=position(root,name)
    // Flat ankle height is 108 mm. Measure consecutive low frames,
    // including the last part of heel strike and start of toe-off.
    if(i>120&&a.y<.127&&last.y<.127){
     const slip=Math.hypot(a.x-last.x,a.z-last.z)
     foot.travel+=slip;foot.n++;foot.worst=Math.max(foot.worst,slip)
    }
    foot.last=a
   }
  }
  for(const {name,n,travel,worst} of ankles){
   assert(n>25,'expected a sustained stance')
   assert(travel/n<.003,name+' mean ankle drift '+travel/n)
   assert(worst<.03,name+' peak drift '+worst)
  }
 })
}
