import * as T from 'three'
import {plots} from '../../districts/gjlian/farmsteads.js'
import {foliage} from './loggia.js'
import {paneCoordinates,windows} from './rooms.js'

// UVs from the district builder are in repeats. Restore metres for the
// larger scans, whose repeat matrices already encode real-world size.
const surfaces={stucco:['lime',4],oak:['oak',2],stone:['stone',3.5],tile:['tile',3],brick:['brick',3]}

function dress(m,kind,u,tex){
 const plaster=kind==='stucco',wood=kind==='oak',clay=kind==='tile'
 const cloth=kind==='canvas',metal=kind==='steel',trim=kind==='paint'
 const solid=kind==='stone'||kind==='brick'
 if(surfaces[kind]){
  const [key]=surfaces[kind]
  m.map=tex[key]
  m.normalMap=tex[key+'N']
  m.normalScale.setScalar(plaster?.52:clay?1.17:wood?.53:.92)
  m.roughnessMap=m.aoMap=tex[key+'R']
  m.roughness=.96
  m.aoMapIntensity=.8
 }
 if(cloth)m.side=T.DoubleSide
 m.customProgramCacheKey=()=>'valley-finish-3-'+kind
 m.onBeforeCompile=s=>{
  Object.assign(s.uniforms,{vGrain:{value:tex.mineral},deposits:{value:tex.dust},
   tileLight:u.lampLevel,moisture:u.streetWet})
  s.vertexShader='attribute vec4 facade; varying vec4 bay; varying vec3 site;\n'+s.vertexShader
   .replace('#include <begin_vertex>',`#include <begin_vertex>
    bay=facade;
    site=position;
   `)
  s.fragmentShader=`varying vec4 bay; varying vec3 site; uniform sampler2D vGrain,deposits;
   uniform float moisture,tileLight;\n`+s.fragmentShader
   .replace('#include <color_fragment>',`#include <color_fragment>
    vec2 st=vec2(bay.x+.421*bay.w,site.y);
    vec4 grain=texture2D(vGrain,st*.87);
    vec4 spots=texture2D(vGrain,st*.171+site.xz*.022);
    float streak=texture2D(deposits,st*vec2(.82,.087)+.045*spots.r).g;
    float rising=1.-smoothstep(.06,.78+2.2*streak+.43*spots.a,site.y);
    float eave=1.-smoothstep(.04,.81,abs(abs(bay.z)-site.y));
    float dx=abs(mod(bay.x+bay.y*.5+bay.w*.5,bay.y)-bay.y*.5);
    float level=mod(site.y,3.3);
    float underSill=step(.54,level)*(1.-smoothstep(.74,1.03,level));
    float weep=exp(-11.*abs(dx-.926))*underSill;
    float jamb=(1.-smoothstep(.99,1.26,dx))*smoothstep(.55,1.,level)*(1.-smoothstep(2.95,3.27,level));
    float variation=.68*spots.a+.32*grain.b;
    ${plaster?`
     // Recover the value of the limestone scan and tint it with the
     // building's limewash. Damp areas expose green and brown deposits.
     float lime=dot(sampledDiffuseColor.rgb,vec3(.31,.57,.12));
     float scar=1.-smoothstep(.039,.088,lime+.03*grain.b);
     float salt=smoothstep(.49,.84,variation+.17*streak);
     float age=.63*rising+.43*weep+.26*eave+.12*salt+.19*scar;
     vec3 renderColor=vColor.rgb*(.55+2.32*lime+.18*(grain.b-.5));
     diffuseColor.rgb=mix(renderColor,vec3(.29,.235,.16)*(.54+lime*2.9),min(.8,age));
     diffuseColor.rgb*=1.-.14*jamb-.16*weep-.14*eave-.11*salt;
    `:wood?`
     vec3 coat=vColor.rgb*(.66+1.45*sampledDiffuseColor.r);
     float wear=smoothstep(.59,.76,variation+.16*rising);
     diffuseColor.rgb=mix(coat,sampledDiffuseColor.rgb*vec3(.68,.6,.47),.12+.67*wear);
    `:solid?`
     diffuseColor.rgb*=vec3(1.24,1.22,1.18)*(.81+.37*variation);
     diffuseColor.rgb*=1.-.38*rising-.16*weep;
    `:clay?`
     diffuseColor.rgb*=1.17+.42*spots.a;
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.084,.079,.039),.45*smoothstep(.61,.84,variation));
    `:cloth?`
     float thread=sin(st.x*650.)*sin((site.y+site.z*.52)*730.);
     float closeWeave=1.-smoothstep(.002,.009,length(fwidth(st)));
     diffuseColor.rgb*=.77+.23*variation+.078*thread*closeWeave;
    `:metal||trim?`
     diffuseColor.rgb*=.76+.38*variation;
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.19,.075,.034),smoothstep(.74,.93,variation+.17*rising)*.52);
    `:''}
    float rainStain=clamp(.23+.9*streak+.38*rising-.27*eave,.0,1.);
    diffuseColor.rgb*=1.-moisture*.34*rainStain;
   `)
   .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    roughnessFactor=clamp(roughnessFactor+.132*(grain.a-.5)-.36*moisture*rainStain,.14,.99);
   `)
   .replace('#include <opaque_fragment>',`
    // Indirect shade under overhangs and reflected light from the fascia.
    float reveal=1.-smoothstep(.0,.18,abs(dx-1.03));
    float foot=1.-smoothstep(.0,.49,site.y);
    outgoingLight*=1.-.26*foot-.12*reveal*jamb-.14*eave;
    float sconce=length(vec2(abs(bay.x)-2.24,site.y-3.56));
    float glow=tileLight*exp(-1.68*sconce)*step(0.,bay.z);
    outgoingLight+=vec3(1.,.59,.25)*glow*(.096+diffuseColor.rgb*.89);
    #include <opaque_fragment>
   `)
 }
}

function glazing(m,u,tex,atlas){
 windows(m,u,atlas)
 const base=m.onBeforeCompile
 m.customProgramCacheKey=()=>'valley-window-2'
 m.onBeforeCompile=(s,r)=>{
  base(s,r)
  Object.assign(s.uniforms,{ridge:{value:tex.alps},flecks:{value:tex.mineral},wetPane:u.streetWet})
  s.fragmentShader='uniform sampler2D ridge,flecks; uniform float wetPane;\n'+s.fragmentShader
   .replace('#include <opaque_fragment>',`
    vec4 speckle=texture2D(flecks,pane.xy*vec2(1.6,1.85)+pane.z);
    float rim=1.-smoothstep(.0,.062,min(.5-abs(pane.y-.5),.5-abs(pane.x-.5)));
    vec3 outside=(vec4(reflect(-normalize(vViewPosition),normal),0.)*viewMatrix).xyz;
    vec2 skyUV=vec2(.73+atan(outside.z,outside.x)/6.283185,.5+.258*asin(clamp(outside.y,-1.,1.)));
    skyUV+=vec2(.003,.001)*sin(pane.xy*12.56)+(.002+.013*wetPane)*(speckle.rg-.5);
    vec3 mountain=texture2D(ridge,vec2(skyUV.x,clamp(skyUV.y,.494,.99))).rgb;
    float facing=1.-abs(dot(normal,normalize(vViewPosition)));
    float film=(.14+.37*facing*facing)*(1.-streetDark)*smoothstep(-.07,.045,outside.y);
    outgoingLight=mix(outgoingLight,mountain*vec3(.74,.87,1.),film);
    outgoingLight*=1.-.31*rim-.091*speckle.b;
    #include <opaque_fragment>
   `)
 }
}

// Each wall has a continuous coordinate across its windows and mouldings.
// Matching offsets put rain tracks immediately below projecting sills.
export function facadeCoordinates(g,plot,kind){
 const [x,z,turn,w,d,levels]=plot,c=Math.cos(turn),s=Math.sin(turn)
 const {position:p,normal:n,uv}=g.attributes
 const attr=new T.BufferAttribute(new Float32Array(p.count*4),4)
 for(let i=0;i<p.count;i++){
  const dx=p.getX(i)-x,dz=p.getZ(i)-z
  const localX=dx*c-dz*s,localZ=dx*s+dz*c
  const facing=n.getX(i)*s+n.getZ(i)*c,front=Math.abs(facing)>.5
  const width=front?w:d
  attr.setXYZW(i,front?localX:localZ,width/Math.floor(width/3.45),(levels*3.3+.82)*(facing>.5?1:-1),width)
  if(uv&&surfaces[kind]){
   const k=surfaces[kind][1]
   if(kind==='stucco'&&Math.abs(n.getY(i))<.5)uv.setXY(i,front?localX:localZ,p.getY(i))
   else uv.setXY(i,uv.getX(i)*k,uv.getY(i)*k)
  }
 }
 g.setAttribute('facade',attr)
}

export function finishFarmsteads(valley,world,u,atlas){
 const cache=new Map(),sites=[]
 let panes=0
 for(const group of valley.children){
  const id=group.userData.plot
  if(id===undefined)continue
  const plot=plots[id],[x,z,a,w,d,levels]=plot
  for(const mesh of group.children){
   const original=mesh.material,key=original.name
   if(key==='glass')panes+=paneCoordinates(mesh.geometry)||0
   else facadeCoordinates(mesh.geometry,plot,key)
   if(!cache.has(key)){
    const m=original.clone()
    if(key==='glass')glazing(m,u,world.scans,atlas)
    else dress(m,key,u,world.scans)
    cache.set(key,m)
   }
   mesh.material=cache.get(key)
  }
  if(levels===2&&id!==0){
   for(const sign of [-1,1])for(const i of [-1,0,1]){
    const lateral=sign*w*.49*.29+.355*i,out=d*.5+1.48
    sites.push([x+lateral*Math.cos(a)+out*Math.sin(a),z+out*Math.cos(a)-lateral*Math.sin(a),a,i])
   }
  }
 }
 if(sites.length){
  const plants=new T.InstancedMesh(world.geraniums,foliage(u),sites.length)
  const obj=new T.Object3D()
  plants.name='Balcony geraniums';plants.castShadow=plants.receiveShadow=true
  sites.forEach(([x,z,a,i],j)=>{
   obj.position.set(x,4.30,z);obj.rotation.y=a+.08*i
   obj.scale.set(.81,.81+.16*Math.cos(j*17),.85);obj.updateMatrix()
   plants.setMatrixAt(j,obj.matrix)
   plants.setColorAt(j,new T.Color([0xffc8a2,0xfff5e7,0xe8d0f4][j%3]))
  })
  valley.add(plants)
 }
 return panes
}
