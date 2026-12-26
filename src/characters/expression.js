import {gesture} from './acting.js'
import {MathUtils,Vector3} from 'three'
const {damp,clamp,smoothstep:ramp}=MathUtils
const {sin,cos,abs}=Math

// Build timed, overlapping lip gestures once when a subtitle enters the game.
// This is a visual reading of the Albanian line, independent of the sound mix.
export function reading(line,start){
  if(!line)return null
  const beats=[]
  let time=.06
  for(const letter of (line.sq||line.en||'').toLowerCase()){
    const vowel='aeëiouy'.includes(letter),pause='.,!?…:'.includes(letter)
    const duration=pause?.23:vowel?.108:letter===' '?.063:.051
    if(vowel||'bmpfv'.includes(letter)){
      const open='aë'.includes(letter)?.99:'ou'.includes(letter)?.69:vowel?.42:0
      beats.push({at:time+duration*.5,open,round:'ouy'.includes(letter)?.9:'fv'.includes(letter)?.32:0})
    }
    time+=duration
  }
  const rate=Math.max(1,time/5.62)
  return {name:line.speaker.split(' · ')[0].trim(),start,rate,beats,end:time/rate+.12}
}

export function delivery(cue,t){
  const age=t-cue.start
  if(age<0||age>=cue.end)return null
  const phase=age*cue.rate
  let jaw=0,round=0,seal=0
  for(const b of cue.beats){
    if(b.at>phase+.14)break
    if(b.at<phase-.14)continue
    const w=1-ramp(abs(b.at-phase),.012,.121)
    if(!b.open)seal=Math.max(seal,w)
    jaw=Math.max(jaw,w*b.open)
    round=Math.max(round,w*b.round)
  }
  const strength=ramp(age,0,.17)*ramp(cue.end-age,0,.22)
  return {jaw:jaw*(1-seal)*strength,round:round*strength,
    beat:strength*(.56*sin(6.7*age)+.44*sin(10.7*age-.8)),strength}
}

// Both the render materials and the skeleton read this actor's controls.
// gaze = yaw, elevation, convergence. mood = lips, cheeks, brow.
// speech = jaw, rounding, eye narrowing. Distances on the rig are in metres.
export function expression(seed){
  const gaze=new Vector3(),mood=new Vector3(),speech=new Vector3()
  let listening=10,delay=5+.75*sin(seed),speaking=0
  const tempo=1+.076*cos(3.1*seed)
  let clock=0,fix=0,next=.6+abs(sin(seed))*3.2,blink=-1,double=false
  let glanceX=0,glanceY=0,effort=0,greet=10,ready=true
  let random=Math.floor((seed+1)*100091)>>>0
  const rand=()=>((random=Math.imul(random,1664525)+1013904223>>>0)/4294967296)
  function update(dt,t,s,f){
    clock+=dt
    const talking=s.talking,near=s.distance??Infinity
    const free=!(s.combat||s.weapon||s.passage||s.traversal||s.pose||s.airborne)
    const attentive=free&&near<5&&s.lookYaw!=null
    if(near>6)ready=true
    greet+=dt
    if(ready&&attentive&&near<3.85&&abs(s.lookYaw)<.74&&greet>6){
      greet=0;ready=false
    }
    if(!free)greet=10
    if(!attentive||talking){
      listening=10;delay=4.3+.74*sin(seed)
    }else{
      delay-=dt;listening+=dt
      if(delay<=0){listening=0;delay=5.7+rand()*4.5}
    }
    if(talking&&free)speaking+=dt
    else speaking=0
    if(clock>=fix){
      fix=clock+.32+rand()*1.26
      glanceX=(rand()-.5)*(attentive?.075:.24)
      glanceY=(rand()-.55)*(attentive?.049:.098)
    }
    if(clock>=next){
      blink=clock
      double=!double&&rand()<.16
      next=clock+(double?.24+rand()*.11:2.15+rand()*3.45)
    }
    const u=clock-blink
    const lid=ramp(u,0,.062)*(1-ramp(u,.084,.203))
    const lead=(s.lookYaw??0)-(f.gaze+.85*(f.yaw+f.twist))
    const lateral=s.lookYaw!=null?lead*.73:(s.headingError||0)*.21
    gaze.x=damp(gaze.x,clamp(lateral+glanceX,-.245,.245),33,dt)
    gaze.y=damp(gaze.y,glanceY+clamp((s.lookPitch||0)*.72,-.11,.11),23,dt)
    gaze.z=damp(gaze.z,attentive?.03/Math.max(.8,near):0,18,dt)
    effort=damp(effort,ramp(s.speed||0,2.8,6.2),s.speed>3?1.75:.48,dt)
    const welcome=ramp(greet,.04,.49)*(1-ramp(greet,1.04,2.12))
    const nod=ramp(greet,0,.2)*(1-ramp(greet,.26,.72))
    const beat=talking?.beat||0
    mood.x=damp(mood.x,.025+.71*welcome+(attentive?.18:0)-.11*effort,9,dt)
    mood.y=damp(mood.y,.72*welcome+(attentive?.12:0)+.06*sin(t*1.62+seed),8,dt)
    mood.z=damp(mood.z,.97*nod+.25*beat+.35*ramp(listening,0,.24)*(1-ramp(listening,.3,.72))-.3*effort+.075*sin(t*1.34+seed),12,dt)
    speech.x=damp(speech.x,talking?.jaw??effort*(.42+.21*sin(6*t+seed)),28,dt)
    speech.y=damp(speech.y,talking?.round||0,22,dt)
    speech.z=damp(speech.z,Math.min(.94,.48*effort+.38*welcome+(s.rain?.36:0)),8,dt)
    if(free){
      // Shoulder follows the head, while the head keeps its world target.
      const follow=attentive?.16*f.gaze:0
      f.twist+=follow;f.gaze-=follow
      f.nod+=.045*beat-.043*nod-.29*(s.lookPitch||0)
      f.tilt+=.046*welcome*cos(seed)+.022*beat
      const breath=effort*sin(t*6+seed)
      f.lean+=.014*breath
      for(const limb of f.limbs)limb.shrug+=.046*breath
      const still=1-ramp(s.speed||0,.06,.85)
      const reply=talking?.strength||0
      // Variable delivery, with a soft hand-off if a line starts mid-wave.
      gesture('hello',greet*tempo,still*(1-reply),f)
      gesture('listen',listening*tempo,.84*still,f)
      gesture('offer',(speaking*tempo)%1.93,still*reply,f)
    }
    return lid
  }
  return {gaze,mood,speech,update}
}

// Logical motion and collisions continue every tick. Keep costly pose solves
// staggered and independent of render rate, including after a long frame.
export function poseStep(a,dt,distance,urgent=false){
  const interval=urgent||distance<12?0:distance<26?1/30:distance<42?1/18:1/12
  a.elapsed=(a.elapsed||0)+dt
  if(interval&&a.due!=null&&(a.due-=dt)>0)return 0
  const first=a.due==null
  a.due=interval*(first?.5+(a.root.id%17)/17:1)+Math.min(0,a.due||0)
  a.due=Math.max(0,a.due)
  const step=a.elapsed
  a.elapsed=0
  return step
}
