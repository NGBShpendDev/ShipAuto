import * as T from 'three'
import {finish,oval,line} from '../characters/shapes.js'
import {species} from './atlas.js'

// One hand-drawn forewing and hindwing per species. Mirroring keeps the
// veins and scale patterns bilateral without duplicating the texture.
export function wingPrint(kind){
 const {color,accent,mark}=species[kind]
 const c=document.createElement('canvas')
 c.width=c.height=512
 const g=c.getContext('2d'),ink='#201c24'
 const dab=(x,y,w,h,tint,tilt=0)=>{
  g.fillStyle=tint;g.beginPath();g.ellipse(x,y,w,h,tilt,0,Math.PI*2);g.fill()
 }
 function panel(path,spots,back){
  g.save()
  const mask=new Path2D(path)
  const grad=g.createRadialGradient(50,245,9,159,245,kind===1?290:248)
  grad.addColorStop(0,ink);grad.addColorStop(.43,color)
  grad.addColorStop(.76,kind===0?'#ff9e4b':accent)
  grad.addColorStop(.82,kind===1?'#4365af':color)
  grad.addColorStop(.91,ink);grad.addColorStop(1,'#10121a')
  g.fillStyle=grad;g.fill(mask)
  g.strokeStyle='#e8d6b7';g.lineWidth=4;g.stroke(mask);g.clip(mask)
  for(const [i,[x,y]] of spots.entries()){
   const dx=x-27,dy=y-238
   g.strokeStyle=kind===1?'#03142e66':'#211911c4'
   g.lineWidth=kind===2?6:3
   g.beginPath();g.moveTo(27,238);g.quadraticCurveTo(27+dx*.45,209+dy*.49,x,y);g.stroke()
   const a=Math.atan2(dy,dx)
   if(kind!==1||back)dab(x-dx*.115,y-dy*.115,back?14:17,back?8:7,kind===2&&back?mark:accent,a+.3)
   dab(x-dx*.035,y-dy*.035,6,4,accent,a)
   if(back){
    dab(x-dx*.26,y-dy*.26,14,12,ink)
    dab(x-dx*.26,y-dy*.26,8,7,mark)
    dab(x-dx*.26-2,y-dy*.26,3,3,'#fff9d6')
   }else if(kind!==1){
    dab(x-dx*(.34+i%2*.065),y-dy*(.34+i%2*.065),22,9,ink,a+.15)
   }
  }
  if(kind===2&&back){dab(139,137,28,24,ink);dab(139,137,18,15,'#d83818')}
  if(!back&&kind===0){
   dab(360,389,36,17,'#fff3e5',.52)
   dab(395,358,16,10,'#fff3e5')
   dab(318,402,12,9,'#fff3e5')
  }
  g.restore()
 }
 panel('M18 259 Q21 92 97 86 Q126 68 154 91 '+(kind===2?'Q173 86 202 9 Q222 21 199 100 ':'')+
  'Q234 74 254 112 Q297 98 314 140 Q357 135 357 192 Q407 241 327 293 Z',
  [[98,88],[154,92],[235,93],[285,119],[335,149],[355,209],[370,247]],true)
 panel(kind===1?'M17 216 C235 188 468 220 478 362 Q474 490 270 447 Q87 411 17 279 Z':
  'M17 216 Q255 195 383 271 Q431 285 427 318 Q477 338 464 365 Q507 420 467 465 Q291 476 17 279 Z',
  [[421,313],[458,362],[481,411],[463,458],[401,456],[344,449],[279,425],[209,391]],false)
 // Scale mottling survives minification via the mip chain.
 const pixels=g.getImageData(0,0,512,512)
 let seed=73
 for(let j=0;j<pixels.data.length;j+=4){
  const gain=.76+.48*(seed=seed*16807%2147483647)/2147483647
  for(let k=0;k<3;k++)pixels.data[j+k]*=gain
 }
 g.putImageData(pixels,0,0)
 return c
}
function butterfly(){
 const body=new T.Group(),brown=0x352826
 oval(body,brown,0,0,-.004,.0021,.0023,.011)
 oval(body,0x644639,0,0,.004,.0034,.0031,.006)
 oval(body,brown,0,0,.01,.0027,.0026,.0026)
 for(const s of [-1,1]){
  oval(body,0x151624,.002*s,.001,.011,.0016,.0016,.0016)
  oval(body,0xf0f9ff,.0024*s,.0021,.012,.00036,.00036,.00036)
  line(body,brown,[[s*.001,.001,.011],[s*.005,.005,.017],[s*.008,.006,.025]],.00014)
  oval(body,0x502c19,s*.008,.006,.025,.00045,.00045,.001)
  for(let j=-1;j<=1;j++)line(body,brown,[[0,0,.003],[s*.004,-.001,.003+j*.004],[s*.006,-.005,.003+j*.006]],.00021)
 }
 finish(body)
 const geo=new T.PlaneGeometry(.044,.044,8,8)
 geo.rotateX(-Math.PI/2);geo.translate(.022,0,0)
 const p=geo.attributes.position
 for(let i=0;i<p.count;i++)p.setY(i,.0017*Math.cos(112*p.getZ(i))+.001*p.getX(i)/.044)
 geo.computeVertexNormals()
 const mat=new T.MeshStandardMaterial({side:T.DoubleSide,alphaTest:.43,roughness:.57,emissive:0xffffff,emissiveIntensity:.19})
 const wings=[-1,1].map(s=>{
  const wing=new T.Mesh(geo,mat)
  wing.scale.x=s;wing.castShadow=wing.receiveShadow=true
  body.add(wing)
  return wing
 })
 const textures=[]
 let current=-1
 return {body,set(kind,opening){
  if(current!==kind){
   if(!textures[kind]){
    const tex=new T.CanvasTexture(wingPrint(kind))
    tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
    textures[kind]=tex
   }
   mat.emissiveMap=mat.map=textures[kind];mat.needsUpdate=true
   current=kind
   body.scale.setScalar([.86,.61,1][kind])
  }
  wings[0].rotation.z=-(wings[1].rotation.z=1.29-opening*1.19)
 }}
}

