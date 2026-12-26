import * as T from 'three'
import {wipers} from '../trafficWeather.js'

// Only the occupied car needs the detailed rain layer. Bind it to the
// laminated mesh in cabin coordinates, so a turn of the head reveals the
// unswept corners. The HUD and dashboard stay clear.
export function windscreen(){
 const cache=new WeakMap()
 let current
 function fit(v){
  const pane=v.cabin.glass.find(o=>!v.cabin.doors.some(d=>d.getObjectById(o.id)))
  if(!pane||!v.getObjectByName('Cabin'))return null
  const bounds=new T.Box3().setFromBufferAttribute(pane.geometry.attributes.position)
  const {min,max}=bounds
  let top=Infinity
  const pos=pane.geometry.attributes.position
  for(let i=0;i<pos.count;i++)if(pos.getY(i)>max.y-.01)top=Math.min(top,pos.getZ(i))
  const span=Math.hypot(max.y-min.y,top-min.z)
  const u={base:{value:new T.Vector4(max.x,min.y,max.y,span)},amount:{value:0},time:{value:0},dark:{value:0}}
  const mat=new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,side:T.DoubleSide,
   vertexShader:`
    varying vec3 pane;
    void main(){
     pane=position;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
   fragmentShader:`
    varying vec3 pane;
    uniform vec4 base;
    uniform float time,amount,dark;
    float wiped(vec2 p,float phase){
     float angle=atan(max(p.y,.001),p.x);
     float range=length(p)/min(.85*base.w,.79*base.x);
     if(angle>1.68||range>1.||range<.18)return 1.;
     float sweep=acos(clamp(1.-2.*(angle-.058)/1.62,-1.,1.))*.13528;
     float elapsed=min(fract(phase-sweep),fract(phase-.85+sweep));
     return smoothstep(.01,.66,elapsed);
    }
    void main(){
     vec2 p=vec2(pane.x,(pane.y-base.y)*base.w/(base.z-base.y));
     float phase=fract(time*.86);
     float film=amount*min(wiped(p+vec2(.66*base.x,0.),phase),wiped(p-vec2(.135*base.x,0.),phase));
     vec2 coord=p*vec2(51.,45.);
     vec3 seed=fract(floor(coord).xyx*vec3(.1031,.103,.0973));
     seed+=dot(seed,seed.yzx+33.33);
     seed=fract((seed.xxy+seed.yzz)*seed.zyx);
     float age=fract(seed.x+time*(.22+.31*seed.y));
     vec2 off=fract(coord)-.5-(seed.yz-.5)*.46;
     off.y+=.13*age*age;
     float radius=(.045+.14*seed.z)*smoothstep(.0,.12,age);
     float r=length(off)/max(.001,radius);
     float opacity=film*(1.-smoothstep(.83,1.18,r))*(1.-smoothstep(.83,1.,age));
     if(opacity<.025)discard;
     float rim=smoothstep(.58,1.,r);
     float shine=1.-smoothstep(.02,.38,length(off/max(radius,.001)-vec2(-.25,.4)));
     vec3 tint=mix(vec3(.014,.027,.045),vec3(.64,.8,1.),rim*.74+shine*1.7);
     gl_FragColor=vec4(tint*(1.-dark*.61),opacity*(.39+.23*rim+.35*shine));
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
    }`})
  const film=new T.Mesh(pane.geometry,mat)
  film.name='Windscreen · rain beads'
  film.position.copy(pane.position);film.quaternion.copy(pane.quaternion);film.scale.copy(pane.scale)
  pane.parent.add(film)
  const wipe=wipers(v)
  return {vehicle:v,film,wipe,u,pane}
 }
 return (v,t,weather,inside)=>{
  const rain=weather.rain.value
  if(!v||v.flight||rain<.015)v=null
  if(current&&current.vehicle!==v){
   current.wipe(t,0,0,100)
   current.film.visible=false
   current=null
  }
  if(!v)return
  if(!cache.has(v))cache.set(v,fit(v))
  current=cache.get(v)
  if(!current)return
  const {film,wipe,u,pane}=current
  wipe(t,0,rain,pane.broken?100:0)
  film.visible=inside&&!pane.broken
  u.amount.value=rain;u.time.value=t;u.dark.value=weather.night.value
 }
}
