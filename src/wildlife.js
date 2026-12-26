import * as T from 'three'
import {angle,ground,clamp,smooth,PI,sin,cos,hypot} from './layout.js'
import {contact} from './detail.js'

const V=T.Vector3
const dist=(a,b)=>hypot(a.x-b.x,a.z-b.z)
const facing=(x,z)=>Math.atan2(-x,-z)
const turn=(o,a,k,dt)=>{o.rotation.y+=angle(o.rotation.y,a)*(1-Math.exp(-k*dt))}
function coat(hare){
 const m=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:hare?.94:.86})
 m.customProgramCacheKey=()=>hare?'agouti':'collared'
 m.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 pelt;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n pelt=position;')
  s.fragmentShader=`varying vec3 pelt;
  float tuft(vec3 p){
    p=fract(p*.1031);
    p+=dot(p,p.yzx+32.43);
    return fract((p.x+p.y)*p.z);
  }
  float fur(vec3 p){
    vec3 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(mix(tuft(i),tuft(i+vec3(1,0,0)),f.x),mix(tuft(i+vec3(0,1,0)),tuft(i+vec3(1,1,0)),f.x),f.y),
        mix(mix(tuft(i+vec3(0,0,1)),tuft(i+vec3(1,0,1)),f.x),mix(tuft(i+vec3(0,1,1)),tuft(i+1.),f.x),f.y),f.z);
  }
  `+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec3 comb=vec3(pelt.x,pelt.y+.34*pelt.z,pelt.z);
    float tip=fur(comb*vec3(790.,640.,167.));
    float coat=fur(comb*vec3(156.,120.,63.));
    float mask=1.-smoothstep(.002,.012,length(fwidth(pelt)));
    diffuseColor.rgb*=1.+mask*(tip-.5)*${hare?'1.17':'.53'}+(coat-.5)*${hare?'.84':'.34'};
   `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    if(max(diffuseColor.r,max(diffuseColor.b,diffuseColor.g))<.012)roughnessFactor=.24;
   `)
 }
 return m
}

