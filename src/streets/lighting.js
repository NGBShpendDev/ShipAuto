import {lanterns} from '../daylight.js'
import {groundField} from '../surfaces.js'
import * as T from 'three'

// Lampposts use the exported collision centres. The warm spill texture is
// in metres, never attached to the screen or to the player's camera.
export function lights(root){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=768
 const c=canvas.getContext('2d')
 c.fillStyle='#000';c.fillRect(0,0,768,768);c.globalCompositeOperation='lighter'
 c.translate(384,384);c.scale(3,3)
 const lamps=[]
 function add(x,y,z,size,spread,colour='255,158,74'){
  lamps.push([x,y,z,size,spread])
  if(!spread)return
  const g=c.createRadialGradient(x,z,0,x,z,spread)
  for(const [at,a] of [[0,.87],[.29,.54],[.65,.145],[1,0]])g.addColorStop(at,'rgba('+colour+','+a+')')
  c.fillStyle=g;c.fillRect(x-spread,z-spread,spread*2,spread*2)
 }
 const capital=root.name==='Prishtina'
 if(root.name==='Gumnshita'){
  for(const p of lanterns)add(...p,2.15,4.2)
 }else{
  for(const {kind,min,max} of root.userData.collisions){
   if(['planter','tree planter'].includes(kind.toLowerCase()))add((min[0]+max[0])*.5,max[1],(min[2]+max[2])*.5,0,3.2,'232,133,48')
   if(kind.toLowerCase()!=='lamp')continue
   add((min[0]+max[0])*.5,capital?max[1]+.16:4.72,(min[2]+max[2])*.5,3.7,8.7)
  }
  if(capital){
   for(const [z,d] of [[10,.15],[15,-.17],[-21,.23]])for(let i=-12;i<12;i++){
    const x=i*.85
    add(x,6.52+x*x*.015,z+d*x,1.3,0)
   }
   for(const x of [-7,7])for(const z of [-27,-19,-11,7,15,23,31]){
    add(x,2.4,z,0,5.4,'255,178,90')
   }
   for(const x of [-6,-3,0,3,6])add(x,4.5,-3,0,6.2,'182,212,233')
   for(const x of [-38,-32])for(const z of [19,24,29])add(x,5,z,0,6.5,'192,218,255')
   for(const z of [10,15,-21])for(const x of [-4,0,4])add(x,6.7,z,0,5.2,'155,94,43')
  }else{
   for(const x of [-19,-35,-51])add(x,2.8,-21,0,7.5)
  }
 }
 const texture=new T.CanvasTexture(canvas)
 texture.flipY=false
 const sources=lamps.filter(p=>p[3])
 const geo=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry())
 geo.setAttribute('lampSite',new T.InstancedBufferAttribute(new Float32Array(sources.flatMap(p=>p.slice(0,4))),4))
 geo.instanceCount=sources.length
 const brightness={value:0}
 const shader=new T.ShaderMaterial({
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{brightness},
  vertexShader:`attribute vec4 lampSite;varying vec2 coord;varying float fall;
   void main(){
    vec4 eye=viewMatrix*vec4(lampSite.xyz,1.);
    fall=(1.-smoothstep(35.,92.,-eye.z))*smoothstep(.1,1.9,-eye.z);
    eye.xyz+=normalize(-eye.xyz)*min(.43,lampSite.w*.13);
    eye.xy+=position.xy*lampSite.w;
    gl_Position=projectionMatrix*eye;coord=position.xy*2.;
   }`,
  fragmentShader:`uniform float brightness;varying vec2 coord;varying float fall;
   void main(){
    float r=length(coord);
    float bloom=exp(-5.5*r)*.57+exp(-15.*r)*1.28+exp(-42.*r)*2.3;
    gl_FragColor=vec4(vec3(1.,.59,.25)*bloom*fall*brightness*(1.-smoothstep(.68,1.,r)),1.);
   }`
 })
 const halos=new T.Mesh(geo,shader)
 halos.name='Lantern glass · forward scattering';halos.frustumCulled=false
 root.add(halos)
 return {texture,field:root.userData.collisions?groundField(root.userData.collisions,lamps):null,update(dark,wet){
  brightness.value=.025+dark*(.7+.54*wet)
  halos.visible=brightness.value>.04
 }}
}

export function masonry(m,u,tex){
 const isWall=['Concrete','Brick','stucco','brick'].includes(m.name)
 m.customProgramCacheKey=()=>isWall?'streets-masonry-4':'streets-display-4'
 m.onBeforeCompile=s=>{
  Object.assign(s.uniforms,u,{mortar:{value:tex.lime},grimeMap:{value:tex.dust}})
  s.vertexShader='varying vec3 facePos,faceN;\n'+s.vertexShader.replace('#include <project_vertex>',`
   #include <project_vertex>
   faceN=normalize(mat3(modelMatrix)*normal);
   facePos=cameraPosition+(vec4(mvPosition.xyz,0.)*viewMatrix).xyz;
  `)
  s.fragmentShader='varying vec3 facePos,faceN;uniform float streetDark,streetWet,lampLevel; uniform sampler2D mineralMap,mortar,grimeMap,streetPools;\n'+s.fragmentShader
   .replace('#include <color_fragment>',`#include <color_fragment>
    float streetVertical=1.-abs(faceN.y);
    ${isWall?`
     vec2 wallUV=vec2(dot(facePos.xz,abs(faceN.zx)),facePos.y);
     vec4 chips=texture2D(mineralMap,wallUV*.56);
     float grain=texture2D(mortar,.39*wallUV).r;
     diffuseColor.rgb*=1.+(chips.b-.5)*.41+(chips.a-.5)*.15;
     float drip=texture2D(grimeMap,wallUV*vec2(.65,.056)).r;
     float stain=smoothstep(.08,.26,drip);
     float foot=1.-smoothstep(.13,.52+1.65*drip,facePos.y);
     float runOff=exp(-mod(2.98-facePos.y,3.02)*1.77)*stain;
     diffuseColor.rgb*=mix(vec3(1.),vec3(.78+.41*grain-.14*runOff-.07*stain)
        *(1.-vec3(.35,.32,.3)*foot)*(1.-streetWet*(.09+.14*stain)),streetVertical);
    ` : ''}`)
   .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
     ${isWall?'roughnessFactor=clamp(roughnessFactor-.12*chips.a-streetWet*.22*stain,.34,1.);':''}`)
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
     ${isWall?`vec3 chipSlope=vec3(faceN.z*(chips.r-.5),chips.g-.5,-faceN.x*(chips.r-.5));
     normal=normalize(normal+mat3(viewMatrix)*chipSlope*.24*streetVertical);`:''}`)
   .replace('#include <opaque_fragment>',`
    vec3 glow=texture2D(streetPools,(facePos.xz+128.)/256.).rgb;
    float level=1.-smoothstep(2.8,7.,facePos.y);
    outgoingLight+=glow*lampLevel*level*(.054+diffuseColor.rgb)*.91;
    #include <opaque_fragment>
   `)
 }
}
