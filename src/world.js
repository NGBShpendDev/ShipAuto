import {suspension,weatherWind} from './wind.js'
import {stores} from './traversal.js'
import {meadowSurface} from './surfaces.js'
import * as T from 'three'
import {GLTFLoader} from '../vendor/loaders/GLTFLoader.js'
import {mergeGeometries} from '../vendor/utils/BufferGeometryUtils.js'
import {buildings,walls,block,road,ground,sin,cos,PI,abs,min,max,hypot,smooth} from './layout.js'
import {contact,dress} from './detail.js'
import {collection,reflectVillage} from './collection.js'
import {finishFleet,rainFilm} from './finishes.js'
import {wildlife} from './wildlife.js'
import {herd} from './livestock.js'
import {visibility,terrainRange} from './visibility.js'
import {puddleView} from './optics.js'
import {skyShader,sunPhase,illuminate,hangLanterns} from './daylight.js'
import {verge} from './verge.js'
import {mahalla,masonry,glazing} from './mahalla.js'
import {grow} from './woods.js'
const gltf=new GLTFLoader(),loader=new T.TextureLoader(),C=T.Color,V=T.Vector3
let seed=242
export function rnd(){seed=seed*16807%2147483647;return seed/2147483647}
const tex={}
const compactScans=new T.TextureLoader(new T.LoadingManager().setURLModifier(url=>
 url.startsWith('assets/scans/')?url+'?scaled':url))
