import {GLTFLoader} from '../../vendor/loaders/GLTFLoader.js'
import {dyes} from './catalog.js'
import {joint,box,finish} from './shapes.js'

let source
// Mount after batching so UVs, PBR maps and normals stay intact. Each wearer
// disposes their own geometry and material, sharing the decoded maps.
export function expedition(chest,a,depth){
  if(a.pack!==5||typeof document==='undefined')return
  const mount=joint(chest,0,-.226,-depth-.084)
  mount.rotation.y=Math.PI
  mount.scale.set(.58,.52,.57)
  source??=new GLTFLoader().loadAsync(new URL('../../assets/wardrobe/expedition.glb',import.meta.url).href)
  source.then(({scene})=>{
    const copy=scene.clone()
    copy.name='Expedition 38'
    copy.traverse(m=>{
      if(!m.isMesh)return
      m.geometry=m.geometry.clone()
      m.material=m.material.clone()
      if(a.packColor)m.material.color.set(dyes[a.packColor])
      m.castShadow=m.receiveShadow=true
    })
    mount.add(copy)
  }).catch(()=>{
    source=null
    box(mount,'#d35822',0,0,0,.46,.8,.34)
    box(mount,'#27292e',0,-.19,.18,.39,.26,.08)
    finish(mount)
  })
}
