import {pavingDetail,pavingNormal} from './surfaces.js'
import {asphalt} from './verge.js'
// Preserve each GLB's baked panel seams and decals. Use the base colour to
// distinguish paint from rubber and chrome within the shared body atlas.
export function finishFleet(cars,tex,wet,night){
 const mirrors=new Map()
 for(const car of cars){
  // The player’s visual preference applies to this model on this client.
  const paintTint=car.paintTint={value:new Float32Array([0,0,0,0])}
  const satin=car.satin={value:0}
  const seen=new Set()
  const enamel=['prestige','velour','adriatic','moor','veloce','silber','flaka','deti','rrufe','bora','shqipe'].includes(car.name)
  car.traverse(part=>{
   const m=part.material
   if(!m?.isMeshStandardMaterial||seen.has(m))return
   seen.add(m)
   if(m.envMap)mirrors.set(m,m.name==='Laminated'?1.65:1.05)
   if(m.name==='Laminated'){
    m.color.setHex(0x3f5660);m.metalness=.39;m.roughness=.066
    m.opacity=.51
   }
   if(!m.name.includes('finish'))return
   const tires=part.name.startsWith('Wheel_')
   m.clearcoat=tires?0:enamel?.93:.74
   m.clearcoatRoughness=enamel?.088:.146
   m.customProgramCacheKey=()=>tires?'treads':'paint'
   m.onBeforeCompile=s=>{
    s.uniforms.paintTint=paintTint;s.uniforms.satin=satin
    s.uniforms.wet=wet;s.uniforms.grime={value:tex.dust}
    s.vertexShader='varying vec3 bodyPoint;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nbodyPoint=position;')
    s.fragmentShader='uniform vec4 paintTint; uniform float satin, wet; uniform sampler2D grime; varying vec3 bodyPoint;\n'+s.fragmentShader
     .replace('#include <color_fragment>',`#include <color_fragment>
      vec3 c=diffuseColor.rgb;
      float bright=max(c.r,max(c.g,c.b));
      float saturation=bright-min(c.r,min(c.g,c.b));
      float paint=clamp(smoothstep(.012,.088,saturation)+.44*smoothstep(.036,.4,bright),0.,1.);
      vec2 sheet=vec2(bodyPoint.z+.74*bodyPoint.x,bodyPoint.y+.11*bodyPoint.x);
      float fine=texture2D(grime,sheet*1.29).r;
      float grit=smoothstep(.018,.24,fine)*pow(1.-smoothstep(.07,.64,bodyPoint.y),1.45);
      ${tires?`
       diffuseColor.rgb=mix(c*vec3(.77,.81,.86),vec3(.079,.066,.054),.13*fine);
      `:`
       // Tint the enamel while retaining the atlas shading, black trim and glass.
       float panel=max(paint,smoothstep(.18,.62,bright));
       diffuseColor.rgb=mix(c,paintTint.rgb*(.52+.65*bright),paintTint.a*panel);
       diffuseColor.rgb*=mix(vec3(.83),vec3(.46,.59,.63),paint);
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.145,.106,.073),grit*.34*(1.-wet*.87));
      `}
     `)
     .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      roughnessFactor=${tires?'mix(.86,.32,smoothstep(.04,.36,bright))':'mix(clamp(roughnessFactor,.25,.74),.254,paint)+grit*.25'};
      ${tires?'':'roughnessFactor=mix(roughnessFactor,.61,satin*panel);'}
      roughnessFactor*=1.-.41*wet;
     `)
     .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
      metalnessFactor=${tires?'smoothstep(.035,.27,bright)*.84':'mix(metalnessFactor,.34,paint)*(1.-grit*.61)'};
     `)
     .replace('#include <lights_physical_fragment>',`#include <lights_physical_fragment>
      #ifdef USE_CLEARCOAT
       material.clearcoat*=mix(.28,1.,paint)*(1.-grit*.57)*(1.-.89*satin);
       material.clearcoatRoughness+=.028*fine+.13*grit;
      #endif
     `)
   }
  })
 }
 return ()=>{for(const [m,i] of mirrors)m.envMapIntensity=i*(1-.78*night.value)*(1-.29*wet.value)}
}