const fullScans=loader
async function load(id,low){
 const loader=low||id==='alps'||id==='sky'?compactScans:fullScans
 const t=tex[id]=await loader.loadAsync('assets/scans/'+id+'.webp')
 t.wrapS=t.wrapT=T.RepeatWrapping
 if(!/[RN]$/.test(id))t.colorSpace=T.SRGBColorSpace
 t.anisotropy=4
}
// The outer meadow climbs as it leaves the playable ground.
function horizonGround(x,z){
 const v=Math.sqrt(max(0,-305-z)/325)
 return ground(x,z)+v*(12+9*sin(.042*x)*cos(.035*z))
}
function hipRoof(){
 const g=new T.BufferGeometry(),eave=[[-.5,0,.5],[.5,0,.5],[.5,0,-.5],[-.5,0,-.5]],a=[0,1,.2],b=[0,1,-.2]
 const [p,q,r,s]=eave
 g.setAttribute('position',new T.Float32BufferAttribute([p,q,a, q,r,b,q,b,a, r,s,b, s,p,a,s,a,b, p,s,r,p,r,q].flat(),3))
 g.computeVertexNormals()
 return g
}
function farWindows(m,lamps){
 m.customProgramCacheKey=()=>'far-quarter'
 m.onBeforeCompile=s=>{
  s.uniforms.farLamps=lamps
  s.vertexShader='varying vec3 farPos,farFace;varying float farTop;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   farPos=(instanceMatrix*vec4(position,1.)).xyz;farFace=normal;
   farTop=(.5-position.y)*length(instanceMatrix[1].xyz);`)
  s.fragmentShader='uniform float farLamps;varying vec3 farPos,farFace;varying float farTop;\n'+s.fragmentShader
   .replace('#include <color_fragment>',`#include <color_fragment>
    float along=abs(farFace.x)>.5?farPos.z:farPos.x;
    vec2 bay=vec2(along/2.7,farTop/3.);
    vec2 pane=abs(fract(bay)-.5),soft=fwidth(bay)+.02;
    vec2 cut=1.-smoothstep(vec2(.2,.25)-soft,vec2(.2,.25)+soft,pane);
    float farPane=cut.x*cut.y*step(abs(farFace.y),.5);
    float lived=smoothstep(.76,1.,fract(sin(dot(floor(bay),vec2(12.7,71.3))+floor(farPos.z*.05)*3.1)*4371.3));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.07,.085,.1),farPane*.8)*(1.-.45*farLamps);`)
   .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
    totalEmissiveRadiance+=vec3(1.,.58,.25)*farPane*lived*farLamps*2.2;`)
 }
}
export async function world(scene,renderer,low,onLoad){
 const maps={stone:3.2,brick:2.6,tile:2.7,oak:2.5,lime:3.4,grass:6.1,road:4.5,dust:3.4,court:2.38}
 const ids=['tree','flag','sky','alps','bark','leaf','fir',...Object.keys(maps).flatMap(k=>[k,k+'N',k+'R'])]
 const assets=['village','stock','openape/art/hero/ape','grove','mahalla','wildlife'].map(id=>gltf.loadAsync('assets/'+id+'.glb')).concat(collection(scene),
  gltf.loadAsync('assets/craft/lantern.glb'),loader.loadAsync('assets/craft/mineral.png'),
  gltf.loadAsync('assets/craft/terrace.glb'),gltf.loadAsync('assets/craft/loggia.glb'),ids.map(id=>load(id,low)))
 let done=0
 onLoad?.(done,assets.length)
 const [kit,animals,ape,grove,trim,fauna,cast,fixture,mineral,beds,geraniums]=await Promise.all(assets.map(async task=>{
  const asset=await task
  onLoad?.(++done,assets.length)
  return asset
 }))
 mineral.wrapS=mineral.wrapT=T.RepeatWrapping
 mineral.anisotropy=low?1:4
 tex.mineral=mineral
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
  side:T.BackSide,depthWrite:false,uniforms:{cloud:{value:tex.sky},alps:{value:tex.alps},rain:{value:0},flash:{value:0},night:{value:0},gold:{value:0},twilight:{value:0},practicals:{value:0},sunDir:{value:new V(.82,.37,.49)},drift:{value:0}},
  vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:skyShader
 }))
 // Let depth testing reject hidden sky pixels before sampling the panorama.
 sky.renderOrder=1000;scene.add(sky)
 const env=document.createElement('canvas');env.width=1024;env.height=512;env.getContext('2d').drawImage(tex.sky.image,0,0,1024,512)
 scene.environment=new T.CanvasTexture(env);scene.environment.mapping=T.EquirectangularReflectionMapping;scene.environment.colorSpace=T.SRGBColorSpace;scene.environmentIntensity=.39
 const sunOffset=new V(46,20.7,27.5),moon=new V(-31.8,28.2,46.8)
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
 sky.material.uniforms.hazeColor={value:scene.fog.color}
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
 meadowSurface(mats.grass,tex,sky.material.uniforms.rain)
 surface(mats.grass,320,240,(u,v)=>{
  let x=u*430-215,z=v*540-305
  return [x,z,-.053-.19*(1-smooth((abs(x-road(z))-5)/2))*smooth((abs(z)-30)/18),x+.35*sin(z*.6),z+.51*cos(x*.39),.85+.18*sin(.25*x)*cos(.34*z)+rnd()*.29]
 })
 // Continue the meadow past the playable bounds until it disappears into
 // distance fog. The first ring shares the original terrain edge samples.
 for(const s of [-1,1]){
  for(const alongZ of [true,false]){
   surface(mats.grass,28,alongZ?320:240,(u,v)=>{
    if(alongZ?s>0:s<0)u=1-u
    const margin=v*v*325
    const x=alongZ?s*(215+margin):(u-.5)*(430+margin*2)
    const z=alongZ?(u-.5)*(540+margin*2)-35:s*(270+margin)-35
    return [x,z,-.054+v*(12+9*sin(.042*x)*cos(.035*z)),x+.35*sin(z*.6),z+.51*cos(x*.39),.95]
   })
  }
 }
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
 masonry(mats,tex,sky.material.uniforms.practicals)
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
 // Paved pull-in beside the paddock. Widen beyond the fence corner
 // so the passenger has a clear path from the nearside door.
 yard(14.5,13.95,2.8,12.5)
 yard(16.58,15.38,1.38,7.9)
 for(const z of [10.62,16.78]){
  box(cream,14.59,.012,z,2.49,.006,.071)
  box(cream,13.38,.012,z+Math.sign(13.7-z)*.33,.07,.006,.69)
 }
 for(const z of [11.9,13.1,14.3,15.5])box(cream,13.38,.012,z,.07,.006,.56)
 box(iron,15.72,1.11,9.6,.061,2.22,.061)
 for(const s of [-1,1])sign(15.72-.036*s,2,9.6+.036*s,.61,.67,['P','TAXI'],s===1?-PI/4:3*PI/4,'#124377')
 block(15.72,9.6,.08,.08,2.28)
 box(iron,6.18,1.36,-11.11,.068,2.72,.068)
 for(const s of [-1,1])sign(6.18+.036*s,2.45,-11.11-.046*s,.78,.55,['BUS 07','QENDËR'],s===1?2.48:2.48-PI,'#08615e')
 block(6.18,-11.11,.08,.08,2.72)
 verge({put,box,iron,mats,low})
 const wind=suspension()
 mahalla({lib:trim.scene,mats,tex,put,sign,box,iron,wind})
 // Timber stores beside the workshop and pasture. The top board and
 // collision use the same dimensions so the lip can support a character.
 const siding=mats.oak.clone(),cap=mats.oak.clone()
 siding.color.setHex(0xa09179)
 cap.color.setHex(0xdec39a)
 for(const {x,z,w,d,h} of stores){
  block(x,z,w,d,h)
  texturedBox(mats.stone,x,.095,z,w-.03,.19,d-.03)
  box(black,x,h*.5,z,w-.105,h-.12,d-.105)
  for(const sign of [-1,1]){
   for(let i=0;i<13;i++){
    const y=.19+(i+.5)*(h-.32)/13,size=(h-.32)/13-.008
    box(siding,x,y,z+sign*(d/2-.038),w-.07,size,.058)
    box(siding,x+sign*(w/2-.038),y,z,.058,size,d-.07)
   }
   for(const face of [-1,1])box(wood,x+sign*(w*.5-.069),h/2,z+face*(d*.5-.069),.138,h-.085,.138)
   const X=x+sign*w*.245
   for(let i=0;i<8;i++)box(cap,X+(i-3.5)*(w*.45/8),1.036,z-d/2-.01,w*.45/8-.007,1.79,.055)
   for(const y of [.34,1.73]){
    box(wood,X,y,z-d/2-.054,w*.45,.128,.046)
    box(iron,X+sign*w*.16,y,z-d/2-.087,.45,.058,.023)
   }
   box(wood,X,1.035,z-d/2-.051,Math.hypot(1.28,.42*w),.1,.04,0,0,sign*Math.atan2(1.28,.42*w))
   box(iron,x+sign*.154,1.05,z-d/2-.117,.042,.244,.067)
  }
  for(let i=0;i<16;i++)box(cap,x,h-.062,z+d*((i+.5)/16-.5),w+.012,.124,d/16-.006)
  for(const s of [-1,1])box(iron,x,h-.161,z+s*d/2,w,.064,.027)
 }
 sign(24,3.39,-8.29,5.5,.99,['ARMË  •  FADIL'],0,'#652e20')
 sign(-10.81,3.14,0,4.21,.71,['AUTO SERVIS'],PI/2,'#324251')
 const cars=cast.cars,car=cars[0],wheels=car.wheels
 // Place the parking paint relative to each vehicle's delivery point.
 const amber=solid(0xf4b239),apron=mats.stone.clone()
 apron.color.setHex(0x5f6266)
 for(const {spec:s} of cars){
  if(s.flight){
   const {x,z}=s
   texturedBox(apron,x,-.051,z,7.57,.116,7.43)
   mesh(new T.RingGeometry(2.981,3.083,80),cream,x,.01,z).rotation.x=-PI/2
   for(const k of [-1,1]){
    box(amber,x+k*.97,.011,z,.33,.004,3.26)
    for(const n of [-1,1]){
     box(amber,x+k*3.35,.011,z+n*2.96,.12,.004,.87)
     box(amber,x+k*2.96,.011,z+n*3.35,.87,.004,.12)
    }
   }
   box(amber,x,.011,z,2,.004,.32)
  }else if(['flaka','deti','rrufe'].includes(s.id)){
   texturedBox(apron,s.x,-.051,s.z,3.54,.116,5.89)
   for(const k of [-1,1])box(cream,s.x+k*1.691,.011,s.z,.054,.004,5.16)
   box(amber,s.x,.011,s.z-2.56,2.25,.004,.09)
  }
 }
 for(let [x,z] of [[15.63,-18.8],[road(-117)+4.5,-117]]){
  const y=ground(x,z)
  for(let a of [-1,1]){
   box(iron,x+a,y+1.2,z,.069,2.4,.069)
   block(x+a,z,.069,.069,2.4)
  }
  sign(x,y+2.2,z,3.32,1.17,['↑   Prishtina','Gjlian   →'])
 }
 const light=new T.PointLight(0xffad60,13,7);light.position.set(-4,2.51,-10);scene.add(light)
 const shopLight=light.clone();shopLight.position.set(24,2.6,-10.6);scene.add(shopLight)
 const lanternLight=hangLanterns(scene,fixture.scene,wind)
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
   block(X,Z,.16,.16,1.3)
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
 // The far quarter is a skyline of tiled roofs. Its windows come from the shader.
 const distant=solid(0xb3a796,{roughness:.95}),farRoof=solid(0x9a5a43,{roughness:.9})
 farWindows(distant,sky.material.uniforms.practicals)
 const farWall=new T.BoxGeometry(),hip=hipRoof()
 farWall.userData.distant=hip.userData.distant=true
 for(let i=0;i<130;i++){
  const x=rnd()*230-123,z=-280-rnd()*60,h=5.4+3*Math.round(Math.pow(rnd(),2.2)*4)
  const w=7+rnd()*7,d=7+rnd()*8,tone=rnd(),y=horizonGround(x,z)
  const shade=new C().setHSL(.075+.03*Math.sin(i*2.7),.12+.16*tone,.5+.3*tone)
  put(farWall,distant,x,y+h/2-1,z,w,h+2,d,0,0,0,shade)
  put(hip,farRoof,x,y+h,z,w+1,1.5+w*.16,d+1,0,0,0,new C().setScalar(.68+.4*tone))
 }
 const detail=dress({mesh,box,put,tex,mats,wood,iron,black,cream,solid,rnd,scene,sign})
 const breeze={value:0}
 const woodland=grow({T,scene,grove:grove.scene,tex,put,box,wood,low,rnd,breeze})
 function instance(g,m,items){
  const batch=new T.InstancedMesh(g,m,items.length)
  items.forEach(([matrix,tint],i)=>{batch.setMatrixAt(i,matrix);if(tint)batch.setColorAt(i,tint)})
  if(m.suspension){
   batch.name='Balcony · '+(g===cube?'cords':'peppers')
   wind.bind(batch,m.suspension)
  }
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
 weather.groundLevel={value:0}
 const culling=visibility(scene,sun,cars,cast.people.group)
 const receivers=surfaces.filter(o=>o.material===mats.road||o.material===mats.court)
 const pool=puddleView(renderer,scene,low,weather.rain,surfaces,culling,receivers)
 for(const m of [mats.court,mats.road])rainFilm(m,tex.dust,weather.rain,breeze,pool.uniforms,m===mats.road,mineral,weather.practicals)
 if(!low&&renderer.extensions.has('EXT_color_buffer_float')){
  sun.position.copy(sunOffset)
  await reflectVillage(renderer,scene,cars)
 }
 const reflections=finishFleet(cars,tex,weather.rain,weather.night)
 return {woodland,geraniums:geraniums.scene.getObjectByProperty('isMesh',true).geometry,flower:beds.scene.getObjectByProperty('isMesh',true).geometry,scans:tex,culling,puddles:pool.draw,cast,people:cast.people,detail,car,cars,wheels,ape:ape.scene,sky,stock,update(t,dt,focus,wet,floor=ground,night=false,minute=1122){
  const phase=sunPhase(minute),{arc,elevation:altitude}=phase
  sunOffset.set(-Math.cos(arc)*49,6+43*altitude,27.5).lerp(moon,weather.night.value)
  weather.sunDir.value.copy(sunOffset)
  weather.drift.value=t*.00027
  const x=Math.round(focus.x*8)/8,z=Math.round(focus.z*8)/8
  sun.target.position.set(x,floor(x,z),z);sun.position.copy(sun.target.position).add(sunOffset)
  weather.groundLevel.value=sun.target.position.y
  cast.people.update(t,dt,focus,floor);detail.update(t,weather.rain.value);breeze.value=t;stock(t,dt,focus)
  meadow(t,dt,focus,wet>.5,night>.5)
  const a=sky.material.uniforms.rain
  a.value+=((wet?1:0)-a.value)*(1-Math.exp(-dt*1.7))
  const n=sky.material.uniforms.night
  n.value+=(Number(night)-n.value)*(1-Math.exp(-dt*3))
  const glow=illuminate(scene,sun,hemi,weather,phase)
  weatherWind(t,a.value);wind.step(t,dt,a.value)
  lanternLight(glow)
  for(const [i,lamp] of windowLights.entries())lamp.intensity=(i===3?15:24)*glow+(i===3?0:1.3+2.5*a.value)
  reflections()
  for(let m of [mats.stone]){
   m.roughness=.92-.51*a.value;m.metalness=0
   m.color.setScalar(1-.48*a.value)
  }
 }}
}

