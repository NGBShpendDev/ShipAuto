import type {Course,Special,Gate} from './series.ts'
import type {Pose} from './campaign.ts'

const {abs,min,max,hypot,atan2,sqrt,sin,cos,sign}=Math
const clamp=(x:number,a:number,b:number)=>min(b,max(a,x))
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
const angle=(a:number,b:number)=>atan2(sin(b-a),cos(b-a))

type Point={x:number,z:number,h:number}
type Sample=Point&{s:number,yaw:number,bend:number,limit:number}
type Track={line:Sample[],marks:number[],length:number,wing:boolean,width:number}
type Traffic={s:number,lane:number,speed:number,level:number}
export type Rival=Traffic&{
  name:string,car:Special,side:number,slip:number,braking:boolean,passing:number,
  lateral:number,finish?:number
}
export interface Field {tick:number,cars:Rival[],pro:boolean}

const point=([x,z,h=0]:Gate)=>({x,z,h})
const blend=(a:Point,b:Point,t:number)=>({x:mix(a.x,b.x,t),z:mix(a.z,b.z,t),h:mix(a.h,b.h,t)})
const distance=(a:Point,b:Point)=>hypot(b.x-a.x,b.z-a.z)
const tracks=new WeakMap<Course,Track>()

// Quadratic corner entries and exits with roughly metre-spaced samples.
// The ridge follows the two road bends from layout.js between its gates.
function ridge(z:number){
  const ease=(n:number)=>{const t=clamp(n,0,1);return t*t*(3-2*t)}
  return 10+ease((-z-20)/60)*(sin((z+20)*.043)*16+sin(z*.017)*25)+ease((z-18)/70)*22*sin(z*.039)
}
export function track(c:Course):Track{
  const cached=tracks.get(c)
  if(cached)return cached
  const wing=!!c.airRace,points=c.gates.map(point),line:Sample[]=[],marks=[0]
  // Aim through the junction rather than clipping the lamps inside the
  // boulevard's four bends. The rounded apex passes through the gate.
  if(c.id==='boulevard')for(const p of points)if(abs(p.x)===46){
    p.x=49*sign(p.x);p.z=43*sign(p.z)
  }
  const width=wing?4.15:c.id==='summit'?2.36:c.id==='boulevard'?2.85:3.4
  let length=0
  function add(p:Point){
    if(c.id==='summit')p.x=ridge(p.z)
    const tail=line.at(-1)
    if(tail){
      const d=distance(tail,p)
      if(d<.001)return
      length+=d
    }
    line.push({...p,s:length,yaw:0,bend:0,limit:0})
  }
  function straight(b:Point){
    const a=line.at(-1)!,n=Math.ceil(distance(a,b))
    for(let j=1;j<=n;j++)add(blend(a,b,j/n))
  }
  add(points[0]!)
  for(let i=1;i<points.length-1;i++){
    const a=points[i-1]!,b=points[i]!,d=points[i+1]!
    const cut=c.id==='summit'?0:min(wing?11:10,.44*distance(a,b),.44*distance(b,d))
    const start=blend(b,a,cut/distance(a,b)),end=blend(b,d,cut/distance(b,d))
    straight(start)
    if(!cut)marks.push(length)
    const n=2*Math.ceil(cut)
    for(let j=1;j<=n;j++){
      const t=j/n
      add(blend(blend(start,b,t),blend(b,end,t),t))
      if(j===n/2)marks.push(length)
    }
  }
  straight(points.at(-1)!)
  marks.push(length)
  for(let i=0;i<line.length;i++){
    const a=line[max(0,i-2)]!,b=line[min(line.length-1,i+2)]!
    line[i]!.yaw=atan2(a.x-b.x,a.z-b.z)
  }
  // Corner speed comes from curvature. Propagate stopping distances back
  // along each straight, so a driver can brake for a bend before reaching it.
  for(let i=line.length-1;i>=0;i--){
    const a=line[max(0,i-5)]!,b=line[min(line.length-1,i+5)]!,p=line[i]!,next=line[i+1]
    p.bend=angle(a.yaw,b.yaw)/(b.s-a.s)
    const grip=wing?(c.car==='bora'?15:19):9.2
    const top=wing?(c.car==='bora'?30:49):58
    p.limit=min(top,sqrt(grip/max(.0001,abs(p.bend))))
    if(wing)p.limit=min(p.limit,(c.car==='bora'?6:10)*(b.s-a.s)/max(.01,abs(b.h-a.h)))
    if(next)p.limit=min(p.limit,sqrt(next.limit**2+(wing?33:23)*(next.s-p.s)))
  }
  const result={line,marks,length,wing,width}
  tracks.set(c,result)
  return result
}