export function wildlife(scene,library,postTops){
 const materials={Dove:coat(false),Hare:coat(true)}
 function animal(kind,id,scale){
  const group=new T.Group(),parts={}
  group.name=kind+' '+id
  group.scale.setScalar(scale)
  for(const source of library.children){
   if(!source.name.startsWith(kind))continue
   const o=source.clone()
   o.material=materials[kind];o.castShadow=o.receiveShadow=true
   parts[source.name.slice(kind.length)]=o
   group.add(o)
  }
  const shade=contact(group,kind==='Hare'?.56:.32,kind==='Hare'?.85:.51,.76)
  shade.position.y=.006
  scene.add(group)
  return {group,parts,shade}
 }
 // Each route has two landing sites and a clear path between them.
 const post=(x,z)=>postTops.get(x.toFixed(2)+','+z.toFixed(2)).toArray()
 const routes=[
  [[-1.44,.01,2.21],[5.4,2.41,-3.99],2.21],
  [[-.72,.01,1.48],[5.4,2.41,3.99],2.03],
  [[-4.04,.01,1.34],[-5.8,1.126,9],1.62],
  [post(16,3.22),post(24.88,11),1.94],
  [post(30,4.66),post(16,9.88),2.5]
 ]
 const birds=routes.map(([a,b,duration],i)=>{
  const v=animal('Dove',i,1.05+.055*sin(i*1.8))
  v.group.position.fromArray(a);v.group.rotation.y=.8+2.14*i
  return {...v,from:new V(...a),to:new V(...b),flight:-1,perched:false,rest:0,duration,seed:3.7*i}
 })
 const hares=[[18.7,-.65,27.85,-1.38],[25.88,12.29,34.6,14.8]].map(([x,z,u,v],i)=>{
  const a=animal('Hare',i,i?.92:1.04)
  a.group.position.set(x,ground(x,z)-.014,z)
  a.group.rotation.y=i?.77:-.92
  for(const ear of [a.parts.EarL,a.parts.EarR]){
   ear.position.sub(a.parts.Head.position)
   a.parts.Head.add(ear)
  }
  return {...a,from:new V(x,0,z),to:new V(u,0,v),seed:4*i,run:-1,rest:0}
 })
 function bird(b,t,dt,focus,rain,night){
  const {group:o,parts:g,shade,seed,from,to}=b,p=o.position
  const d=dist(p,focus),clock=t+seed
  b.rest+=dt
  const startled=d<2.27+.23*cos(seed)
  const home=b.perched&&b.rest>9+seed&&dist(to,focus)>3.2&&!night&&!rain
  if(b.flight<0&&b.rest>.57&&dist(to,focus)>2.5&&
     (startled||home||!b.perched&&(rain||night||b.rest>26+seed))){
   b.flight=0
  }
  let spread=0,climb=0,roll=0,flap=0
  if(b.flight>=0){
   b.flight+=dt
   const u=clamp(b.flight/b.duration,0,1)
   const progress=smooth(u),lift=sin(PI*u),arc=2.65+.43*cos(seed)
   const dx=to.x-from.x,dz=to.z-from.z
   const bend=.67*sin(seed+.9),bulge=bend*lift*lift
   p.lerpVectors(from,to,progress)
   p.x+=bulge;p.y+=arc*lift
   turn(o,facing(dx+bend*cos(PI*u)*3,dz),16,dt)
   spread=smooth(u*13)*smooth((1-u)*10)
   const beat=clock*29.3+1.82*sin(clock*2.7)
   const glide=1-.69*smooth((lift-.82)*6)
   flap=spread*(.23+glide*(.93*sin(beat)+.14*sin(beat*2)))
   roll=-bend*sin(2*PI*u)*.38
   climb=spread*(.27*cos(PI*u)+.49*smooth((u-.72)*5))
   p.y+=.026*spread*cos(beat)
   if(u===1){
    b.from=to;b.to=from;b.flight=-1;b.perched=!b.perched;b.rest=0
   }
  }
  o.visible=d<52
  if(!o.visible)return
  const peck=(1-spread)*smooth((sin(clock*2.1)-.26)*2)*Math.max(0,cos(9*clock))**2
  o.rotation.x=climb-peck*.32;o.rotation.z=roll
  g.Head.rotation.x=-peck*1.51-climb*.56+.058*sin(clock*6.7)
  g.Head.rotation.y=(1-spread)*(.58*Math.tanh(4*sin(clock*1.61))+.15*sin(clock*2.43))
  g.Head.position.y=.139-.024*peck+.0028*sin(clock*4)
  for(const side of [-1,1]){
   const wing=side<0?g.WingL:g.WingR
   wing.rotation.z=side*flap
   wing.rotation.y=side*.19*spread*cos(29.3*clock)
   wing.morphTargetInfluences[0]=1-spread
   const foot=side<0?g.FootL:g.FootR
   foot.rotation.x=-spread*1.51+peck*.31
  }
  shade.rotation.x=-PI/2-o.rotation.x
  shade.visible=b.flight<0&&p.y<.1
  o.userData.action=b.flight>=0?'flight':peck>.1?'peck':'rest'
 }
 function hare(a,t,dt,focus){
  const {group:o,parts:g,shade,seed,from,to}=a,p=o.position
  const d=dist(focus,p),clock=t+seed
  a.rest+=dt
  if(a.run<0&&a.rest>.56&&d<3.35&&dist(to,focus)>4)a.run=0
  let sprint=0,lift=0,stretch=0
  if(a.run>=0){
   a.run+=dt
   const u=clamp((a.run-.13)/2.43,0,1),step=u*7,beat=step%1
   const x=to.x-from.x,z=to.z-from.z
   turn(o,facing(x,z),20,dt)
   p.lerpVectors(from,to,(Math.floor(step)+smooth(beat)*.37+.63*beat)/7)
   sprint=smooth(a.run*6)*smooth((1-u)*11)
   const air=clamp((beat-.13)/.8,0,1)
   lift=4*air*(1-air)*.279*sprint
   stretch=sin(beat*2*PI)*sprint
   if(u===1){a.run=-1;a.rest=0;a.from=to;a.to=from}
  }
  o.visible=d<44
  if(!o.visible)return
  p.y=ground(p.x,p.z)-.014+lift
  const attentive=1-smooth((d-3)/4)
  const nibble=(1-attentive)*smooth(.61+.77*sin(clock*1.63))*(1-sprint)
  o.rotation.x=.27*stretch
  g.Head.rotation.x=-nibble*(1.12+.06*sin(19*t))+.09*attentive-.12*sprint
  g.Head.position.y=.237-.093*nibble+.003*sin(6*clock)
  g.Head.rotation.y=.16*sin(clock*1.62)+attentive*(1-sprint)*.37*clamp(angle(o.rotation.y,facing(focus.x-p.x,focus.z-p.z)),-1,1)
  for(const s of [-1,1]){
   const ear=s<0?g.EarL:g.EarR
   ear.rotation.x=.32+.21*s+.71*sprint+.68*nibble+.23*sin(clock*2.16+s)
   ear.rotation.z=-s*(.11+.074*sin(clock*5+s)+.22*Math.max(0,sin(3*clock+s))**12)
   const hind=s<0?g.HindL:g.HindR,front=s<0?g.ForeL:g.ForeR
   hind.rotation.x=-.71*stretch-.18*sprint
   front.rotation.x=.76*stretch+.19*sprint
  }
  shade.rotation.x=-PI/2-o.rotation.x
  shade.position.y=(.025-lift)/o.scale.y;shade.material.opacity=.72-lift*1.8
  o.userData.action=a.run>=0?'bound':nibble>.33?'graze':'watch'
 }
 return (t,dt,focus,rain,night)=>{
  for(const b of birds)bird(b,t,dt,focus,rain,night)
  for(const a of hares)hare(a,t,dt,focus)
 }
}
