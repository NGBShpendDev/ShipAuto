import {sampler} from './capture.js'
import {MathUtils} from '../../vendor/three.module.min.js'
import takes from './takes.js'

export const jumpSpeed=5.16,gravity=14.8
const {abs,min,max,sign}=Math
const {clamp,damp,lerp,smoothstep}=MathUtils
const {mix}=sampler(takes.jump)
function sample(out,take,u,flip,weight=1){
  mix(out,take,u,weight,flip,true)
}

// Convert the common capture frame to the same rig controls as the gait
// loops. Retain the gameplay look target and solve the feet after blending.
function pose(f,c,body,feet,flight){
  const roll=.72*c.roll,lean=clamp(.86*c.lean+.035,-.07,.56)
  f.lean=lerp(f.lean,lean,body)
  f.roll=lerp(f.roll,roll,body)
  f.yaw=lerp(f.yaw,c.yaw,body)
  // In flight the recorded torso counter-rotation replaces the ground steering lean.
  f.twist=lerp(f.twist,c.twist-c.yaw,flight?body:body*.84)
  f.bank=lerp(f.bank,.72*c.bank-roll,body*.8)
  f.shift=lerp(f.shift,clamp(c.shift,-.06,.06),body)
  f.sink=lerp(f.sink,.031+clamp(.85*c.sink,-.02,.23),body)
  f.nod=lerp(f.nod,.34*c.nod-.85*lean,body*.8)
  f.gaze=lerp(f.gaze,.63*(c.gaze-c.twist),body*(flight?.81:.35))
  f.tilt=lerp(f.tilt,.4*(c.tilt-c.bank),body*.8)
  for(const l of f.limbs){
    const {s,side:k}=l
    l.arm=lerp(l.arm,clamp(.82*c[k+'arm']-.19*lean,-1.35,1),body)
    l.elbow=lerp(l.elbow,.85*c[k+'elbow'],body)
    l.spread=lerp(l.spread,clamp(.195+.66*c[k+'spread'],.115,.87),body)
    l.across=lerp(l.across,.2*c[k+'across'],body)
    l.shrug=lerp(l.shrug,c[k+'shrug'],body)
    l.glide=lerp(l.glide,.63*c[k+'glide'],body)
    l.wrist=lerp(l.wrist,.06+.48*c[k+'wrist'],body)
    l.x=lerp(l.x,s*clamp(c[k+'x'],.064,.29),feet)
    l.z=lerp(l.z,clamp(c[k+'z']*.89,-.48,.46),feet)
    l.lift=lerp(l.lift,max(0,c[k+'lift'])*.93,feet)
    l.pitch=lerp(l.pitch,clamp(c[k+'pitch']*.69,-.26,1),feet)
    l.toe=lerp(l.toe,flight?0:clamp(s*c[k+'toe']*.59,-.48,.48),feet)
    if(feet>.45)l.support=l.lift<.021&&abs(l.pitch)<.24
  }
}

function flightTime(take,progress,landedFor){
  const [off,apex,land]=take.flight
  if(landedFor>=0)return land+landedFor/take.duration
  // Compress anticipation into the first few simulation ticks. The impulse
  // is immediate, even when jumping out of a sprint or changing direction.
  if(progress<.15)return lerp(0,off,progress/.15)
  if(progress<.5)return lerp(off,apex,(progress-.15)/.35)
  return lerp(apex,land,(progress-.5)*2)
}