function at(t:Track,s:number){
  let lo=0,hi=t.line.length-1
  while(hi-lo>1){
    const m=(lo+hi)>>1
    if(t.line[m]!.s<=s)lo=m
    else hi=m
  }
  const a=t.line[lo]!,b=t.line[hi]!,f=(s-a.s)/(b.s-a.s)
  return {...blend(a,b,f),yaw:a.yaw+angle(a.yaw,b.yaw)*f,bend:mix(a.bend,b.bend,f),limit:mix(a.limit,b.limit,f)}
}

// Project only onto the current leg. The second lap and bridge crossings
// must never grant progress for a different section of the circuit.
export function project(t:Track,p:Pose,next:number){
  const start=t.marks[next-1]!,end=t.marks[next]!
  let best=Infinity,q=t.line[0]!
  for(const b of t.line){
    if(b.s<start-6)continue
    if(b.s>end+1)break
    const d=(b.x-p.x)**2+(b.z-p.z)**2
    if(d<best){best=d;q=b}
  }
  const dx=p.x-q.x,dz=p.z-q.z
  return {s:clamp(q.s-dx*sin(q.yaw)-dz*cos(q.yaw),start-6,end),
    lane:dx*cos(q.yaw)-dz*sin(q.yaw),speed:(p.speed||0)*cos(p.yaw-q.yaw),
    level:(p.lift??0)-q.h,close:best<144&&abs((p.lift||0)-q.h)<4}
}

export function field(c:Course,pro=false):Field|undefined{
  if(!c.airRace&&c.gates[1]![2]!=null)return
  const models:Special[]=c.airRace?['shqipe','bora']:(['flaka','deti','rrufe'] as Special[]).filter(id=>id!==c.car)
  return {tick:0,pro,cars:models.map((car,i)=>({
    car,name:(c.airRace?['Vesa','Luan']:['Arta','Ilir'])[i]!,s:(c.airRace?11:7)*(2-i),
    lane:(i?1:-1)*(c.airRace?4.3:1.38),speed:0,level:0,side:i?1:-1,slip:0,braking:false,passing:0,lateral:0
  }))}
}

