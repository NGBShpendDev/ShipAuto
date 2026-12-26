import * as T from 'three'
import {road,ground,abs,block} from './layout.js'

// UVs before texture repeat are metres across and along the carriageway.
// That keeps resurfacing, wheel paths and striping aligned through bends.
export const asphalt=`
 vec2 metric=lane;
 float side=metric.x-3.27;
 float along=metric.y;
 float dist=abs(side);
 vec3 gravel=texture2D(noiseTex,wetPoint.xz*.67).rgb;
 float aggregate=gravel.r;
 float stain=texture2D(noiseTex,vec2(metric.x*.23,along*.052)).r;
 vec2 worn=vMapUv+vec2(.093*sin(.74*along+sin(along*.32))+.14*stain,.091*cos(metric.x*1.97));
 vec3 old=texture2D(map,worn).rgb;
 vec3 batch=texture2D(map,worn.yx*vec2(.74,1.12)+vec2(.31,.81)).rgb;
 float mixRoad=smoothstep(.055,.241,stain+.056*sin(.77*along+metric.x));
 vec3 bitumen=mix(old,batch,mixRoad*.86);
 float tire=1.-smoothstep(.125,.405,abs(abs(dist-1.49)-.78+.073*sin(along*.57)));
 float shoulder=smoothstep(2.86,3.36,dist+aggregate*.47+stain*.52);
 float edge=smoothstep(3.16,3.33,dist+.056*sin(along*4.)+aggregate*.18);
 // Ragged cold patches, surrounded by narrow seams of tar.
 float alongCell=mod(along+9.,13.9)-6.95;
 float laneOffset=1.84*sin(floor((along+9.)/13.9)*26.7+.42);
 float bound=max(abs(side-laneOffset)-.76,abs(alongCell)-.91)-.21*aggregate-.058*stain;
 float repair=1.-smoothstep(-.025,.022,bound);
 float joint=1.-smoothstep(.01,.055,abs(bound));
 bitumen=mix(bitumen,batch*.62,repair)*(.95+.54*stain-.16*tire-.47*joint);
 bitumen=mix(bitumen,gravel*.84+.024,shoulder*.54+edge*.44);
 // A broken centre marking, abraded where drivers cut across the bend.
 float crack=smoothstep(.033,.136,bitumen.r+.41*aggregate);
 float dash=1.-smoothstep(1.18,1.22,abs(mod(along+3.,6.)-3.));
 float paint=(1.-smoothstep(.037,.056+aggregate*.042,dist))*dash*crack;
 paint*=.51+.38*smoothstep(16.,44.,abs(along));
 diffuseColor.rgb*=mix(bitumen,vec3(.58,.55,.45),paint);
`

export function verge({put,box,iron,mats,low}){
 const rocks=new T.OctahedronGeometry(.5,0)
 rocks.userData.groundCover=true
 const grit=new T.MeshLambertMaterial()
 let seed=456
 const random=()=>((seed=seed*16807%2147483647)/2147483647)
 const curb=mats.stucco.clone()
 curb.color.setHex(0xbcb2a0)
 const drain=new T.MeshStandardMaterial({color:0x252321,metalness:.4,roughness:.62})
 const recess=new T.MeshLambertMaterial({color:0x080807})
 // Interrupt the kerb for the service bay, shop access and footpaths.
 for(const side of [-1,1]){
  for(let i=-33;i<24;i++){
   const z=i*.57
   if(abs(z)<3.93||side>0&&(z>5||z< -5.1&&z> -16))continue
   const x=road(z)+side*3.43
   box(curb,x,.013+random()*.009,z,.224,.093,.561,0,.018*(random()-.5),0,new T.Color().setScalar(.61+random()*.35))
  }
  for(const z of [-17.8,6.8]){
   const x=road(z)+side*3.009
   box(recess,x,.006,z,.415,.013,.674)
   for(const s of [-1,1]){
    box(drain,x+s*.219,.014,z,.043,.017,.74)
    box(drain,x,.014,z+s*.351,.411,.018,.036)
   }
   for(let k=0;k<12;k++)box(iron,x,.016,z-.316+.057*k,.41,.019,.023)
  }
  for(let i=0;i<(low?640:2020);i++){
   const z=random()*188-143,d=3.05+random()**1.6*1.44
   const x=road(z)+side*d
   if(abs(z)<4.9||side>0&&z>-17&&z<0)continue
   const scale=.017+random()**2*.081
   put(rocks,grit,x,ground(x,z)+(d<3.34?.003:-.02),z,scale,scale*.48,scale*1.13,.36*random(),random()*6,.18*random(),new T.Color(0xa6937d).multiplyScalar(.28+random()*.84))
  }
  // White and black delineators follow the ridge road outside the hamlet.
  const white=new T.MeshLambertMaterial({color:0xd7d3c3}),reflector=new T.MeshStandardMaterial({color:side===1?0xac3419:0xd9c388,roughness:.28})
  for(let z=-49;z>=-206;z-=18){
   const x=road(z)+side*4.52,y=ground(x,z)
   block(x,z,.12,.14,1)
   box(white,x,y+.338,z,.115,.84,.134)
   box(iron,x,y+.793,z,.119,.227,.137)
   box(white,x,y+.95,z,.116,.089,.134)
   box(reflector,x,y+.794,z+.072,.074,.118,.013)
  }
 }
}

// The village crossing is painted straight over the repaired roadbed.
export function crossingPaint(stripe){
 const paint=stripe.clone()
 paint.color.setHex(0xcfcabb)
 paint.onBeforeCompile=s=>{
  s.vertexShader='varying vec2 paintP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n paintP=position.xz;')
  s.fragmentShader=`varying vec2 paintP;
  float chip(vec2 uv){
   vec3 p=fract(vec3(uv.xyx)*.1031);
   p+=dot(p,p.zyx+33.33);
   return fract((p.x+p.y)*p.z);
  }
  `+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    float grain=chip(floor(paintP*98.));
    float worn=chip(floor(paintP*19.+grain*.7));
    float chips=chip(floor(paintP*6.+worn*.61));
    float tire=smoothstep(.55,1.,abs(cos((paintP.x+.01*chips)*2.12)));
    float loss=.43*grain+.37*worn+.2*chips+.184*tire;
    float fade=1.-smoothstep(.012,.052,length(fwidth(paintP)));
    if(loss*fade>.93)discard;
    diffuseColor.rgb*=mix(.66-.19*tire,1.-.87*loss,fade);
  `)
 }
 return paint
}