export function rainFilm(mat,noise,wet,clock,pool,road,mineral,lamps){
 mat.customProgramCacheKey=()=>road?'asphalt':'cobbles'
 mat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,pool,{lampLevel:lamps,mineralMap:{value:mineral}})
  s.uniforms.saturation=wet;s.uniforms.noiseTex={value:noise};s.uniforms.clock=clock
  s.vertexShader='varying vec3 wetPoint;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nwetPoint=position;')
  if(road){
   s.vertexShader='varying vec2 lane;\n'+s.vertexShader.replace('wetPoint=position;','wetPoint=position;lane=uv;')
   s.fragmentShader='varying vec2 lane;\n'+s.fragmentShader.replace('#include <map_fragment>',asphalt)
  }
  s.fragmentShader='uniform sampler2D noiseTex,poolImage,mineralMap; uniform mat4 poolVP; uniform float poolStrength; uniform float clock, saturation,lampLevel; varying vec3 wetPoint;\n'+s.fragmentShader
   .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    vec2 p=wetPoint.xz;
    ${pavingDetail(road,false)}
    float puddle=0.;
    ${road?'roughnessFactor=clamp(.86-tire*.16+edge*.108-repair*.16,.39,.99);':''}
    roughnessFactor=clamp(roughnessFactor-.32*polish-${road?"0.":".09"},.34,1.);
    if(saturation>.005){
     float noiseLevel=texture2D(noiseTex,wetPoint.xz*.071).r+.27*texture2D(noiseTex,wetPoint.xz*.286).g;
     puddle=saturation*smoothstep(.10,.205,noiseLevel);
     roughnessFactor=mix(roughnessFactor*(1.-.43*saturation),.085,puddle);
     diffuseColor.rgb*=1.-.23*saturation-.36*puddle;
    }
   `)
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    ${pavingNormal(road)}
    if(puddle>.01){
     vec2 cell=wetPoint.xz*2.8;
     float seed=fract(sin(dot(floor(cell),vec2(91.19,17.35)))*12936.);
     vec2 uv=fract(cell)-.5;
     float r=length(uv),age=fract(clock*1.69+seed);
     float wave=sin(69.*(r-age*.53))*exp(-95.*pow(abs(r-age*.53),2.))*(1.-smoothstep(.24,.48,r))*(1.-age);
     vec3 water=normalize(mat3(viewMatrix)*vec3(uv.x*wave*.23,1.,uv.y*wave*.23));
     normal=normalize(mix(normal,water,puddle*.91));
    }
   `).replace('#include <opaque_fragment>',`
    ${road?'':`
    vec2 porch=vec2(abs(wetPoint.x+4.)-3.26,wetPoint.z+4.78);
    float spill=pow(max(0.,1.-dot(porch,porch)*.067),3.);
    vec3 source=mat3(viewMatrix)*vec3(-sign(wetPoint.x+4.)*porch.x,2.49,-porch.y);
    float glint=pow(max(0.,dot(normal,normalize(normalize(source)+normalize(vViewPosition)))),56.);
    outgoingLight+=vec3(1.,.54,.22)*lampLevel*(spill*diffuseColor.rgb*.93+glint*(.24+polish)*sqrt(spill));
    `}
    float cover=puddle*poolStrength*(1.-smoothstep(22.,29.,abs(wetPoint.z)));
    if(cover>.005){
     vec4 projected=poolVP*vec4(wetPoint,1.);
     vec2 uv=projected.xy/projected.w*.5+.5+normal.xy*vec2(.043,.071);
     vec2 border=min(uv,1.-uv);
     float fresnel=.12+.57*pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
     vec3 image=texture2D(poolImage,clamp(uv,.001,.999)).rgb;
     outgoingLight=mix(outgoingLight,image,fresnel*cover*smoothstep(.001,.05,min(border.x,border.y)));
    }
    #include <opaque_fragment>
   `)
 }
}
