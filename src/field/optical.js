import * as T from 'three'

// The low resolution bloom buffer's spare alpha carries the sun visibility
// integral. Sample sky depth, so buildings, branches and passing traffic
// interrupt the light streaks. No second scene render or CPU readback.
export const shafts=`
 uniform sampler2D skyDepth;
 uniform vec3 sunScreen;
 float scatterSky(){
  if(sunScreen.z<.001)return 0.;
  vec2 delta=sunScreen.xy-v;
  float radius=dot(delta,delta);
  if(radius>.56)return 0.;
  float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
  float total=0.;
  for(int j=0;j<14;j++){
   float t=(float(j)+jitter)/14.;
   vec2 p=v+delta*t*.89;
   if(all(greaterThan(p,vec2(0.)))&&all(lessThan(p,vec2(1.))))
    total+=step(.999995,texture2D(skyDepth,p).x)*(1.-t);
  }
  return total*.143*sunScreen.z*exp(-6.2*radius);
 }
`
export const optical=`
 uniform mat4 worldRay;
 uniform vec3 skyState;
 uniform sampler2D cover;
 uniform float focalPlane;
 uniform vec3 morning;
 // Reconstruct position in world metres; patterns stay attached to the
 // landscape during camera orbit, including when changing field of view.
 vec3 atmosphere(vec3 color,float z,float light,float scatter){
  if(z<155.&&(skyState.x>0.||morning.x>0.)){
   vec3 point=worldRay[3].xyz+mat3(worldRay)*vec3(vUv*2.-1.,-1.)*z;
   vec2 p=(point.xz+point.y*vec2(.31,.24))*.00073+skyState.y*vec2(1.,-.35);
   float soft=texture2D(cover,p).x*.71+texture2D(cover,p*3.27).x*.29;
   float shade=smoothstep(.35,.71,soft)*(1.-smoothstep(75.,155.,z))*skyState.x;
   color*=1.-vec3(.26,.211,.145)*shade*smoothstep(.035,.63,light);
   // Distant layers settle in hollows. Fade into the far fog at the
   // existing cutoff instead of reducing contrast at gameplay distances.
   float ridge=point.y-morning.y-1.8*soft;
   float bank=(1.-smoothstep(0.,6.,ridge))*smoothstep(9.,54.,z)*(1.-smoothstep(85.,155.,z));
   vec3 vapor=mix(vec3(.56,.66,.8),vec3(.09,.132,.22),morning.z);
   color=mix(color,vapor,bank*morning.x*(.08+.23*soft));
  }
  vec3 mist=mix(vec3(1.,.95,.82),vec3(1.,.54,.25),skyState.z);
  return color+mist*scatter*.16;
 }
 // Thin-lens defocus is proportional to the difference in reciprocal
 // distances. Reject closer silhouettes when blurring a distant surface.
 vec3 defocus(vec3 base,float z){
  // The ordinary first-person inspection lens uses centre autofocus.
  // The macro finder instead supplies a measured focus distance.
  float plane=focalPlane>0.?focalPlane:max(.22,distanceAt(vec2(.5)));
  float radius=focalPlane>0.?min(14.,abs(1.-plane/z)*36.):min(5.,abs(1./z-1./plane)*11.)*(-focalPlane);
  if(radius<.65)return base;
  vec2 axis=vec2(1.,0.);
  vec3 sum=base;
  float n=1.;
  for(int i=0;i<20;i++){
   axis=mat2(-.73737,.67549,-.67549,-.73737)*axis;
   vec2 tap=vUv+axis*sqrt((float(i)+.5)*.05)*radius*invSize;
   float depth=distanceAt(tap);
   float weight=smoothstep(-.035,0.,depth-min(z,plane+.028));
   sum+=texture2D(radiance,tap).rgb*weight;
   n+=weight;
  }
  return sum/n;
 }
`
export function opticalUniforms(){
 const data=new Uint8Array(64*64)
 let seed=4153
 for(let i=0;i<data.length;i++)data[i]=(seed=seed*16807%2147483647)%256
 const tex=new T.DataTexture(data,64,64,T.RedFormat)
 tex.wrapS=tex.wrapT=T.RepeatWrapping
 tex.magFilter=tex.minFilter=T.LinearFilter
 tex.needsUpdate=true
 const scale=new T.Vector3(),ray=new T.Matrix4(),sky=new T.Vector3(),sun=new T.Vector3()
 const morning=new T.Vector3()
 const uniforms={morning:{value:morning},worldRay:{value:ray},skyState:{value:sky},focalPlane:{value:0},cover:{value:tex}}
 return {uniforms,sun,update(camera,u){
  uniforms.focalPlane.value=camera.userData.focus||-(camera.userData.inspection||0)
  sun.set(0,0,0);sky.set(0,0,0);morning.set(0,0,0)
  if(!u||camera.userData.focus)return
  const power=(1-u.night.value)*(1-u.rain.value)*(1-u.twilight.value)
  morning.set(Math.max(u.rain.value*.87,u.gold.value*(1-u.night.value)*.61),u.groundLevel?.value||0,u.night.value)
  sky.set(power,u.drift.value*1.6,u.gold.value)
  const m=camera.projectionMatrix.elements
  ray.copy(camera.matrixWorld).scale(scale.set(1/m[0],1/m[5],1))
  sun.copy(u.sunDir.value).transformDirection(camera.matrixWorldInverse)
  if(sun.z>-.25){sun.z=0;return}
  const x=.5-.5*m[0]*sun.x/sun.z,y=.5-.5*m[5]*sun.y/sun.z
  const edge=Math.max(Math.abs(x-.5),Math.abs(y-.5))
  sun.set(x,y,power*T.MathUtils.clamp((.78-edge)/.31,0,1))
 }}
}
