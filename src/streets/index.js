import {loggias,opening} from './loggia.js'
import {meadowSurface,barkFinish} from '../surfaces.js'
import {gardens} from './gardens.js'
import {prepareSurfaces} from '../optics.js'
import {chimneys,lindens,squareTrees} from './wind.js'
import {footfalls} from './footfalls.js'
import {rainfall} from './weather.js'
import {parkFleet} from './parking.js'
import {paneCoordinates,windows,interiors} from './rooms.js'
import {lights,masonry} from './lighting.js'
import {streetMirror,pavement} from './pavement.js'

export function streets(scene,renderer,world,low){
 const mirror=streetMirror(renderer,scene,low)
 const cache=new WeakMap(),parking=parkFleet(world.cars)
 const {night:streetDark,rain:streetWet,practicals:lampLevel}=world.sky.material.uniforms
 const streetTime={value:0}
 const steps=footfalls(scene,{streetWet,streetTime})
 const rain=rainfall(scene,{streetWet,streetDark,streetTime},low)
 let atlas,active
 function prepare(root){
  const lamps=lights(root),surfaces=[],emitters=new Set()
  const uniforms={streetDark,streetTime,streetWet,lampLevel,streetPools:{value:lamps.texture},
   groundLight:{value:lamps.field},mineralMap:{value:world.scans.mineral}}
  const openings=[]
  let panes=0
  if(root.name==='Gumnshita')chimneys(root,uniforms,world.scans.dust)
  else{
   const city=root.name==='Prishtina'?root:root.getObjectByName('Gjlian center')
   root.updateWorldMatrix(true,true)
   const seen=new Set()
   function setup(o){
    const m=o.material
    if(!o.isMesh||!m?.isMeshStandardMaterial)return
    const name=m.name
    if(o.name==='Lindens · Timber'){barkFinish(m,world.scans);return}
    if(name==='Linden'){lindens(o,uniforms);return}
    if(['Windows','Curtains','glass'].includes(name)&&!o.isInstancedMesh){
     panes+=paneCoordinates(o.geometry,(...args)=>{
      const pane=opening(o,root,...args)
      if(pane)openings.push(pane)
     })||0
     if(!seen.has(m))windows(m,uniforms,atlas??=interiors())
    }else if(['Pavers','Asphalt','road','court'].includes(name)){
     surfaces.push(o)
     if(!seen.has(m))pavement(m,uniforms,mirror.uniforms,world.scans,['road','Asphalt'].includes(name))
    }else if(name==='Lamps')emitters.add(m)
    else if(['Concrete','Brick','brick','stucco','Timber','Enamel'].includes(name)&&!seen.has(m))masonry(m,uniforms,world.scans)
    else return
    seen.add(m)
   }
   city.traverse(setup)
   if(city!==root)squareTrees(city,world.woodland)
   if(city!==root)root.getObjectByName('Countryside')?.traverse(o=>{
    if(o.material?.name==='grass'&&!seen.has(o.material)){meadowSurface(o.material,world.scans,streetWet);seen.add(o.material)}
    if(o.material?.name==='road'||o.material?.name==='court')setup(o)
   })
   // Every mesh using the reflection sampler must sit out the reflection pass.
   root.traverse(o=>{
    if(['road','court','Pavers','Asphalt'].includes(o.material?.name)&&!surfaces.includes(o))surfaces.push(o)
   })
  }
  const balconies=loggias(root,openings,world.geraniums,world.flower,uniforms,low)
  const planting=root.name!=='Gumnshita'?gardens(root,world.flower,uniforms,low):null
  const cull=parking(root)
  prepareSurfaces(root)
  root.userData.streetPanes=panes
  return {root,lamps,surfaces,emitters,cull,planting,balconies}
 }
 function update(map,time,p){
  const root=map.root
  rain(map,p)
  steps.update(map,time)
  if(root!==active?.root){
   if(!cache.has(root))cache.set(root,prepare(root))
   active=cache.get(root)
  }
  streetTime.value=time
  active.balconies?.(p)
  active.planting?.(lampLevel.value)
  active.lamps.update(lampLevel.value,streetWet.value)
  for(const m of active.emitters)m.emissiveIntensity=.26+lampLevel.value*3.3+streetWet.value*.48
 }
 return {steps,update,reflect(cam){
  active?.cull?.(cam)
  if(active)return mirror.render(cam,active.root.name,active.surfaces,streetWet.value,world.culling,active.root)
 }}
}
