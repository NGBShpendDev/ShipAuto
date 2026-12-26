import {sampler} from './capture.js'
import {maneuvers} from './maneuvers.js'
import takes from './takes.js'
import {Euler, MathUtils, Quaternion, Vector3} from '../../vendor/three.module.min.js'

const {sin,cos,PI,max,min,atan2,hypot}=Math
const {damp,smoothstep,clamp,lerp}=MathUtils
const spineWeights=[.11,.16,.23,.27,.23]

const {keys:channels,mix}=sampler(takes.walk)

export function locomotion(seed=0,scale=1){
  let moving=0,brisk=0,jog=0,run=0
  let phase=(seed*.371)%1,speed=0,turn=0,wasAir=false,drive=0
  let exertion=0,lead=1,look=0,striding=false,peak=0
  const applyActions=maneuvers()
  const frame={limbs:[{s:1,side:'l'},{s:-1,side:'r'}]}
  const still={},stride={},accent={}
  const transitions=[takes.start,takes.stop,takes.brake].map(take=>({take,u:1}))
  const watch=.25+.09*sin(2*seed),wait=.21+.065*cos(seed)
  return (dt,t,state)=>{
    const target=clamp(state.speed||0,0,8),flying=!!state.airborne
    drive=damp(drive,clamp((target-speed)*.62,-1,1),10,dt)
    speed=damp(speed,target,target>speed?12:10,dt)
    turn=damp(turn,clamp((state.turnRate||0)/5,-1,1),10,dt)
    // Smooth the blend weights themselves. A full sprint can decelerate
    // through the entire jog range in three frames on a key release.
    moving=damp(moving,smoothstep(target,.03,1.45),16,dt)
    brisk=damp(brisk,smoothstep(target,1.4,2.92),14,dt)
    jog=damp(jog,smoothstep(target,2.65,4.4),11,dt)
    run=damp(run,smoothstep(target,4.4,6.75),11,dt)
    const gait=moving,idle=1-moving
    const length=1.42+.51*brisk+.87*jog+.9*run
    // A new leap can interrupt a turn or the previous landing. Preserve the
    // visible pose before the normal gait sampler overwrites its channels.
    const launch=flying&&!wasAir&&frame.lean!=null
      ? {...frame,limbs:frame.limbs.map(l=>({...l}))}:null
    const landed=wasAir&&!flying
    if(flying&&!wasAir){
      // The unmirrored running leap takes off left and lands right.
      lead=launch&&launch.limbs[0].z>launch.limbs[1].z?1:-1
    }
    if(landed)phase=lead>0?0:.5
    wasAir=flying
    const next=phase+(flying||landed?0:dt*lerp(speed,target,.64)/(length*scale))
    const contact=Math.floor(next*2)!==Math.floor(phase*2)
    phase=next%1
    const clock=max(0,t)*(1+.03*sin(seed))+seed
    for(const key of channels)still[key]=stride[key]=accent[key]=0
    if(gait<.99999){
      mix(still,takes.quiet,clock%takes.quiet.duration/takes.quiet.duration,1-watch-wait)
      mix(still,takes.watch,clock%takes.watch.duration/takes.watch.duration,watch)
      mix(still,takes.wait,clock%takes.wait.duration/takes.wait.duration,wait)
    }
    if(gait>.00001){
      mix(stride,takes.walk,phase,1-brisk)
      mix(stride,takes.brisk,phase,brisk*(1-jog))
      mix(stride,takes.jog,phase,jog*(1-run)*brisk)
      mix(stride,takes.run,phase,brisk*jog*run)
    }

    // Play the recorded balance adjustments over the distance-driven feet.
    // A quick reversal can finish a stop while the next push-off begins.
    if(!striding&&target>.55&&target>=speed-.1){
      if(!flying&&!landed)transitions[0].u=0
      striding=true
      peak=0
    }else if(striding&&(target<.32||target<1.45&&speed>target+1)){
      if(!flying&&!landed){
        // The jog stop lands on the left and the walk stop on the right.
        const brake=peak>4,tr=transitions[brake?2:1]
        tr.flip=(frame.limbs[0].z>frame.limbs[1].z)!==brake
        tr.u=0
      }
      striding=false
    }
    peak=max(peak-6*dt,target)
    for(const tr of transitions){
      if(tr.u>=1)continue
      tr.u=min(1,tr.u+dt*1.9/tr.take.duration)
      const w=smoothstep(tr.u,0,.19)*(1-smoothstep(tr.u,.48,1))
      mix(accent,tr.take,tr.u,w,tr.flip)
    }
    exertion+=dt*.36*run
    const b=clock*1.76+exertion+.23*sin(clock*.67)
    const breath=.76*sin(b)+.19*sin(2*b-.55)+.14*sin(clock*2.3)
    const rest=1-gait
    const yaw=.87*still.yaw*rest+stride.yaw*gait+.28*accent.yaw
    const roll=.51*still.roll*rest+.62*stride.roll*gait+.22*accent.roll-.045*turn*gait
    const lean=.048+(.065+.15*jog)*gait+still.lean*rest+stride.lean*gait+.42*accent.lean+
      .062*drive-.019*breath
    look=damp(look,state.lookYaw??(.65*still.gaze*idle+.55*stride.gaze*gait+.21*turn+(state.intentYaw||0)*.28),10,dt)
    const chest=still.twist*rest+stride.twist*gait+.24*accent.twist+.14*turn+.21*look
    const bank=still.bank*rest+.86*stride.bank*gait+.28*accent.bank-.15*turn*gait-roll
    Object.assign(frame,{
      contact:landed||contact&&target>.55,yaw,roll,lean,twist:chest-yaw,bank,breath,
      nod:-.83*lean+.35*still.nod*rest+.77*stride.nod*gait+.35*accent.nod+.115*(state.acknowledge||0),
      gaze:look-.85*chest,tilt:-.78*(bank+roll)+.3*still.tilt*rest+.66*stride.tilt*gait,
      shift:.67*still.shift*rest+stride.shift*gait+.32*accent.shift+.031*turn*gait,
      sink:.026+.004*breath+still.sink*rest+gait*(.046+stride.sink)+.45*accent.sink
    })
    for(const limb of frame.limbs){
      const {s,side:k}=limb,u=(phase+(s<0?.5:0))%1
      // Warp low, planted ankles towards world ground speed. Leave flight,
      // toe-off and heel recovery on the original captured curves.
      const step=u>.78?u-1:u
      // Give the heel clearance while the lower leg is still swinging
      // forward. The toe begins rolling earlier at running speed.
      const heel=.06*smoothstep(-step,-.017,.054)*(1-smoothstep(-step,.16,.22))
      const toe=.042*smoothstep(step,.32-.21*jog,.52-.28*jog)*(1-smoothstep(step,.54,.72))
      const captured=max(0,stride[k+'lift']-.008)
      const height=max(captured,heel,toe)
      const planted=(1-smoothstep(captured,.006,.06))*smoothstep(step,-.07,.04)*(1-smoothstep(step,.32-.19*jog,.55-.29*jog))
      const travel=lerp(stride[k+'z'],clamp(.33+.05*brisk-.214*jog-step*length,-.43,.39),planted)
      const pitch=gait*clamp(.71*stride[k+'pitch'],-.32,1.36)
      const shrug=.035*breath+still[k+'shrug']*rest+stride[k+'shrug']*gait+.41*accent[k+'shrug']
      const glide=.62*(still[k+'glide']*rest+stride[k+'glide']*gait)+.24*accent[k+'glide']-.029*breath+.048*s*turn
      limb.flex=damp(limb.flex??.73*still[k+'elbow'],.73*still[k+'elbow']*rest+.86*stride[k+'elbow']*gait,26,dt)
      Object.assign(limb,{
        x:s*(.136+gait*(-.04+.44*stride[k+'x'])),
        z:(-.034+.066*s+.48*accent[k+'z'])*idle+gait*travel,
        lift:gait*height+.55*idle*accent[k+'lift'],
        support:gait>.78&&step>=.002&&step<.44-.251*jog&&height<.034,
        pitch,shrug,glide,
        arm:rest*(.096+.035*s+still[k+'arm'])+gait*(stride[k+'arm']-.12*jog)+.28*accent[k+'arm']-.055*drive,
        spread:.145+.04*gait+.026*breath+.043*s*turn+
          .6*(rest*still[k+'spread']+gait*stride[k+'spread']),
        elbow:limb.flex,
        across:.18*(still[k+'across']*rest+stride[k+'across']*gait),
        wrist:.057+.73*(still[k+'wrist']*rest+stride[k+'wrist']*gait)+.18*accent[k+'wrist'],
        curl:.29+.31*gait+.076*sin(b-.88+s*.38)
      })
    }
    applyActions(frame,dt,state,speed,landed,launch,lead)
    if(state.passage){
      // Shared pose controls feed both skeletons before their two-link foot solves.
      const {s,duck,crouch,u}=state.passage
      const reach=smoothstep(u,.1,.35)*(1-smoothstep(u,.51,.79))
      frame.lean=.78*duck+.12*crouch
      frame.bank=s*.19*duck
      frame.twist=-s*.26*reach
      frame.nod=.17*duck
      frame.sink+=.365*crouch
      for(const limb of frame.limbs){
        const lead=limb.s===s
        const fold=smoothstep(u,lead?.32:.53,lead?.67:.83)
        limb.lift+=.24*fold+.135*Math.sin(Math.PI*fold)
        limb.z=lerp(limb.z,.43,fold)
        limb.x+=limb.s*.056*duck
        limb.arm=lerp(limb.arm,-.58,lead?reach:crouch)
        limb.elbow=lerp(limb.elbow,-.89,crouch)
        limb.spread+=.31*reach
        limb.curl+=.33*reach
      }
    }
    return frame
  }
}

