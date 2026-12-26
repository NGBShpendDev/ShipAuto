import * as T from 'three'
import {ground,cos,sin,PI,smooth,damp,angle,clamp,hypot} from './layout.js'
import {contact} from './detail.js'

// Use a shared object-space coat pattern across pieces. This keeps markings
// attached to a turning head and moving legs, even when the animal walks.
const grain=`
varying vec3 furPoint;
float hairHash(vec3 p){
 p=fract(p*.1031);
 p+=dot(p,p.zyx+31.32);
 return fract((p.x+p.y)*p.z);
}
float coatNoise(vec3 p){
 vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 return mix(
  mix(mix(hairHash(i),hairHash(i+vec3(1,0,0)),f.x),mix(hairHash(i+vec3(0,1,0)),hairHash(i+vec3(1,1,0)),f.x),f.y),
  mix(mix(hairHash(i+vec3(0,0,1)),hairHash(i+vec3(1,0,1)),f.x),mix(hairHash(i+vec3(0,1,1)),hairHash(i+1.),f.x),f.y),f.z);
}`
function pelt(type){
 const fabric=new T.MeshStandardMaterial({vertexColors:true,roughness:.93})
 fabric.customProgramCacheKey=()=>type
 fabric.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 furPoint;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfurPoint=coatPos;')
  s.vertexShader='attribute vec3 coatPos;\n'+s.vertexShader
  // Use the same CPU-composed matrices as individually drawn animals.
  // Rounding the world position first can move subpixel wool highlights.
  if(type==='Sheep'||type==='Cow'){
   s.vertexShader=`#ifdef USE_INSTANCING
    attribute mat4 flockView;
    attribute mat3 flockNormal;
   #endif
   `+s.vertexShader.replace('#include <project_vertex>',`
   #ifdef USE_INSTANCING
    vec4 mvPosition=flockView*vec4(transformed,1.);
    gl_Position=projectionMatrix*mvPosition;
   #else
    #include <project_vertex>
   #endif`).replace('#include <defaultnormal_vertex>',`
   #ifdef USE_INSTANCING
    vec3 transformedNormal=flockNormal*objectNormal;
    #ifdef FLIP_SIDED
     transformedNormal=-transformedNormal;
    #endif
   #else
    #include <defaultnormal_vertex>
   #endif`)
  }
  s.fragmentShader=grain+'\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec3 pt=furPoint;
    float fleck=coatNoise(pt*vec3(218.,132.,157.));
    float tuft=coatNoise(pt*42.)*.62+coatNoise(pt*15.)*.38;
    ${type==='Cow'?`
    if((pt.z>-.86 && pt.y>.69) || (pt.y>.65 && abs(pt.x)>.18)){
      float milk=coatNoise(pt*vec3(3.3,2.93,2.5))+.16*coatNoise(pt*13.)+.064*tuft+.028*fleck;
      diffuseColor.rgb=mix(vec3(.018,.013,.009),vec3(.78,.731,.624),smoothstep(.586,.614,milk));
    }`:''}
    diffuseColor.rgb*= (.50+.67*tuft+.34*fleck)*mix(vec3(.41,.29,.18),vec3(1.),smoothstep(.04,.54,pt.y));
  `).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    vec3 q0=dFdx(vViewPosition), q1=dFdy(vViewPosition);
    vec3 r0=cross(q1,normal),r1=cross(normal,q0);
    float det=dot(q0,r0);
    float wool=(tuft+.25*fleck)*${type==='Sheep'?'.012':'.0028'};
    normal=normalize(normal+sign(det)*(dFdx(wool)*r0+dFdy(wool)*r1)/max(1.e-8,abs(det)));
  `)
 }
 return fabric
}
export function herd(lib,scene,rnd){
 const all=[],materials={}
 lib.children.forEach(part=>{
  const p=part.geometry.attributes.position.clone()
  for(let i=0;i<p.count;i++)p.setXYZ(i,p.getX(i)+part.position.x,p.getY(i)+part.position.y,p.getZ(i)+part.position.z)
  part.geometry.setAttribute('coatPos',p)
 })
 for(let k=0;k<17;k++){
  const kind=k===0?'Dog':k<11?'Sheep':'Cow',cow=kind==='Cow',dog=k===0
  const group=new T.Group(),legs=[]
  group.name=kind+' '+k
  for(const part of lib.children.filter(o=>o.name.startsWith(kind))){
   const o=part.clone()
   o.material=materials[kind]??=pelt(kind)
   o.castShadow=o.receiveShadow=true
   if(/Fore|Hind/.test(o.name))legs.push(o)
   group.add(o)
  }
  const neck=group.getObjectByName(kind+'Neck')
  const x=dog?21:k<11?17.95+((k-1)%5)*2.43:k<14?31.98+(k-11)*2.95:-14+(k-14)*3.3
  const z=dog?5.4:k<11?2.5+Math.floor((k-1)/5)*5.55+rnd():k<14?5+rnd()*3:35+rnd()*5
  contact(group,cow?1.93:1.25,cow?3:1.83,.8).position.y=-.04
  group.scale.setScalar(.89+rnd()*.17)
  scene.add(group)
  all.push({x,z,neck,group,cow,dog,legs,tail:group.getObjectByName(kind+'Tail'),phase:7.12*k,clock:k*1.97,amount:0,dx:0,dz:0,steps:0,neckY:neck.position.y})
 }
 let lastX,lastZ
 update.animals=all
 return update
 function update(t,dt,focus){
  const vx=focus.x-(lastX??focus.x),vz=focus.z-(lastZ??focus.z),speed=hypot(vx,vz)
  lastX=focus.x;lastZ=focus.z
  for(const a of all){
   const {x,z,neck,group,cow,dog,legs,tail,phase}=a
   const d=hypot(x-focus.x,z-focus.z)
   group.visible=d<115
   if(!group.visible)continue
   const notice=1-smooth((d-1.6)/3.7)
   const walking=smooth((sin(t*.42+phase)+.05)*2.3)
   const target=dog?.21+.79*walking:walking*(1-notice)
   a.amount=damp(a.amount,target,3.2,dt)
   const radius=dog?1.55:cow?.97:.73
   a.clock+=dt*a.amount*(dog?.86:cow?.38:.45)
   const u=a.clock,bx=x+radius*sin(u),bz=z+radius*cos(u)
   // Pick the closer side of the player's path and hold that side until
   // they pass. A herd member can then drift back to its grazing patch.
   const rx=bx-focus.x,rz=bz-focus.z,range=hypot(rx,rz),space=cow?1.86:1.34
   if(range>space+1.4)a.avoid=false
   if(!a.avoid&&range<space+1.22){
    const cross=rx*vz-rz*vx,side=cross<0?-1:1
    a.ax=speed>.004?side*vz/speed:rx/(range||1)
    a.az=speed>.004?-side*vx/speed:rz/(range||1)
    if(cow&&x>30&&bx+a.ax*space<31.1)a.ax=Math.abs(a.ax)
    if(!cow&&bx+a.ax*space<16.7)a.ax=Math.abs(a.ax)
    a.avoid=true
   }
   const gap=a.avoid?Math.max(0,space-(rx*a.ax+rz*a.az))*smooth((space+1.4-range)/1.28):0
   const px=a.dx,pz=a.dz
   a.dx=damp(px,gap*(a.ax||0),gap?9:1.6,dt)
   a.dz=damp(pz,gap*(a.az||0),gap?9:1.6,dt)
   const X=bx+a.dx,Z=bz+a.dz,step=hypot(a.dx-px,a.dz-pz)
   const dodge=Math.min(1,step/Math.max(.001,dt))
   a.steps+=step
   group.position.set(X,ground(X,Z)-.053,Z)
   const direction=dodge>.23?Math.atan2(px-a.dx,pz-a.dz):u-PI/2
   if(!a.settled){group.rotation.y=direction;a.settled=true}
   group.rotation.y+=angle(group.rotation.y,direction)*(1-Math.exp(-dt*(dodge>.23?6:2)))
   const glance=clamp(angle(group.rotation.y,Math.atan2(X-focus.x,Z-focus.z)),-.83,.83)
   const grazing=dog?0:(1-a.amount)*(1-notice)*smooth(.85+.62*sin(.68*t+phase))
   neck.rotation.order='YXZ'
   neck.rotation.x=sin(t*2.31+phase)*.043-grazing*1.53+notice*.12
   neck.position.y=a.neckY-grazing*(cow?.18:.103)
   neck.rotation.y=.161*sin(.83*t+phase)+glance*notice
   tail.rotation.y=sin(t*(dog?6.94:2.23)+phase)*(dog?.51:.11+.35*smooth(sin(t*1.05+phase)))
   tail.rotation.z=.19*sin(t*2.7+phase)
   const stride=(u*radius+a.steps)*(dog?5.89:cow?5.24:7.9),pace=Math.max(a.amount,dodge)
   for(const leg of legs){
    const front=leg.name.includes('Fore'),left=leg.name.endsWith('L')
    const beat=stride+(left?PI:0)+(front?1.64:0)
    const length=cow?1.01:.567
    leg.rotation.x=cos(beat)*pace*(cow?.31:dog?.51:.398)
    leg.position.y=length*cos(leg.rotation.x)+.081*pace*Math.max(0,sin(beat))**2
   }
  }
 }
}
