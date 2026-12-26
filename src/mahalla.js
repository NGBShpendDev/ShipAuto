import * as T from 'three'
import {buildings,ground,PI} from './layout.js'

// Textures are repeated at metre scale in Blender. Use a second, much
// slower layer for runoff and lime staining that spans courses of stone.
export function masonry(mats,tex,lamps){
 for(const mat of [mats.stone,mats.stucco,mats.brick,mats.oak]){
  mat.customProgramCacheKey=()=>mat===mats.stucco?'lime':'stone'
  mat.onBeforeCompile=s=>{
   s.uniforms.patina={value:tex.dust}
   s.uniforms.mineralMap={value:tex.mineral}
   s.uniforms.lampLevel=lamps
   s.vertexShader='varying vec3 localWall;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    localWall=position;
    #ifdef USE_INSTANCING
     localWall.y=(instanceMatrix*vec4(position,1.)).y;
    #endif`)
   s.fragmentShader='varying vec3 localWall;uniform sampler2D patina,mineralMap;uniform float lampLevel;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec2 panel=vec2(localWall.x+localWall.z,localWall.y);
    float patches=texture2D(patina,panel*.31).x;
    float streaks=texture2D(patina,panel*vec2(1.25,.134)).r;
    float dampness=(1.-smoothstep(-.4,.27+patches*1.3,panel.y));
    float runoff=smoothstep(.19,.48,streaks)*(.29+.34*smoothstep(4.,6.,panel.y));
    ${mat===mats.stucco?`
     vec3 mineral=diffuseColor.rgb;
     float value=dot(mineral,vec3(.3,.6,.1));
     vec3 lime=vec3(.31+value*1.34);
     #if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)
      lime*=vColor.rgb;
     #endif
     float moss=smoothstep(.008,.32,dampness*.5+streaks*.41+patches*.48-.088);
     diffuseColor.rgb=mix(lime,mineral*1.18,moss*.72);
    `:''}
    diffuseColor.rgb*=mix(vec3(1.04),vec3(.54,.58,.44),min(.94,dampness+runoff));
    vec4 chips=texture2D(mineralMap,panel*vec2(.67,.54));
    diffuseColor.rgb*=(.93+.53*patches)*(1.+.38*(chips.b-.5));`)
    .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
     roughnessFactor=clamp(roughnessFactor+.26*(chips.a-.58),.28,1.);`)
    .replace('#include <opaque_fragment>',`
     vec3 pos=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
     vec3 delta=vec3(abs(pos.x+4.)-3.25,(pos.y-2.39)*1.28,pos.z+5.05);
     float fall=max(0.,1.-dot(delta,delta)*.115);
     float front=smoothstep(-6.3,-5.95,pos.z);
     outgoingLight+=vec3(1.,.489,.182)*diffuseColor.rgb*(1.95*lampLevel*fall*fall*front);
     #include <opaque_fragment>`)
  }
 }
}

