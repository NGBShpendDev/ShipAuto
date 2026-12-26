import {fitCar} from './cockpit.js'
import * as T from 'three'
import {GLTFLoader} from '../vendor/loaders/GLTFLoader.js'
import {residents} from './characters/residents.js'
import {contact} from './detail.js'
import {fleet,placeCar} from './fleet.js'

const loader=new GLTFLoader()
async function model(id,folder='collection'){
 const {scene,animations}=await loader.loadAsync('assets/'+folder+'/'+id+'.glb')
 scene.name=id
 scene.traverse(o=>{
  if(!o.isMesh)return
  o.receiveShadow=o.castShadow=true
  if(o.material.map)o.material.map.anisotropy=4
 })
 return {root:scene,animations}
}

// Positions are sampled at the rear plate recess of each body, in metres.
const plates={
 silber:[2.728,.56,'01  600  SL'],veloce:[2.426,.56,'02  012  VE'],moor:[2.394,.901,'01  808  MS'],
 diesel:[1.884,.696,'01  428  KS'],adriatic:[2.164,.585,'01  067  GT'],
 prestige:[2.591,.56,'01  500  IL'],velour:[2.394,.921,'02  440  BJ'],
 metro:[1.748,.514,'03  110  MR'],regent:[2.211,.726,'01  280  RG']
}
export function registration(root,id,number=plates[id][2]){
 const [z,y]=plates[id]
 const canvas=document.createElement('canvas')
 canvas.width=512;canvas.height=116
 const ctx=canvas.getContext('2d')
 ctx.fillStyle='#15191b';ctx.fillRect(0,0,512,116)
 ctx.fillStyle='#e7e9dd';ctx.fillRect(8,8,496,100)
 ctx.fillStyle='#184987';ctx.fillRect(9,9,60,98)
 ctx.fillStyle='#fff';ctx.font='bold 22px Arial';ctx.fillText('RKS',15,66)
 ctx.fillStyle='#13191b';ctx.font='bold 84px Arial';ctx.textAlign='center'
 ctx.fillText(number,284,88,395)
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const plate=new T.Mesh(new T.PlaneGeometry(.515,.117),new T.MeshStandardMaterial({map,roughness:.48}))
 plate.position.set(0,y,z)
 plate.userData.registration=number
 plate.receiveShadow=true
 root.add(plate)
}

// Share geometry and paint, keep moving parts and lamps per car.
const originals=new Map()
async function vehicle(spec){
 const {root}=await model(spec.id)
 originals.set(spec.id,root.clone())
 return prepare(root,spec)
}
export function personalCar(spec){
 const root=originals.get(spec.id).clone()
 root.traverse(o=>{if(o.material?.name==='Optics')o.material=o.material.clone()})
 return prepare(root,spec)
}
function prepare(root,spec){
 root.spec=spec
 const wheels=[]
 let tire
 root.traverse(o=>{
  if(!o.isMesh)return
  if(o.name.startsWith('Wheel_')){
   if(!tire){tire=o.material.clone();tire.clearcoat=0}
   o.material=tire
   o.rotation.order='YXZ'
   wheels.push(o)
  }
  o.material.envMapIntensity=1.15
 })
 fitCar(root,spec.name)
 registration(root,spec.id)
 contact(root,spec.width*1.73,spec.length*1.49,.94)
 for(const wheel of wheels){
  const shadow=contact(root,.81,1.03,.84)
  shadow.position.x=wheel.position.x;shadow.position.z=wheel.position.z
 }
 placeCar(root,spec)
 root.wheels=wheels
 return root
}

export function roll(car,travel,steer=0){
 for(const wheel of car.wheels){
  wheel.rotation.x-=travel/wheel.userData.radius
  if(wheel.position.z<0)wheel.rotation.y=steer*.36
 }
}

export async function collection(scene){
 const [cars,fadil,hava,walnut,sidearm,razz,sage]=await Promise.all([
  Promise.all(fleet.map(vehicle)),...['fadil','hava','walnut','sidearm'].map(id=>model(id)),
  model('razz','openape'),model('sage','openape')
 ])
 scene.add(...cars)
 const people=residents(scene,{Fadil:fadil,Hava:hava,Razz:razz,Sage:sage},cars)
 for(const y of [1.66,2.12]){
  const prop=walnut.root.clone()
  prop.position.set(24,y,-14.72);scene.add(prop)
 }
 for(const x of [23.56,24,24.44]){
  const prop=sidearm.root.clone()
  prop.position.set(x,1.34,-14.72);scene.add(prop)
 }
 const weapons=[sidearm.root.clone(),walnut.root.clone()]
 // One close-up on the counter.
 sidearm.root.rotation.x=-Math.PI/2
 sidearm.root.rotation.y=.39
 sidearm.root.position.set(25.27,1.16,-12.77)
 scene.add(sidearm.root)
 return {cars,people,weapons}
}

// Bake one local reflection probe for the parked fleet. Hide the cars themselves
// so the highlights show the village skyline instead of a second copy of a car.
export function reflectVillage(renderer,scene,cars){
 const target=new T.WebGLCubeRenderTarget(256,{type:T.HalfFloatType})
 const camera=new T.CubeCamera(.25,750,target)
 camera.position.set(.5,1.25,.6)
 const pmrem=new T.PMREMGenerator(renderer)
 for(const car of cars)car.visible=false
 const shadows=renderer.shadowMap.autoUpdate
 try{
  renderer.shadowMap.autoUpdate=false
  camera.update(renderer,scene)
  const env=pmrem.fromCubemap(target.texture)
  for(const car of cars)car.traverse(o=>{
   if(!o.material?.isMeshStandardMaterial)return
   o.material.envMap=env.texture
   o.material.envMapIntensity=.85
  })
 }finally{
  renderer.shadowMap.autoUpdate=shadows
  for(const car of cars)car.visible=true
  target.dispose()
  pmrem.dispose()
 }
}
