import {road,angle,clamp,hypot,abs,PI} from '../layout.js'
import {roads} from '../../districts/gjlian/roads.js'

const range=(p,[x,z])=>hypot(p.x-x,p.z-z)
const heading=(p,[x,z])=>Math.atan2(p.x-x,p.z-z)

// Search at foot scale, then keep only turns with a clear sight line. The
// query includes the actual parked cars, people, door frames and district.
// The HUD can slice the same search over frames. Autoplay consumes it immediately.
export function footpath(p,target,radius,clear) {
  const search=searchPath(p,target,radius,clear)
  let result
  do {result=search.next()} while(!result.done)
  return result.value
}
export function* searchPath(p,target,radius,clear) {
  // Long walks reach beyond the fine grid's search budget. Keep cells
  // narrower than the padded player diameter and check each shortcut.
  if(range(p,target)>50){
    const path=yield* searchGrid(p,target,radius,clear,.75)
    if(path)return path
  }
  const path=yield* searchGrid(p,target,radius,clear,.35)
  if(path)return path
  throw Error('No footpath to '+target.join(', '))
}
function* searchGrid(p,target,radius,clear,step) {
  const start={x:p.x,z:p.z,cost:0}
  // A moving resident can leave the player between their shoulder and a
  // parked car. Restore the route margin gradually while stepping out.
  const tight=!clear(start.x,start.z,.12)
  const pass=(x,z)=>clear(x,z,tight?clamp((hypot(x-start.x,z-start.z)-.42)*.25,0,.12):.12)
  const open=[start], costs=new Map(), seen=new Set()
  function visible(a,b) {
    const n=Math.ceil(hypot(b.x-a.x,b.z-a.z)/.1)
    for(let i=1;i<=n;i++)
      if(!pass(a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n)) return false
    return true
  }
  while(open.length && seen.size<24000) {
    const a=open.pop()
    if(seen.has(a.id)) continue
    seen.add(a.id)
    if(seen.size%32===0)yield
    if(range(a,target)<radius) {
      const path=[]
      for(let b=a;b.prev;b=b.prev) path.unshift(b)
      const points=[]
      let from=start
      for(let i=0;i<path.length;i++) {
        if(i%8===0)yield
        if(i+1<path.length&&visible(from,path[i+1])) continue
        from=path[i]
        points.push([from.x,from.z])
      }
      return points
    }
    for(let dx=-1;dx<=1;dx++) for(let dz=-1;dz<=1;dz++) {
      if(!dx&&!dz) continue
      const x=a.x+step*dx,z=a.z+step*dz,id=Math.round(x/step)*4096+Math.round(z/step)
      const cost=a.cost+step*hypot(dx,dz)
      if(seen.has(id)||cost>=(costs.get(id)??Infinity)-1e-6) continue
      if(!pass(x,z)||dx&&dz&&(!pass(x,a.z)||!pass(a.x,z))) continue
      costs.set(id,cost)
      const b={x,z,id,cost,prev:a}, rank=cost+1.1*range(b,target)
      let lo=0,hi=open.length
      while(lo<hi){
        const mid=(lo+hi)>>1
        if(open[mid].rank>rank) lo=mid+1
        else hi=mid
      }
      open.splice(lo,0,{...b,rank})
    }
  }
}

export function walkRoute(p,target,radius,clear) {
  let path=footpath(p,target,radius,clear)
  let last=[p.x,p.z],stalled=0
  return ({yaw,dt},input)=>{
    // A resident may have moved across the original path. Find a new
    // approach from here if forward input no longer moves the player.
    if(stalled>.6) {
      path=footpath(p,target,radius,clear)
      stalled=0
    }
    while(path.length&&range(p,path[0])<.16) path.shift()
    if(!path.length) return true
    const turn=angle(yaw,heading(p,path[0]))
    input.look(clamp(turn,-4*dt,4*dt))
    const forward=abs(turn)<.25
    stalled=forward&&range(p,last)<dt*.5?stalled+dt:0
    last=[p.x,p.z]
    if(forward) input.hold('KeyW')
    if(range(p,path[0])>1.25) input.hold('ShiftLeft')
  }
}

const village=(from,to,limit=11)=>Array.from({length:abs(to-from)+1},(_,i)=>{
  const z=from+i*Math.sign(to-from)
  return [road(z),z,limit]
})
const north=roads[1].points.filter(([,z])=>z>-193&&z<=-52)
const outbound=village(-9,-117)
const inbound=village(-106,-14)
export const routes={
  terminal:[[0,18,5],[0,35,5]],
  ridge:[[2.24,.2,4],[5,0,4],[7,-.5,4],[9,-2,4],[10,-5,4],...outbound],
  garage:[[road(-117),-117,4],[2,-121,4],[1,-125,4],[-4,-126,4],[-7,-122,4],[-6,-116,4],[-4,-111,5],
    ...inbound,[10,-9,5],[10,-5,4],[9,-2,4],[7,-.5,4],[4,0,5],[-3,0,6],[-8,0,5],[-13.28,0,4]],
  reverse:[[-13.28,0,5],[-6,0,5],[1,0,5],[5,0,4],[8,1,4],[10,4,4],[10,10,4]],
  junction:[[10,10,6],[10,3,6],[10,-3,8],...outbound],
  market:[[-40.635,-193,6],...north,[0,-22]],
  hall:[[0,-22],[0,25],[0,41,7],[0,47,4],[-1,50,4],[-5,52,4],[-15,52],[-43,52],[-58,52,6]],
  station:[[-58,52,4],[-60,52,4],[-63,50,4],[-64,47,4],[-64,32],[-64,11,6],[-64,5,4],[-62,1,4],
    [-59,0,4],[-43,0],[-12,0,7],[-5,0,4],[-1,-2,4],[0,-5,4],[0,-20],
    ...north.slice().reverse(),[-40.635,-193,6]],
  school:[...village(-117,35)]
}

