import {MathUtils} from '../../vendor/three.module.min.js'
import {sampler} from './capture.js'
import takes from './takes.js'

const {mix}=sampler(takes.draw)
const {lerp,clamp,smoothstep:ramp}=MathUtils
const bell=(u,a,b,c,d)=>ramp(u,a,b)*(1-ramp(u,c,d))

// Both cameras and remote actors sample the same performance. Timing belongs
// to the game, while the hand, elbow and thorax curves come from the takes.
export function weaponSample(id,t,{draw=1,stow=0,zoom=0,shot=1,load=0,pitch=0}={}){
 const long=id===2,c={},lift={},hit={},work={}
 const take=stow?takes.stow:long?takes.shoulder:takes.draw
 mix(lift,take,stow||draw,1,false,true)
 mix(c,takes.ready,.5-.5*Math.cos(2.3*t),1,false,true)
 mix(c,takes.sight,.36+.64*zoom,.44+.56*zoom,false,true)
 const rise=long?(lift.rhandy+.19)/.47:(lift.rhandy+.17)/.46
 const up=stow?1-ramp(stow,.06,.84):lerp(ramp(draw,.08,.96),clamp(rise,0,1),bell(draw,.08,.32,.78,.99)*.69)
 const carry=stow?1-ramp(stow,.64,1):ramp(draw,0,.36)
 const assist=stow?1-ramp(stow,0,.48):ramp(draw,.27,.85)
 mix(c,take,stow||draw,1-up,false,true)
 mix(hit,takes.discharge,shot,1,false,true)
 // Remove the pre-shot bias. The two hands retreat by different amounts.
 const bounce=bell(shot,0,.13,.43,1)
 const kick=clamp((.609-hit.lhandz)*12+.18*bounce,0,1)* (1-ramp(shot,.47,1))
 mix(c,takes.discharge,shot,bounce*.82,false,true)
 const handling=bell(load,0,.22,.78,1)
 mix(work,takes.handle,load,1,false,true)
 mix(c,takes.handle,load,handling,false,true)
 const slide=clamp((.57-work.lhandz)/.22,0,1)*handling
 const raise=lerp(handling,slide,.35)
 const roll=(long?.32:.48)*raise
 const recoil=kick*(long?.165:.105)-.017*bell(shot,.41,.64,.69,1)
 const settle=.012*Math.sin(t*2.3)*(1-.8*zoom)
 return {id,long,c,up,carry,assist,zoom,shot,load,pitch,kick,handling,slide,raise,roll,recoil,settle,
  // Keep the lift's rearward sweep as the hand comes off the hip.
  sweep:clamp(-lift.rhandx-.08,-.1,.25)*(1-up),reach:lift.rhandz*(1-up)}
}

export function weaponPose(f,m){
 const {c,carry,assist,kick,handling,pitch,up,zoom}=m
 // Leave pelvis, legs, foot contacts and the jump arc with locomotion.
 f.lean=lerp(f.lean,.09+clamp(c.lean,-.23,.26)*.65+.28*pitch-.07*kick+.055*handling,.78*carry)
 f.twist=lerp(f.twist,.62*c.twist-.18*handling,.86*carry)
 f.bank=lerp(f.bank,.36*c.bank+.075*handling-.025*kick,.76*carry)
 f.nod=lerp(f.nod,.62*pitch-.44*f.lean+.15*handling+.045*zoom,carry)
 f.gaze=lerp(f.gaze,-f.twist-f.yaw+.1*c.gaze,carry)
 f.tilt=lerp(f.tilt,-f.bank+.085*zoom,carry)
 for(const l of f.limbs){
  const k=l.side,w=k==='l'?assist:carry
  l.arm=lerp(l.arm,clamp(c[k+'arm'],-1.36,.41),w)
  l.elbow=lerp(l.elbow,c[k+'elbow'],w)
  l.shrug=lerp(l.shrug,c[k+'shrug']+.045*kick,w)
  l.glide=lerp(l.glide,.15*up+.7*c[k+'glide'],w)
  l.spread=lerp(l.spread,.18+.55*c[k+'spread'],w)
  l.curl=lerp(l.curl,1.19-(k==='l'?.53*handling:0),w)
 }
}
