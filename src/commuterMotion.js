import {clamp,angle,damp,smooth} from './layout.js'
import {dynamics,suspension} from './dynamics.js'

// The route solver supplies the centre of mass. Feed its measured motion
// into the same four springs and differential wheel speeds as a player car.
export function ride(spec,body,wheels){
 const axles=wheels.map(w=>w.position.z)
 const d=dynamics(spec,Math.max(...axles)-Math.min(...axles))
 const pads=body.children.filter(o=>o.isMesh&&o.geometry.type==='PlaneGeometry'&&o.material.transparent&&o.material.map&&o.rotation.x< -1)
 let last,at,x,z,speed,yaw,crashes
 const pose={glance:0,brace:0,sway:0,recoil:0}
 return (v,time,floor)=>{
  const elapsed=time-at
  const reset=v!==last||elapsed<0||elapsed>.32||Math.hypot(v.x-x,v.z-z)>6
  const dt=reset?0:elapsed
  const impact=!reset&&crashes!==v.crashes
  if(reset){
   d.springs.length=0
   d.ax=d.ay=d.yawRate=pose.brace=pose.glance=pose.recoil=0
   d.delta=v.steer
   for(const w of wheels)w.rotation.x=-v.travel/w.userData.radius
  }
  if(impact){
   const power=clamp((v.dent?.[2]||speed)/15,.1,1)
   pose.recoil=power
   // Kick the springs on the impacted side, then let the dampers settle.
   for(const [i,w] of wheels.entries()){
    const side=Math.sign(w.position.x)*(v.dent?.[0]||0)
    const end=Math.sign(w.position.z)*(v.dent?.[1]??-2)
    d.springs[i].velocity-=power*(.36*side+.31*end)
   }
  }
  if(dt>0){
   const rate=clamp(angle(yaw,v.yaw)/dt,-1.8,1.8)
   d.ax=damp(d.ax,clamp((v.speed-speed)/dt,-9,4),13,dt)
   d.ay=damp(d.ay,clamp(rate*v.speed,-8,8),11,dt)
   d.yawRate=rate
   d.delta=damp(d.delta,v.steer,14,dt)
   pose.recoil*=Math.exp(-dt*5)
   pose.brace=damp(pose.brace,clamp(-d.ax/4,0,1),9,dt)
   const age=time-v.blinkAt
   const check=Math.abs(v.signal)===1?-v.signal*smooth(age/.27)*smooth((1.16-age)/.6):0
   pose.glance=damp(pose.glance,check,13,dt)
  }
  pose.sway=d.ay/8
  d.speed=v.speed
  body.position.set(v.x,floor(v.x,v.z)+.025,v.z)
  body.rotation.set(0,v.yaw,0,'YXZ')
  const steps=Math.max(1,Math.ceil(60*dt))
  for(let i=0;i<steps;i++)suspension(d,dt/steps,body,wheels,floor)
  // The traffic meshes have measured tire radii. Seat them on the pavement.
  body.position.y-=.027
  // Keep contact shadows level under the tyres when the body rolls.
  for(const pad of pads){
   const {x:u,z:l}=pad.position
   const y=floor(v.x+u*Math.cos(v.yaw)+l*Math.sin(v.yaw),v.z-u*Math.sin(v.yaw)+l*Math.cos(v.yaw))
   pad.position.y=y+.018-body.position.y+body.rotation.x*l-body.rotation.z*u
   pad.rotation.set(-Math.PI/2-body.rotation.x,0,-body.rotation.z,'ZXY')
  }
  last=v;at=time;x=v.x;z=v.z;yaw=v.yaw;speed=v.speed;crashes=v.crashes
  pose.steer=d.delta;pose.contacts=d.springs
  return pose
 }
}

export function flashing(v,t){
 if(!v.signal)return false
 const period=.68+.024*(v.id%5)
 return Math.max(0,t-v.blinkAt)%period<period*.52
}
