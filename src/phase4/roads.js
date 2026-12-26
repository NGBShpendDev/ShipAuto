import {road,angle,clamp} from '../layout.js'
import {roads,eastRoads} from '../../districts/gjlian/east.js'

// Road centre lines in world metres. The village and northern approach use
// the renderer's curves. City blocks meet at actual junctions.
const village=Array.from({length:356},(_,i)=>[road(i-224),i-224])
const grid=[
  ...[-52,0,52].map(z=>[[-64,z],[0,z],[64,z]]),
  ...[-64,0,64].map(x=>[[x,-52],[x,0],[x,52]])
]
const networks={
  Gumnshita:[village,[[-14,0],[10,0]]],
  Prishtina:[[[-49,-43],[49,-43],[49,43],[0,43],[-49,43],[-49,-43]],[[0,43],[0,30]]],
  Gjlian:[...grid,roads[0].points.filter(([x])=>x>=64),...eastRoads.map(r=>r.points),roads[1].points.filter(([,z])=>z<=-52),[[64,52],[100,52],[137,99]]]
}
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const mix=(a,b,t)=>[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]
const bearing=(a,b)=>Math.atan2(a[0]-b[0],a[1]-b[1])
function nearest(edges,p){
  let best=Infinity,result
  for(const edge of edges){
    const [a,b]=edge,dx=b[0]-a[0],dz=b[1]-a[1]
    const t=clamp(((p.x-a[0])*dx+(p.z-a[1])*dz)/(dx*dx+dz*dz),0,1)
    const point=mix(a,b,t),d=Math.hypot(p.x-point[0],p.z-point[1])
    if(d<best){best=d;result={edge,point,d,t}}
  }
  return result
}
function pathBetween(lines,start,finish){
  const edges=lines.flatMap(line=>line.slice(1).map((b,i)=>[line[i],b]))
  const from=nearest(edges,start),to=nearest(edges,finish)
  const nodes=new Map()
  function node(point){
    const key=point.map(x=>Math.round(x*100)).join(',')
    if(!nodes.has(key))nodes.set(key,{point,next:[],cost:Infinity})
    return nodes.get(key)
  }
  for(const edge of edges){
    const line=[edge[0],...[from,to].filter(a=>a.edge===edge).sort((a,b)=>a.t-b.t).map(a=>a.point),edge[1]]
    for(let j=1;j<line.length;j++){
      const a=node(line[j-1]),b=node(line[j])
      if(a!==b){a.next.push(b);b.next.push(a)}
    }
  }
  const begin=node(from.point),end=node(to.point)
  const open=[begin]
  begin.cost=0
  while(open.length){
    open.sort((a,b)=>b.cost-a.cost)
    const a=open.pop()
    if(a===end)break
    for(const b of a.next){
      const cost=a.cost+dist(a.point,b.point)
      if(cost<b.cost){
        b.cost=cost;b.previous=a
        open.push(b)
      }
    }
  }
  if(!Number.isFinite(end.cost))throw Error('No connecting road to '+finish.label)
  const path=[]
  for(let a=end;a;a=a.previous)path.unshift(a.point)
  if(from.d>3.3)path.unshift([start.x,start.z])
  if(to.d>5)path.push([finish.x,finish.z])
  return path
}

export function roadTrip(city,start,target,radius){
  // Back out through the central gap in the terminal bollards.
  if(city==='Prishtina'&&Math.abs(start.x)<1.2&&start.z<38&&start.z>30&&target.z!==35){
    return {reverse:true,path:[[0,33,3],[0,39,3],[-1,42,3],[-4,43,3],[-9,43,3]]}
  }
  const points=pathBetween(networks[city],start,target)
  if(points.length<2)points.unshift([start.x,start.z])
  const path=[]
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],n=Math.ceil(dist(a,b)/2)
    if(!n)continue
    const turn=i+1<points.length&&Math.abs(angle(bearing(a,b),bearing(b,points[i+1])))>.55
    for(let j=0;j<n;j++){
      const q=mix(a,b,j/n)
      path.push([...q,turn&&dist(q,b)<11?4:12])
    }
  }
  const end=points.at(-1)
  // Stop inside the beacon on the approach side, leaving turning room.
  const margin=Math.min(3.6,Math.sqrt(Math.max(0,(radius-1.25)**2-dist(end,[target.x,target.z])**2)))
  while(path.length>1&&dist(path.at(-1),end)<margin)path.pop()
  if(!path.length||dist(path.at(-1),end)<.01)return null
  const last=path.at(-1)
  const stop=mix(end,last,Math.min(.9,margin/dist(end,last)))
  path.push([...stop,5])
  return {path,reverse:false}
}
