import {optical,shafts,opticalUniforms} from './field/optical.js'
import {mirrorTiming} from './streets/mirrorTiming.js'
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

// Keep bright spill spatially stable as the camera moves. Every 4x4 block
// contributes to a soft highlight threshold before the wider tent filter.
function scatter(source,sun){
 const targets=[4,8].map(()=>new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false}))
 const layers=targets.map((target,i)=>new T.ShaderMaterial({
  toneMapped:false,depthTest:false,depthWrite:false,
  uniforms:{sunScreen:{value:sun},skyDepth:{value:source.depthTexture},blurStep:{value:new T.Vector2()},image:{value:i?targets[0].texture:source.texture}},
  vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`varying vec2 v;uniform vec2 blurStep;uniform sampler2D image;
   ${i?shafts:''}
   vec3 tap(vec2 offset){
    vec3 rgb=texture2D(image,v+offset*blurStep).rgb;
    ${i?'return rgb;':`float hi=max(rgb.r,max(rgb.g,rgb.b));
    return rgb*(smoothstep(.72,2.35,hi)*min(1.,6./max(hi,.001)));`}
   }
   void main(){
    vec3 a=tap(vec2(-1.,-1.))+tap(vec2(1.,-1.))+tap(vec2(-1.,1.))+tap(vec2(1.,1.));
    ${i?`a+=tap(vec2(0.,0.))*4.;
    a+=(tap(vec2(-1.,0.))+tap(vec2(1.,0.))+tap(vec2(0.,-1.))+tap(vec2(0.,1.)))*2.;
    gl_FragColor=vec4(a*.0625,scatterSky());`:'gl_FragColor=vec4(a*.25,1.);'}
   }`
 }))
 return {texture:targets[1].texture,draw(renderer,scene,camera,quad){
  const final=quad.material
  for(let i=0;i<2;i++){
   const factor=i?8:4,stride=i?6:1
   const w=Math.ceil(source.width/factor),h=Math.ceil(source.height/factor)
   targets[i].setSize(w,h)
   quad.material=layers[i]
   layers[i].uniforms.blurStep.value.set(stride/source.width,stride/source.height)
   renderer.setRenderTarget(targets[i]);renderer.render(scene,camera)
  }
  quad.material=final
 }}
}

// One linear HDR buffer. Sample opposing taps to suppress occlusion on planar
// slopes. Reject far silhouettes to avoid dark halos in front of the sky.
export function cameraPass(renderer,low){
 if(low||!renderer.extensions.has('EXT_color_buffer_float'))return (scene,camera)=>renderer.render(scene,camera)
 const size=new T.Vector2()
 const target=new T.WebGLRenderTarget(1,1,{
  type:T.HalfFloatType,samples:2,depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)
 })
 const optics=opticalUniforms(),bloom=scatter(target,optics.sun)
 const scene2=new T.Scene(),cam2=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const uniforms={
  ...optics.uniforms,softLight:{value:bloom.texture},radiance:{value:target.texture},depthImage:{value:target.depthTexture},
  invSize:{value:new T.Vector2()},planes:{value:new T.Vector2()}
 }
 const mat=new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,
 vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
 fragmentShader:`
 varying vec2 vUv;
 uniform sampler2D radiance,depthImage,softLight;
 uniform vec2 invSize,planes;
 float distanceAt(vec2 uv){
   float d=texture2D(depthImage,uv).x;
   return planes.x/(1.-d*(1.-planes.x/planes.y));
 }
 ${optical}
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
   if(focalPlane!=0.)color=defocus(color,z);
   if(z<36.&&focalPlane<=0.){
    for(int i=0;i<7;i++){
      axis=mat2(.362,.932,-.932,.362)*axis;
      float r=(.033+.028*float(i));
      vec2 offset=axis*r/max(z,.9)*vec2(invSize.x/invSize.y,1.);
      sum+=occ(offset,z,r);
    }
   }
   float ambient=exp(-sum*.13*(1.-smoothstep(12.,36.,z)));
   color*=mix(ambient,1.,smoothstep(.34,1.6,light));
   vec2 a=invSize*vec2(7.,6.);
   vec4 veil=texture2D(softLight,vUv);
   color=atmosphere(color,z,light,veil.a);
   vec3 glow=veil.rgb*.48;
   glow+=.13*(texture2D(softLight,vUv+a).rgb+texture2D(softLight,vUv-a).rgb+
              texture2D(softLight,vUv+vec2(-a.x,a.y)).rgb+texture2D(softLight,vUv+vec2(a.x,-a.y)).rgb);
   color+=glow*vec3(.138,.129,.116);
   // Retain blue skylight in unlit areas and let the direct lights carry
   // their own colour. Do not tint captions or UI, which are drawn later.
   color*=mix(vec3(1.036,1.089,1.137),vec3(1.024,1.,.978),smoothstep(.02,.35,light));
   vec2 q=(vUv-.5)*vec2(1.,.86);
   color*=1.-.49*dot(q,q);
   gl_FragColor=vec4(color,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
   gl_FragColor.rgb+=vec3((fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))-.5)*.008);
 }`})
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),mat);quad.frustumCulled=false;scene2.add(quad)
 renderer.info.autoReset=false
 const draw=(scene,camera,weather)=>{
  optics.update(camera,weather)
  renderer.info.reset()
  renderer.getDrawingBufferSize(size)
  if(target.width!==size.x||target.height!==size.y)target.setSize(size.x,size.y)
  uniforms.invSize.value.set(1/size.x,1/size.y)
  uniforms.planes.value.set(camera.near,camera.far)
  renderer.setRenderTarget(target);renderer.render(scene,camera)
  bloom.draw(renderer,scene2,cam2,quad)
  renderer.setRenderTarget(null);renderer.render(scene2,cam2)
 }
 draw.target=target
 return draw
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