// Build one indexed, vertex-coloured flower head, with curved, fluted petals
// and a spiral seed disc. The secondary blooms reuse the finished mesh.
function daisy(){
 const root=new T.Group()
 const pos=[],rgb=[],idx=[]
 function strip(rows,cols,point){
  const start=pos.length/3
  for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
   const [x,y,z,c]=point(i/rows,2*j/cols-1)
   pos.push(x,y,z);rgb.push(c.r,c.g,c.b)
   const n=start+i*(cols+1)+j
   if(i&&j)idx.push(n-1,n,n-cols-1,n-1,n-cols-1,n-cols-2)
  }
 }
 for(let i=0;i<29;i++){
  const a=2.4*i,len=.018+.005*Math.cos(i*3)
  strip(8,6,(t,u)=>{
   const r=.007+t*len,w=u*.0042*Math.pow(.05+Math.sin(Math.PI*t),.47)
   const y=t*t*(.004*Math.sin(4*i)-.001)+.001*u*u+.00034*Math.sin(9*u)-.0015*Math.sin(4*t)
   const c=new T.Color(0xe0a65c).lerp(new T.Color(0xfff5ee),Math.min(1,2*t))
   return [Math.sin(a)*r+w*Math.cos(a),y,Math.cos(a)*r-w*Math.sin(a),c.multiplyScalar(.82+.14*Math.cos(10*u)+.09*Math.sin(i))]
  })
 }
 for(let i=0;i<124;i++){
  const a=2.4*i,r=.00087*Math.sqrt(i),h=.002+.0036*Math.sqrt(1-(r/.01)**2)
  strip(2,6,(t,u)=>{
   const w=.0011*(t===1?.35:1)
   return [r*Math.cos(a)+w*Math.sin(Math.PI*u),h-.002+t*.002,r*Math.sin(a)+w*Math.cos(Math.PI*u),new T.Color(t===1?0xffc33e:i%2?0xd78109:0x8d4616)]
  })
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 g.setIndex(idx);g.computeVertexNormals()
 const mat=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.8})
 const flower=new T.Mesh(g,mat)
 flower.receiveShadow=true
 root.add(flower)
 return root
}
export function habitat(scene){
 const root=new T.Group(),flowers=daisy(),grass=new T.Group(),insect=butterfly()
 root.name='Field journal · wildflowers'
 const head=flowers.children[0]
 const cluster=new T.InstancedMesh(head.geometry,head.material,8)
 cluster.receiveShadow=true
 const stem=new T.Object3D()
 const distant=new T.Group()
 root.add(cluster,insect.body,grass,distant)
 for(let i=0;i<8;i++){
  const a=i*2.4,x=i?Math.cos(a)*.124:0,z=i?Math.sin(a)*.116:0,y=i?-.04-.023*(i%4):0
  line(grass,0x61852f,[[x*.65,-.62,z*.65],[x*.7-.022,-.26,z*.9],[x,y,z]],.0026)
  for(let j=0;j<4;j++){
   const s=j%2?1:-1
   const blade=oval(grass,j%2?0x55752a:0x79952e,x-.016+s*.044,y-.096-j*.09,z,.065,.004,.015)
   blade.geometry.dispose();blade.geometry=new T.SphereGeometry(1,8,4)
   blade.rotation.z=s*(.58+.22*Math.sin(i))
  }
  stem.position.set(x,y,z);stem.rotation.set(.3*Math.sin(i),a,i?.39*Math.cos(i):0)
  stem.updateMatrix();cluster.setMatrixAt(i,stem.matrix)
  const bud=oval(distant,0xffefc4,x,y,z,.028,.007,.029)
  bud.geometry.dispose();bud.geometry=new T.SphereGeometry(1,7,3)
  line(distant,0x698031,[[x*.6,-.59,z*.6],[x*.75,-.26,z*.7],[x,y,z]],.004)
 }
 finish(grass);finish(distant)
 distant.children[0].castShadow=false
 scene.add(root)
 return {root,update(site,t,pose,floor,close){
  cluster.visible=grass.visible=insect.body.visible=close
  distant.visible=!close
  const sway=.014*Math.sin(t*1.65)+.006*Math.sin(t*4)
  root.position.set(site.x,floor+.55,site.z)
  root.rotation.z=sway
  if(!close)return
  const {body}=insect
  body.position.set(pose.x,.009+pose.y,pose.z)
  body.rotation.set(pose.bank*.42,.23+.42*Math.sin(t*1.09),pose.bank)
  insect.set(site.kind,pose.opening)
  return body
 }}
}
