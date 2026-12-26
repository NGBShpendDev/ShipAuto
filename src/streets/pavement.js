import {mirrorTiming} from './mirrorTiming.js'
import {pavingDetail,pavingNormal,lamplight} from '../surfaces.js'
import * as T from 'three'

// One shared low-resolution mirror for city streets. Project the last
// capture from its original camera. No copies of the main scene or lights.
export function streetMirror(renderer,scene,low){
 const enabled=!low&&renderer.extensions.has('EXT_color_buffer_float')
 const target=enabled?new T.WebGLRenderTarget(576,336,{type:T.HalfFloatType}):null
 const eye=new T.PerspectiveCamera(),look=new T.Vector3(),plane=new T.Plane()
 const q=new T.Vector4(),clip=new T.Vector4()
 const uniforms={streetImage:{value:target?.texture??null},streetVP:{value:new T.Matrix4()},mirrorFade:{value:0}}
 const due=mirrorTiming()
 let last,lens,aspect,prevYaw=new T.Vector3(),prevEye=new T.Vector3()
 function render(cam,district,surfaces,wet,culling,root){
  uniforms.mirrorFade.value=0
  if(!enabled||wet<.04||!surfaces||cam.position.y<.3)return
  const p=cam.position,h=district==='Prishtina'?0:.027
  cam.getWorldDirection(look)
  if(look.y>.44)return
  const delta=prevEye.distanceToSquared(p)
  uniforms.mirrorFade.value=1
  if(!due(performance.now(),delta,prevYaw.dot(look),last!==district||cam.aspect!==aspect||Math.abs(cam.fov-lens)>2))return
  last=district;lens=cam.fov;aspect=cam.aspect
  prevYaw.copy(look);prevEye.copy(p)
  eye.position.set(p.x,2*h-p.y,p.z)
  look.y*=-1
  eye.up.set(0,1,0).applyQuaternion(cam.quaternion);eye.up.y*=-1
  eye.lookAt(look.add(eye.position))
  eye.fov=cam.fov+6;eye.near=.055;eye.far=cam.far;eye.aspect=cam.aspect
  eye.updateProjectionMatrix();eye.updateMatrixWorld()
  // Oblique near plane cuts through the street so underground walls and
  // the countryside heightfield cannot block the reflected skyline.
  plane.normal.set(0,1,0);plane.constant=-h-.034
  plane.applyMatrix4(eye.matrixWorldInverse)
  clip.set(...plane.normal.toArray(),plane.constant)
  const m=eye.projectionMatrix.elements
  q.set((Math.sign(clip.x)+m[8])/m[0],(Math.sign(clip.y)+m[9])/m[5],-1,(1+m[10])/m[14])
  clip.multiplyScalar(2/clip.dot(q))
  m[2]=clip.x;m[6]=clip.y;m[10]=clip.z+1;m[14]=clip.w
  eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert()
  uniforms.streetVP.value.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse)
  const back=renderer.getRenderTarget(),auto=renderer.shadowMap.autoUpdate
  const skip=surfaces.filter(o=>o.visible)
  try{
   for(const o of skip)o.visible=false
   renderer.shadowMap.autoUpdate=false
   culling?.prepare(eye,false,root)
   renderer.setRenderTarget(target);renderer.render(scene,eye)
   return true
  }finally{
   culling?.restore()
   renderer.setRenderTarget(back);renderer.shadowMap.autoUpdate=auto
   for(const o of skip)o.visible=true
  }
 }
 return {uniforms,render}
}

export function pavement(m,u,mirror,tex,road){
 const tiles=m.name==='Pavers'
 m.customProgramCacheKey=()=>road?'street-tarmac-3':tiles?'street-tile-3':'street-stone-3'
 m.onBeforeCompile=s=>{
  Object.assign(s.uniforms,u,mirror,{aggregate:{value:road?tex.road:tex.court},grit:{value:tex.dust}})
  s.vertexShader='varying vec3 streetPoint;\n'+s.vertexShader.replace('#include <project_vertex>',`
   #include <project_vertex>
   streetPoint=cameraPosition+(vec4(mvPosition.xyz,0.)*viewMatrix).xyz;
  `)
  s.fragmentShader=`
   varying vec3 streetPoint;
   uniform sampler2D streetImage,aggregate,grit,streetPools,groundLight,mineralMap;
   uniform float lampLevel;
   uniform float streetWet,streetDark,streetTime,mirrorFade;
   uniform mat4 streetVP;
  `+s.fragmentShader.replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   vec2 p=streetPoint.xz;
   ${pavingDetail(road,tiles)}
   float speck=texture2D(aggregate,p*.24).r;
   float coarse=texture2D(grit,p*.079).g;
   float silt=texture2D(grit,p*.37+vec2(.51,.33)).r;
   float basin=clamp((coarse*.67+silt*.33)*4.5,0.,1.);
   float sheen=streetWet*smoothstep(.22,.84,basin+.21*(stoneVeil.a-.5));
   diffuseColor.rgb*=clamp(.74+1.37*speck+.43*coarse,.6,1.22)*(1.-.28*streetWet-.26*sheen);
   roughnessFactor=mix(clamp(${road?'.87':'.73'}-.42*polish+.1*speck-.18*streetWet,.26,.92),.105+.11*speck,sheen);
  `).replace('#include <normal_fragment_maps>',`
   #include <normal_fragment_maps>
   ${pavingNormal(road)}
   vec2 flow=vec2(0.);
   if(streetWet>.02){
    vec2 cell=p*2.25;
    vec2 uv=fract(cell)-.5;
    float seed=fract(sin(dot(floor(cell),vec2(48.46,9.04)))*7181.);
    float phase=fract(streetTime*(1.35+.85*seed)+seed);
    float r=length(uv),d=r-phase*.54;
    float wave=sin(d*76.)*exp(-d*d*134.)*(1.-smoothstep(.25,.5,r))*(1.-phase);
    flow=uv*wave*.26;
    vec3 water=normalize(mat3(viewMatrix)*vec3(flow.x,1.,flow.y));
    normal=normalize(mix(normal,water,sheen*.81));
   }
  `).replace('#include <opaque_fragment>',`
   ${lamplight}
   if(mirrorFade>.01&&streetWet>.02){
    vec4 projected=streetVP*vec4(streetPoint,1.);
    vec2 uv=projected.xy/projected.w*.5+.5;
    vec2 edge=min(uv,1.-uv);
    float fade=smoothstep(.0,.04,min(edge.x,edge.y))*step(.0,projected.w);
    vec2 smear=(silt-.13)*vec2(.014,.19)+normal.xy*vec2(.008,.017)+flow*.23;
    vec3 reflected=texture2D(streetImage,uv+smear).rgb;
    float glancing=1.-max(.0,dot(normal,normalize(vViewPosition)));
    float fresnel=.12+.73*pow(glancing,3.);
    outgoingLight=mix(outgoingLight,reflected,fade*fresnel*(sheen*.72+streetWet*.28));
   }
   #include <opaque_fragment>
  `)
 }
}
