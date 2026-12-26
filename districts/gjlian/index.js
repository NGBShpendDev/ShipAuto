import {workshop} from './geometry.js'
import {life} from './life.js'
import {streetscape,roads,entries,plan} from './roads.js'
import {town} from './town.js'
import {valleyScene,farmTracks} from './valley.js'
export {roads,entries,plan}
export {roadWidth} from './roads.js'
export {terrain,farmTracks} from './valley.js'

/** Synchronous geometry in metres. Await .ready for external material maps. */
export function createDistrict(THREE,extend){
  const root=new THREE.Group()
  root.name='Gjlian'
  root.userData={plan,entries,roads,farmTracks,collisions:[]}
  const city=new THREE.Group(),valley=new THREE.Group()
  city.name='Gjlian center'
  valley.name='Countryside'
  root.add(city,valley)
  const g=workshop(THREE,root),actors=life(g,city,valley)
  valleyScene(g,valley,actors)
  streetscape(g,valley)
  town(g,city,actors)
  extend?.(g,valley,actors)
  root.ready=g.complete()
  let disposed=false
  root.dispose=()=>{
    if(disposed)return
    disposed=true
    const materials=new Set()
    root.traverse(obj=>{
      if(!obj.isMesh)return
      obj.geometry.dispose()
      if(obj.isInstancedMesh)obj.dispose()
      materials.add(obj.material)
    })
    function release(){
      for(const m of materials){
        m.map?.dispose()
        m.normalMap?.dispose()
        m.dispose()
      }
    }
    root.ready.then(release,release)
    root.clear()
  }
  return root
}
