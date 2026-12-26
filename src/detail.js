import * as T from 'three'
import {sin,cos,PI,ground} from './layout.js'
const plane=new T.PlaneGeometry()
let falloff
export function contact(parent,w,d,opacity=.7){
 if(!falloff){
  const c=document.createElement('canvas');c.width=c.height=128
  const ctx=c.getContext('2d'),g=ctx.createRadialGradient(64,64,0,64,64,64)
  for(const [r,a] of [[0,1],[.33,.86],[.62,.39],[1,0]])g.addColorStop(r,'rgba(14,9,5,'+a+')')
  ctx.fillStyle=g;ctx.fillRect(0,0,128,128);falloff=new T.CanvasTexture(c)
 }
 const m=new T.Mesh(plane,new T.MeshBasicMaterial({map:falloff,depthWrite:false,transparent:true,opacity,polygonOffset:true,polygonOffsetFactor:-1}))
 m.rotation.x=-PI/2;m.scale.set(w,d,1);m.position.y=.024
 parent.add(m);return m
}
export function dress({mesh,box,put,tex,mats,wood,iron,black,cream,solid,rnd,scene,sign}){
 const red=solid(0xb73121),copper=solid(0x975139),brass=solid(0xd79940,{metalness:.51,roughness:.32}),green=solid(0x344329)
 const pot=new T.CylinderGeometry(.52,.39,1,14),tube=new T.CylinderGeometry(.5,.5,1,14),ball=new T.IcosahedronGeometry(.5,0)
 const curtain=new T.PlaneGeometry(1.72,1.24,28,14)
 const flag=mesh(curtain,solid(0xad9391,{map:tex.flag,roughness:.99,side:T.DoubleSide}),-4,3.53,-4.16)
 flag.castShadow=true
 for(let [x,y,z,w] of [[-7.17,4.05,-4.17,1.48],[-.88,4.05,-4.17,1.42],[-7.03,.68,-5.65,1.4],[-.96,.68,-5.65,1.4],[-8,.28,-3.25,1.42],[3.95,.28,-3.32,1.19]]){
  box(copper,x,y,z,w,.22,.26);box(iron,x,y+.11,z,w+.035,.037,.287)
  for(let i=0;i<75;i++){
   let a=x+(rnd()-.5)*w,b=y+.14+rnd()*.184,c=z+.25*rnd()
   put(ball,green,a,b,c,.18,.088,.17,rnd(),rnd(),rnd(),new T.Color().setScalar(.6+rnd()*1.8))
   if(i%3===0)put(ball,i%4?red:cream,a,b+.067,c+.057,.102,.087,.095,0,rnd(),rnd())
  }
 }
 // Two low cups, a copper coffee pot and keys within reach of the entry.
 for(let x of [-4.5,-3.6]){
  put(tube,cream,x,.479,-10.36,.234,.023,.234);put(pot,cream,x,.548,-10.36,.13,.13,.13)
  put(tube,black,x,.616,-10.36,.113,.005,.113)
 }
 put(pot,copper,-4,.608,-10.8,.27,.29,.27)
 put(tube,brass,-4,.761,-10.8,.29,.048,.29)
 box(brass,-3.775,.675,-10.8,.31,.035,.035,0,0,.28)
 const keys=new T.Group();scene.add(keys);keys.position.set(-4,.483,-9.83)
 mesh(new T.TorusGeometry(.05,.009,6,24),brass,0,0,0,keys).rotation.x=PI/2
 mesh(new T.BoxGeometry(.19,.022,.046),brass,.136,0,0,keys)
 mesh(new T.BoxGeometry(.125,.046,.081),black,-.09,0,0,keys)
 // Woven diamond borders and central medallions on the family rug.
 const c=document.createElement('canvas');c.width=1024;c.height=820
 const ctx=c.getContext('2d');ctx.fillStyle='#85251e';ctx.fillRect(0,0,c.width,c.height)
 const diamond=(x,y,r,col)=>{
  ctx.beginPath();ctx.moveTo(x-r,y);ctx.lineTo(x,y-r);ctx.lineTo(x+r,y);ctx.lineTo(x,y+r);ctx.closePath();ctx.fillStyle=col;ctx.fill()
 }
 for(let n=0;n<6;n++){
  ctx.strokeStyle=n%2?'#d7a864':'#331e20';ctx.lineWidth=6;ctx.strokeRect(9+n*9,9+n*9,1006-n*18,802-n*18)
 }
 for(let j=0;j<9;j++)for(let i=0;i<12;i++){
  let x=94+i*76,y=94+j*79
  for(let k=0;k<4;k++)diamond(x,y,35-k*9,['#401d26','#cd8046','#64221f','#ecd399'][k])
 }
 for(let k=0;k<11;k++)diamond(512,409,292-k*26,['#291a1a','#d4a56b','#782021','#53312e'][k%4])
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
 mesh(new T.PlaneGeometry(5.88,4.68),solid(0xffffff,{map}),-4,.051,-10.5).rotation.x=-PI/2
 // Fadil's counter and wall display.
 for(let x of [21.5,26.5]){
  box(wood,x,1.54,-14.96,2.59,2.55,.21)
  for(let i=0;i<5;i++){
   let y=.6+i*.46
   box(iron,x,y,-14.79,2.49,.037,.37)
   for(let k=0;k<4;k++)box(k%2?green:wood,x+k*.53-.815,y+.18,-14.71,.456,.311,.31)
  }
 }
 box(wood,24,1.84,-14.98,1.91,1.67,.14)
 for(let y=1.1;y<2.62;y+=.105)box(black,24,y,-14.902,1.89,.013,.022)
 for(const y of [1.34,1.66,2.12])box(iron,24,y-.024,-14.786,1.66,.046,.285)
 box(brass,24,2.62,-14.81,1.69,.032,.27)
 for(let i=0;i<9;i++)box(i%2?green:copper,22.06+i%3*.36,1.22+Math.floor(i/3)*.149,-12.84,.35,.144,.32)
 for(let x of [-8.6,4.87]){
  box(wood,x,1.32,7.54,.167,2.66,.167)
 }
 // Garage clutter and tool bench.
 for(let i=0;i<6;i++){
  const x=-12.5-i*.47
  put(tube,i%3?iron:red,x,.32,2.58,.431,.648,.431)
  for(let h of [.07,.36,.6])put(tube,black,x,h,2.58,.459,.042,.459)
 }
 return {keys,update(t,wet=0){
  const p=curtain.attributes.position
  for(let i=0;i<p.count;i++){
   const x=i%29/28*1.72-.86,y=.62-Math.floor(i/29)*1.24/14
   const reach=(.62-y)/1.24,gust=.64+.29*sin(1.24*t+.53)+wet*.43
   const fold=.051*sin(12*x+t*1.7+y)+.021*sin(24*x-t*1.3)+.011*sin(39*x+t*2.1-y)
   const lift=.13*gust*reach*reach*(1.+.32*sin(5*x+4*y-2.7*t))
   p.setXYZ(i,x+lift*.49,y+lift*lift*.7,.019+reach*(.095+fold*gust)+lift)
  }
  p.needsUpdate=true;curtain.computeVertexNormals()
 }}
}