// Project the ankle and two edge samples onto the local ground plane.
// Ignore discontinuities where a toe hangs over a ledge.
export function groundFoot(sole,root,state,dt,limb,x,z){
  const p=root?.position
  sole.height=0
  let slope=0,bank=0
  if(p&&state.floor&&!state.airborne){
    const c=cos(root.rotation.y),sn=sin(root.rotation.y)
    const X=p.x+x*c+z*sn,Z=p.z+z*c-x*sn,floor=state.floor(X,Z)
    const toe=state.floor(X+.23*sn,Z+.23*c)-floor
    const edge=state.floor(X+.1*c,Z-.1*sn)-floor
    sole.height=clamp(floor-p.y,-.21,.28)
    if(Math.abs(toe)<.11)slope=-atan2(toe,.23)
    if(Math.abs(edge)<.04)bank=atan2(edge,.1)
  }
  sole.slope=damp(sole.slope??0,slope,24,dt)
  sole.pitch=limb.pitch+sole.slope
  sole.bank=damp(sole.bank,bank,24,dt)
  return sole
}

// Pin a planted sole to the terrain as the pelvis passes over it. Limit
// correction during pivots or network snaps and release through the swing.
export function anchor(sole,root,state,dt,limb,x=limb.x,z=limb.z){
  const p=root?.position
  const yaw=root?.rotation.y||0,c=cos(yaw),s=sin(yaw)
  if(!p||!state.floor||state.airborne||state.passage){
    sole.dx=sole.dz=sole.twist=0
    sole.fixed=false
    return
  }
  if(limb.support){
    if(!sole.fixed){
      sole.wx=p.x+x*c+z*s
      sole.wz=p.z+z*c-x*s
      sole.yaw=yaw+limb.toe
    }
    const u=sole.wx-p.x,v=sole.wz-p.z
    const dx=u*c-v*s-x,dz=v*c+u*s-z
    if(hypot(dx,dz)<.22){
      sole.dx=clamp(dx,-.058,.058)
      sole.dz=clamp(dz,-.09,.09)
      sole.twist=clamp(atan2(sin(sole.yaw-yaw-limb.toe),cos(sole.yaw-yaw-limb.toe)),-.32,.32)
      sole.fixed=true
      return
    }
  }
  sole.fixed=false
  const decay=Math.exp(-dt*17)
  sole.dx=(sole.dx||0)*decay
  sole.dz=(sole.dz||0)*decay
  sole.twist=(sole.twist||0)*decay
}