const hz=40,dt=1/hz
function steer(t:Track,r:Rival,index:number,others:Traffic[],tick:number,pro:boolean){
  if(r.finish!=null||tick<(index?3:10))return
  const p=at(t,r.s),look=at(t,min(t.length,r.s+max(6,r.speed*.54)))
  const wing=t.wing,clear=wing?6:2.32,buffer=wing?8:5.45
  const bend=clamp(look.bend*22,-1,1)
  // One rival brakes early and carries speed through the apex. The other
  // has a stronger launch and dives into gaps under braking.
  const pace=(index?.93:.88)*(pro?1:.79)
  let desired=min(p.limit*pace,wing&&r.car==='bora'?32:60)
  const side=sign(r.lane)||r.side
  if(wing){
    // A third pilot can close both horizontal gaps in a ring. Fly over
    // the obstruction and hold separation until the tails are clear.
    const blocked=others.find(o=>o.s-r.s>-10&&o.s-r.s<max(24,r.speed*1.35)&&
      abs(o.lane)<clear-t.width+.25&&o.speed<desired+1)
    const level=blocked?(blocked.level>0?-3.1:3.1):0
    r.level+=clamp(level-r.level,-dt*5,dt*5)
    others=others.filter(o=>abs(o.level-r.level)<2.6)
  }
  const ahead=others.filter(o=>o.s>r.s&&o.s-r.s<max(19,r.speed*1.35))
    .sort((a,b)=>a.s-b.s)
  const lead=ahead.find(o=>abs(o.lane-r.lane)<clear+.5&&o.speed<desired+1)
  const busy=(lane:number)=>others.some(o=>abs(o.lane-lane)<clear&&o.s-r.s>-buffer*1.4&&o.s-r.s<buffer*1.8)
  if(lead){
    const pass=lead.lane>0?-1:1
    if(!busy(pass*t.width))r.passing=pass
  }else if(!others.some(o=>abs(o.s-r.s)<buffer*1.7))r.passing=0

  let aim=r.passing*t.width||r.side*t.width*.24-bend*t.width*.46
  for(const o of others){
    const gap=o.s-r.s
    if(abs(gap)>buffer+1)continue
    const away=sign(r.lane-o.lane)||side
    if((aim-o.lane)*away<clear)aim=o.lane+away*clear
  }
  const velocity=clamp((clamp(aim,-t.width,t.width)-r.lane)*3.2,wing?-8:-4,wing?8:4)
  r.lateral+=clamp(velocity-r.lateral,-dt*14,dt*14)
  r.lane=clamp(r.lane+r.lateral*dt,-t.width,t.width)
  for(const o of ahead){
    if(abs(o.lane-r.lane)>=clear)continue
    const room=max(0,o.s-r.s-buffer)
    desired=min(desired,sqrt(max(0,o.speed)**2+room*25))
  }
  r.braking=desired<r.speed-.5
  const accel=wing?(r.car==='bora'?13:19):index?10.6:8.9
  r.speed+=clamp(desired-r.speed,-dt*(wing?25:17),dt*accel)
  for(const o of ahead){
    if(abs(o.lane-r.lane)<clear&&o.s-r.s<buffer+dt*r.speed)
      r.speed=min(r.speed,max(0,o.speed+(o.s-r.s-buffer)/dt))
  }
  // Slip builds under lateral load, then unwinds as grip returns.
  const load=p.bend*r.speed*r.speed/(pro?1:.63)
  const drift=wing?0:sign(load)*clamp((abs(load)-4.8)*.097,0,.36)*clamp(abs(p.bend)*34,0,1)
  r.slip+=(drift-r.slip)*(abs(drift)>abs(r.slip)?.19:.095)
  r.s+=dt*r.speed
  if(r.s>=t.length-sqrt((wing?64:36)-r.lane*r.lane-r.level*r.level))r.finish=Math.round(tick*1000/hz)
}

// Fixed steps run on the campaign server. The renderer uses the same
// solver for short prediction between snapshots. Never simulate hours
// of queued input when resuming an abandoned race.
export function advance(c:Course,f:Field,elapsed:number,p:Pose,next:number){
  const t=track(c),player=project(t,p,next)
  const target=min(Math.floor(elapsed*hz/1000),hz*180)
  while(f.tick<target){
    f.tick++
    if(f.cars.every(r=>r.finish!=null)){f.tick=target;break}
    for(const [i,r] of f.cars.entries()){
      const others:Traffic[]=f.cars.filter(o=>o!==r&&o.finish==null)
      if(player.close)others.push(player)
      steer(t,r,i,others,f.tick,f.pro)
    }
  }
}
export function pose(t:Track,r:Rival){
  const p=at(t,r.s),a=p.yaw
  const yaw=a+r.slip-atan2(r.lateral,max(6,r.speed))
  return {x:p.x+cos(a)*r.lane,z:p.z-sin(a)*r.lane,lift:p.h+r.level,yaw,
    speed:r.speed,travel:r.s,steer:clamp(atan2(2.7*p.bend,1)-r.slip,-.42,.42),
    bank:clamp(p.bend*r.speed**2*.038-r.lateral*.028,-.7,.7),
    nose:clamp((at(t,min(t.length,r.s+4)).h-p.h)/4-.07,-.3,.3)}
}
