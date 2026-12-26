// The campaign supplies its native human rigs. The standalone build uses local snapshots.
import {createDistrict as original} from '../index.js'
import {GLTFLoader} from '../vendor/loaders/GLTFLoader.js'
import {MeshoptDecoder} from '../vendor/meshopt_decoder.mjs'
import {buildEast,boards,roads,plan,river,landmarks} from '../east.js'
import {roads as base,roadWidth as width} from '../roads.js'
export {entries,farmTracks} from '../index.js'
export {terrain} from '../east.js'
export {roads,plan,river,landmarks}
export const roadWidth=(i,x,z)=>i<base.length?width(i,x,z):roads[i].width

function inside(x,z){return x>-60 && x<-5 && z>-48 && z<-6}
function discardOldQuarter(T,city){
  for(const obj of city.children){
    if(['Old quarter','Café terraces and market'].includes(obj.name))obj.visible=false
    if(!/^(Square trees|Café |Pedestrians)/.test(obj.name))continue
    for(const mesh of obj.children){
      if(!mesh.isInstancedMesh)continue
      const matrix=new T.Matrix4()
      let n=0
      for(let i=0;i<mesh.count;i++){
        mesh.getMatrixAt(i,matrix)
        if(!inside(matrix.elements[12],matrix.elements[14]))mesh.setMatrixAt(n++,matrix)
      }
      mesh.count=n
      mesh.instanceMatrix.needsUpdate=true
      mesh.computeBoundingSphere()
    }
  }
}
export function marketBounds(base,local){
  return base.filter(({kind,min,max})=>kind==='Lamp'||!inside((min[0]+max[0])/2,(min[2]+max[2])/2)).concat(local)
}
function clean(market,shared){
  const resources=new Set()
  market.traverse(obj=>{
    if(!obj.isMesh)return
    if(obj.skeleton)resources.add(obj.skeleton)
    if(obj.customDepthMaterial)resources.add(obj.customDepthMaterial)
    resources.add(obj.geometry)
    resources.add(obj.material)
    for(const v of Object.values(obj.material))if(v?.isTexture&&(v.userData.market||!shared||!obj.isSkinnedMesh))resources.add(v)
  })
  for(const obj of resources){obj.dispose();obj.image?.close?.()}
  market.removeFromParent()
}
// Keep the colour and shadow passes in phase. The leaflet tips bend more
// than the petioles, while the wind front travels across the entire square.
function breeze(material,time){
  material.customProgramCacheKey=()=> 'gjlian-foliage-v1'
  material.onBeforeCompile=shader=>{
    shader.uniforms.gjlianTime=time
    shader.vertexShader='uniform float gjlianTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 p=(modelMatrix*vec4(position,1.0)).xyz;
      float wave=sin(p.x*.84+p.z*.63+gjlianTime*1.43);
      float flutter=sin(dot(p,vec3(5.,2.,3.))-gjlianTime*3.32);
      float lift=smoothstep(.22,3.25,p.y);
      transformed.x+=lift*.049*wave+(1.0-uv.y)*.021*flutter;
      transformed.y+=(1.0-uv.y)*.012*flutter;
      transformed.z+=lift*.018*wave;
    `)
  }
}
export function createDistrict(THREE,library){
  const time={value:0}
  const root=original(THREE,buildEast)
  Object.assign(root.userData,{roads,plan,landmarks})
  boards(THREE,root)
  const close=root.dispose,baseReady=root.ready
  let market,actors,disposed=false
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const bounds=fetch(new URL('bounds.json',import.meta.url)).then(r=>{
    if(!r.ok)throw new Error('Market bounds unavailable')
    return r.json()
  })
  const model=loader.loadAsync(new URL('market.glb',import.meta.url).href)
  root.ready=Promise.allSettled([baseReady,model,bounds,import('./crowd.js').then(m=>m.crowd(undefined,library))]).then(results=>{
    market=results[1].value?.scene
    actors=results[3].value
    const failure=results.find(o=>o.status==='rejected')
    if(disposed||failure){
      if(market)clean(market)
      if(actors)clean(actors.group,library)
      market=actors=null
      if(failure)throw failure.reason
      return root
    }
    discardOldQuarter(THREE,root.getObjectByName('Gjlian center'))
    root.userData.collisions=marketBounds(root.userData.collisions,results[2].value)
    market.name='Gjlian market'
    let depth
    market.traverse(obj=>{
      if(!obj.isMesh)return
      const m=obj.material
      if(m.map)m.map.anisotropy=8
      if(m.name==='glass'){m.depthWrite=false;m.opacity=.31}
      if(m.name==='bulbs'){m.emissive.set(0xffc483);m.emissiveIntensity=1.3}
      if(m.name==='patina'){m.depthWrite=false;m.polygonOffset=true;m.polygonOffsetFactor=-1;m.polygonOffsetUnits=-1}
      if(m.name==='leaves'){
        m.alphaToCoverage=true
        m.map.anisotropy=2
        breeze(m,time)
        if(!depth){
          depth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:m.map,alphaTest:m.alphaTest,side:THREE.DoubleSide})
          breeze(depth,time)
        }
        obj.customDepthMaterial=depth
      }
      obj.castShadow=!['glass','bulbs','water','patina'].includes(m.name)
      obj.receiveShadow=true
    })
    market.add(actors.group)
    root.add(market)
    return root
  })
  root.respond=()=>actors?.respond()
  root.pedestrianBlocked=(x,z,r)=>actors?.blocked(x,z,r)??false
  root.update=(dt,focus)=>{
    if(disposed||!actors||!Number.isFinite(dt)||dt<=0)return
    time.value+=dt
    actors.update(dt,focus)
  }
  root.dispose=()=>{
    if(disposed)return
    disposed=true
    if(market)clean(market,library)
    market=actors=null
    close()
  }
  return root
}
