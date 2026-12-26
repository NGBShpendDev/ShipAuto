import * as T from 'three'
import {GLTFLoader} from '../../vendor/loaders/GLTFLoader.js'
import {dyes} from './catalog.js'
import {box,finish,line,oval} from './shapes.js'
import {fabricIndex,fitted} from './collections.js'

const meshes=new Map(),pending=new Map()
const loader=new GLTFLoader()
// Item IDs and receipts stay independent of the rendering assets.
export function modelsFor(a){
  const ape=a.model==='ape',top=fabricIndex(a,'top'),bottom=fabricIndex(a,'bottom'),shoe=fabricIndex(a,'shoes')
  const items={}
  if(top>=0){
    if(ape)items.top=[1,4,6,8].includes(top)?'jacket':'vest'
    else items.top=[5,7,6,1,12,15].includes(fitted(a,'top'))?'shirt':'jacket'
  }
  if((ape&&a.bottom===1)||(!ape&&bottom>=0))items.bottom='pants'
  if((ape&&a.shoes)||(!ape&&shoe>=0))items.shoes=ape?a.shoes===2?'boot':'runner':[1,2,3].includes(fitted(a,'shoes'))?'boot':'runner'
  if(a.hat===1||a.hat===9)items.hat='cap'
  if(a.hat===5)items.hat='trapper'
  if(a.hat===6)items.hat='boonie'
  if([4,7,8].includes(a.hat))items.hat='fedora'
  if(a.hat===10)items.hat='headset'
  if(a.glasses===6||a.glasses===8)items.glasses='goggles'
  if([1,5,7].includes(a.glasses))items.glasses='gala'
  if(a.neck===6)items.neck='scarf'
  if(a.neck===7)items.neck='pearl'
  if([1,2,5,8].includes(a.neck))items.neck='chain'
  if(a.ears>=4)items.ears=['drop','gem','stud'][a.ears-4]
  if(a.wrist===4||a.wrist===5)items.wrist='watch'
  if(a.wrist===6)items.wrist='digital'
  if(a.pack===6)items.pack='satchel'
  if(a.pack===4||a.pack===7)items.pack='sling'
  return items
}
function fetchPiece(id){
  if(!pending.has(id)){
    const path=new URL('../../assets/wardrobe/'+id+'.glb',import.meta.url)
    pending.set(id,loader.loadAsync(path.href).then(({scene})=>{
      const mesh=scene.children[0]
      if(!mesh?.isMesh||!mesh.material.map)throw Error('Missing mesh or material')
      meshes.set(id,mesh)
    }).catch(e=>console.warn('Keeping fitted fallback for '+id,e)).finally(()=>pending.delete(id)))
  }
  return pending.get(id)
}
// No network wait in a frame. Swap only if this exact selection is still worn.
export function wardrobeModels(a,ready){
  const items={},jobs=[]
  if(typeof document==='undefined')return items
  for(const [key,id] of Object.entries(modelsFor(a))){
    if(meshes.has(id))items[key]=id
    else if(ready)jobs.push(fetchPiece(id))
  }
  if(jobs.length&&ready)Promise.all(jobs).then(ready)
  return items
}
export function piece(id){
  const source=meshes.get(id)
  const m=new T.Mesh(source.geometry.clone(),source.material.clone())
  m.name='FIJE / '+id
  m.userData.wearable=id
  m.castShadow=m.receiveShadow=true
  m.material.map.anisotropy=4
  m.material.metalness*=.62
  return m
}
// Leave native UVs and PBR materials out of the flat-colour batching pass.
export function finishMount(g){
  const detailed=g.children.filter(c=>c.userData.wearable)
  for(const part of detailed)g.remove(part)
  finish(g)
  for(const part of detailed)g.add(part)
  return g
}
function tintMaterial(m,tint,amount=.8){
  if(!tint)return
  const color=new T.Color(tint)
  m.material.customProgramCacheKey=()=>'fijePBR'
  m.material.onBeforeCompile=s=>{
    s.uniforms.trimTint={value:color}
    s.uniforms.trimStrength={value:amount}
    s.fragmentShader='uniform vec3 trimTint; uniform float trimStrength;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      float l=dot(diffuseColor.rgb,vec3(.299,.587,.114));
      diffuseColor.rgb=mix(diffuseColor.rgb,trimTint*(.075+1.6*sqrt(l)),trimStrength);`)
  }
}
export function attach(g,id,at,size,yaw=0,tint,amount){
  const m=piece(id)
  m.position.set(...at)
  m.scale.set(...size)
  m.rotation.y=yaw
  tintMaterial(m,tint,amount)
  g.add(m)
  return m
}
export function headPiece(g,a){
  const id=a.pieces.hat,ape=a.model==='ape'
  const dye=dyes[a.hatColor]
  if(id==='cap'){
    attach(g,id,[0,ape?.145:.119,ape?.096:.04],[.46,.42,.42],0,a.hatColor&&a.hatColor!==8?dyes[a.hatColor]:null,.57)
  }else if(id==='trapper'){
    const m=attach(g,id,[0,ape?.038:.044,ape?.046:-.004],[ape?.462:.39,.365,.36],0,a.hatColor&&a.hatColor!==6?dye:null,.47)
    if(ape){
      const p=m.geometry.attributes.position
      for(let i=0;i<p.count;i++)p.setX(i,p.getX(i)*(1+.17*T.MathUtils.smoothstep(-p.getY(i),-.12,.15)))
    }
  }else if(id==='boonie'){
    const z=ape?.063:.008
    const m=attach(g,id,[0,.065,z],[.49,.362,.438],0,a.hatColor&&a.hatColor!==11?dye:null,.63)
    const p=m.geometry.attributes.position
    for(let i=0;i<p.count;i++){
      const y=p.getY(i),radius=Math.hypot(p.getX(i),p.getZ(i)*.87)
      const brim=T.MathUtils.smoothstep(radius,.245,.36)
      const crown=y<.1?.1+.29*(y-.1):y
      p.setY(i,T.MathUtils.lerp(crown,.06+y*.079-.25*(radius-.3),brim))
    }
    m.geometry.computeVertexNormals()
    for(let i=0;i<14;i++){
      const t=i*Math.PI/7
      box(g,'#8e784e',.117*Math.sin(t),.126,z-.016+.13*Math.cos(t),.021,.029,.007).rotation.y=t
    }
  }else if(id==='fedora'){
    const wide=a.hat===8,z=ape?.042:-.007
    if(a.hat===4){
      const leather=a.hatColor?dye:'#8a583e'
      const m=attach(g,id,[0,.14,z],[.47,.407,.439],0,leather,.87)
      const p=m.geometry.attributes.position
      for(let i=0;i<p.count;i++)p.setY(i,p.getY(i)+.14*T.MathUtils.smoothstep(Math.abs(p.getX(i)),.30,.49))
      m.geometry.computeVertexNormals()
      line(g,leather,[[-.135,.083,z],[-.086,.082,z+.117],[0,.081,z+.15],[.086,.082,z+.117],[.135,.083,z]],.009)
      box(g,'#bf8934',0,.082,z+.159,.04,.022,.008)
      return
    }
    attach(g,id,[0,ape?.133:.131,z],[wide?.49:.395,.374,wide?.466:.39],0,
      a.hatColor>1?dyes[a.hatColor]:null)
    if(wide){
      for(const side of [-1,1])oval(g,'#231921',.142,.082,z+side*.036,.017,.027,.044).rotation.x=-side*.43
      oval(g,'#d5ab63',.157,.082,z,.01,.013,.013)
    }
  }else{
    const m=attach(g,id,[0,ape?.03:.063,ape?.036:-.005],[.292,ape?.212:.241,ape?.44:.39],-Math.PI/2,
      a.hatColor&&a.hatColor!==3?dyes[a.hatColor]:null,.55)
    const p=m.geometry.attributes.position
    for(let i=0;i<p.count;i++){
      const z=p.getZ(i),t=T.MathUtils.smoothstep(-p.getY(i),.03,.49)
      p.setZ(i,z+Math.sign(z)*t*.205)
    }
    const y=ape?-.124:-.073,z=ape?.269:.15
    line(g,'#22262d',[[-.165,-.019,ape?.066:.044],[-.162,y*.64,z*.68],[-.124,y*.92,z*.91],[-.069,y,z]],.005)
    oval(g,'#16181e',-.053,y,z,.031,.015,.015)
    oval(g,'#b9b9be',-.079,y,z,.004,.012,.012)
  }
}
export function eyewear(g,a){
  const ape=a.model==='ape',fire=a.glasses===8
  if(a.pieces.glasses==='gala'){
    const pilots=a.glasses===5
    const m=attach(g,'gala',[0,ape?.009:.011,ape?.061:.027],
      [ape?.244:.224,pilots?.254:.21,ape?.246:.211],0,
      a.lensColor&&a.lensColor!==5?dyes[a.lensColor]:pilots?'#844b26':null,.37)
    if(pilots){
      const z=ape?.181:.13
      line(g,'#deae59',[[-.042,.032,z],[0,.036,z+.004],[.042,.032,z]],.0027)
    }
    m.material.roughness=.34
    return
  }
  attach(g,'goggles',[0,.003,ape?.055:-.013],[.34,fire?.234:.317,ape?.352:.313],0,
    a.lensColor>1?dyes[a.lensColor]:fire?'#e64a16':null,.79)
}
export function timepiece(g,a,r){
  const scale=(r+.007)*2.12
  if(a.pieces.wrist==='digital'){
    attach(g,'digital',[0,.023,0],[scale,scale*.79,scale*1.08],Math.PI/2,
      a.wristColor&&a.wristColor!==8?dyes[a.wristColor]:null,.45)
    return
  }
  attach(g,'watch',[0,.027,0],[scale,scale*.73,scale],Math.PI/2,
    a.wristColor?dyes[a.wristColor]:null,a.wrist===5?.71:.39)
}
export function earPiece(g,a,x,y,z){
  const id=a.pieces.ears,stud=id==='stud',ape=a.model==='ape'
  const size=stud?.071:id==='gem'?.084:.099
  const color=a.earColor&&a.earColor!==[12,5,4][a.ears-4]?dyes[a.earColor]:null
  const side=Math.sign(x)
  const m=attach(g,id,[x+side*(ape?0:.003),y-(stud?0:size*.32),ape?(stud?.005:.022):z+.013],
    [size,size,size],side*.38,color,.58)
  m.material.roughness=.43
}
export function neckPiece(g,a,d){
  const id=a.pieces.neck,ape=a.model==='ape'
  const color=a.neckColor?dyes[a.neckColor]:null
  if(id==='scarf'){
    const m=attach(g,id,[0,ape?.036:.013,.006],[.32,.326,.417],0,a.neckColor===3?null:color,.81)
    m.rotation.x=-Math.PI/2+.24
    return
  }
  const pearls=id==='pearl',race=a.neck===8,compass=a.neck===5
  const tint=pearls&&a.neckColor===2||!pearls&&a.neckColor===5?null:color
  const depth=d+(a.frame?.021:0)+(a.pieces.top?(ape?.019:.049):.022)
  const drop=a.pack===7?(pearls?.134:.106):pearls?.171:race?.221:.195
  const m=attach(g,id,[0,0,0],[1,1,1],0,tint||(a.neck===2?'#e1e7ee':null),.78)
  // Drape the flat loops from the back of the neck over the chest.
  // Work in the copy's bind space so a new look never distorts another.
  const p=m.geometry.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const t=T.MathUtils.clamp(pearls?z+.5:(.5-y)/.712,0,1)
    const rise=pearls?y*.28:z*.30
    const h=T.MathUtils.smoothstep(t,.439,1)
    const back=T.MathUtils.smoothstep(t,0,.45)
    const shoulder=ape?.034:.046
    const forward=T.MathUtils.lerp(-.106,depth,t)+(ape?.043:.063)*Math.sin(Math.PI*t)*T.MathUtils.smoothstep(t,.29,.55)
    p.setXYZ(i,x*(pearls?.25:.336),shoulder*back-(shoulder+drop)*h+rise,
      forward+rise*h)
  }
  m.geometry.computeVertexNormals()
  m.geometry.computeBoundingSphere()
  m.material.roughness=.52
  if(race){
    box(g,'#ac7933',0,-drop-.029,depth,.083,.061,.009)
    for(let i=0;i<4;i++)for(let j=0;j<3;j++)
      box(g,(i+j)%2?'#171921':'#fff9e6',i*.018-.027,-drop-.047+j*.018,depth+.006,.018,.018,.004)
  }else if(compass){
    oval(g,tint||'#cfa043',0,-drop-.028,depth,.038,.038,.01)
    oval(g,'#172126',0,-drop-.028,depth+.006,.032,.032,.007)
    for(const angle of [0,Math.PI/2])box(g,'#ebca7c',0,-drop-.028,depth+.014,.006,.052,.003).rotation.z=angle
  }
}
export function footwear(g,a,side,scale=1){
  const boot=a.pieces.shoes==='boot',tile=fabricIndex(a,'shoes')
  const tint=a.shoeColor?dyes[a.shoeColor]:tile<0?null:
    ['#584833','#683327','#405572','#25222b','#b69869','#742737','#2465af','#be612b','#1d6864'][tile]
  const m=attach(g,a.pieces.shoes,[0,boot?.113:.077,.051],boot?[.337,.315,.321]:[.315,.332,.37],boot?0:Math.PI/2,tint,.52)
  m.position.multiplyScalar(scale)
  m.scale.multiplyScalar(scale)
  if(side>0)m.scale[boot?'x':'z']*=-1
}
