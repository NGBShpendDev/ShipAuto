import * as T from 'three'
import {valleyShadows,villageLights} from './valleyLight.js'
import {conifers} from './conifers.js'
import {understory} from './understory.js'
import {distance,soilHeight,eastRoads,landmarks} from '../../districts/gjlian/east.js'

// The eastern strips carry cumulative distance on U and signed lateral
// position on V. Paint and tyre wear follow the centreline through bends.
export function laneFinish(m){
 const base=m.onBeforeCompile
 m.customProgramCacheKey=()=>'east-chipseal-1'
 m.onBeforeCompile=(s,r)=>{
  base(s,r)
  s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>',`
   float along=vMapUv.x*5.;
   float side=vMapUv.y/1.1;
   float crossRoad=min(min(length(p-vec2(324.,48.)),length(p-vec2(636.,48.))),
      min(length(p-vec2(464.,48.)),min(length(p-vec2(464.,-132.)),length(p-vec2(464.,118.)))));
   float openRoad=smoothstep(7.46,7.62,crossRoad);
   float track=abs(abs(side)-.495+.012*sin(along*.43));
   float rut=1.-smoothstep(.018,.083,abs(track-.149));
   float gritEdge=abs(side)+.072*(stoneBits.b-.42)+.075*(stoneVeil.a-.5);
   float shoulder=smoothstep(.872,1.04,gritEdge)*openRoad;
   float ripple=sin(along*3.51+6.*stoneVeil.a)*.012;
   float joint=abs(mod(along+2.3,18.9)-9.45);
   float slab=max(joint-1.13,abs(side-.48*sin(floor((along+2.3)/18.9)*78.12))*5.-.83);
   slab+=.15*(stoneBits.a-.56)+ripple;
   float crack=1.-smoothstep(.006,.048,abs(slab));
   diffuseColor.rgb*=1.-.19*rut-.14*(1.-smoothstep(-.018,.018,slab))-.48*crack;
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.87,.73,.57)*(.068+silt),.68*shoulder);
   roughnessFactor=clamp(roughnessFactor-.072*rut-.16*crack,.08,1.);
   float aa=min(.024,max(.002,fwidth(side)*.43));
   float dash=1.-smoothstep(1.38,1.45,abs(mod(along,6.)-3.));
   float centre=dash*(1.-smoothstep(.012-aa,.012+aa,abs(side)));
   float margin=1.-smoothstep(.011-aa,.011+aa,abs(abs(side)-.924));
   float chips=smoothstep(.14,.54,stoneBits.b*.78+.28*stoneVeil.a);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.68,.636,.518)*(.93-.37*streetWet),openRoad*max(centre,margin)*(.26+.61*chips));
   #include <normal_fragment_maps>
  `)
 }
}

function groundTuft(random){
 const pos=[],colors=[],indices=[]
 for(let j=0;j<29;j++){
  const x=random()-.5,z=random()-.5,a=random()*6.28,w=.009+random()*.014
  const u=Math.sin(a)*w,v=Math.cos(a)*w,h=.13+random()*.316,i=pos.length/3
  pos.push(x-u,0,z-v,x+u,0,z+v,x+.082*Math.cos(a),h,z-.091*Math.sin(a))
  colors.push(.18,.22,.13,.26,.24,.19,.92,1.07,.82)
  indices.push(i,i+1,i+2)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 g.setIndex(indices);g.computeVertexNormals()
 return g
}

// Keep detailed tree parts near the road. Farther out, four triangles per
// crown preserve the windbreak silhouette, including the original west farms.
export function countryside(root,world,uniforms,low){
 const wood=world.woodland,tex=world.scans
 const valley=root.getObjectByName('Countryside')
 if(!valley)return
 let seed=63278
 const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const sites=[],temp=new T.Matrix4(),obj=new T.Object3D()
 const tint=new T.Color()
 for(const group of valley.children){
  if(!group.name.startsWith('Grove '))continue
  const old=group.children.find(o=>o.isInstancedMesh)
  if(!old)continue
  group.visible=false
  const thin=group.name.endsWith('2')
  for(let i=0;i<old.count;i++){
   old.getMatrixAt(i,temp)
   temp.decompose(obj.position,obj.quaternion,obj.scale)
   const {x,y,z}=obj.position,s=obj.scale.y,h=(thin?10.4:8.45)*s
   const tone=rnd(),turn=rnd()*6.28
   sites.push({x,z,y,h,thin,turn,tone,fir:thin&&x>260&&distance(x,z)>26})
  }
 }
 const thickets=[],tufts=[]
 const allowed=(x,z)=>Math.abs(x-526)>11&&!landmarks.some(([,a,b])=>Math.abs(x-a)<22&&Math.abs(z-b)<15)
 // Groups of varying height instead of a uniform green band along the verge.
 for(const {points,width} of eastRoads){
  for(let k=1;k<points.length;k++){
   const [x,z]=points[k-1],dx=points[k][0]-x,dz=points[k][1]-z,l=Math.hypot(dx,dz)
   for(const s of [-1,1]){
    for(let at=0;at<l;at+=low?.88:.32){
     const r=s*(width*.5+1.14+rnd()*2.68)
     const a=x+(dx*at-dz*r)/l,b=z+(dz*at+dx*r)/l
     if(!allowed(a,b)||distance(a,b)<width/2+1.1)continue
     if(a>412&&a<498&&b>28&&b<65||a>382&&a<446&&b>122&&b<140)continue
     const v=.5+.5*Math.sin(a*.48+b*.36)
     tufts.push([a,soilHeight(a,b)-.038,b,.43+rnd()*.65+v*.39])
     if(rnd()<.064&&Math.abs(r)>width/2+2.3)thickets.push([a,soilHeight(a,b),b,.73+rnd()*1.16])
    }
   }
  }
 }
 for(const s of [-1,1])for(let z=-197;z<=197;z+=1.25){
  const x=526+s*(10.8+rnd()*1.69)
  if(distance(x,z)>9){
   tufts.push([x,-.18,z,1.72+rnd()*.76])
   if(rnd()<.17)thickets.push([x,-.22,z,1.3+rnd()*2.8])
  }
 }
 const parent=new T.Group()
 parent.name='East valley · living canopy'
 root.add(parent)
 const batch=(g,m,n,shadow,name)=>{
  const mesh=new T.InstancedMesh(g,m,n)
  mesh.name=name
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.castShadow=shadow;mesh.receiveShadow=true;mesh.frustumCulled=false
  parent.add(mesh)
  return mesh
 }
 const firs=conifers(parent,sites,tex,low,uniforms)
 const meadow=understory(parent,valley,uniforms,low)
 const shadows=valleyShadows(sites,low)
 const lights=villageLights(root,uniforms,low)
 let last=uniforms.streetTime.value
 const mature=[wood.stem,wood.limbs].map((g,i)=>batch(g,wood.bark,sites.length,true,['Trunks','Branches'][i]))
 const crowns=batch(wood.lightCrown,wood.leaves,sites.length,true,'Windblown crowns')
 const close=low?null:batch(wood.canopy,wood.leaves,sites.length,true,'Near leaf sprays')
 const distant=new T.MeshLambertMaterial({map:tex.tree,side:T.DoubleSide,alphaTest:.42})
 const horizon=batch(new T.PlaneGeometry(),distant,sites.length*2,false,'Distant tree line')
 const hedge=batch(wood.lightCrown,wood.leaves,thickets.length,true,'Hawthorn')
 const blades=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})
 blades.onBeforeCompile=s=>{
  Object.assign(s.uniforms,uniforms)
  s.vertexShader='uniform float streetWet,streetTime;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   float gust=sin(dot(instanceMatrix[3].xz,vec2(.83,.45))+streetTime*2.46+position.z);
   transformed.x+=position.y*position.y*(gust*(.22+.18*streetWet)+.14);
   transformed.z+=.072*position.y*gust;
  `)
  // Preserve the darker bases even in strong backlight.
  s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',`
   #include <normal_fragment_begin>
   normal=normalize(normal*.45+mat3(viewMatrix)*vec3(.0,.76,.0));
  `)
 }
 const weeds=batch(groundTuft(rnd),blades,tufts.length,false,'Timothy grass')
 function place(x,y,z,a,w,h,d){
  obj.position.set(x,y,z);obj.rotation.set(0,a,0);obj.scale.set(w,h,d);obj.updateMatrix()
  return obj.matrix
 }
 const previous=new T.Vector2(Infinity,Infinity)
 function update(p){
  shadows.update(world.sky.material.uniforms.sunDir.value)
  const time=uniforms.streetTime.value
  lights(p,Math.max(0,time-last))
  last=time
  if(Math.hypot(p.x-previous.x,p.z-previous.y)<2.5)return
  previous.set(p.x,p.z)
  meadow(p)
  firs(p)
  let n=0,f=0,hb=0,t=0,nc=0,nf=0
  for(const {x,y,z,h,thin,tone,turn,fir} of sites){
   if(fir)continue
   const d=Math.hypot(p.x-x,p.z-z)
   if(d>443)continue
   if(d<(low?45:77)+tone*17){
    const s=h/4.52,r=thin?.55:1.05+tone*.29
    const matrix=place(x,y,z,turn,r*s,s,r*s)
    for(const m of mature)m.setMatrixAt(n,matrix)
    const detailed=close&&d<23+tone*9
    const leaves=detailed?close:crowns,index=detailed?nc++:nf++
    leaves.setMatrixAt(index,matrix)
    leaves.setColorAt(index,tint.setRGB(.71+tone*.57,.9+tone*.24,.74-.24*tone))
    n++
   }else{
    tint.setRGB(1.52+tone*.84,1.62+.53*tone,1.06)
    for(let i=0;i<2;i++){
     horizon.setMatrixAt(f,place(x,y+.47*h,z,turn+i*1.571,h*(thin?.63:1.34),h*1.05,1))
     horizon.setColorAt(f++,tint)
    }
   }
  }
  for(const [x,y,z,h] of thickets){
   if(Math.hypot(x-p.x,z-p.z)>(low?32:65))continue
   hedge.setMatrixAt(hb,place(x,y-h*.54,z,x+z,h*.45,h*.35,h*.49))
   hedge.setColorAt(hb++,tint.setRGB(.74+.28*Math.cos(z),1.09,.54))
  }
  for(const [x,y,z,h] of tufts){
   const dist=Math.hypot(x-p.x,z-p.z)
   const falloff=Math.min(1,((low?34:57)-dist)*.12)
   if(falloff<=0)continue
   weeds.setMatrixAt(t,place(x,y,z,x*z,1.12,h*falloff,1.04))
   weeds.setColorAt(t++,tint.setHSL(.219+.048*Math.sin(x+.31*z),.49,.257+.055*Math.cos(z)))
  }
  function upload(mesh,count){
   mesh.count=count
   mesh.instanceMatrix.needsUpdate=true
   if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
  }
  for(const mesh of mature)upload(mesh,n)
  if(close)upload(close,nc)
  upload(crowns,nf)
  upload(horizon,f);upload(hedge,hb);upload(weeds,t)
 }
 return {update,shadow:shadows.map}
}

// The cadastral plots on this side of the river are planted in alternating
// directions. Mip the rows out at grazing angles to keep them stable in motion.
export function furrows(m){
 const base=m.onBeforeCompile
 m.customProgramCacheKey=()=>'east-meadow-rows-2'
 m.onBeforeCompile=(s,r)=>{
  base(s,r)
  s.vertexShader='varying float elevation,level;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nelevation=position.y;level=normal.y;')
  s.fragmentShader='varying float elevation,level;\n'+s.fragmentShader.replace('#include <normal_fragment_maps>',`
   vec2 parcel=soil/vec2(52.,36.)+vec2(0.,204./36.);
   vec2 idx=floor(parcel);
   vec2 inside=abs(fract(parcel)-.5);
   float cropMask=smoothstep(.0,.066,.5-max(inside.x,inside.y));
   float eastPlot=step(1.,mod(idx.x+3.*idx.y,4.));
   float cultivate=cropMask*eastPlot*smoothstep(.13,.64,elevation);
   // Nobody ploughs the ridge. Steep and high ground returns to rough pasture and scrub.
   cultivate*=(1.-smoothstep(6.,10.,elevation))*smoothstep(.86,.95,level);
   float scrub=smoothstep(7.,17.,elevation)*smoothstep(.34,.6,texture2D(mineralMap,soil*.021).a+.16*sin(soil.x*.11+2.*sin(soil.y*.07)));
   diffuseColor.rgb*=mix(vec3(1.),vec3(.41,.53,.45),scrub);
   vec2 axis=mod(idx.y,2.)<1.?vec2(.976,.21):vec2(-.14,.99);
   float stripe=dot(soil,axis)+.083*sin(dot(soil,axis.yx)*.24);
   float rows=sin(7.8*stripe);
   float relief=(1.-smoothstep(.16,.63,fwidth(stripe)))*cultivate;
   diffuseColor.rgb*=1.+.18*relief*rows;
   diffuseColor.rgb*=mix(vec3(1.),vec3(1.15,.96,.67),cultivate*step(.5,mod(idx.x,2.)));
   #include <normal_fragment_maps>
   normal=normalize(normal+mat3(viewMatrix)*vec3(axis.x,0.,axis.y)*(.225*relief*cos(stripe*7.8)));
  `)
 }
}

export function current(m,u,tex){
 m.customProgramCacheKey=()=>'east-river'
 m.roughness=.21
 m.onBeforeCompile=s=>{
  Object.assign(s.uniforms,{streetTime:u.streetTime,ripples:{value:tex.mineral}})
  s.vertexShader='varying vec2 channel;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nchannel=position.xz;')
  s.fragmentShader='varying vec2 channel; uniform float streetTime; uniform sampler2D ripples;\n'+s.fragmentShader
   .replace('#include <normal_fragment_maps>',`
    vec2 drift=vec2(.033,-.156)*streetTime;
    vec2 a=texture2D(ripples,channel*vec2(.186,.49)+drift).rg-.5;
    vec2 b=texture2D(ripples,channel.yx*vec2(.317,.081)+drift.yx*.54).gr-.5;
    vec2 wave=a*.39+b*.68;
    float shallows=smoothstep(6.,9.8,abs(channel.x-526.)+3.*wave.y);
    diffuseColor.rgb=mix(vec3(.029,.103,.091),vec3(.178,.19,.124),shallows);
    #include <normal_fragment_maps>
    normal=normalize(mat3(viewMatrix)*vec3(wave.x,1.,wave.y));
    roughnessFactor=.116+.06*shallows;
   `)
 }
}

// The original town light field spans 256 m. The east needs its own metric
// projection. Bake contact shade in red, lantern falloff in green, once per load.
export function groundShading(root,u,tex,shadow){
 const size=896,bytes=new Uint8Array(size*size*2)
 for(const {kind,min:[x,y,z],max:[a,h,b]} of root.userData.collisions){
  if(a<260||y>.8||h<.35||kind==='River')continue
  const lamp=kind==='Lamp',r=lamp?9:Math.min(4,.55+h*.41)
  const x0=Math.max(0,Math.floor((x-256-r)*2)),x1=Math.min(size,Math.ceil((a-256+r)*2))
  const z0=Math.max(0,Math.floor((z+224-r)*2)),z1=Math.min(size,Math.ceil((b+224+r)*2))
  for(let j=z0;j<z1;j++)for(let i=x0;i<x1;i++){
   const X=256+(i+.5)/2,Z=-224+(j+.5)/2
   const d=Math.hypot(Math.max(0,x-X,X-a),Math.max(0,z-Z,Z-b)),k=(j*size+i)*2
   const shade=Math.max(0,1-d/(lamp?1.11:r))
   bytes[k]=Math.max(bytes[k],Math.round(255*shade*shade))
   if(lamp)bytes[k+1]=Math.max(bytes[k+1],Math.round(255*Math.max(0,1-d*d/(r*r))**3))
  }
 }
 const field=new T.DataTexture(bytes,size,size,T.RGFormat)
 field.minFilter=field.magFilter=T.LinearFilter
 field.needsUpdate=true
 const seen=new Set()
 root.getObjectByName('Countryside').traverse(o=>{
  if(!o.isMesh||!o.parent.name.match(/^(Eastern pasture|East valley|Mill, depot|Farmstead)/))return
  const m=o.material
  if(!['road','court','grass','dust'].includes(m.name)||seen.has(m))return
  seen.add(m)
  const base=m.onBeforeCompile,key=m.customProgramCacheKey()
  const dust=m.name==='dust'
  m.customProgramCacheKey=()=>key+'/east-shade/'+m.name
  m.onBeforeCompile=(s,r)=>{
   base(s,r)
   Object.assign(s.uniforms,{valleyField:{value:field},silhouette:{value:shadow},litLevel:u.lampLevel})
   s.vertexShader='varying vec2 valleyXZ;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    valleyXZ=position.xz;`)
   s.fragmentShader='uniform sampler2D valleyField,silhouette; uniform float litLevel; varying vec2 valleyXZ;\n'+s.fragmentShader
    .replace('#include <lights_fragment_end>',`
      #include <lights_fragment_end>
      vec2 proj=(valleyXZ-vec2(256.,-224.))/448.;
      float farMask=smoothstep(17.,31.,distance(cameraPosition.xz,valleyXZ))*smoothstep(260.,268.,valleyXZ.x);
      float sunMask=1.-texture2D(silhouette,proj).r*farMask;
      reflectedLight.directDiffuse*=sunMask;
      reflectedLight.directSpecular*=sunMask;
    `)
    .replace('#include <opaque_fragment>',`
      vec2 shade=texture2D(valleyField,(valleyXZ-vec2(256.,-224.))/448.).rg;
      outgoingLight*=1.-shade.r*.46;
      outgoingLight+=shade.g*litLevel*vec3(1.,.59,.23)*(.095+diffuseColor.rgb*1.6);
      #include <opaque_fragment>
    `)
   if(dust){
    s.uniforms.gravel={value:tex.mineral}
    s.uniforms.rainLevel=u.streetWet
    s.vertexShader='attribute vec2 rim; varying vec2 edgeUV;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n edgeUV=rim;')
    s.fragmentShader='uniform sampler2D gravel; uniform float rainLevel; varying vec2 edgeUV;\n'+s.fragmentShader
     .replace('#include <color_fragment>',`#include <color_fragment>
      vec4 grain=texture2D(gravel,valleyXZ*.87);
      float erosion=texture2D(gravel,valleyXZ*.137).a;
      float boundary=max(abs(edgeUV.x),abs(edgeUV.y));
      if(boundary>.931+.075*erosion+.045*(grain.b-.45))discard;
      vec3 mixStone=mix(vec3(.7,.73,.73),vec3(1.14,1.19,1.3),erosion);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.45,.39,.16))),.39)*mixStone*(.64+.69*grain.b)*(1.-rainLevel*.42);
     `)
   }
  }
  if(dust){
   const g=o.geometry,uv=new Float32Array(g.attributes.position.count*2)
   for(let i=0;i<uv.length;i+=8)uv.set([-1,-1,1,-1,1,1,-1,1],i)
   g.setAttribute('rim',new T.BufferAttribute(uv,2))
  }
 })
}