// Project onto segments (including long city blocks). Heading breaks ties
// between the two sides of the ridge turnaround.
function joinPoint(path,p,yaw) {
  let best=Infinity,join
  for(let i=1;i<path.length;i++){
    const [x,z]=path[i-1],dx=path[i][0]-x,dz=path[i][1]-z
    const length=hypot(dx,dz)
    if(!length)continue
    const t=clamp(((p.x-x)*dx+(p.z-z)*dz)/(length*length),0,1)
    const d=hypot(p.x-x-t*dx,p.z-z-t*dz)
    const error=abs(angle(yaw,Math.atan2(-dx,-dz)))
    const cost=d+error*1.25
    if(cost<best){best=cost;join={i,d,error}}
  }
  return join
}

// Search short, reversible steering arcs to get back onto a road from a
// different heading or a side street. Each arc checks the actual car body.
// Only throttle, brake and steering keys execute the resulting manoeuvre.
function approach(state,path,index,reverse,blocked) {
  const {p,carYaw}=state
  while(index<path.length-1&&range(p,path[index])<8)index++
  const [tx,tz]=path[index],[x,z]=path[index-1]
  const goalYaw=Math.atan2(x-tx,z-tz)+(reverse?PI:0)
  const open=[{x:p.x,z:p.z,yaw:carYaw,cost:0}],seen=new Set()
  const stride=1.65
  while(open.length&&seen.size<5200){
    const a=open.pop()
    const cell=[Math.round(a.x),Math.round(a.z),Math.round(angle(0,a.yaw)*2.5)].join('/')
    if(seen.has(cell))continue
    seen.add(cell)
    if(hypot(a.x-tx,a.z-tz)<2.5&&abs(angle(a.yaw,goalYaw))<.65){
      const arcs=[]
      for(let b=a;b.prev;b=b.prev)arcs.unshift(b)
      return arcs
    }
    for(const gear of [1,-1])for(const steer of [0,1,-1]){
      let {x,z,yaw}=a,hit=false
      for(let j=0;j<4;j++){
        yaw+=gear*steer*.1
        x-=Math.sin(yaw)*gear*stride/4
        z-=Math.cos(yaw)*gear*stride/4
        if(blocked(x,z,yaw,.2)){hit=true;break}
      }
      if(hit)continue
      const cost=a.cost+stride+(gear<0?.4:0)+(a.gear&&gear!==a.gear?3:0)
      const rank=cost+hypot(tx-x,tz-z)*1.4+abs(angle(yaw,goalYaw))*2
      let lo=0,hi=open.length
      while(lo<hi){
        const mid=(lo+hi)>>1
        if(open[mid].rank>rank)lo=mid+1
        else hi=mid
      }
      open.splice(lo,0,{x,z,yaw,gear,steer,cost,rank,prev:a})
    }
  }
  throw Error('No clear turn here. Drive closer to the road and press P.')
}

function steerTo(turn,v,steer,input){
  const correction=turn-steer*v/(2.83+v*.26)*.105
  if(abs(correction)>.022)input.hold(correction>0?'KeyA':'KeyD')
}

export function driveRoute(name,blocked) {
  const {path,reverse}=typeof name==='string'?{path:routes[name],reverse:name==='reverse'}:name
  let i,arcs,bumps,attempts=0
  return (state,input)=>{
    const {p,carYaw,speed,steer}=state
    const v=abs(speed),remaining=range(p,path.at(-1))
    const brake=()=>{input.hold('Space')}
    if(remaining<.65+v*.17){
      if(v<.08)return true
      return brake()
    }
    if(bumps!==state.bumps){bumps=state.bumps;i=undefined;arcs=null}
    if(i===undefined){
      const join=joinPoint(path,p,carYaw+(reverse?PI:0))
      if(join.d>3.4||join.error>1.25||attempts){
        if(v>.1)return brake()
        if(++attempts>4)throw Error('Move clear of the obstacle and press P.')
        arcs=approach(state,path,join.i,reverse,blocked)
      }
      i=join.i
    }
    if(arcs?.length){
      // Use distance along the arc, so a small lateral tracking error
      // cannot leave an already passed waypoint behind the car.
      const a=arcs[0],dx=p.x-a.x,dz=p.z-a.z
      const c=Math.cos(a.yaw),s=Math.sin(a.yaw)
      const along=(dx*s+dz*c)*a.gear,side=dx*c-dz*s
      const change=a.gear!==arcs[1]?.gear
      if(along<(change?.12+v*.16:.18)){
        if(change&&v>.1)return brake()
        arcs.shift()
        if(!arcs.length){
          attempts=0
          i=undefined
        }
        return
      }
      const turn=angle(carYaw,a.yaw)*a.gear+clamp(side*.45,-.35,.35)
      steerTo(turn,v,steer,input)
      if(v<2.5)input.hold(a.gear>0?'KeyW':'KeyS')
      return
    }
    if(speed*(reverse?-1:1)<-.2)return brake()
    while(i<path.length-1&&range(p,path[i])<4+.13*v)i++
    const turn=angle(carYaw+(reverse?PI:0),heading(p,path[i]))*(reverse?-1:1)
    steerTo(turn,v,steer,input)
    const limit=path[i][2]??12
    if(v>limit+1)brake()
    else if(v<limit)input.hold(reverse?'KeyS':'KeyW')
  }
}
