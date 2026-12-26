import * as T from 'three'
import {GLTFLoader} from '../vendor/loaders/GLTFLoader.js'
import {mergeGeometries} from '../vendor/utils/BufferGeometryUtils.js'
import {buildings,walls,block,road,ground,sin,cos,PI,abs,min,max,hypot,smooth,clamp} from './layout.js'
import {contact,dress} from './detail.js'
import {collection,reflectVillage} from './collection.js'
import {finishFleet,rainFilm} from './finishes.js'
import {wildlife} from './wildlife.js'
import {herd} from './livestock.js'
import {visibility,terrainRange} from './visibility.js'
import {puddleView} from './optics.js'
import {verge} from './verge.js'
import {mahalla,masonry,glazing} from './mahalla.js'
import {grow} from './woods.js'
const gltf=new GLTFLoader(),loader=new T.TextureLoader(),C=T.Color,V=T.Vector3
let seed=242
export function rnd(){seed=seed*16807%2147483647;return seed/2147483647}
const tex={}
async function load(id){
 const t=tex[id]=await loader.loadAsync('assets/scans/'+id+'.webp')
 t.wrapS=t.wrapT=T.RepeatWrapping
 if(!/[RN]$/.test(id))t.colorSpace=T.SRGBColorSpace
 t.anisotropy=4
}
export async function world(scene,renderer,low){
 const maps={stone:3.2,brick:2.6,tile:2.7,oak:2.5,lime:3.4,grass:6.1,road:4.5,dust:3.4,court:2.38}
 const ids=['tree','flag','sky','alps','bark','leaf','fir',...Object.keys(maps).flatMap(k=>[k,k+'N',k+'R'])]
 const [kit,animals,ape,grove,trim,fauna,cast]=await Promise.all(['village','stock','openape/art/hero/ape','grove','mahalla','wildlife'].map(id=>gltf.loadAsync('assets/'+id+'.glb')).concat(collection(scene),ids.map(load)))
 const mats={}
 for(const [key,size] of Object.entries(maps)){
  let [map,normalMap,roughnessMap]=['','N','R'].map(k=>tex[key+k])
  for(const t of [map,normalMap,roughnessMap]){t.repeat.set(1/size,1/size);if(key==='tile')t.rotation=PI/2}
  roughnessMap.channel=0
  mats[key]=new T.MeshStandardMaterial({map,normalMap,roughnessMap,aoMap:roughnessMap,roughness:.96,normalScale:new T.Vector2(.86,.86)})
 }
 mats.stucco=mats.lime
 mats.stucco.normalScale.set(.58,.58)
 const sky=new T.Mesh(new T.SphereGeometry(610,64,36),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,uniforms:{cloud:{value:tex.sky},alps:{value:tex.alps},rain:{value:0},night:{value:0},sunDir:{value:new V(.82,.37,.49)},drift:{value:0}},
  vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec3 v;uniform sampler2D cloud,alps;uniform float rain,night,drift;uniform vec3 sunDir;
   void main(){vec3 d=normalize(v);vec2 uv=vec2(.5+atan(d.z,d.x)/6.283185,.5+asin(d.y)/3.14159);
   vec3 a=texture2D(alps,vec2(uv.x+.23,clamp(.5+(uv.y-.5)*.81,.494,.99))).rgb;
   vec3 b=texture2D(cloud,vec2(uv.x+.32+drift,.5+abs(uv.y-.5))).rgb;
   float air=smoothstep(.175,.32,a.b-a.r*.48)*smoothstep(.498,.525,uv.y);
   vec3 mountains=mix(a*vec3(.53,.57,.65),vec3(.71,.67,.58),.34);
   vec3 col=mix(mountains,b*vec3(1.76,1.38,1.04),max(air,smoothstep(.573,.63,uv.y)));
   float facing=max(0.,dot(d,normalize(sunDir)));
   col+=vec3(1.76,1.08,.42)*pow(facing,24.)+vec3(5.,3.42,1.37)*pow(facing,380.)+vec3(21.,16.,8.)*smoothstep(.99989,.99996,facing);
   vec2 cell=vec2(uv.x*741.,uv.y*395.);
   float seed=fract(sin(dot(floor(cell),vec2(19.33,78.21)))*43210.5);
   float stars=smoothstep(.993,1.,seed)*(1.-smoothstep(.0,.28,length(fract(cell)-.5)))*smoothstep(.15,.52,d.y);
   float moon=max(0.,dot(d,normalize(vec3(-.53,.47,.78))));
   vec3 skyNight=vec3(.005,.013,.035)+col*.012+vec3(.53,.68,.92)*(stars+pow(moon,150.)*.19+smoothstep(.99977,.99987,moon)*2.)*(1.-rain);
   gl_FragColor=vec4(mix(mix(col,vec3(.18,.226,.27)+col*.16,rain),skyNight,night),1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`}))
 // Let depth testing reject hidden sky pixels before sampling the panorama.
 sky.renderOrder=1000;scene.add(sky)
 const env=document.createElement('canvas');env.width=1024;env.height=512;env.getContext('2d').drawImage(tex.sky.image,0,0,1024,512)
 scene.environment=new T.CanvasTexture(env);scene.environment.mapping=T.EquirectangularReflectionMapping;scene.environment.colorSpace=T.SRGBColorSpace;scene.environmentIntensity=.39
 const nightFog=new T.Color(0x182943),dusk=new C(0xffcc94),moon=new C(0x99b7f8),overcast=new C(0xe2efff)
 const sunOffset=new V(46,20.7,27.5)
 const windowLights=[]
 for(const [x,y,z] of [[-4,2.5,-4.98],[-10.4,2.45,0],[24,2.76,-8.08],[2.4,3.9,-.4]]){
  const lamp=new T.PointLight(0xffad56,0,9,2);lamp.position.set(x,y,z)
  windowLights.push(lamp);scene.add(lamp)
 }
 const hemi=new T.HemisphereLight(0xc8dbff,0xb39675,1.11),sun=new T.DirectionalLight(0xffcb88,3.02)
 scene.add(hemi,sun,sun.target);sun.castShadow=true
 sun.shadow.mapSize.setScalar(low?1024:2048)
 Object.assign(sun.shadow.camera,{left:-23,right:23,top:23,bottom:-23,near:2,far:130})
 sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00027;sun.shadow.normalBias=.016;sun.shadow.radius=2.1
 scene.fog=new T.FogExp2(0xe8d5bc,.0046)
 function mesh(g,m,x,y,z,parent=scene){
  const o=new T.Mesh(g,m);o.position.set(x,y,z);o.receiveShadow=true;parent.add(o);return o
 }
 const solid=(color,extra={})=>new T.MeshStandardMaterial({color,...extra})
 const iron=solid(0x383932),cream=solid(0xd5c8aa),wood=solid(0x73543a),black=solid(0x211f1c),roof=solid(0xa95737)
 const batches=new Map(),cube=new T.BoxGeometry(),dummy=new T.Object3D()
 function put(g,m,x,y,z,w,h,d,rx=0,ry=0,rz=0,color=null){
  dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz);dummy.scale.set(w,h,d);dummy.updateMatrix()
  if(!batches.has(g))batches.set(g,new Map())
  const list=batches.get(g)
  if(!list.has(m))list.set(m,[])
  list.get(m).push([dummy.matrix.clone(),color])
 }
 const box=(m,...args)=>put(cube,m,...args)
 function texturedBox(m,x,y,z,w,h,d){
  const g=new T.BoxGeometry(w,h,d),{uv,position:p,normal:n}=g.attributes
  for(let i=0;i<p.count;i++)uv.setXY(i,n.getX(i)?p.getZ(i):p.getX(i),n.getY(i)?p.getZ(i):p.getY(i))
  const o=mesh(g,m,x,y,z);o.castShadow=true;return o
 }
 // Meters along the road stay continuous through every bend.
 const surfaces=[]
 function surface(mat,rows,cols,point){
  const g=new T.PlaneGeometry(1,1,cols,rows),{position:p,uv}=g.attributes,colors=[]
  for(let i=0;i<p.count;i++){
   let [x,z,dh,u,v,k]=point(i%(cols+1)/cols,Math.floor(i/(cols+1))/rows)
   p.setXYZ(i,x,ground(x,z)+dh,z);uv.setXY(i,u,v)
   let tint=k??1
   colors.push(tint,tint,tint)
  }
  mat.vertexColors=true;g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals()
  const groundMesh=mesh(g,mat,0,0,0)
  if(rows>100)terrainRange(groundMesh,rows,cols)
  surfaces.push(groundMesh)
  return groundMesh
 }
 mats.grass.color.set(0xd3ed9d)
 surface(mats.grass,320,240,(u,v)=>{
  let x=u*430-215,z=v*540-305
  return [x,z,-.053-.19*(1-smooth((abs(x-road(z))-5)/2))*smooth((abs(z)-30)/18),x+.35*sin(z*.6),z+.51*cos(x*.39),.85+.18*sin(.25*x)*cos(.34*z)+rnd()*.29]
 })
 for(let [m,w,y] of [[mats.dust,4.3,-.02],[mats.road,3.27,.004]]){
  surface(m,1200,20,(u,v)=>{
   const z=v*449-267,t=u*2-1
   const gravel=m===mats.dust
   const wear=gravel?.22*sin(z*.56)+.087*sin(z*4.28)+.1*cos(z*2.62):0
   const edge=gravel?.78-.29*cos(z*.61+t)*cos(z*.27)-.29*t*t:1.03-.27*t*t
   return [road(z)+t*(w+.041*sin(z*1.78)+.047*sin(z*.58)+wear),z,y,u*w*2,z,edge+.036*cos(u*31)+.068*sin(z*.42)]
  })
 }
 function yard(x,z,w,d){
  surface(mats.court,Math.ceil(d*2),Math.ceil(w*2),(u,v)=>{
   const a=x+w*(u-.5),b=z+d*(v-.5)
   let shade=1
   for(let [_,X,Z] of buildings)shade*=.59+.41*smooth((hypot(max(abs(a-X)-4.6,0),max(abs(b-Z)-4,0)))/1.4)
   return [a,b,.009,a,b,shade*(.8+rnd()*.18)]
  })
 }
 yard(-2.6,-3.5,18.4,25);yard(20,-10.5,13,15);yard(-12.2,0,3,6)
 masonry(mats,tex)
 const glass=glazing(false,sky.material.uniforms.night),lit=glazing(true,sky.material.uniforms.night)
 kit.scene.traverse(o=>{
  if(!o.isMesh)return
  const key=o.material.name
  if(mats[key])o.material=mats[key]
  if(key==='lit')o.material=lit
  if(key==='glass')o.material=glass
  if(key==='silver'){o.material.metalness=.66;o.material.roughness=.245}
  o.castShadow=o.receiveShadow=true
 })
 for(const [name,x,z,r] of buildings){
  const house=kit.scene.getObjectByName(name)
  for(const part of house.children){
   let mat=part.material
   let tint=mat===mats.stucco?new C().setHSL(.039+rnd()*.054,.16+rnd()*.27,.752+rnd()*.24):null
   put(part.geometry,mat,x,ground(x,z),z,1,1,1,0,r*PI/2,0,tint)
  }
 }
 for(const [x,z,w,d,h] of walls){
  texturedBox(mats.stone,x,h/2-.06,z,w,h+.12,d)
  let n=Math.ceil(max(w,d)/.98)
  for(let i=0;i<n;i++)box(cream,x+(w>d?w*((i+.5)/n-.5):0),h+.02,z+(d>w?d*((i+.5)/n-.5):0),w>d?w/n-.012:w+.075,.11,d>w?d/n-.012:d+.075)
 }
 function sign(x,y,z,w,h,lines,rot=0,bg='#283b35'){
  const c=document.createElement('canvas');c.width=1024;c.height=Math.floor(1024*h/w)
  const ctx=c.getContext('2d');ctx.fillStyle=bg;ctx.fillRect(0,0,c.width,c.height);ctx.strokeStyle='#e9dfbc';ctx.lineWidth=8;ctx.strokeRect(11,11,1002,c.height-22)
  ctx.fillStyle='#fff4dc';ctx.textAlign='center';ctx.textBaseline='middle'
  lines.forEach((s,i)=>{ctx.font='bold '+Math.floor(c.height/lines.length*.74)+'px Arial';ctx.fillText(s,512,(i+.54)*c.height/lines.length,928)})
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
  const o=mesh(new T.PlaneGeometry(w,h),solid(0xffffff,{map:t,side:T.DoubleSide}),x,y,z);o.rotation.y=rot
 }
 verge({put,box,iron,mats,low})
 mahalla({lib:trim.scene,mats,tex,put,sign,box,iron})
 sign(24,3.39,-8.29,5.5,.99,['ARMË  •  FADIL'],0,'#652e20')
 sign(-10.81,3.14,0,4.21,.71,['AUTO SERVIS'],PI/2,'#324251')
 const cars=cast.cars,car=cars[0],wheels=car.wheels
 for(let [x,z] of [[15.63,-18.8],[road(-117)+4.5,-117]]){
  const y=ground(x,z)
  for(let a of [-1,1])box(iron,x+a,y+1.2,z,.069,2.4,.069)
  sign(x,y+2.2,z,3.32,1.17,['↑   Prishtina','Gjlian   →'])
 }
 const light=new T.PointLight(0xffad60,13,7);light.position.set(-4,2.51,-10);scene.add(light)
 const shopLight=light.clone();shopLight.position.set(24,2.6,-10.6);scene.add(shopLight)
 const lampMat=solid(0xffe0aa,{emissive:0xffb259,emissiveIntensity:2.2})
 for(const [x,y,z] of [[-4,2.7,-10],[24,2.73,-10.6],[-4,2.58,-5.1],[-12,2.72,0]]){
  box(iron,x,y+.14,z,.47,.1,.47);box(lampMat,x,y,z,.28,.2,.28)
 }
 const wires=[]
 for(let i=-7;i<=5;i++){
  let z=i*27+6,x=road(z)+4.7,y=ground(x,z)
  box(wood,x,y+3.76,z,.194,7.88,.198);block(x,z,.2,.2,8)
  box(iron,x,y+7.38,z,2.22,.11,.11)
  for(let s of [-1,0,1]){
   box(cream,x+s*.92,y+7.55,z,.12,.23,.12)
   if(i===5)continue
   const X=road(z+27)+4.7,Y=ground(X,z+27)
   wires.push(new T.TubeGeometry(new T.CatmullRomCurve3([new V(x+s*.92,y+7.66,z),new V((x+X)/2+s*.92,(y+Y)/2+6.67,z+13.5),new V(X+s*.92,Y+7.66,z+27)]),12,.014,3,false))
  }
 }
 mesh(mergeGeometries(wires),black,0,0,0)
 const postTops=new Map()
 const timbers=[],plank=mats.oak.clone()
 plank.color.setHex(0xbdb1a0)
 for(let [x,z,n,dir] of [[16,1,6,0],[16,11,7,1],[30,-2,6,0],[-29,15,8,1],[16,-53,9,0],[-34,-53,12,0]]){
  for(let i=0;i<n;i++){
   let X=x+dir*i*2.22,Z=z+(1-dir)*i*2.22
   const y=ground(X,Z),lean=(rnd()-.5)*.1
   const post=texturedBox(plank,X,y+.62,Z,.143,1.34+lean,.156)
   post.rotation.set(.4*lean,X*.26,lean);timbers.push(post)
   const tip=new V(0,.67+lean*.5,0).applyEuler(post.rotation).add(post.position)
   postTops.set(X.toFixed(2)+','+Z.toFixed(2),tip)
   if(i===n-1)continue
   const rise=ground(X+dir*2.22,Z+(1-dir)*2.22)-y
   for(let h of [.54,.98]){
    const rail=texturedBox(plank,X+dir*1.11+(1-dir)*.092,y+h+rise*.5,Z+(1-dir)*1.11-dir*.092,2.23,.129,.056)
    rail.rotation.set(0,dir?0:-PI/2,Math.atan2(rise,2.22)+lean*.11,'YXZ');timbers.push(rail)
    box(iron,X+(1-dir)*.124,y+h,Z-dir*.124,.021,.021,.021)
   }
  }
  block(x+dir*(n-1)*1.11,z+(1-dir)*(n-1)*1.11,dir?(n-1)*2.22:.1,dir?.1:(n-1)*2.22,1.15)
 }
 const rails=mergeGeometries(timbers.map(o=>{
  o.updateMatrix();o.removeFromParent()
  return o.geometry.applyMatrix4(o.matrix)
 }))
 mesh(rails,plank,0,0,0).castShadow=true
 const distant=solid(0xb5aba0)
 for(let i=0;i<130;i++){
  const x=rnd()*230-123,z=-280-rnd()*60,h=7+Math.pow(rnd(),3)*39
  box(distant,x,h/2-3,z,5+rnd()*9,h,6+rnd()*12,0,0,0,new C().setScalar(.38+rnd()*.6))
 }
 const detail=dress({mesh,box,put,tex,mats,wood,iron,black,cream,solid,rnd,scene,sign})
 const breeze={value:0}
 grow({T,scene,grove:grove.scene,tex,put,box,wood,low,rnd,breeze})
 function instance(g,m,items){
  const batch=new T.InstancedMesh(g,m,items.length)
  items.forEach(([matrix,tint],i)=>{batch.setMatrixAt(i,matrix);if(tint)batch.setColorAt(i,tint)})
  if(g.userData.groundCover)surfaces.push(batch)
  batch.receiveShadow=true;batch.castShadow=!g.userData.groundCover&&!g.userData.distant;scene.add(batch)
 }
 for(const [g,group] of batches)for(const [m,items] of group){
  const size=g.userData.tileSize||(g.userData.groundCover?16:0)
  if(!size){instance(g,m,items);continue}
  // Frustum-cull patches independently so looking at the kulla doesn't
  // submit every blade in the pasture behind the camera.
  const tiles=new Map()
  for(const item of items){
   const e=item[0].elements,key=Math.floor(e[12]/size)+100*Math.floor(e[14]/size)
   if(!tiles.has(key))tiles.set(key,[])
   tiles.get(key).push(item)
  }
  for(const tile of tiles.values())instance(g,m,tile)
 }
 const stock=herd(animals.scene,scene,rnd)
 const meadow=wildlife(scene,fauna.scene,postTops)
 const weather=sky.material.uniforms
 const culling=visibility(scene,sun,cars,cast.people.group)
 const pool=puddleView(renderer,scene,low,weather.rain,surfaces,culling)
 for(const m of [mats.court,mats.road])rainFilm(m,tex.dust,weather.rain,breeze,pool.uniforms,m===mats.road)
 const drops=new Float32Array(9600),geo=new T.BufferGeometry()
 for(let i=0;i<drops.length;i+=6){
  const x=(rnd()-.5)*32,y=(rnd()-.5)*32,z=(rnd()-.5)*32,len=.076+.097*rnd()
  drops.set([x,y,z,x-len*.112,y+len,z],i)
 }
 geo.setAttribute('position',new T.BufferAttribute(drops,3))
 const rain=new T.LineSegments(geo,new T.LineBasicMaterial({transparent:true,opacity:.28,color:0xc8ddff,depthWrite:false}));scene.add(rain)
 if(!low&&renderer.extensions.has('EXT_color_buffer_float')){
  sun.position.copy(sunOffset)
  rain.visible=false
  reflectVillage(renderer,scene,cars)
 }
 const reflections=finishFleet(cars,tex,weather.rain,weather.night)
 return {scans:tex,rain,culling,puddles:pool.draw,cast,people:cast.people,detail,car,cars,wheels,ape:ape.scene,sky,stock,update(t,dt,focus,wet,floor=ground,night=false,minute=1122){
  const arc=clamp((minute-345)/885,0,1)*PI
  const altitude=Math.sin(arc)
  sunOffset.set(-Math.cos(arc)*49,8+37*altitude,27.5)
  weather.sunDir.value.copy(sunOffset)
  weather.drift.value=t*.00027
  const x=Math.round(focus.x*8)/8,z=Math.round(focus.z*8)/8
  sun.target.position.set(x,floor(x,z),z);sun.position.copy(sun.target.position).add(sunOffset)
  cast.people.update(t,dt,focus,floor);detail.update(t);breeze.value=t;stock(t,dt,focus)
  meadow(t,dt,focus,wet>.5,night>.5)
  const a=sky.material.uniforms.rain
  a.value+=((wet?1:0)-a.value)*(1-Math.exp(-dt*1.7))
  const n=sky.material.uniforms.night
  n.value+=(Number(night)-n.value)*(1-Math.exp(-dt*3))
  sun.intensity=(4.68-4.33*a.value)*(1-.946*n.value)
  sun.color.copy(dusk).lerp(overcast,altitude*.62).lerp(overcast,a.value).lerp(moon,n.value)
  hemi.intensity=1.02-.59*n.value+.26*a.value
  scene.environmentIntensity=.63-.46*n.value
  for(const [i,lamp] of windowLights.entries())lamp.intensity=(i===3?14:26)*n.value+(i===3?0:1.6+3.9*a.value)
  reflections()
  scene.fog.color.setHex(0xe8d5bc).lerp(nightFog,n.value)
  scene.fog.density=.0044+.014*a.value
  rain.visible=a.value>.15
  rain.position.set(x,floor(x,z)+8,z)
  if(rain.visible){for(let i=0;i<drops.length;i+=6){
   const fall=dt*14-(drops[i+1]<-16?32:0)
   drops[i+1]-=fall;drops[i+4]-=fall
   const drift=dt*1.57-(drops[i]>16?32:0)
   drops[i]+=drift;drops[i+3]+=drift
  }geo.attributes.position.needsUpdate=true}
  for(let m of [mats.stone]){
   m.roughness=.96-.72*a.value;m.metalness=.03+.24*a.value
   m.color.setScalar(1-.48*a.value)
  }
 }}
}