// The ape binds with horizontal arms. Convert a bend in the hanging arm's
// frame back to the bind axes so the elbow follows the shoulder through turns.
export function apeMotion(rig,root,seed=0){
  const sample=locomotion(seed),pose=new Map(),e=new Euler(),inv=new Quaternion()
  const hip=new Vector3(),pelvis=rig.bones.pelvis,rest=pelvis.position.clone()
  pose.local=new Map()
  function set(name,x,y=0,z=0,space=pose.local,order='YXZ'){
    if(!space.has(name))space.set(name,new Quaternion())
    return space.get(name).setFromEuler(e.set(x,y,z,order))
  }
  const soles={l:{pitch:0,bank:0},r:{pitch:0,bank:0}}
  return (dt,t,state)=>{
    const f=sample(dt,t,state)
    pelvis.position.copy(rest)
    pelvis.position.x+=f.shift
    pelvis.position.y-=f.sink+f.drop
    const hips=set('pelvis',0,f.yaw,f.roll,pose)
    // Spread flexion across the lumbar and thoracic joints, with a small
    // opposing curve on inhale so the ribcage opens above the waist.
    for(let i=1;i<=5;i++){
      const w=spineWeights[i-1]
      const spine=rig.bones['spine_0'+i]
      if(i>=3)spine.position.copy(rig.restPos.get(spine)).multiplyScalar(1+.023*f.breath)
      set('spine_0'+i,w*f.lean+(.003*(3-i))*f.breath,w*f.twist,w*f.bank)
    }
    set('neck_01',.36*f.nod,.28*f.gaze,.31*f.tilt)
    set('neck_02',.23*f.nod,.24*f.gaze,.28*f.tilt)
    set('head',.41*f.nod+.025,.48*f.gaze,.41*f.tilt)
    for(const limb of f.limbs){
      const {side,s,lift,shrug,glide,arm,elbow,wrist,curl}=limb
      const sole=soles[side]
      anchor(sole,root,state,dt,limb)
      const x=limb.x+sole.dx,z=limb.z+sole.dz
      set('clavicle_'+side,0,-s*glide,s*(shrug-.049))
      const upper=set('upperarm_'+side,arm-.56*f.lean,-s*.087,
        -s*(PI/2-limb.spread-.049+.6*shrug),pose.local,'XYZ')
      set('deltoid_'+side,0).slerp(upper,.48+.06*arm)
      set('lowerarm_'+side,0,s*elbow,s*(limb.across-.074))
      set('hand_'+side,0,s*wrist,-s*.048)
      const roll=-s*(.38+.23*curl+.55*wrist)
      set('lowerarm_twist_02_'+side,roll*.36)
      set('lowerarm_twist_01_'+side,roll*.76)
      pose.local.get('hand_'+side).multiply(inv.setFromEuler(e.set(roll,0,0)))
      for(const digit of ['index','middle','ring','pinky','thumb']){
        for(let i=1;i<=3;i++){
          const thumb=digit==='thumb',bend=curl*(digit==='index'?.76:digit==='pinky'?1.12:1)
          set(digit+'_0'+i+'_'+side,0,thumb?s*bend*.42:0,-s*bend*(thumb?.34:i===1?.85:.79))
        }
      }

      // Solve each ankle in model space, independent of pelvic roll and yaw.
      const {height,pitch,bank}=groundFoot(soles[side],root,state,dt,limb,x,z)
      const y=height-f.drop+max(.108+lift,.108*cos(limb.pitch)+.303*sin(limb.pitch))
      hip.set(s*.096,-.0157,.0031).applyQuaternion(hips).add(pelvis.position)
      const dx=x-hip.x,dz=z-hip.z,down=hip.y-y,h=hypot(down,dx)
      const a=.421,b=.4915,knee=Math.acos(clamp((h*h+dz*dz-a*a-b*b)/(2*a*b),-.985,.999))
      const angle=.046-atan2(dz,h)-atan2(b*sin(knee),a+b*cos(knee))
      const thigh=set('thigh_'+side,angle,0,atan2(dx,down),pose,'ZXY')
      const calf=set('calf_'+side,angle+knee-.154,0,atan2(dx,down),pose,'ZXY')
      set('foot_'+side,pitch,sole.twist+limb.toe,bank,pose,'ZXY').multiply(inv.copy(calf).invert())
      calf.multiply(inv.copy(thigh).invert())
      thigh.multiply(inv.copy(hips).invert())
    }
    rig.apply(pose)
    return f.contact
  }
}
