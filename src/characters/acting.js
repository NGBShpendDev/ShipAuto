import clips from './performances.js'

// Local arm axes are retargeted in the human and ape solvers. The lower
// body always belongs to the locomotion sampler, including during a stop.
export function gesture(name,time,gain,f){
 const data=clips[name],sample=time*30,i=Math.floor(sample),start=i*15
 if(time<0||start+15>=data.length||gain<=0)return
 const mix=sample-i
 function angle(k){
  const a=data[start+k]
  return (a+(data[start+15+k]-a)*mix)*.001*gain
 }
 const [left,right]=f.limbs
 f.lean+=angle(0)
 f.twist+=angle(1)
 f.gaze-=angle(1)*.74
 f.bank+=angle(2)
 f.nod+=angle(3)+angle(4)
 f.tilt+=angle(5)
 right.arm+=angle(6)
 right.spread+=angle(7)
 right.elbow+=angle(8)
 right.palm=(right.palm||0)+angle(9)
 right.wrist+=angle(10)
 right.fan=(right.fan||0)+angle(11)
 left.arm+=angle(12)
 left.spread-=angle(13)
 left.elbow+=angle(14)
 const open=Math.min(1,Math.max(0,-angle(8)*.66))
 right.curl*=1-.9*open
 right.shrug+=.084*open
}

export function recovery(){
 let exertion=0,armed=false,time=10,intensity=0
 return (dt,s,f)=>{
  if(s.airborne||s.combat||s.passage||s.weapon||s.traversal||s.pose){
   time=10;armed=false;exertion=0;return
  }
  const speed=s.speed||0
  exertion=Math.min(1,Math.max(0,exertion+(speed>4?.67:-.34)*dt))
  if(exertion>.51)armed=true
  if(armed&&speed<1.45){
   time=0;intensity=exertion;exertion=0;armed=false
  }
  time+=dt
  if(time<2.54){
   if(speed>1.45)intensity*=Math.exp(-dt*10)
   gesture('recover',time,intensity,f)
  }
 }
}
