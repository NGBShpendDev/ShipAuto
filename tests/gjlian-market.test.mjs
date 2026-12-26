import {test} from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'

// Mirror the root page's import map. Run with the actual game rigs and motion
// tracks so a passing snapshot test cannot mask an incompatible game change.
const engine=new URL('../vendor/three.module.js',import.meta.url).href
registerHooks({resolve(id,context,next){
  return next(id==='three'||id.endsWith('/vendor/three.module.min.js')?engine:id,context)
}})
const T=await import('three')
const {crowd}=await import('../districts/gjlian/market/crowd.js')
const {human}=await import('../src/characters/human.js')
const {initial}=await import('../src/characters/catalog.js')
const shapes=await import('../src/characters/shapes.js')

test('Gjlian native cast handles one pepper, responds to the player and clears the mission approach',async()=>{
  const actors=await crowd(undefined,{human,initial,shapes})
  const cast=actors.group.children
  for(const name of ['Rrahman','Hana','Ilir','Dren','Nora','Arben'])
    assert.equal(cast.filter(o=>o.name===name).length,1,name)
  const fruit=actors.group.getObjectByName('Pepper for inspection')
  const player=new T.Vector3(-18.9,.14,-24.6)
  const point=new T.Vector3()
  assert.equal(actors.blocked(-19.5,-26.425,.31),true)
  const face=cast[0].getObjectByName('skin'),eyes=cast[7].getObjectByName('eye')
  const weight=(mesh,key)=>mesh.morphTargetInfluences[mesh.morphTargetDictionary[key]]
  let speech=0,read=0,purse=0
  for(let frame=1;frame<=420;frame++){
    if(frame===2)actors.respond()
    actors.update(1/30,player)
    assert(!actors.blocked(-19.6,-24,.31))
    if(frame<=33){
      speech=Math.max(speech,weight(face,'Speech'))
      purse=Math.max(purse,weight(face,'Round vowels'))
    }
    if(frame>210&&frame<262)read=Math.max(read,Math.abs(weight(eyes,'Glance')),Math.abs(weight(eyes,'Read')))
    if(![171,306].includes(frame))continue
    for(const i of [0,7]){
      const joint=name=>fruit.worldToLocal(cast[i].getObjectByName(name+'_r').getWorldPosition(point)).clone()
      const thumb=joint('thumb_03'),finger=joint('middle_03')
      assert(thumb.length()<.108&&finger.length()<.093,'hand separated from sample')
      assert(thumb.x*finger.x+thumb.z*finger.z<0,'thumb must oppose fingertips')
      assert((i===0?1:-1)*finger.y>.021,'grips must occupy separate ends')
    }
  }
  assert(speech>.6&&purse>.4&&read>.1)
  actors.update(.05,new T.Vector3(200,0,142))
  assert(!actors.group.visible)
  actors.update(.05,player)
  assert(actors.group.visible)
})
