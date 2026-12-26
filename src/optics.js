import * as T from 'three'

// All BRDF terms are multiplied by the light's irradiance. Outside a
// point or spot light's finite range Three sets visible=false and RGB=0.
// Skip the specular lobe there. Keep the normal path for every lit pixel.
const direct=T.ShaderChunk.lights_fragment_begin
 .replace(/RE_Direct\( directLight,/g,'if(directLight.visible) RE_Direct( directLight,')
const packedAO=T.ShaderChunk.aomap_fragment.replace('texture2D( aoMap, vAoMapUv )','texelRoughness')
const processed=new WeakSet()
export function prepareSurfaces(root){
 root.traverse(o=>{
  const m=o.material
  if(!m?.isMeshStandardMaterial||processed.has(m))return
  processed.add(m)
  const base=m.onBeforeCompile,key=m.customProgramCacheKey()
  const packed=m.roughnessMap&&m.roughnessMap===m.aoMap
  m.customProgramCacheKey=()=>key+(packed?'/packed':'/range')
  m.onBeforeCompile=function(shader,renderer){
   base.call(this,shader,renderer)
   shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_begin>',direct)
   // The scans store occlusion and roughness in the same texel.
   if(packed&&shader.fragmentShader.includes('#include <roughnessmap_fragment>'))
    shader.fragmentShader=shader.fragmentShader.replace('#include <aomap_fragment>',packedAO)
  }
  m.needsUpdate=true
 })
}

// One linear HDR buffer. Sample opposing taps to suppress occlusion on planar
// slopes. Reject far silhouettes to avoid dark halos in front of the sky.
export function cameraPass(renderer,low){
 if(low||!renderer.extensions.has('EXT_color_buffer_float'))return (scene,camera)=>renderer.render(scene,camera)
 const size=new T.Vector2()
 const target=new T.WebGLRenderTarget(1,1,{
  type:T.HalfFloatType,samples:2,depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)
 })
 const scene2=new T.Scene(),cam2=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const uniforms={
  radiance:{value:target.texture},depthImage:{value:target.depthTexture},
  invSize:{value:new T.Vector2()},planes:{value:new T.Vector2()}
 }
 const mat=new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,
 vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
 fragmentShader:`
 varying vec2 vUv;
 uniform sampler2D radiance,depthImage;
 uniform vec2 invSize,planes;
 float distanceAt(vec2 uv){
   float d=texture2D(depthImage,uv).x;
   return planes.x/(1.-d*(1.-planes.x/planes.y));
 }
 float occ(vec2 axis,float z,float radius){
   float a=z-distanceAt(vUv+axis), b=z-distanceAt(vUv-axis);
   // The sum of these two slope angles lies in (-pi,pi). Multiply
   // (radius + i*a) and (radius + i*b) to evaluate it in one atan.
   float bend=atan((a+b)*radius,radius*radius-a*b);
   return max(0.,bend-.13)*(1.-smoothstep(.06,.62,max(abs(a),abs(b))));
 }
 void main(){
   vec3 color=texture2D(radiance,vUv).rgb;
   float z=distanceAt(vUv);
   float sum=0.;
   vec2 axis=vec2(1.,0.);
   float light=dot(color,vec3(.22,.7,.08));
   if(z<36.){
    for(int i=0;i<7;i++){
      axis=mat2(.362,.932,-.932,.362)*axis;
      float r=(.033+.028*float(i));
      vec2 offset=axis*r/max(z,.9)*vec2(invSize.x/invSize.y,1.);
      sum+=occ(offset,z,r);
    }
   }
   float ambient=exp(-sum*.13*(1.-smoothstep(12.,36.,z)));
   color*=mix(ambient,1.,smoothstep(.34,1.6,light));
   vec3 glow=vec3(0.); axis=vec2(.79,.61);
   for(int i=0;i<6;i++){
     axis=mat2(-.737,.676,-.676,-.737)*axis;
     vec3 sampleLight=texture2D(radiance,vUv+axis*invSize*(2.+float(i)*2.45)).rgb;
     glow+=clamp(sampleLight-1.25,vec3(0.),vec3(5.));
   }
   color+=glow*.015;
   vec2 q=(vUv-.5)*vec2(1.,.86);
   color*=1.-.49*dot(q,q);
   gl_FragColor=vec4(color,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
   gl_FragColor.rgb+=vec3((fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))-.5)*.008);
 }`})
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),mat);quad.frustumCulled=false;scene2.add(quad)
 renderer.info.autoReset=false
 return (scene,camera)=>{
  renderer.info.reset()
  renderer.getDrawingBufferSize(size)
  if(target.width!==size.x||target.height!==size.y)target.setSize(size.x,size.y)
  uniforms.invSize.value.set(1/size.x,1/size.y)
  uniforms.planes.value.set(camera.near,camera.far)
  renderer.setRenderTarget(target);renderer.render(scene,camera)
  renderer.setRenderTarget(null);renderer.render(scene2,cam2)
 }
}

