import * as T from 'three'
import {soilHeight} from '../../districts/gjlian/east.js'

// Latitude rings of arching boughs. Sample the broad centre sprig of
// the existing needle atlas, away from the bark strip at the left.
function crown(low){
 const xyz=[],uv=[],color=[],index=[]
 const tiers=low?9:13
 for(let layer=0;layer<tiers;layer++){
  const f=layer/tiers,branches=low?7:10
  for(let j=0;j<branches;j++){
   const a=j*6.283185/branches+layer*2.4,c=Math.cos(a),s=Math.sin(a)
   const y=.155+.803*f+.022*Math.sin(9*a)
   const radius=(.243-.208*f)*(.91+.17*Math.cos(7*a+layer))
   const rise=.066*f+.029*Math.sin(5*a)-.058
   const k=xyz.length/3
   for(let q=0;q<3;q++){
    const d=q*.5,r=d*radius
    for(const sign of [-1,1]){
     const lateral=sign*(.079-.047*f)*(q===1?1.17:1)
     const h=y+rise*d+.062*d*d+sign*.029*Math.cos(2*a)
     xyz.push(r*c-lateral*s,h,r*s+lateral*c)
     uv.push(.579+sign*.135,.149+.423*d)
     const lum=.23+.38*f+.53*d
     color.push(lum*.88,lum,lum*.89)
    }
   }
   index.push(k,k+2,k+1,k+1,k+2,k+3,k+2,k+4,k+3,k+3,k+4,k+5)
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 g.setAttribute('color',new T.Float32BufferAttribute(color,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(index);g.computeVertexNormals()
 return g
}

export function conifers(parent,sites,tex,low,u){
 // On the playable hillside only replace existing narrow trees, keeping
 // their trunk colliders. Continue the stand beyond the playable rim.
 const firs=sites.filter(s=>s.fir)
 let seed=32317
 const rand=()=>((seed=Math.imul(seed,16807)>>>0)/4294967296)
 for(let i=0;i<(low?32:52);i++){
  const x=271+rand()*430,z=rand()*400-200
  for(let j=0;j<10;j++){
   const edge=i%3,offset=rand()*44-22,depth=rand()*32+2
   const a=edge===2?700+depth:Math.max(261,Math.min(700,x+offset))
   const b=edge===2?Math.max(-199,Math.min(199,z+offset)):(edge?-1:1)*(200+depth)
   if(Math.abs(a-526)<15)continue
   const foot=soilHeight(Math.min(700,a),Math.min(200,Math.max(-200,b)))
   firs.push({x:a,z:b,y:foot-1.2-depth*.17,h:7+rand()*14,tone:rand(),turn:rand()*6.28})
  }
 }
 const needles=new T.MeshLambertMaterial({map:tex.fir,alphaTest:.38,vertexColors:true,side:T.DoubleSide})
 const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map:tex.fir,alphaTest:.38,side:T.DoubleSide})
 const sway=s=>{
  s.uniforms.seconds=u.streetTime
  s.vertexShader='uniform float seconds;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   float phase=dot(instanceMatrix[3].xz,vec2(.15,.23))+seconds*1.55;
   transformed.x+=sin(phase)*position.y*position.y*.007;
   transformed.y+=sin(phase*2.+position.x*23.)*length(position.xz)*.027;
  `)
 }
 depth.onBeforeCompile=sway
 needles.onBeforeCompile=s=>{
  sway(s)
  s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
   normal=normalize(normal*.47+mat3(viewMatrix)*vec3(.0,.71,.0));`)
 }
 const bark=new T.MeshStandardMaterial({map:tex.bark,color:0x928274,roughness:.92})
 const trunk=new T.CylinderGeometry(.003,.026,.91,8).translate(0,.45,0)
 const trunks=new T.InstancedMesh(trunk,bark,firs.length)
 const sprays=new T.InstancedMesh(crown(low),needles,firs.length)
 trunks.name='Fir stand · trunks';sprays.name='Fir stand · boughs'
 sprays.customDepthMaterial=depth
 const v=new T.Object3D(),color=new T.Color()
 for(const batch of [trunks,sprays]){
  batch.castShadow=batch.receiveShadow=true
  batch.frustumCulled=false
  parent.add(batch)
 }
 return p=>{
  let i=0
  for(const {x,y,z,turn,h,tone} of firs){
   if(Math.hypot(x-p.x,z-p.z)>(low?214:305))continue
   v.position.set(x,y,z);v.scale.set(h*(.78+.36*tone),h,h);v.rotation.y=turn;v.updateMatrix()
   trunks.setMatrixAt(i,v.matrix);sprays.setMatrixAt(i,v.matrix)
   sprays.setColorAt(i++,color.setRGB(.86+tone*.29,1.02+tone*.21,.93+tone*.17))
  }
  trunks.count=sprays.count=i
  trunks.instanceMatrix.needsUpdate=sprays.instanceMatrix.needsUpdate=true
  if(sprays.instanceColor)sprays.instanceColor.needsUpdate=true
 }
}
