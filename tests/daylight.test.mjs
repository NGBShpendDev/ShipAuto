import {registerHooks} from 'node:module'
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFile} from 'node:fs/promises'

registerHooks({resolve(id,ctx,next){
 return next(id==='three'?new URL('../vendor/three.module.js',import.meta.url).href:id,ctx)
}})
const T=await import('three')
const {sunPhase,illuminate,hangLanterns,lanterns}=await import('../src/daylight.js')
const {groundField}=await import('../src/surfaces.js')

test('dawn and dusk share an elevation and light the street before the sun sets',()=>{
 for(const offset of [0,12,60,180,400]){
  const a=sunPhase(345+offset),b=sunPhase(1230-offset)
  for(const key of ['elevation','gold','twilight'])assert(Math.abs(a[key]-b[key])<1e-6)
 }
 const scene=new T.Scene(),sun=new T.DirectionalLight(),hemi=new T.HemisphereLight()
 scene.fog=new T.FogExp2()
 const weather=Object.fromEntries(['night','rain','twilight','gold','practicals'].map(k=>[k,{value:0}]))
 function set(time,dark=0,rain=0){
  weather.night.value=dark;weather.rain.value=rain
  const lamps=illuminate(scene,sun,hemi,weather,sunPhase(time))
  return {lamps,key:sun.intensity,density:scene.fog.density}
 }
 const clear=set(780),wet=set(780,0,1),evening=set(1122),dusk=set(1216),night=set(1320,1)
 assert(clear.key>wet.key&&clear.density<wet.density)
 assert(evening.lamps>clear.lamps&&evening.lamps<dusk.lamps&&dusk.lamps<=night.lamps)
 assert(night.key>0&&night.key<clear.key)
 for(let t=0;t<1440;t+=2){
  const s=set(t,+(t<345||t>=1230),.6)
  assert(s.key>0&&s.lamps>=0&&s.lamps<=1)
 }
})

test('pavement light directions point toward their lamp and fade outside its radius',()=>{
 const map=groundField([{min:[-1,0,-1],max:[1,5,1]}],[[0,3,0,2,6]])
 const sample=(x,z)=>map.image.data.slice(((256+2*z)*512+256+2*x)*4,((256+2*z)*512+256+2*x)*4+4)
 assert(sample(-2,0)[0]>128&&sample(2,0)[0]<128)
 assert(sample(0,-2)[1]>128&&sample(0,2)[1]<128)
 assert(sample(0,0)[2]>sample(2,0)[2])
 assert.equal(sample(8,0)[2],0)
 assert(sample(0,0)[3]<sample(3,0)[3])
 map.dispose()
})

test('the exported Blender fixtures have the expected materials, scale and colour data',async()=>{
 const {GLTFLoader}=await import('../vendor/loaders/GLTFLoader.js')
 async function load(name){
  const b=await readFile(new URL('../assets/craft/'+name+'.glb',import.meta.url))
  return (await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'')).scene
 }
 const room=new T.Scene(),lamp=await load('lantern'),flowers=await load('terrace')
 const update=hangLanterns(room,lamp)
 assert.equal(room.children.length,3)
 assert(room.children.every(m=>m.count===lanterns.length))
 const glass=room.getObjectByName('Courtyard · Milk glass')
 update(0)
 const dim=glass.material.emissiveIntensity
 update(1)
 assert(glass.material.emissiveIntensity>dim)
 assert(Math.abs(new T.Box3().setFromObject(lamp).max.y-.537)<.001)
 assert(flowers.getObjectByProperty('isMesh',true).geometry.attributes.color.count>100)
})

test('window gardens stay on their facade and the flower batch follows the player',async()=>{
 const {opening,loggias}=await import('../src/streets/loggia.js')
 const {paneCoordinates}=await import('../src/streets/rooms.js')
 const root=new T.Group(),pane=new T.Mesh(new T.PlaneGeometry(2.6,2.47))
 root.name='Prishtina'
 root.position.z=45
 pane.position.set(12,5,11);pane.rotation.y=Math.PI/2;root.add(pane)
 root.updateWorldMatrix(true,true)
 let frame
 assert.equal(paneCoordinates(pane.geometry,(...args)=>frame=opening(pane,root,...args)),1)
 assert(Math.abs(frame.turn-Math.PI/2)<1e-5)
 assert(Math.abs(frame.base.z-11)<.001&&Math.abs(frame.base.y-3.765)<.001)
 const g=new T.BoxGeometry()
 const near=loggias(root,[{...frame,seed:.42}],g,g,{},false)
 const flowers=root.getObjectByName('Gallery · balcony flowers')
 near(new T.Vector3())
 assert.equal(flowers.count,2)
 const matrix=new T.Matrix4()
 flowers.getMatrixAt(0,matrix)
 assert(Math.abs(matrix.elements[12]-13.58)<.001)
 near(new T.Vector3(-100,0,0))
 assert.equal(flowers.count,0)
 near(new T.Vector3())
 assert.equal(flowers.count,2)
 const home=new T.Group()
 home.name='Gumnshita'
 loggias(home,[],g,g,{},true)
 assert.equal(home.getObjectByName('Gallery · ivy and geraniums').count,18)
})

test('hill faces share one normal where their corners meet',async()=>{
 const {roll}=await import('../districts/gjlian/geometry.js')
 const g=new T.BufferGeometry()
 // Two separate slopes meeting along x=0.
 g.setAttribute('position',new T.Float32BufferAttribute([-4,0,4,0,2,4,0,2,0, 0,2,4,4,0,4,0,2,0],3))
 g.computeVertexNormals()
 const n=g.attributes.normal
 assert(Math.abs(n.getX(1)-n.getX(3))>.5)
 roll(g)
 assert(Math.abs(n.getX(1)-n.getX(3))<1e-6&&Math.abs(n.getX(1))<1e-6)
 assert(n.getY(1)>.99&&n.getX(0)<-.1&&n.getX(4)>.1)
})