export function maneuvers(){
  const c={}
  let flight,flip,age=0,landedFor=0,progress=0,spin=0,lastHeight=0
  let turn,previous,quiet=1,angle=0,lastDir=0
  function applyTurn(f,tr,dt,speed,fade){
    const {take,dir}=tr
    tr.time+=dt
    const u=tr.time/tr.duration
    if(u>=1)return false
    const w=fade*smoothstep(u,0,.21)*(1-smoothstep(u,.57,1))*tr.strength
    sample(c,take,u,take===takes.reverse?dir>0:dir<0)
    // A moving cut retains the stride's supporting leg. For a pivot or a
    // reversal, allow the recorded steps to take over as speed falls.
    const planted=take===takes.pivot||take===takes.reverse
    const feet=planted?lerp(.98,.48,smoothstep(speed,.6,3)):.41
    pose(f,c,.85*w,feet*w,false)
    return true
  }
  return (f,dt,state,speed,landed,launch,lead)=>{
    f.drop=0
    const airborne=!!state.airborne,rate=state.turnRate||0
    const heading=state.headingError??state.intentYaw??0
    const dir=sign(abs(heading)>.4?heading:rate)
    for(const leg of f.limbs)leg.toe=0
    if(airborne&&!flight?.flying){
      const pace=max(speed,state.speed||0)
      const take=pace>4?takes.leap:pace>1?takes.bound:takes.jump
      flight={take,flying:true,launch}
      flip=lead>0
      age=progress=spin=lastHeight=0
      turn=previous=null
      quiet=1
    }
    if(flight){
      const {take}=flight
      age+=dt
      if(airborne){
        const height=state.clearance
        // Local velocity is authoritative. A peer may only send sparse
        // height samples, so use the elapsed clock between those packets.
        let at=age*gravity/(2*jumpSpeed)
        if(Number.isFinite(state.vertical))at=(jumpSpeed-state.vertical)/(2*jumpSpeed)
        else if(height!=null&&height<lastHeight)at=max(at,.5)
        lastHeight=height
        progress=clamp(at,progress,1)
        landedFor=-1
      }else{
        flight.flying=false
        landedFor=landed?0:landedFor+dt
      }
      const settle=landedFor<0?0:landedFor
      // Delay only the rendered rise while the recorded legs load. Apply
      // the same offset to pelvis and ankle targets, never to collision.
      if(airborne&&state.clearance>0){
        const preload=take===takes.jump?.28:take===takes.bound?.15:.09
        f.drop=min(state.clearance,preload)*(1-smoothstep(age,.06,.34))
      }
      if(flight.launch&&age<.18&&airborne){
        const from=flight.launch,blend=smoothstep(age,.035,.18)
        for(const key of ['lean','roll','yaw','twist','bank','shift','sink','nod','gaze','tilt']){
          f[key]=lerp(from[key],f[key],blend)
        }
        for(const [i,l] of f.limbs.entries()){
          for(const key of ['arm','elbow','spread','across','shrug','glide','wrist','x','z','lift','pitch','toe']){
            l[key]=lerp(from.limbs[i][key],l[key],blend)
          }
        }
      }
      const active=smoothstep(age,0,.165)
      const moving=smoothstep(state.speed||0,.35,4)
      const body=active*(1-smoothstep(settle,.07,lerp(.47,.27,moving)))
      const feet=smoothstep(age,0,.154)*(1-smoothstep(settle,.02,lerp(.34,.14,moving)))
      if(body>0){
        sample(c,take,flightTime(take,progress,landedFor),flip)
        spin=damp(spin,airborne?clamp(rate/5,-1,1):0,9,dt)
        if(abs(spin)>.001){
          sample(c,takes.airTurn,flightTime(takes.airTurn,progress,landedFor),spin<0,.58*abs(spin))
        }
        pose(f,c,body,feet,true)
        if(airborne&&age<.14){
          const load=smoothstep(age,0,.065)*(1-smoothstep(age,.065,.14))
          f.sink=lerp(f.sink,.031+clamp(.8*c.sink,0,.2),load)
        }
        if(airborne)return
      }else flight=null
    }

    // Detect a new turn once, including a fast opposite input during a cut.
    // Heading error anticipates the direction before velocity has reversed.
    if(abs(rate)>.72||abs(heading)>.45){
      const fresh=quiet>.09||dir!==lastDir
      if(fresh)angle=0
      angle+=abs(rate)*dt
      const amount=max(abs(heading),angle)
      const reverse=amount>2.15&&turn?.take!==takes.reverse
      if(fresh||reverse||!turn&&angle>.52){
        const pace=max(state.speed||0,speed)
        const take=amount>2.15?takes.reverse:pace<.8?takes.pivot:pace>3.7?takes.cut:takes.corner
        const duration=take===takes.reverse?.51:take===takes.pivot?.62:take===takes.cut?.36:.45
        previous=turn
        turn={take,dir,duration,time:0,strength:0}
        angle=0
      }
      if(turn)turn.strength=max(turn.strength,smoothstep(max(amount,abs(rate)*.11),.06,1.1))
      lastDir=dir
      quiet=0
    }else quiet+=dt
    if(previous&&!applyTurn(f,previous,dt,speed,1-smoothstep(turn.time,0,.12)))previous=null
    if(turn&&!applyTurn(f,turn,dt,speed,1))turn=previous=null
  }
}
