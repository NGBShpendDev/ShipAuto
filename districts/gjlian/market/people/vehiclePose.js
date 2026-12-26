import {MathUtils,Vector3} from '../../vendor/three.module.min.js'
import {sampler} from './capture.js'
import takes from './takes.js'

const {mix}=sampler(takes.drive)
const {lerp,clamp,smoothstep:ramp}=MathUtils

// Blend over the overlapping ends of the performance. At the wrap the two
// samples, their weights and their first derivatives agree.
export function drivingSample(t,reverse=0){
  const c={},duration=takes.drive.duration
  const u=(t/duration)%.82
  mix(c,takes.drive,u+.18,1,false,true)
  mix(c,takes.drive,u-.64,ramp(u,.64,.82),false,true)
  if(reverse){
    const look={}
    mix(look,takes.check,.54-.46*Math.cos(t*1.45),1,false,true)
    c.gaze=lerp(c.gaze,look.gaze,reverse)
    c.twist=lerp(c.twist,look.twist,reverse)
    c.bank=lerp(c.bank,look.bank,.48*reverse)
  }
  return c
}

// Rim, wrist and elbow are in car space. The first-person gloves, the
// skinned driver and the lower-detail traffic arms share the same targets.
export function wheelGrip(wheel,s,c){
  const k=s<0?'l':'r',a=wheel.rotation.z+s*.44
  const point=(x,y,z)=>new Vector3(x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a),z).add(wheel.position)
  const rim=point(s*.166,0,0),wrist=point(s*.197,-.014,.082)
  const elbow=new Vector3(s*(.25+.08*c[k+'spread']),-.215-.055*(c[k+'arm']+.9),.36+.06*(c[k+'elbow']+1.8)).add(wheel.position)
  return {rim,wrist,elbow,a,tangent:new Vector3(-Math.sin(a),Math.cos(a),0)}
}

export function vehiclePose(f,m){
  const {u,s,enter,drive,seat,steer,brake,manual}=m
  const c={},weight=ramp(u,0,.1)*(1-(m.onlyReach?ramp(u,.28,.4):ramp(u,.37,.57)))
  const transfer=enter?ramp(u,.36,.8):ramp(u,.32,.77)
  const body=ramp(u,.32,.49),settled=ramp(u,.69,.91)
  const holding=seat===0?ramp(u,.72,1):0
  if(weight){
    mix(c,takes.reach,u/.4,1,s>0,true)
    f.lean=lerp(f.lean,c.lean*.75,weight)
    f.twist=lerp(f.twist,c.twist*.6,weight)
    f.bank=lerp(f.bank,c.bank*.35,weight)
    f.gaze=lerp(f.gaze,c.gaze*.44,weight)
    f.nod=lerp(f.nod,c.nod*.34-f.lean*.62,weight)
    for(const l of f.limbs)if(l.s===-s){
      l.arm=lerp(l.arm,.63*c[l.side+'arm'],weight)
      l.elbow=lerp(l.elbow,c[l.side+'elbow'],weight)
      l.glide=lerp(l.glide,.15+c[l.side+'glide'],weight)
    }
  }
  if(!body||m.onlyReach)return
  mix(c,enter?takes.sit:takes.rise,enter?transfer:1-transfer,1,s>0,true)
  const depth=clamp(c.sink/.36,0,1)
  const bend=lerp(c.lean*.86,.055+drive.lean+.14*brake,settled)
  const pulling=manual||0
  f.lean=lerp(f.lean,bend+.37*pulling,body)
  f.sink=lerp(f.sink,.026+.405*lerp(depth,1,settled),body)
  f.yaw=lerp(f.yaw,c.yaw*(1-settled),body)
  f.twist=lerp(f.twist,lerp(c.twist-.15*s,drive.twist+.095*steer,settled)-s*.26*pulling,body)
  f.shift=lerp(f.shift,lerp(c.shift,drive.shift+.012*steer,settled),body)
  f.bank=lerp(f.bank,lerp(.53*c.bank,.55*(drive.bank-.07)-.042*steer,settled)+s*.37*pulling,body)
  f.roll=lerp(f.roll,.45*c.roll*(1-settled),body)
  f.gaze=lerp(f.gaze,lerp(.38*clamp(c.gaze,-1,1),drive.gaze+.06+.21*steer,settled)-s*.32*pulling,body)
  f.nod=lerp(f.nod,lerp(.24*c.nod-.72*bend,drive.nod-.49-.08*brake,settled)-.27*pulling,body)
  f.tilt=lerp(f.tilt,-.6*f.bank,body)
  f.drop=0
  if(holding){
    mix(c,takes.grip,holding,ramp(holding,0,.28),false,true)
  }
  for(const l of f.limbs){
    const k=l.side,near=l.s===-s
    const fold=near?ramp(u,.54,.82):ramp(u,.34,.67)
    const over=Math.sin(Math.PI*fold)
    const pedal=seat===0&&k==='r'?brake:0
    l.z=lerp(l.z,lerp(clamp(c[k+'z'],-.14,.34),.5+.052*pedal,fold),body)
    l.x=lerp(l.x,l.s*(.128+.075*over-.042*pedal),body)
    l.lift=lerp(l.lift,.14*fold+.22*over,body)
    l.pitch=lerp(l.pitch,-.26*fold+.19*pedal,body)
    l.toe=lerp(l.toe,.035*l.s,body)
    const recorded=key=>lerp(c[k+key],drive[k+key],ramp(holding,.54,1))
    l.arm=lerp(l.arm,lerp(clamp(recorded('arm'),-.89,.46),-.52,settled*(1-holding)),body)
    l.elbow=lerp(l.elbow,lerp(recorded('elbow'),-.92,settled*(1-holding)),body)
    l.spread=lerp(l.spread,.19+recorded('spread')*.5,body)
    l.glide=lerp(l.glide,.075+recorded('glide')*.75,body)
    l.shrug=lerp(l.shrug,recorded('shrug'),body)
    l.wrist=lerp(l.wrist,recorded('wrist')*.55,body)
    l.curl=lerp(l.curl,.34+.93*holding,body)
  }
}
