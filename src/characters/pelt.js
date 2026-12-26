import {strandWind} from '../wind.js'
import * as T from 'three'

const brushes=new WeakMap()
const V=T.Vector3
// Sample the original coat in bind space. Each tapered lock inherits the
// joint weights and atlas colour under its root. Reuse it across outfits.
function groom(g,head){
 if(brushes.has(g))return brushes.get(g)
 const {position,normal,uv,skinIndex,skinWeight}=g.attributes
 const out={coatZone:[],position:[],normal:[],uv:[],color:[],skinIndex:[],skinWeight:[]}
 let seed=head?731:741
 const random=()=>((seed=seed*16807%2147483647)/2147483647)
 const A=new V(),B=new V(),C=new V(),P=new V(),N=new V(),D=new V(),W=new V(),tmp=new V()
 for(let j=0;j<g.index.count;j+=3){
  const ids=[g.index.getX(j),g.index.getX(j+1),g.index.getX(j+2)]
  A.fromBufferAttribute(position,ids[0])
  B.fromBufferAttribute(position,ids[1]).sub(A)
  C.fromBufferAttribute(position,ids[2]).sub(A)
  const count=Math.min(160,Math.floor(random()+tmp.crossVectors(B,C).length()*(head?23300:11300)))
  for(let k=0;k<count;k++){
   const u=Math.sqrt(random()),v=u*random(),bary=[1-u,u-v,v]
   P.copy(A).addScaledVector(B,u-v).addScaledVector(C,v)
   const ax=Math.abs(P.x)
   if(head?(P.z>.073||ax>.116&&P.y<1.85):(P.y<.16||ax>.834||P.y>.76&&P.y<1.59&&ax<.185))continue
   const weights=new Map()
   N.set(0,0,0)
   let tx=0,ty=0
   for(let i=0;i<3;i++){
    const a=ids[i],b=bary[i]
    N.addScaledVector(tmp.fromBufferAttribute(normal,a),b)
    tx+=uv.getX(a)*b;ty+=uv.getY(a)*b
    for(let n=0;n<4;n++){
     const bone=skinIndex.getComponent(a,n)
     weights.set(bone,(weights.get(bone)||0)+skinWeight.getComponent(a,n)*b)
    }
   }
   N.normalize()
   const joints=Array.from(weights).sort((a,b)=>b[1]-a[1]).slice(0,4)
   const sum=joints.reduce((s,p)=>s+p[1],0)
   while(joints.length<4)joints.push([0,0])
   const arm=ax>.18&&P.y>1.23
   D.set(arm?Math.sign(P.x):.21*Math.sin(P.z*72),arm?-.37:-1,.17*Math.sin(P.x*77))
   D.addScaledVector(N,-D.dot(N)).normalize()
   W.crossVectors(D,N).normalize().applyAxisAngle(N,(random()-.5)*1.91)
   const length=(head?.0064:.0095)*(.53+random()*.87)
   const base=.0012+.0011*random(),tone=.76+random()*.37
   for(const q of [-1,1,0]){
    tmp.copy(P).addScaledVector(N,q?-.0007:length*.72).addScaledVector(W,q*base).addScaledVector(D,q?0:length)
    const shade=q?.72:1.25
    out.coatZone.push(arm?1:P.y<.85?2:0)
    out.position.push(tmp.x,tmp.y,tmp.z)
    out.normal.push(N.x,N.y,N.z)
    out.uv.push(tx,ty)
    out.color.push(shade*tone,shade*tone,shade*tone)
    for(const [bone,w] of joints){out.skinIndex.push(bone);out.skinWeight.push(w/sum)}
   }
  }
 }
 const result=new T.BufferGeometry()
 for(const [name,data] of Object.entries(out)){
  const Attribute=name==='skinIndex'?T.Uint16BufferAttribute:T.Float32BufferAttribute
  result.setAttribute(name,new Attribute(data,name==='coatZone'?1:name==='uv'?2:name.startsWith('skin')?4:3))
 }
 brushes.set(g,result)
 return result
}
export function undercoat(model,look){
 for(const name of ['BAYC_Fur_Cheetah_GEO','BAYC_Head_Cheetah_GEO']){
  const mesh=model.getObjectByName(name)
  if(!mesh?.isSkinnedMesh||!mesh.geometry.index)continue
  const geometry=groom(mesh.geometry,name.includes('Head'))
  const m=new T.MeshLambertMaterial({map:mesh.material.map,color:0xd7c8b9,side:T.DoubleSide,vertexColors:true})
  const sleeved=[3,5,8,10,12].includes(look.top)
  const trousers=!!look.bottom
  const cargos=!!look.pieces?.bottom
  m.customProgramCacheKey=()=>'guard'+sleeved+trousers+cargos
  m.onBeforeCompile=s=>{
   if(sleeved||trousers)s.vertexShader='attribute float coatZone;\n'+s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
    // Keep hairs beneath long sleeves or trousers inside the garment.
    if(${sleeved?'coatZone==1.':'false'}||${cargos?'position.y<1.04':trousers?'coatZone==2.':'false'})gl_Position=vec4(2.,2.,2.,1.);`)
   s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
   normal*=faceDirection;`)}
  const coat=new T.SkinnedMesh(geometry,m)
  coat.name='Guard hairs '+name
  coat.bind(mesh.skeleton,mesh.bindMatrix)
  coat.receiveShadow=true;coat.frustumCulled=false
  strandWind(coat,0,true)
  mesh.add(coat)
 }
}

