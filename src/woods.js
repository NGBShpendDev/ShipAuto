import {fleet} from './fleet.js'
import {leafLight} from './surfaces.js'
import {sin,cos,PI,hypot,abs,road,ground,block,buildings} from './layout.js'
export function grow({T,scene,grove,tex,put,box,wood,low,rnd,breeze}){
 const C=T.Color
 // Stem, limbs and clusters share the original Poly Haven scan coordinates.
 const part=name=>grove.getObjectByName(name).geometry
 const stem=part('Heartwood'),limbs=part('Branch'),canopy=part('Sprigs'),lightCrown=part('Distant')
 for(const g of [stem,limbs,canopy,lightCrown])g.userData.tileSize=25
 const bark=new T.MeshStandardMaterial({map:tex.bark,roughness:.95,color:0x958776})
 // Crop the botanical atlas to the spray of leaves. The remaining strip
 // contains trunk samples that should never appear on a crown.
 for(const g of [canopy,lightCrown]){
  const uv=g.attributes.uv
  for(let i=0;i<uv.count;i++){
   uv.setXY(i,(uv.getX(i)-.151)*1.075+.009,.405+uv.getY(i)*.843)
  }
 }
 const leaves=new T.MeshLambertMaterial({map:tex.leaf,side:T.DoubleSide,alphaTest:.45,alphaToCoverage:!low})
 leaves.onBeforeCompile=s=>{
  s.uniforms.wind=breeze
  s.vertexShader='varying float lightField; uniform float wind;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   vec2 seed=instanceMatrix[3].xz;
   lightField=clamp(.31+(position.y-1.28)*.224+length(position.xz)*.142+.081*sin(dot(position,vec3(4.,7.,2.))),.24,1.25);
   float flutter=wind*1.7+dot(seed,vec2(.3,.45))+position.y;
   transformed.x+=position.y*.007*sin(flutter)+.008*sin(3.5*flutter+position.x*7.);
   transformed.z+=.014*sin(flutter*.69+position.z*2.);
  `)
  // Broad light across the crown, with translucent rim lighting on back-facing leaves.
  s.fragmentShader='varying float lightField;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   diffuseColor.rgb*=lightField*mix(vec3(.58,.73,.54),vec3(.84,.85,.86),lightField);
  `).replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
   normal=normalize(normal*.64+mat3(viewMatrix)*vec3(.04,1.,.03));`)
  leafLight(s)
 }
 const distant=new T.MeshLambertMaterial({map:tex.tree,side:T.DoubleSide,alphaTest:.38})
 const billboard=new T.PlaneGeometry()
 billboard.userData.tileSize=92
 billboard.userData.distant=true
 function tree(x,z,h,pine=false,bush=false){
  const y=ground(x,z)-.08,turn=rnd()*6.28
  const nearby=hypot(x,z)<47
  const tint=new C().setRGB(1.83+rnd()*.78,1.96+rnd()*.69,1.12+rnd()*.47)
  if(!bush)block(x,z,.046*h,.046*h,h)
  if(!nearby&&!bush){
   // Keep dimensional trees beside the drive to the ridge. Do not consume
   // extra layout random numbers, which would move downstream obstacles.
   if(!low&&abs(x-road(z))<17&&z> -160&&z<70){
    const sy=h/4.52,sx=sy*(pine?.77:1.23)
    for(const [g,m] of [[stem,bark],[limbs,bark],[lightCrown,leaves]]){
     put(g,m,x,y,z,sx,sy,sy,0,turn,0,m===leaves?tint.multiplyScalar(.52):null)
    }
    return
   }
   for(let j=0;j<2;j++)put(billboard,distant,x,y+h*.479,z,h*(pine?.81:1.39),h*1.05,1,0,j*PI/2+turn,0,tint)
   return
  }
  const sy=h/4.52,sx=sy*(bush?1.67:pine?.78:1.09+rnd()*.31),sz=sy*(bush?1.49:.898+rnd()*.22)
  const place=(g,m,color)=>put(g,m,x,y-(bush?h*.38:0),z,sx,sy,sz,0,turn,0,color)
  if(!bush){place(stem,bark);place(limbs,bark)}
  place(bush||low?lightCrown:canopy,leaves,tint.multiplyScalar(.46))
 }

 for(let [x,z,h] of [[-9,5,8.7],[4.38,-5.7,7.5],[-20.1,-8,11],[4.18,7.5,6.7],[16,-7,8.8],[28,-5,7.3],[17,13,9],[-5,12,11],[-15,15,12],[-18.65,-5.5,9],[3,-22,10],[18,-22,7],[30,11,9]])tree(x,z,h)
 for(let i=0;i<(low?78:172);i++){
  let x=rnd()*216-108,z=rnd()*370-233
  if(abs(x-road(z))<6||(abs(x)<35&&abs(z)<42))continue
  tree(x,z,5+rnd()*10,rnd()<.33)
 }
 for(let i=0;i<(low?240:670);i++){
  const x=rnd()*298-149,z=rnd()*417-270
  if(abs(x-road(z))<15||abs(x)<40&&abs(z)<54||hypot(x,z)<58)continue
  const h=6+rnd()*12
  if(abs(x)<116&&z>=-235&&z<=140)block(x,z,.038*h,.038*h,h)
  for(let j=0;j<2;j++)put(billboard,distant,x,ground(x,z)+h*.446,z,h*1.28,h,1,0,j*1.571+x,0,new C().setRGB(1.38+rnd(),1.54+rnd()*.43,1.12))
 }
 for(let i=0;i<84;i++){
  let x=rnd()*70-35,z=rnd()*94-57
  if(abs(x-road(z))<4.58||(x>-20&&x<6&&z<15&&z>-17)||buildings.some(([_,X,Z])=>abs(x-X)<6&&abs(z-Z)<6))continue
  tree(x,z,.58+rnd()*1.48,false,true)
 }
 for(let [x,z] of [[-8,-3],[-9,-2],[-8.3,-3.4],[4.7,4.4],[4.7,6.3],[4.82,-4.3],[4.85,-6.3],[.79,-5.75],[-7,8.5],[-6,8.4],[-1,8.5],[4,8.5],[15.64,-9]])tree(x,z,1.24+rnd(),false,true)
 // Narrow roadside poplars and pollarded fruit trees at the field edge.
 // Keep ornamental planting behind existing boundaries.
 for(const [x,z,h,w] of [[-4,-22,12,.48],[-6,-21,10.7,.44],[-8.6,-21.5,12.6,.4],[15.8,-33,12.4,.47],[16.45,-37,13.3,.45],[17.6,-40.5,11.2,.51],[24,13.3,4.9,1.68],[27,14.3,4.3,1.47],[31,13.7,5.2,1.47],[-12,17.1,5.8,1.49]]){
  const sy=h/4.52,sx=sy*w
  for(const [g,m] of [[stem,bark],[limbs,bark],[low?lightCrown:canopy,leaves]]){
   put(g,m,x,ground(x,z)-.1,z,sx,sy,sx*.84,0,x*2.16,0,m===leaves?new C().setRGB(1.03,1.28,.89):null)
  }
  block(x,z,.39,.39,h)
 }
 // Narrow bent blades, with root occlusion and a sunlit tip.
 const verts=[],cols=[],indices=[]
 for(let i=0;i<12;i++){
  let a=rnd()*6.28,x=rnd()-.5,z=rnd()-.5,dx=cos(a)*.014,dz=sin(a)*.014,h=.11+rnd()*.264,k=verts.length/3
  verts.push(x-dx,0,z-dz,x+dx,0,z+dz,x+dz*3,h*.61,z-dx*3,x+dz*3+dx,h*.61,z-dx*3+dz,x+dz*8,h,z-dx*8)
  cols.push(.22,.23,.13,.22,.23,.13,.81,.79,.6,.81,.79,.6,1,1,.83)
  indices.push(k,k+1,k+2,k+1,k+3,k+2,k+2,k+3,k+4)
 }
 const blade=new T.BufferGeometry()
 blade.setAttribute('position',new T.Float32BufferAttribute(verts,3));blade.setAttribute('color',new T.Float32BufferAttribute(cols,3));blade.setIndex(indices);blade.computeVertexNormals()
 blade.userData.groundCover=true
 const green=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})
 green.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
   normal=normalize(.24*normal+mat3(viewMatrix)*vec3(0.,1.,0.));`)
  shader.uniforms.wind=breeze
  shader.vertexShader='uniform float wind;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   transformed.x+=position.y*position.y*.6*sin(wind*2.+instanceMatrix[3].x*.75+instanceMatrix[3].z*.47);`)
 }
 const paving=fleet.filter(s=>s.flight||['flaka','deti','rrufe'].includes(s.id))
 for(let i=0;i<(low?5200:16800);i++){
  const x=rnd()*96-48,z=rnd()*140-85,d=abs(x-road(z))
  if(d<4.29||(x> -19.5&&x<6.4&&z<14&&z> -16)||(x>13&&x<27&&z> -18&&z< -3)||buildings.some(([_,X,Z])=>abs(x-X)<5&&abs(z-Z)<4))continue
  const tint=new C().setHSL(.191+.039*sin(.61*x+sin(z))+.018*rnd(),.36+rnd()*.28,.235+rnd()*.205)
  const scale=rnd()*.87+.39,yaw=6.28*rnd()
  if(x>13&&x<17.42&&z>7.5&&z<20.38)continue
  if(paving.some(s=>abs(x-s.x)<(s.flight?4:1.98)&&abs(z-s.z)<(s.flight?4:3.15)))continue
  put(blade,green,x,ground(x,z)-.033,z,1,scale,1,0,yaw,0,tint)
 }
 // Short grazed sward with taller tussocks against the paddock rails.
 const random=T.MathUtils.seededRandom
 random(3774)
 for(let i=0;i<(low?2400:9400);i++){
  const x=15.2+random()*22,z=-.7+random()*14
  const patch=.5+.24*sin(2.6*x+sin(1.8*z))+.26*cos(2*z-x*.5)
  if(random()>.63+.5*patch)continue
  const fringe=Math.max(0,1-Math.min(abs(z-11),abs(x-16),abs(x-30))*1.6)
  const tint=new C().setHSL(.158+.062*patch+.014*random(),.4+random()*.24,.19+.095*random()+.047*patch)
  if(x<16&&z>7.5||x<17.42&&z>11.23)continue
  put(blade,green,x,ground(x,z)-.016,z,.59,.24+patch*.42+fringe*.61+random()*.2,.64,0,6.28*random(),0,tint)
 }
 return {stem,limbs,canopy,lightCrown,bark,leaves}
}
