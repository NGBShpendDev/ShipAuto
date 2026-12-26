import {roadTrip} from '../phase4/roads.js'
import {searchPath} from '../phase4/navigation.js'
import {distance} from './events.js'

const metres=([x,z],[u,v])=>Math.hypot(x-u,z-v)
export function guidance(path,yaw){
 if(path.length<2)return ''
 const heading=([x,z],[u,v])=>Math.atan2(u-x,z-v)
 const delta=a=>Math.atan2(Math.sin(a),Math.cos(a))
 let a=path[0],b=path[1],length=metres(a,b),initial=heading(a,b)
 const offset=delta(initial+yaw)
 if(Math.abs(offset)>2.25)return '↶   Behind you'
 if(Math.abs(offset)>.88)return offset>0?'→   Head right':'←   Head left'
 for(let i=2;i<path.length;i++){
  const c=path[i]
  if(length>45)break
  const change=delta(heading(b,c)-initial)
  if(Math.abs(change)>.68)return (change>0?'↱   Right':'↰   Left')+' in '+Math.round(length)+' m'
  length+=metres(b,c);b=c
 }
 return '↑   Continue'
}

export function navigator(clear){
 let plan=[],search,key,origin,last=0,fallback=false
 function update(p,q,city,driving,now){
  if(!q||distance(p,q)<2.5){key=null;plan=[];search=null;return}
  const next=[city,driving,Math.round(q.x),Math.round(q.z)].join('/')
  if(key!==next||!search&&now-last>.65&&distance(origin,p)>(driving?5:2.4)){
   key=next;last=now;origin={x:p.x,z:p.z};search=null
   plan=[[q.x,q.z]];fallback=true
   if(driving){
    try{
     const trip=roadTrip(city,p,q,1)
     if(trip?.path.length>1){
      plan=trip.path
      if(!trip.reverse&&metres(plan.at(-1),[q.x,q.z])>1)plan.push([q.x,q.z])
      fallback=false
     }
    }catch{/* A direct bearing is still useful beyond the road network. */}
   }else search=searchPath(origin,[q.x,q.z],1.55,clear)
  }
  if(search){
   const start=performance.now()
   try{
    do{
     const r=search.next()
     if(r.done){plan=r.value;search=null;fallback=false;break}
    }while(performance.now()-start<1.7)
   }catch{search=null}
  }
  const pos=[p.x,p.z]
  while(plan.length>1&&metres(pos,plan[0])<(driving?3:1))plan.shift()
 }
 function path(p){return [[p.x,p.z],...plan]}
 function draw(ctx,p,tint,scale){
  if(!plan.length)return
  ctx.save()
  ctx.lineCap=ctx.lineJoin='round'
  if(fallback)ctx.setLineDash([6/scale,6/scale])
  ctx.beginPath()
  for(const [x,z] of path(p))ctx.lineTo(x,z)
  ctx.strokeStyle='#082029';ctx.lineWidth=7/scale;ctx.stroke()
  ctx.strokeStyle=tint;ctx.lineWidth=4/scale;ctx.stroke()
  ctx.restore()
 }
 function hint(p,yaw){
  return !plan.length?'':fallback?'◇   Direct bearing':guidance(path(p),yaw)
 }
 return {update,hint,draw,path,get routed(){return plan.length>0&&!fallback}}
}
