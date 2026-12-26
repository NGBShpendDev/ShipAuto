import {DataTexture,LinearFilter} from 'three'

// A static metre-space light field. RG holds the direction to the nearest
// light, B its strength and A the fraction of open sky at the pavement.
// Limit work to each collider's footprint. No per-frame baking or readback.
export function groundField(bounds,lamps){
 const size=512,bytes=new Uint8Array(size*size*4)
 bytes.fill(255)
 for(let i=0;i<bytes.length;i+=4){bytes[i]=bytes[i+1]=128;bytes[i+2]=0}
 function paint(x,z,X,Z,r,fn){
  const l=Math.max(0,Math.floor(256+2*(x-r))),t=Math.max(0,Math.floor(256+2*(z-r)))
  const h=Math.min(size,Math.ceil(256+2*(X+r))),b=Math.min(size,Math.ceil(256+2*(Z+r)))
  for(let j=t;j<b;j++)for(let i=l;i<h;i++){
   const u=(i-255.5)*.5,v=(j-255.5)*.5
   fn((j*size+i)*4,u,v)
  }
 }
 for(const {min,max} of bounds){
  if(min[1]>.4||max[1]<.4)continue
  const r=Math.min(3.9,.28+max[1]*.38)
  paint(min[0],min[2],max[0],max[2],r,(k,x,z)=>{
   const a=Math.max(min[0]-x,0,x-max[0]),b=Math.max(min[2]-z,0,z-max[2])
   const weight=Math.max(0,1-Math.sqrt(a*a+b*b)/r)
   bytes[k+3]=Math.min(bytes[k+3],255-144*weight*weight)
  })
 }
 for(const [x,h,z,,radius] of lamps){
  if(!radius)continue
  paint(x,z,x,z,radius,(k,u,v)=>{
   const dx=x-u,dz=z-v,d=dx*dx+dz*dz
   const strength=255*Math.max(0,1-d/(radius*radius))**2
   if(strength<=bytes[k+2])return
   const scale=127/Math.sqrt(d+h*h)
   bytes[k]=128+dx*scale;bytes[k+1]=128+dz*scale;bytes[k+2]=strength
  })
 }
 const t=new DataTexture(bytes,size,size)
 t.minFilter=t.magFilter=LinearFilter;t.needsUpdate=true
 return t
}

// One sample supplies the aggregate normal, colour and polish. A second
// rotated octave varies dust and dampness independently of the original UVs.
export function pavingDetail(road,tiles){
 return `
 vec4 stoneBits=texture2D(mineralMap,p*${road?'.79':'.52'});
 vec4 stoneVeil=texture2D(mineralMap,mat2(.061,.043,-.043,.061)*p);
 float polish=clamp(.21+.55*stoneBits.a+.53*(stoneVeil.b-.5),0.,1.);
 float tintNoise=stoneVeil.a-.5;
 ${tiles?`
   // Kurrizi's 4.8 m sheets contain eight stones per row.
   vec2 slab=floor(p/.6);
   vec3 seed=fract(slab.xyx*vec3(.1031,.103,.0973));
   seed+=dot(seed,seed.yzx+33.33);
   float tileTint=fract((seed.x+seed.y)*seed.z)-.5;
   float nearFade=1.-smoothstep(13.,31.,length(vViewPosition));
   tintNoise+=tileTint*.84*nearFade;
   polish+=tileTint*.39*nearFade;
 `:''}
 diffuseColor.rgb*=1.+(stoneBits.b-.5)*${road?'.73':'.44'}+(stoneVeil.b-.5)*.36;
 diffuseColor.rgb*=vec3(1.,.973,.922)+tintNoise*vec3(.27,.075,-.1);
 `
}
export function pavingNormal(road){
 return `
   vec2 slope=(stoneBits.rg-.5)*${road?'.46':'.26'}+(stoneVeil.rg-.5)*.085;
   normal=normalize(normal+mat3(viewMatrix)*vec3(slope.x,0.,slope.y));
 `
}

export const lamplight=`
 vec4 streetField=texture2D(groundLight,(p+128.)/256.);
 vec3 pool=texture2D(streetPools,(p+128.)/256.).rgb;
 outgoingLight*=streetField.a;
 outgoingLight+=pool*(.013+lampLevel*.66)*(.105+diffuseColor.rgb*1.7);
 if(streetField.b*lampLevel>.003){
   vec2 dir=(streetField.rg-.502)*2.;
   vec3 toLamp=vec3(dir.x,sqrt(max(.001,1.-dot(dir,dir))),dir.y);
   vec3 h=normalize(mat3(viewMatrix)*toLamp+normalize(vViewPosition));
   float shine=pow(max(0.,dot(normal,h)),mix(35.,128.,clamp(polish,0.,1.)));
   outgoingLight+=shine*pool*lampLevel*streetField.b*(.3+polish*.98);
 }
`

// One low-frequency pass breaks up repetition across the hillside. Colour
// follows world metres, so adjacent ground batches meet without a UV seam.
export function meadowSurface(m,tex,wet){
 m.customProgramCacheKey=()=>'meadow-grain'
 m.onBeforeCompile=s=>{
  s.uniforms.mineralMap={value:tex.mineral}
  s.uniforms.moisture=wet
  s.vertexShader='varying vec2 soil;\n'+s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
    soil=(cameraPosition+(vec4(mvPosition.xyz,0.)*viewMatrix).xyz).xz;`)
  s.fragmentShader='uniform sampler2D mineralMap; uniform float moisture; varying vec2 soil;\n'+s.fragmentShader
   .replace('#include <color_fragment>',`#include <color_fragment>
    vec4 earth=texture2D(mineralMap,soil*.0087);
    float patchiness=smoothstep(.18,.83,earth.a+.47*(earth.b-.5));
    diffuseColor.rgb*=mix(vec3(.56,.76,.77),vec3(1.18,1.04,.81),patchiness);
    diffuseColor.rgb*=1.-.22*moisture;
   `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    roughnessFactor=max(.46,roughnessFactor-.29*moisture*earth.a);`)
 }
}

// A thin leaf seen into the sun transmits yellow-green light at its rim.
// Reuse the directional light in view space, including its changing colour.
export function leafLight(s){
 s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
  #if NUM_DIR_LIGHTS > 0
   vec3 solar=directionalLights[0].direction;
   float forwardLight=pow(max(0.,dot(solar,-normalize(vViewPosition))),4.);
   float leafFacing=.2+.8*abs(dot(solar,normal));
   outgoingLight+=diffuseColor.rgb*directionalLights[0].color*vec3(.56,.48,.19)*forwardLight*leafFacing;
  #endif
  #include <opaque_fragment>
 `)
}

export function barkFinish(m,tex){
 m.customProgramCacheKey=()=>'avenue-bark'
 m.onBeforeCompile=s=>{
  s.uniforms.barkScan={value:tex.bark}
  s.vertexShader='varying vec3 trunk;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntrunk=position;')
  s.fragmentShader='varying vec3 trunk; uniform sampler2D barkScan;\n'+s.fragmentShader
   .replace('#include <color_fragment>',`#include <color_fragment>
     vec3 b=texture2D(barkScan,vec2(trunk.x+trunk.z,trunk.y)*vec2(2.4,.41)).rgb;
     diffuseColor.rgb*=mix(vec3(.24,.28,.22),vec3(1.15,1.23,1.12),smoothstep(.46,1.87,trunk.y))*(.45+4.1*b);
   `)
 }
}
