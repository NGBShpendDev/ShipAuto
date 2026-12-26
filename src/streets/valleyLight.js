import * as T from 'three'
import {plots} from '../../districts/gjlian/farmsteads.js'

// Real-time shadow mapping covers the immediate 46 m around the player.
// Project the crowns and building volumes beyond it into a single-channel
// field. Only rebuild when the sun has moved about half a metre at roof level.
export function valleyShadows(sites,low){
 const size=low?448:896,scale=size/448,bytes=new Uint8Array(size*size)
 const map=new T.DataTexture(bytes,size,size,T.RedFormat)
 map.minFilter=map.magFilter=T.LinearFilter
 map.generateMipmaps=false
 const trees=sites.filter(s=>s.x>=248)
 let previousX=Infinity,previousZ=Infinity
 function stamp(x,z,rx,rz,opacity,rounded){
  const u=(x-256)*scale-.5,v=(z+224)*scale-.5
  const w=rx*scale,h=rz*scale
  const startX=Math.max(0,Math.floor(u-w)),endX=Math.min(size-1,Math.ceil(u+w))
  const startZ=Math.max(0,Math.floor(v-h)),endZ=Math.min(size-1,Math.ceil(v+h))
  for(let j=startZ;j<=endZ;j++){
   const b=Math.abs(j-v)/h
   for(let i=startX;i<=endX;i++){
    const a=Math.abs(i-u)/w
    const shade=rounded?1-a*a-b*b:1-Math.max(a,b)
    const k=j*size+i
    bytes[k]=Math.max(bytes[k],opacity*Math.min(1,shade*(rounded?1.7:6)))
   }
  }
 }
 function update(sun){
  const slope=1/Math.max(sun.y,12),dx=-sun.x*slope,dz=-sun.z*slope
  if(Math.abs(dx-previousX)+Math.abs(dz-previousZ)<.049)return
  previousX=dx;previousZ=dz
  bytes.fill(0)
  for(const {x,z,h,tone,thin,turn} of trees){
   const radius=h*(thin?.223:.347+.057*tone)
   for(let i=0;i<4;i++){
    const level=h*(.425+i*.115),r=radius*(1-.06*i)
    stamp(x+dx*level+Math.cos(turn+i)*r*.34,z+dz*level+Math.sin(turn+i)*r*.34,
     r,r,137+tone*56,true)
   }
  }
  for(const [x,z,angle,w,d,n] of plots){
   const ht=n*3.3+.82
   const a=(angle===-Math.PI/2?d:w)/2+.52,b=(angle===-Math.PI/2?w:d)/2+.52
   const steps=Math.ceil(Math.hypot(dx,dz)*ht)+1
   for(let i=0;i<=steps;i++){
    const lift=ht*i/steps
    stamp(x+dx*lift,z+dz*lift,a,b,237,false)
   }
   for(let i=1;i<=4;i++){
    const lift=ht+2.46*i/4
    stamp(x+dx*lift,z+dz*lift,Math.max(a-i,1),Math.max(b-i,1),225,false)
   }
  }
  map.needsUpdate=true
 }
 return {map,update}
}

// Pool actual lights to illuminate moving characters and glossy surfaces
// around the nearest fixtures. Static pools remain visible along the road.
export function villageLights(root,u,low){
 const sites=[]
 for(const b of root.userData.collisions){
  if(b.kind==='Lamp'&&b.min[0]>260)sites.push({
   x:(b.min[0]+b.max[0])/2,z:(b.min[2]+b.max[2])/2,y:4.61,power:20
  })
 }
 for(const [x,z,a,,d] of plots){
  sites.push({x:x+Math.sin(a)*(d*.5+1.01),z:z+Math.cos(a)*(d*.5+1.01),y:2.53,power:8.3})
 }
 const lamps=Array.from({length:low?1:3},()=>{
  const light=new T.PointLight(0xffca8e,0,10.5,2)
  light.name='East valley · reflected light'
  root.add(light)
  return {light,site:null}
 })
 return (p,dt)=>{
  for(const a of sites)a.distance=Math.hypot(a.x-p.x,a.z-p.z)-(lamps.some(l=>l.site===a)?.96:0)
  sites.sort((a,b)=>a.distance-b.distance)
  const wanted=sites.slice(0,lamps.length).filter(q=>q.distance<22)
  for(const l of lamps){
   const near=wanted.includes(l.site)
   if(!near&&l.light.intensity<.04){
    l.site=wanted.find(q=>!lamps.some(o=>o.site===q))
    if(l.site)l.light.position.set(l.site.x,l.site.y,l.site.z)
   }
   const target=l.site&&wanted.includes(l.site)?l.site.power*u.lampLevel.value**2:0
   l.light.intensity=T.MathUtils.damp(l.light.intensity,target,12,dt)
  }
 }
}