// The heart frame and both smoked lenses share one atlas. Use its red
// channel to keep the lacquer separate from the convex optical surface.
function spectacles(m){
 m.roughness=.15
 m.metalness=0
 m.envMapIntensity=1.1
 m.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 opticalP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nopticalP=position;')
  s.fragmentShader='varying vec3 opticalP;\n'+s.fragmentShader
   .replace('#include <color_fragment>',`#include <color_fragment>
    float glass=(1.-smoothstep(.03,.12,diffuseColor.r-diffuseColor.g))*smoothstep(.09,.12,opticalP.z);
    vec2 center=vec2(opticalP.x-sign(opticalP.x)*.05,opticalP.y-1.87);
    diffuseColor.rgb*=mix(vec3(1.45,.85,.71),vec3(.24,.38,.48),glass);`)
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    vec3 dx=dFdx(vViewPosition),dy=dFdy(vViewPosition);
    vec3 east=normalize(cross(normal,dy)+vec3(.000001));
    vec3 up=normalize(cross(dx,normal)+vec3(.000001));
    normal=normalize(normal+glass*(east*center.x*2.6+up*center.y*4.6));`)
   .replace('#include <opaque_fragment>',`
    vec3 R=reflect(-normalize(vViewPosition),normal);
    vec3 ray=(vec4(R,0.)*viewMatrix).xyz;
    float band=smoothstep(-.17,.38,ray.y+.045*sin(ray.x*23.));
    float gleam=pow(max(0.,dot(R,normalize(vec3(-.44,.48,1.)))),142.);
    float brightness=clamp(length(irradiance)*.36,.05,1.);
    outgoingLight+=brightness*glass*(vec3(.105,.20,.29)*band+vec3(.8,.84,.9)*gleam);
    diffuseColor.a=mix(diffuseColor.a,.82,glass);
    #include <opaque_fragment>`)
 }
}

export function surface(m){
 const name=m.name
 if(/Heart_MAT/.test(name))return spectacles(m)
 const kind=/Fur/.test(name)?'fur':/Shorts|Hat/.test(name)?'weave':/Vest/.test(name)?'leather':/_Eye_MAT/.test(name)?'eye':/FlipFlop/.test(name)?'rubber':'skin'
 const [rough,metal,relief]={
  fur:[.97,0,1.19],leather:[.78,.11,1.09],weave:[1,0,.94],
  rubber:[.94,0,.66],skin:[.76,0,.73],eye:[.19,0,.32]
 }[kind]
 m.roughness=rough;m.metalness=metal
 if(m.normalMap)m.normalScale.multiplyScalar(relief)
 if(m.specularIntensity!==undefined)m.specularIntensity=kind==='eye'?1.17:kind==='fur'?.42:.84
 if(kind==='eye'){m.envMapIntensity=1.63;return}
 if(kind==='rubber'||kind==='skin')return
 const original=m.onBeforeCompile
 m.customProgramCacheKey=()=>kind+original.toString()
 m.onBeforeCompile=function(shader,renderer){
  original.call(this,shader,renderer)
  shader.vertexShader='varying vec3 clothP;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n clothP=position;')
  shader.fragmentShader='varying vec3 clothP;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec2 panel=vec2(clothP.x+.73*clothP.z,clothP.y-.36*clothP.z);
   float relief=sin(panel.x*1763.)*sin(panel.y*1541.);
   float resolve=1.-smoothstep(.0008,.005,length(fwidth(panel)));
   float grain=fract(51.39*fract(dot(floor(panel*720.),vec2(.069,.0058))))-.5;
   ${kind==='fur'?`
    float muzzle=smoothstep(1.62,1.69,clothP.y)*smoothstep(.093,.145,clothP.z);
    float grainDir=sin(1209.*panel.x+19.*sin(15.*panel.y)+4.*grain);
    float sheen=.76+.13*smoothstep(.12,1.63,clothP.y);
    vec2 skinUV=vec2(abs(clothP.x)+.37*clothP.z,clothP.y-.25*clothP.z);
    vec2 cell=skinUV*155.;
    float speck=fract(37.7*fract(dot(floor(cell),vec2(.681,.343))));
    float pore=1.-smoothstep(.05,.21,length(fract(cell)-vec2(.29+.42*speck,.66-.36*speck)));
    float chin=1.-smoothstep(1.746,1.84,clothP.y);
    float stubble=chin*resolve*(.15*pore*step(.38,speck)+.055*speck);
    vec3 skin=vec3(.87,.684,.546)*(.94+.13*grain*resolve-stubble);
    diffuseColor.rgb*=mix(vec3(.87,.79,.715)*(sheen+.105*resolve*grainDir),skin,muzzle);
   `:kind==='leather'?`
    float creases=sin(panel.y*61.+sin(23.*panel.x)*1.91);
    diffuseColor.rgb*=vec3(.72,.64,.59)*(.93+.11*creases+.27*grain*resolve);
   `:`
    diffuseColor.rgb*=.91+resolve*(.134*relief+.09*grain);
   `}
  `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
   roughnessFactor=clamp(roughnessFactor+grain*resolve*.15,${kind==='fur'?'.67':kind==='weave'?'.58':'.325'},.98);
  `)
  if(kind==='fur')shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    normal=normalize(mix(normal,nonPerturbedNormal,.68*muzzle)+vec3(grain,grainDir*.31,.0)*.088*resolve);
    roughnessFactor=mix(roughnessFactor,.57+.13*grain*resolve,muzzle);
   `).replace('#include <opaque_fragment>',`
    float rim=pow(1.-min(1.,abs(dot(normalize(vViewPosition),normal))),2.35);
    outgoingLight+=vec3(1.,.79,.53)*rim*(.16-.12*muzzle)*min(1.,length(irradiance)*.27);
    #include <opaque_fragment>`)
 }
}
