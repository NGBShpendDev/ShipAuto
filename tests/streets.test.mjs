import {registerHooks} from 'node:module'
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {collisions} from '../districts/prishtina/index.js'

registerHooks({resolve(id,context,next){
 return next(id==='three'?new URL('../vendor/three.module.js',import.meta.url).href:id,context)
}})
const T=await import('three')
const {paneCoordinates}=await import('../src/streets/rooms.js')
const {shelterGrid}=await import('../src/streets/weather.js')
const {headMotion}=await import('../src/streets/footfalls.js')
const {trimParked}=await import('../src/streets/parking.js')

test('interiors stay attached to their own window after triangle reordering',()=>{
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute([0,0,0, 2,0,0, 2,1.5,0, 0,1.5,0, 4,0,0, 6,0,0, 6,2,0, 4,2,0],3))
 g.setIndex([4,5,6,0,1,2,4,6,7,0,2,3])
 g.computeVertexNormals()
 assert.equal(paneCoordinates(g),2)
 const a=g.attributes.paneInfo
 assert.equal(a.getZ(0),a.getZ(2))
 assert.notEqual(a.getZ(0),a.getZ(4))
 assert.deepEqual([a.getX(0),a.getY(0),a.getX(2),a.getY(2)],[0,0,1,1])
})
test('rain stops on the bridge, village roof and booth but reaches the pavement',()=>{
 const data=new Float32Array(128*128)
 const at=(x,z)=>data[(z+32)*256+2*(x+32)]
 const bake=name=>shelterGrid(data,{x:-32,y:-32},{name,ground:()=>0,root:{userData:{collisions}}})
 bake('Prishtina')
 assert(at(0,-4)>7);assert(at(6,3)>2);assert.equal(at(0,20),0)
 bake('Gumnshita')
 assert(at(-4,-10)>6);assert(at(-14,0)>3);assert.equal(at(0,3),0)
})
test('contact response is frame-rate independent, settles and respects still mode',()=>{
 function pose(rate,seconds,amount=1){
  const head=headMotion(),c=new T.PerspectiveCamera()
  head.foot(4)
  for(let i=0;i<rate*seconds;i++)head.step(1/rate,false)
  head.apply(c,0,amount)
  return c.position
 }
 const a=pose(30,.1)
 assert(a.y<-.005&&a.y>-.04)
 assert(a.distanceTo(pose(120,.1))<1e-6)
 assert(pose(60,2).length()<1e-5)
 assert.equal(pose(60,.1,0).length(),0)
})
test('parked car replacement keeps the promenade furniture and road',()=>{
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute([0,1,0, .4,1,0, .5,1,1, 0,0,0, 1,0,0, 1,0,1, 5,1,1, 6,1,1, 5,1,0],3))
 g.setIndex([0,1,2,3,4,5,6,7,8])
 trimParked(g,[{x:0,z:0}])
 assert.deepEqual(Array.from(g.index.array),[3,4,5,6,7,8])
})
