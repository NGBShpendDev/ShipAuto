// XZ footprints in metres. Local right is (cos,-sin), forward is (-sin,-cos).
const {abs,cos,sin,hypot,min,max,sign,ceil,floor}=Math
const clamp=(x,r)=>max(-r,min(x,r))
const epsilon=1e-7

export function rectangle(x,z,yaw,width,length){
 return {x,z,yaw,c:cos(yaw),s:sin(yaw),w:width/2,l:length/2,reach:hypot(width,length)/2}
}
export function disc(x,z,r){
 return {x,z,yaw:0,r,reach:r}
}

// Return the separating normal pointing out of b, and the shortest distance
// to move a along that normal. A null result means the footprints are clear.
function roundBox(a,b,direction){
 const dx=a.x-b.x,dz=a.z-b.z
 const u=dx*b.c-dz*b.s,v=dx*b.s+dz*b.c
 let x=u-clamp(u,b.w),z=v-clamp(v,b.l)
 if(x*x+z*z>=a.r*a.r)return null
 const d=hypot(x,z)
 let depth=a.r-d
 if(d>epsilon){x/=d;z/=d}
 else if(b.w-abs(u)<b.l-abs(v)){x=sign(u)||1;z=0;depth+=b.w-abs(u)}
 else{x=0;z=sign(v)||1;depth+=b.l-abs(v)}
 return {nx:direction*(x*b.c+z*b.s),nz:direction*(z*b.c-x*b.s),depth}
}
export function contact(a,b){
 const x=a.x-b.x,z=a.z-b.z,r=a.reach+b.reach
 if(x*x+z*z>=r*r)return null
 if(a.r&&b.r){
  const d=hypot(x,z)
  return {nx:d?x/d:1,nz:d?z/d:0,depth:r-d}
 }
 if(a.r)return roundBox(a,b,1)
 if(b.r)return roundBox(b,a,-1)
 const c=abs(a.c*b.c+a.s*b.s),s=abs(a.c*b.s-a.s*b.c)
 const u=x*a.c-z*a.s,v=x*a.s+z*a.c,p=x*b.c-z*b.s,q=x*b.s+z*b.c
 const du=a.w+b.w*c+b.l*s-abs(u),dv=a.l+b.w*s+b.l*c-abs(v)
 const dp=b.w+a.w*c+a.l*s-abs(p),dq=b.l+a.w*s+a.l*c-abs(q)
 const depth=min(du,dv,dp,dq)
 if(depth<=epsilon)return null
 if(depth===dp)return {nx:b.c*(sign(p)||1),nz:-b.s*(sign(p)||1),depth}
 if(depth===dq)return {nx:b.s*(sign(q)||1),nz:b.c*(sign(q)||1),depth}
 if(depth===du)return {nx:a.c*(sign(u)||1),nz:-a.s*(sign(u)||1),depth}
 return {nx:a.s*(sign(v)||1),nz:a.c*(sign(v)||1),depth}
}

// Index static solids once per district. Long riverbanks and walls are
// entered in every cell they touch, then returned just once per sweep.
export function spatialIndex(){
 const cells=new Map(),cell=x=>floor(x/8)
 let query=0
 function each(x,z,w,l,fn){
  for(let i=cell(x-w);i<=cell(x+w);i++)
   for(let j=cell(z-l);j<=cell(z+l);j++)fn(i*65536+j)
 }
 return {
  add(b,bottom=-Infinity,top=Infinity){
   b.bottom=bottom;b.top=top
   each(b.x,b.z,abs(b.c)*b.w+abs(b.s)*b.l,abs(b.s)*b.w+abs(b.c)*b.l,key=>{
    if(!cells.has(key))cells.set(key,[])
    cells.get(key).push(b)
   })
  },
  near(x,z,r,y,height){
   const result=[]
   query++
   each(x,z,r,r,key=>{
    const list=cells.get(key)
    if(list)for(const b of list){
     if(b.query===query||b.top<=y||b.bottom>=y+height)continue
     b.query=query
     result.push(b)
    }
   })
   return result
  }
 }
}

export function sweep(start,dx,dz,turn,solids){
 const n=max(1,ceil((hypot(dx,dz)+abs(turn)*start.reach)/.09))
 const at=t=>start.r?disc(start.x+t*dx,start.z+t*dz,start.r):
  rectangle(start.x+t*dx,start.z+t*dz,start.yaw+t*turn,start.w*2,start.l*2)
 let safe=start
 for(let i=1;i<=n;i++){
  const next=at(i/n)
  let first=null,limit=i/n
  for(const body of solids){
   let hit=contact(next,body)
   if(!hit)continue
   // A restored save or moving pedestrian may already overlap the player.
   // Permit escape, including sideways motion, but never deeper penetration.
   const previous=contact(safe,body)?.depth||0
   if(hit.depth<=previous+epsilon)continue
   let lo=(i-1)/n,hi=i/n
   for(let j=0;j<8;j++){
    const mid=(lo+hi)/2,h=contact(at(mid),body)
    if(h&&h.depth>previous+epsilon){hi=mid;hit=h}
    else lo=mid
   }
   if(lo<limit){limit=lo;first={...hit,body}}
  }
  if(first)return {pose:at(limit),hit:first,t:limit}
  safe=next
 }
 return {pose:safe,t:1}
}

// Sweep rotation as well as translation. Re-check the remaining tangent so
// a wall slide cannot slip through a second surface at an inside corner.
export function travel(start,dx,dz,turn,solids){
 const result=sweep(start,dx,dz,turn,solids)
 if(!result.hit)return result
 const {nx,nz,body}=result.hit
 const into=min(0,dx*nx+dz*nz)
 const slide=start.r?1:body.person||-into>.7*hypot(dx,dz)?0:.88
 const k=(1-result.t)*slide
 result.impact=result.pose
 if(k>0){
  const side=sweep(result.pose,(dx-nx*into)*k,(dz-nz*into)*k,0,solids)
  result.pose=side.pose
  result.corner=!!side.hit
 }
 result.glide=result.corner?0:slide
 return result
}
