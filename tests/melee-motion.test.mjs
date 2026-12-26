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
const {actor}=await import('../src/characters/actor.js')
const {initial}=await import('../src/characters/catalog.js')
const {melee}=await import('../src/melee.js')
const {residentMotion,rigHava}=await import('../src/characters/residents.js')
const {residentBones}=await import('../src/characters/combatPose.js')
for(const name of ['ape','razz','sage','fadil','hava','tall','short']){
 test(name+' transfers guard, strikes, defense, landing and recovery',async()=>{
  let root,motion,b
  if(name==='ape'||name==='razz'){
   ;({root}=await load(name==='ape'?'openape/art/hero/ape':'openape/razz'))
   const rig=new Rig(root)
   b=rig.bones
   motion=apeMotion(rig,root)
  }else if(name==='sage'||name==='fadil'||name==='hava'){
   const model=await load(name==='sage'?'openape/sage':'collection/'+name)
   if(name==='hava')rigHava(model.root)
   root=model.root
   b=residentBones(root)
   motion=residentMotion(model,.32)
  }else{
   ;({root,motion,bones:b}=actor(new T.Scene(),null,{...initial('human'),frame:name==='short'?1:0,height:name==='short'?1:99}))
  }
  root.position.set(2,.12,-4)
  root.rotation.y=2.21
  const point=k=>root.worldToLocal(b[k].getWorldPosition(new T.Vector3()))
  function pose(name,u,mirror=false){
   motion(1/60,u,{distance:0,speed:0,combat:{name,u,mirror,weight:1}})
   return point('head')
  }
  const neutral=pose('guard',0)
  pose('jab',.47)
  assert.ok(point('hand_l').z>.54)
  pose('cross',.44)
  assert.ok(point('hand_r').z>.54)
  pose('kick',.475)
  assert.ok(point('foot_r').z>.82&&point('foot_r').y>.84)
  assert.ok(Math.abs(point('foot_r').x)<.18)
  assert.ok(point('foot_l').y<.17)
  motion(1/60,.47,{distance:0,speed:0,combat:{name:'kick',u:.47,weight:1,range:.95}})
  assert.ok(point('foot_r').z<.86&&point('foot_r').z>.64)
  pose('block',.58)
  assert.ok(point('hand_l').y>neutral.y-.08)
  assert.ok(pose('hit',.5).z<neutral.z-.2)
  const left=pose('dodge',.45,true)
  assert.ok(Math.abs(left.x+pose('dodge',.45).x)<.09)
  let last=neutral
  for(let i=0;i<=216;i++){
   const head=pose('down',i/216)
   assert.ok(head.distanceTo(last)<.16,'head discontinuity at '+i)
   if(i===63)assert.ok(head.y<.33&&point('pelvis').y<.35)
   assert.ok(head.y>.10)
   last=head
  }
  assert.ok(last.distanceTo(neutral)<.08)
  for(let i=0;i<10;i++)motion(1/60,i/60,{distance:3,speed:0})
  assert.ok(point('head').y>1.2)
 })
}

function practice(clear=true){
 const scene=new T.Scene(),group=new T.Group()
 scene.add(group)
 const a=actor(scene,null,initial('human')),b=actor(group,null,initial('human'))
 b.root.position.z=.9
 b.root.rotation.y=Math.PI
 const bout=melee(a.root,scene,group,()=>clear,()=>{})
 function step(n){
  for(let i=0;i<n;i++){
   bout.tick(1/60,0)
   a.motion(1/60,i/60,{speed:0,combat:bout.pose})
   b.motion(1/60,i/60,{speed:0,combat:b.root.combat})
  }
 }
 bout.toggle()
 step(15)
 return {bout,step,b}
}
test('first contact, buffered cross and kick produce one knockdown and a recovery',()=>{
 const {bout,step,b}=practice()
 bout.command('punch')
 step(20)
 assert.equal(bout.stats.hits,1)
 bout.command('punch')
 step(31)
 assert.equal(bout.pose.name,'cross')
 assert.equal(bout.stats.hits,2)
 bout.command('kick')
 step(45)
 assert.equal(b.root.combat.name,'down')
 assert.equal(bout.stats.falls,1)
 step(245)
 assert.equal(b.root.combat.name,'guard')
 bout.toggle()
 step(25)
 assert.equal(b.root.combat,null)
})
test('a wall stops contact and the target never retaliates',()=>{
 const {bout,step,b}=practice(false)
 bout.command('kick')
 step(130)
 assert.equal(bout.stats.hits,0)
 assert.ok(!b.root.combat)
})
for(const defense of ['block','dodge','none']){
 test('counter attack with '+defense,()=>{
  const {bout,step}=practice()
  bout.command('punch')
  step(68)
  if(defense!=='none')bout.command(defense)
  step(29)
  assert.equal(bout.stats.taken,defense==='none'?1:0)
  assert.equal(bout.stats.blocks,defense==='block'?1:0)
  assert.equal(bout.stats.evades,defense==='dodge'?1:0)
 })
}

test('Hava keeps the sleeves attached and restores the pocket after guard',async()=>{
 const model=await load('collection/hava')
 rigHava(model.root)
 const skin=model.root.getObjectByName('Hava2'),hand=model.root.getObjectByName('Pocket hand')
 const pos=skin.geometry.attributes.position,tri=skin.geometry.index.array
 const rest=Array.from({length:pos.count},(_,i)=>new T.Vector3().fromBufferAttribute(pos,i))
 const motion=residentMotion(model,.5)
 assert.ok(hand.geometry.attributes.position.count>100)
 hand.geometry.computeBoundingSphere()
 assert.ok(hand.geometry.boundingSphere.radius<.1)
 for(const name of ['jab','cross','kick']){
  motion(1/60,.47,{distance:1,speed:0,combat:{name,u:.47,weight:1}})
  model.root.updateMatrixWorld(true)
  assert.equal(hand.visible,true)
  const points=rest.map((v,i)=>skin.applyBoneTransform(i,v.clone()))
  const lowest=Math.min(...points.map(v=>v.y))
  assert.ok(Math.abs(lowest)<.025)
  let stretch=0
  for(let i=0;i<tri.length;i++){
   const a=tri[i],b=tri[i%3===2?i-2:i+1]
   stretch=Math.max(stretch,points[a].distanceTo(points[b])-rest[a].distanceTo(rest[b]))
  }
  assert.ok(stretch<.1)
 }
 motion(1/60,2,{distance:3,speed:0})
 assert.equal(hand.visible,false)
})

test('three counters can knock the player down and return control',()=>{
 const {bout,step}=practice()
 bout.command('punch')
 step(268)
 assert.equal(bout.pose.name,'down')
 assert.ok(bout.locked)
 bout.command('punch')
 step(220)
 assert.equal(bout.pose.name,'guard')
 assert.ok(!bout.locked)
})