// The virtual camera is below the road, looking upward, with inverted Y.
// The upper rows of this texture contain rays that never meet a puddle.
// Bound the highest row using the farthest possible receiver, then allow
// for the full ripple distortion in rainFilm, filtering and camera roll.
export function wetRows(eye,height){
 const e=eye.matrixWorld.elements,p=eye.projectionMatrix.elements
 if(e[5]>=-.01||eye.position.y>=0)return height
 const far=Math.hypot(Math.abs(eye.position.x)+28,Math.abs(eye.position.z)+30,eye.position.y)
 const slope=-eye.position.y/far
 const y=(slope+e[9]-Math.abs(e[1]/p[0])*1.1)*p[5]/e[5]
 return Math.min(height,Math.max(0,Math.ceil((.5*y+.5+.071)*height)+3))
}

// One shared reflection for the paved, level part of Gumnshita. Reproject the
// last image between updates, so even rapid camera motion stays registered.
export function puddleView(renderer,scene,low,wet,surfaces,culling){
 const uniforms={poolImage:{value:null},poolVP:{value:new T.Matrix4()},poolStrength:{value:0}}
 if(low||!renderer.extensions.has('EXT_color_buffer_float'))return {uniforms,draw(){}}
 const target=new T.WebGLRenderTarget(704,396,{type:T.HalfFloatType})
 uniforms.poolImage.value=target.texture
 const eye=new T.PerspectiveCamera(),direction=new T.Vector3()
 const clip=new T.Matrix4()
 target.scissorTest=true
 let frame=0
 function draw(camera){
  const p=camera.position
  uniforms.poolStrength.value=0
  if(wet.value<.045||Math.abs(p.z)>36||Math.abs(p.x)>39||p.y<=.05){frame=0;return}
  uniforms.poolStrength.value=Math.min(1,(36-Math.abs(p.z))*.16,(39-Math.abs(p.x))*.17)
  if(frame++%2)return
  eye.position.set(p.x,.015-p.y,p.z)
  camera.getWorldDirection(direction);direction.y*=-1
  eye.up.set(0,1,0).applyQuaternion(camera.quaternion);eye.up.y*=-1
  eye.lookAt(direction.add(eye.position))
  eye.aspect=camera.aspect;eye.fov=camera.fov+5
  eye.near=.055;eye.far=camera.far
  eye.updateProjectionMatrix();eye.updateMatrixWorld()
  uniforms.poolVP.value.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse)
  const rows=wetRows(eye,target.height)
  // Keep the original projection and texel grid for all shader calculations.
  // Only the culling planes and raster scissor use the narrower range.
  if(!rows){uniforms.poolStrength.value=0;frame=0;return}
  target.scissor.set(0,0,target.width,rows)
  clip.copy(eye.projectionMatrix)
  clip.elements[5]*=target.height/rows
  clip.elements[9]=1-target.height/rows
  const old=renderer.getRenderTarget(),auto=renderer.shadowMap.autoUpdate
  const visible=surfaces.filter(o=>o.visible)
  try{
   for(const o of visible)o.visible=false
   renderer.shadowMap.autoUpdate=false
   renderer.setRenderTarget(target)
   culling.prepare(eye,false,null,clip)
   renderer.render(scene,eye)
   return true
  }finally{
   culling.restore()
   renderer.setRenderTarget(old)
   renderer.shadowMap.autoUpdate=auto
   for(const o of visible)o.visible=true
  }
 }
 return {uniforms,draw}
}