// Pleated curtains sit behind a shallow reflective pane. Each window uses
// its own side of the house to orient the folds, including rotated copies.
export function glazing(lit,night){
 const m=new T.MeshStandardMaterial({color:0x405160,metalness:.34,roughness:.126,envMapIntensity:1.38})
 m.customProgramCacheKey=()=>lit?'lamplit':'lace'
 m.onBeforeCompile=s=>{
  s.uniforms.dusk=night
  s.vertexShader='varying vec3 pane;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   pane=position;`)
  s.fragmentShader='uniform float dusk;varying vec3 pane;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
   float u=pane.x+pane.z+.07*normalize(vViewPosition).x;
   float fold=.69+.19*cos(48.*u+sin(pane.y*2.))+.12*cos(82.*u+pane.y*2.);
   float lace=.73+.27*smoothstep(-.6,.38,cos(u*28.)+cos(pane.y*25.));
   float blind=.87+.13*cos(pane.y*35.);
   float drawn=smoothstep(.34,.38,abs(sin(u*2.2+.5)));
   float cloth=mix(.23*blind,fold*lace,drawn);
   diffuseColor.rgb*=.57+cloth;
   totalEmissiveRadiance+=${lit?'vec3(1.,.53,.21)*(.86+2.34*dusk)':'vec3(.086,.066,.041)*(1.-.85*dusk)'}*cloth;
  `)
 }
 return m
}
export function mahalla({lib,mats,tex,put,sign,box,iron,wind}){
 const material=(base,color,props={})=>{
  const m=base?base.clone():new T.MeshStandardMaterial()
  m.vertexColors=true
  m.color.setHex(color)
  return Object.assign(m,props)
 }
 const palette={
  cut:material(mats.stucco,0xffffff,{normalScale:new T.Vector2(1.38,1.38)}),
  brick:material(mats.brick,0xc88c6b),wood:material(mats.oak,0xb99878),
  heart:material(mats.oak,0xffdd93),bark:material(null,0x91877d,{map:tex.bark}),
  clay:material(mats.stucco,0xff905c,{side:T.DoubleSide,roughness:.78}),
  louvre:material(mats.oak,0xfbf7ec),paint:material(mats.oak,0xb1aba1),
  zinc:material(null,0x7e7a6c,{metalness:.68,roughness:.36}),
  stud:material(null,0x332e27,{metalness:.49,roughness:.48})
 }
 // Keep green staining at the foot of the masonry. Sunlit arches dry
 // faster, with fine mineral grain showing through the lime.
 palette.cut.onBeforeCompile=s=>{
  s.vertexShader='varying float courseY;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n courseY=position.y;')
  s.fragmentShader='varying float courseY;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
   float mineral=dot(diffuseColor.rgb,vec3(.24,.66,.10));
   vec3 dry=vec3(1.,.851,.685)*(.18+1.14*mineral);
   diffuseColor.rgb=mix(diffuseColor.rgb,dry,.36+.59*smoothstep(0.,1.2,courseY));`)
 }
 function place(name,x,z,a=0,color=0xffffff){
  lib.getObjectByName(name).traverse(o=>{
   if(!o.isMesh)return
   const key=o.material.name.slice('Mahalla_'.length)
   put(o.geometry,palette[key],x,ground(x,z),z,1,1,1,0,a,0,['louvre','paint'].includes(key)?new T.Color(color):null)
  })
 }
 for(const [i,[name,x,z,r]] of buildings.entries()){
  const a=r*PI/2
  place('Eaves'+name,x,z,a)
  if(name==='Kulla')place('Oda',x,z,a)
  if(name==='Shtepia'&&i!==5)place('Shutters',x,z,a,[0xbddace,0xffc999,0xabc5e7,0xe3a879][i%4])
 }
 peppers(put,box,wind)
 place('Porta',5.4,0)
 place('Dru',-7.14,8.32,PI)
 place('Dru',23,16.48,PI)
 place('Dru',-16.2,21.6,-PI/2)
 box(iron,5.805,1.57,3.985,.053,.314,.316)
 sign(5.837,1.57,3.985,.29,.286,['7'],PI/2,'#183866')
 sign(5.68,.83,5.6,2.45,.408,['RRUGA E KULLËS'],PI/2,'#1a3653')
 sign(-5.58,1.61,-5.84,.337,.288,['7'],0,'#153057')
}

// A late-summer harvest hanging under the dry side of the balcony.
function peppers(put,box,wind){
 const profile=[[0,-.101],[.009,-.084],[.025,-.028],[.037,.017],[.035,.04],[.019,.054],[0,.051]]
 const pepper=new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),14)
 const pos=pepper.attributes.position
 for(let i=0;i<pos.count;i++){
  const y=pos.getY(i)
  const angle=Math.atan2(pos.getX(i),pos.getZ(i))
  const fold=1+.074*Math.cos(angle*4+y*14)+.042*Math.sin(angle*7)
  pos.setXYZ(i,pos.getX(i)*fold+.027*(.05-y)**2/.023,y,pos.getZ(i)*fold)
 }
 pepper.computeVertexNormals()
 const fruit=new T.MeshStandardMaterial({roughness:.39})
 const cord=new T.MeshStandardMaterial({color:0x695237})
 const lines=[[-6.08,28],[-5.88,21],[-1.89,26],[-1.68,32],[-1.47,21]]
 fruit.suspension=cord.suspension=wind?.line(lines.map(([x,n])=>[x,2.91,-4.386,.019*n,.136]))
 for(const [x,n] of lines){
  box(cord,x,2.91-.018*n,-4.386,.009,n*.036,.009)
  for(let i=0;i<n;i++){
   const phase=i*2.4+x
   const h=2.796-i*.032
   const tone=new T.Color().setHSL(.008+.028*Math.cos(phase*.36),.84,.32+.098*Math.cos(phase),T.SRGBColorSpace)
   put(pepper,fruit,x+.058*Math.sin(phase),h,-4.386+.061*Math.cos(phase),1,1+.2*Math.sin(i),1,-.55*Math.cos(phase),phase,.32*Math.sin(phase),tone)
  }
 }
}
