import {MathUtils} from 'three'
import {angle,boxes,walls} from './layout.js'
const {smoothstep:S,lerp,clamp}=MathUtils
const {abs,sin,cos,PI,min,max,hypot}=Math

// Each path is measured from the near lip. This same coordinate system
// drives collision travel, hand targets and the shared room animation.
export function path({name,u,height:h,start,depth}){
  if(name==='vault'){
    const peak=.5*depth
    const tuck=-max(.52,start*.63)
    // Smooth the change of speed at take-off, then decelerate into contact.
    const approach=lerp(-start,tuck,u/.26)
    const flight=lerp(tuck,peak,(u-.26)/.26)
    const land=lerp(peak,depth+.91,(u-.52)/.48)
    const z=lerp(lerp(approach,flight,S(u,.19,.33)),land,S(u,.45,.59))
    const lift=S(u,.08,.4)*(1-S(u,.51,.81))
    return {z,y:lift*(h-.54),lift}
  }
  if(name==='catch'){
    return {z:lerp(-start,-.34,S(u,0,.87)),y:(h-1.78)*S(u,.12,.81)+.08*sin(PI*u)}
  }
  if(name==='hang')return {z:-.34,y:h-1.78}
  if(name==='drop')return {z:-.34-.31*S(u,0,1),y:(h-1.78)*(1-S(u,0,.67))}
  return {
    z:-.34+.13*S(u,.08,.28)-.16*S(u,.3,.46)+.82*S(u,.46,.95),
    y:h-1.78+.58*S(u,0,.33)+.62*S(u,.27,.55)+.58*S(u,.64,1)
  }
}

// The loading shed and workshop stores have level, walkable tops.
export const stores=[
  {x:-10.83,z:6.47,w:2.52,d:2.44,h:2.35},
  {x:27.2,z:5.2,w:3.9,d:3.1,h:2.24}
]
const bounds=(x,z,w,d,h,kind)=>({min:[x-w/2,0,z-d/2],max:[x+w/2,h,z+d/2],kind})
const village=walls.map(([x,z,w,d,h])=>bounds(x,z,w+.075,d+.075,h+.075,'wall'))
for(const {x,z,w,d,h} of stores)village.push(bounds(x,z,w,d,h,'store'))
let count=-1,candidates
export function surfaces(map){
  if(map.name!=='Gumnshita')return map.root.userData.collisions||[]
  if(boxes.length===count)return candidates
  count=boxes.length
  const rails=boxes.filter(([x,z,X,Z,h])=>h===1.15&&min(X-x,Z-z)<.12&&max(X-x,Z-z)>2)
  candidates=village.concat(rails.map(([x,z,X,Z])=>{
    const along=X-x>Z-z
    return bounds((x+X)/2+(along?0:.092),(z+Z)/2-(along?.092:0),X-x,Z-z,1.046,'rail')
  }))
  return candidates
}
export function findEdge(map,p,yaw,free){
  const axis=abs(sin(yaw))>abs(cos(yaw))?0:2
  const sign=Math.sign(axis===0?sin(yaw):cos(yaw)),face=axis===0?sign*PI/2:sign>0?0:PI
  if(abs(angle(yaw,face))>.64)return null
  const x=sin(face),z=cos(face),base=map.ground(p.x,p.z)
  let result=null
  for(const surface of surfaces(map)){
    const {min:lo,max:hi,kind}=surface
    if(/car|menu|bollard|café|tree|pole|lamp|stall/i.test(kind))continue
    const start=sign*((sign>0?lo:hi)[axis]-(axis?p.z:p.x)),side=axis?p.x:p.z
    if(start<.1||start>(result?.start??1.32)||side<lo[2-axis]+.39||side>hi[2-axis]-.39)continue
    const depth=hi[axis]-lo[axis],height=hi[1]-(map.name==='Gumnshita'?0:base)
    const vault=depth<.72&&height>=.58&&height<=1.46
    if(!vault&&(depth<.94||height<1.91||height>2.56))continue
    if(lo[1]>base+.4)continue
    const edgeX=p.x+x*start,edgeZ=p.z+z*start
    if(kind==='rail'){
      const index=(side-lo[2-axis])/2.22
      if(abs(index-Math.round(index))<.19)continue
    }
    const end=vault?depth+.91:.45
    const ok=(u,feet,r)=>free(edgeX+x*u,edgeZ+z*u,feet,r)
    if(vault&&start<.52&&!ok(-.52,.08,.31))continue
    if(!ok(-.36,.08,.19)||!ok(end,vault?.08:height+.05,.32))continue
    let valid=true
    for(let k=-start;k<end;k+=.12){
      const feet=k<-.35||vault&&k>depth+.35?.1:kind==='rail'?1.22:height+.06
      if(!ok(k,feet,.23)){valid=false;break}
    }
    if(valid&&abs(map.ground(edgeX+x*end,edgeZ+z*end)-base)<.28)
      result={x,z,edgeX,edgeZ,face,start,depth,height,base,surface,vault}
  }
  return result
}

export function traversal(map,root,free){
  const p=root.position
  let route=null,pose=null,top=null,city,request=false,elapsed=0
  function phase(name){
    pose={traversal:true,name,u:0,height:route.height,depth:route.depth,start:route.start}
    elapsed=0
  }
  function begin(yaw){
    if(pose){if(pose.name==='hang'||pose.name==='catch')request=true;return true}
    if(top)return false
    route=findEdge(map,p,yaw,free)
    if(!route)return false
    city=map.name
    request=false
    phase(route.vault?'vault':'catch')
    return true
  }
  function reset(){route=pose=top=null}
  function support(x,z){
    if(!top||city!==map.name)return 0
    const {min:a,max:b}=top.surface
    return x>=a[0]&&x<=b[0]&&z>=a[2]&&z<=b[2]?top.height:0
  }
  // Check that the whole body can clear the side before leaving a roof.
  // Keep the walk-off impulse even if the player releases the key at the lip.
  function exit(x,z,velocity){
    const {min:a,max:b}=top.surface
    const dx=x<a[0]?-1:x>b[0]?1:0,dz=z<a[2]?-1:z>b[2]?1:0
    if(!free(x+dx*.4,z+dz*.4,.08,.31))return false
    if(dx)velocity.x=dx*max(3.9,dx*velocity.x)
    if(dz)velocity.z=dz*max(3.9,dz*velocity.z)
    return true
  }
  function step(dt,forward){
    const r=route
    if(!r||city!==map.name){reset();return}
    if(pose.name==='hang'){
      if(forward<0)phase('drop')
      else if(forward>0||request){
        if(free(r.edgeX+r.x*.45,r.edgeZ+r.z*.45,r.height+.05,.32))phase('pull')
        request=false
      }
    }
    elapsed+=dt
    const name=pose.name
    pose.u=name==='hang'?.5+.5*sin(elapsed*2.7):clamp(elapsed/({vault:.96,catch:.66,pull:1.72,drop:.53}[name]),0,1)
    const {y,z}=path(pose)
    p.set(r.edgeX+r.x*z,r.base+y,r.edgeZ+r.z*z)
    root.rotation.y+=angle(root.rotation.y,r.face)*min(1,dt*27)
    if(pose.u>=1&&name!=='hang'){
      if(name==='catch'){phase('hang');pose.u=.5}
      else{
        if(name==='pull')top=r
        route=pose=null
        return name
      }
    }
  }
  return {begin,step,reset,support,exit,get pose(){return pose},get height(){return top?.height||0},
    leave(){top=null},get valid(){return city===map.name}}
}
