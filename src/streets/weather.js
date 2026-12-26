import * as T from 'three'
import {buildings} from '../layout.js'
import {booths} from '../life/calendar.js'

// An overhead height grid follows the player in eight-metre steps. One
// texture lookup per vertex tests both the sloping road and roof coverage.
const width=128
export function shelterGrid(data,origin,map){
 for(let j=0;j<width;j++)for(let i=0;i<width;i++){
  data[j*width+i]=map.ground(origin.x+(i+.5)*.5,origin.y+(j+.5)*.5)
 }
 function rect(x,z,X,Z,h){
  const a=Math.max(0,Math.round((x-origin.x)*2)),b=Math.min(width,Math.round((X-origin.x)*2))
  const c=Math.max(0,Math.round((z-origin.y)*2)),d=Math.min(width,Math.round((Z-origin.y)*2))
  for(let j=c;j<d;j++)for(let i=a;i<b;i++)data[j*width+i]=Math.max(data[j*width+i],h)
 }
 if(map.name==='Gumnshita'){
  for(const [name,x,z] of buildings){
   const [w,d,h]=name==='Garazhi'?[3.4,3.8,3.4]:name==='Dyqan'?[4.8,4,4]:name==='Kulla'?[5.3,5.6,6.2]:[4.4,5.9,6.3]
   rect(x-w,z-d,x+w,z+d,h)
  }
 }else for(const {min,max} of map.root.userData.collisions){
  if(max[1]<1.3||max[0]-min[0]<1||max[2]-min[2]<1)continue
  rect(min[0],min[2],max[0],max[2],max[1])
 }
 const {x,z}=booths[map.name],w=map.name==='Prishtina'?.82:1.6,d=w===1.6?.82:1.6
 rect(x-w,z-d,x+w,z+d,2.6+map.ground(x,z))
}

export function rainfall(scene,u,low){
 const heights=new Float32Array(width*width),origin=new T.Vector2(),eye=new T.Vector3()
 const surface=new T.DataTexture(heights,width,width,T.RedFormat,T.FloatType)
 const uniforms={...u,rainGrid:{value:surface},gridMin:{value:origin},stormEye:{value:eye}}
 const count=low?2700:6300
 const geo=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry())
 const seed=new Float32Array(count*4)
 let rng=126
 for(let i=0;i<seed.length;i++)seed[i]=(rng=rng*16807%2147483647)/2147483647
 geo.setAttribute('rainSeed',new T.InstancedBufferAttribute(seed,4))
 geo.instanceCount=count
 const mat=new T.ShaderMaterial({
  uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`
   uniform float streetTime,streetWet,streetDark;
   uniform vec3 stormEye;
   uniform sampler2D rainGrid;
   uniform vec2 gridMin;
   attribute vec4 rainSeed;
   varying vec2 local;
   varying float fade;
   void main(){
    float rate=10.+7.*rainSeed.w;
    float t=streetTime;
    vec2 wind=vec2(1.85+.64*sin(.68*t),-.66+.33*sin(.95*t));
    // Wrap each drop in world space. Camera turns and travel never drag
    // the curtain of water along with the player's head.
    vec2 drift=vec2(1.85*t-.94*cos(.68*t),-.66*t-.347*cos(.95*t));
    vec2 xz=mod(rainSeed.xy*36.+drift-stormEye.xz+18.,36.)+stormEye.xz-18.;
    float surface=texture2D(rainGrid,(xz-gridMin)/64.).r;
    float height=mod(rainSeed.z*16.-rate*t-stormEye.y+6.,16.)+stormEye.y-6.;
    float gap=height-surface;
    vec3 at=vec3(xz.x,height,xz.y);
    vec4 view=viewMatrix*vec4(at,1.);
    local=position.xy*2.;
    float weight=smoothstep(.41,1.4,-view.z)*(1.-smoothstep(11.,18.,length(xz-stormEye.xz)));
    fade=weight*streetWet*(.055+.14*rainSeed.w)*(1.-.51*streetDark);
    if(gap<.0&&gap>-.85){
      // Splash crown rises and falls at the exact end of the streak.
      float age=-gap/.85;
      view=viewMatrix*vec4(xz.x,surface+.017+sin(3.14159*age)*.032,xz.y,1.);
      view.xy+=position.xy*vec2(.05+age*.145,.04+.057*sin(3.14159*age));
      fade*=.87*(1.-age);local.y+=3.;
    }else{
      fade*=step(.0,gap);
      view.xyz+=(mat3(viewMatrix)*vec3(-wind.x,rate,-wind.y))*position.y*(.006+.009*rainSeed.w);
      view.x+=position.x*(.003+max(0.,-view.z)*.00133);
    }
    gl_Position=projectionMatrix*view;
   }`,
  fragmentShader:`
   varying vec2 local;varying float fade;
   void main(){
    float f;
    if(local.y>1.5){
     float band=local.y-2.56-abs(local.x)*1.27;
     f=exp(-band*band*26.)*(1.-abs(local.x));
    }else f=(1.-abs(local.x))*(1.-local.y*local.y);
    gl_FragColor=vec4(.72,.86,1.,fade*f);
   }`
 })
 const drops=new T.Mesh(geo,mat)
 drops.name='Rain · drops and impacts';drops.frustumCulled=false;drops.visible=false
 scene.add(drops)
 let previous
 return (map,p)=>{
  drops.visible=u.streetWet.value>.012
  if(!drops.visible)return
  eye.copy(p)
  const x=Math.floor(p.x/8)*8-28,z=Math.floor(p.z/8)*8-28
  if(previous!==map.name||origin.x!==x||origin.y!==z){
   origin.set(x,z)
   shelterGrid(heights,origin,map)
   surface.needsUpdate=true
   previous=map.name
  }
 }
}
