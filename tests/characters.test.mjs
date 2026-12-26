import assert from 'node:assert/strict'
import {test} from 'node:test'
import {registerHooks} from 'node:module'
import {readFile} from 'node:fs/promises'
import {initial,validLook,options,outfit,applyPreset,presets} from '../src/characters/catalog.js'
import {loadProfiles,profile} from '../src/characters/profiles.js'

test('old profiles retain their ape gear, human edits, outfits and active slot',t=>{
  const owner=profile(),guest=profile('Elira','human')
  owner.ape.pack=3
  applyPreset(guest.human,'Elira')
  guest.human.jaw=37
  guest.sets.push({name:'Travel',model:'human',items:outfit(guest.human)})
  const data={active:1,profiles:[owner,guest]}
  const saved=JSON.stringify(data,(key,v)=>['age','frame','origin','beardDensity','chin','chinHeight','lipCurve','nostrils','noseTip','eyeTilt','browAngle','browHeight'].includes(key)?undefined:v)
  const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>saved}})
  t.after(()=>{
    if(original)Object.defineProperty(globalThis,'localStorage',original)
    else delete globalThis.localStorage
  })
  assert.deepEqual(loadProfiles(),data)
})

test('all starting looks preserve the outfit and reject invalid indices',()=>{
  const a={...initial('human'),top:4,pack:3,earColor:6}
  const clothes=outfit(a)
  for(const name of Object.keys(presets)){
    applyPreset(a,name)
    assert(validLook(a))
    assert.deepEqual(outfit(a),clothes)
  }
  for(const invalid of [null,{}, {...a,top:options.human.top.length}, {...a,hat:.5}, {...a,jaw:-1}, {...a,body:5}])assert(!validLook(invalid))
})

test('all wearable choices can animate and swap without moving the player or modifying the source',async()=>{
  const hooks=registerHooks({resolve(id,context,next){
    return next(id==='three'?new URL('../vendor/three.module.js',import.meta.url).href:id,context)
  }})
  // Decode the skeleton and meshes in Node without a GPU or an image decoder.
  globalThis.self=globalThis
  globalThis.createImageBitmap=async()=>({})
  try{
    const T=await import('three')
    const {GLTFLoader}=await import('../vendor/loaders/GLTFLoader.js')
    const {actor}=await import('../src/characters/actor.js')
    const buffer=await readFile(new URL('../assets/openape/art/hero/ape.glb',import.meta.url))
    const {scene:ape}=await new GLTFLoader().parseAsync(buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.length),'')
    const scene=new T.Scene(),player=actor(scene,ape)
    const count=player.joints
    assert(count>70)
    const person=initial('human')
    player.wear(person)
    const mesh=name=>player.root.getObjectByName(name)
    assert.equal(player.joints,53)
    assert(mesh('skin').isSkinnedMesh)
    assert.equal(mesh('skin').skeleton,mesh('jacket').skeleton)
    const before=mesh('skin').geometry.attributes.position.array.slice()
    let disposed=false
    mesh('skin').geometry.addEventListener('dispose',()=>disposed=true)
    for(const feature of ['nose','chin','chinHeight','eyeTilt','browHeight','browAngle','noseTip','nostrils','lipCurve']){
      player.wear({...person,[feature]:100})
      assert(disposed)
      const edited=mesh('skin').geometry.attributes.position.array
      assert(before.some((n,i)=>n!==edited[i]),feature)
    }
    function fiberCount(beardDensity){
      player.wear({...person,beard:3,beardDensity})
      return mesh('Facial hair').geometry.attributes.position.count
    }
    assert(fiberCount(100)>fiberCount(0))
    for(let i=0;i<24;i++){
      player.motion(.02,i*.02,{speed:0})
      const blink=mesh('skin').morphTargetInfluences[0]
      assert(blink>=0&&blink<=1)
      assert.equal(blink,mesh('fineLashes').morphTargetInfluences[0])
    }
    player.root.position.set(3,1,4)
    player.root.rotation.y=1.2
    scene.updateMatrixWorld(true)
    for(const model of ['human','ape']){
      for(let i=0;i<20;i++){
        const look=initial(model)
        for(const [k,v] of Object.entries(options[model]))look[k]=v===100?100*(i%2):i%v.length
        assert(validLook(look))
        player.wear(look)
        for(const speed of [0,3,6])player.motion(.03,i+speed,{speed,footwork:{},airborne:speed===6})
        scene.updateMatrixWorld(true)
        assert.deepEqual(player.root.position.toArray(),[3,1,4])
        assert.equal(player.root.rotation.y,1.2)
        scene.traverse(node=>{
          assert(node.matrixWorld.elements.every(Number.isFinite))
          if(node.isMesh){
            const positions=node.geometry.attributes.position
            for(let j=0;j<positions.count;j++)assert(Number.isFinite(positions.getX(j)+positions.getY(j)+positions.getZ(j)),node.name)
          }
        })
      }
    }
    player.wear(initial())
    assert.equal(player.joints,count)
    player.dispose()
    assert.equal(scene.children.length,0)
    assert(ape.getObjectByName('BAYC_Hat_FishermansHat_GEO').visible)
  }finally{
    delete globalThis.self
    delete globalThis.createImageBitmap
    hooks.deregister()
  }
})