// Bound the actual mirror receivers in clip space. Split long roads into
// short sections so the asphalt under the eye does not enlarge the distant
// part of its projection. Retain whole triangles at every section boundary.
export function wetSections(receivers){
 const result=[],point=new T.Vector3()
 for(const {geometry:g} of receivers){
  const p=g.attributes.position,idx=g.index
  const sections=new Map()
  if(!idx)return []
  for(let i=0;i<idx.count;i+=3){
   const a=p.getZ(idx.getX(i)),b=p.getZ(idx.getX(i+1)),c=p.getZ(idx.getX(i+2))
   if(Math.min(a,b,c)>29||Math.max(a,b,c)<-29)continue
   const key=Math.floor(a/4)
   if(!sections.has(key))sections.set(key,new T.Box3())
   const box=sections.get(key)
   for(let j=i;j<i+3;j++)box.expandByPoint(point.fromBufferAttribute(p,idx.getX(j)))
  }
  result.push(...sections.values())
 }
 return result
}

const corner=new T.Vector4()
export function wetRect(boxes,vp,w,h,rows,out){
 let left=w,right=0,bottom=h,top=0
 for(const {min,max} of boxes){
  let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity
  let near=Infinity,far=-Infinity,below=-Infinity
  for(let i=0;i<8;i++){
   const v=corner.set(i&1?max.x:min.x,i&2?max.y:min.y,i&4?max.z:min.z,1).applyMatrix4(vp)
   near=Math.min(near,v.w);far=Math.max(far,v.w)
   below=Math.max(below,v.y+1.15*v.w)
   if(v.w<=0)continue
   l=Math.min(l,v.x/v.w);r=Math.max(r,v.x/v.w)
   b=Math.min(b,v.y/v.w);t=Math.max(t,v.y/v.w)
  }
  if(far<=0||below<0)continue
  if(near<=0)return out.set(0,0,w,rows)
  // The rain shader can perturb UVs by 0.043 and 0.071 in either direction.
  if(l>1.09||r< -1.09||b>1.15||t< -1.15)continue
  left=Math.min(left,Math.floor((.457+l*.5)*w)-2)
  right=Math.max(right,Math.ceil((.543+r*.5)*w)+2)
  bottom=Math.min(bottom,Math.floor((.429+b*.5)*h)-2)
  top=Math.max(top,Math.ceil((.571+t*.5)*h)+2)
 }
 left=Math.max(0,left);right=Math.min(w,right)
 bottom=Math.max(0,bottom);top=Math.min(rows,top)
 if(right<=left||top<=bottom)return out.set(0,0,w,rows)
 return out.set(left,bottom,right-left,top-bottom)
}

// One shared reflection for the paved, level part of Gumnshita. Reproject the
// last image between updates, so even rapid camera motion stays registered.
export function puddleView(renderer,scene,low,wet,surfaces,culling,receivers=[]){
 const uniforms={poolImage:{value:null},poolVP:{value:new T.Matrix4()},poolStrength:{value:0}}
 if(low||!renderer.extensions.has('EXT_color_buffer_float'))return {uniforms,draw(){}}
 const target=new T.WebGLRenderTarget(704,396,{type:T.HalfFloatType})
 uniforms.poolImage.value=target.texture
 const eye=new T.PerspectiveCamera(),direction=new T.Vector3()
 const clip=new T.Matrix4(),boxes=wetSections(receivers)
 target.scissorTest=true
 const due=mirrorTiming(),prior=new T.Vector3(),forward=new T.Vector3()
 let fresh=true,lens=0,aspect=0
 function draw(camera){
  const p=camera.position
  uniforms.poolStrength.value=0
  if(wet.value<.045||Math.abs(p.z)>36||Math.abs(p.x)>39||p.y<=.05){fresh=true;return}
  uniforms.poolStrength.value=Math.min(1,(36-Math.abs(p.z))*.16,(39-Math.abs(p.x))*.17)
  camera.getWorldDirection(direction)
  if(!due(performance.now(),prior.distanceToSquared(p),forward.dot(direction),fresh||camera.aspect!==aspect||Math.abs(camera.fov-lens)>2))return
  fresh=false;lens=camera.fov;aspect=camera.aspect
  prior.copy(p);forward.copy(direction)
  eye.position.set(p.x,.015-p.y,p.z)
  direction.y*=-1
  eye.up.set(0,1,0).applyQuaternion(camera.quaternion);eye.up.y*=-1
  eye.lookAt(direction.add(eye.position))
  eye.aspect=camera.aspect;eye.fov=camera.fov+5
  eye.near=.055;eye.far=camera.far
  eye.updateProjectionMatrix();eye.updateMatrixWorld()
  uniforms.poolVP.value.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse)
  const rows=wetRows(eye,target.height)
  // Keep the original projection and texel grid for all shader calculations.
  // Only the culling planes and raster scissor use the narrower range.
  if(!rows){uniforms.poolStrength.value=0;fresh=true;return}
  const rect=wetRect(boxes,uniforms.poolVP.value,target.width,target.height,rows,target.scissor)
  clip.copy(eye.projectionMatrix)
  clip.elements[0]*=target.width/rect.z
  clip.elements[5]*=target.height/rect.w
  clip.elements[8]=1+(2*rect.x-target.width)/rect.z
  clip.elements[9]=1+(2*rect.y-target.height)/rect.w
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
