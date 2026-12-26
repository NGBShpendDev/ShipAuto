// Environmental one-shots. All sources go through the existing gesture-unlocked mixer.
export function soundscape(ctx,out,noise){
 let next=0
 function pulse(t,hz,last,length,gain,pan,filtered=false){
  const src=filtered?ctx.createBufferSource():ctx.createOscillator()
  const env=ctx.createGain(),side=ctx.createStereoPanner()
  side.pan.value=pan
  if(filtered){
   src.buffer=noise
   const filter=ctx.createBiquadFilter()
   filter.type='bandpass';filter.frequency.value=hz;filter.Q.value=1.5
   src.connect(filter);filter.connect(env)
  }else{
   src.frequency.setValueAtTime(hz,t)
   src.frequency.exponentialRampToValueAtTime(last,t+length)
   src.connect(env)
  }
  env.gain.setValueAtTime(.00001,t)
  env.gain.exponentialRampToValueAtTime(Math.max(.00002,gain),t+length*.15)
  env.gain.exponentialRampToValueAtTime(.00001,t+length)
  env.connect(side);side.connect(out)
  src.start(t);src.stop(t+length)
  src.onended=()=>{src.disconnect();env.disconnect();side.disconnect()}
 }
 return function ambience(city,phase,wet,booth,inside){
  const t=ctx.currentTime
  if(t<next)return
  const night=phase==='Night'||phase==='Late night',rand=Math.random
  const pan=rand()*1.8-.9,level=inside?.23:1
  next=t+.8+rand()*2.5
  if(booth.distance<14){
   const volume=Math.max(.08,1-booth.distance/14)*level
   if(booth.live){
    // Short, uneven handclaps clustered around the listening post.
    for(let j=0;j<8;j++)pulse(t+j*.072+rand()*.06,900+rand()*1500,0,.085,.16*volume,Math.max(-1,Math.min(1,booth.pan+rand()*.5-.25)),true)
    next=t+4+rand()*5
    return
   }
   for(let n=0;n<3;n++)pulse(t+.025*n,1530+rand()*820,1370,.15,.06*volume,booth.pan)
   pulse(t+.13,550,0,.65,.26*volume,booth.pan,true)
  }else if(wet){
   pulse(t,150,0,1.5,.28*level,pan,true)
  }else if(city==='Gumnshita'||phase==='Dawn'){
   if(night){
    for(let i=0;i<5;i++)pulse(t+i*.061,3990,4210,.048,.015*level,pan)
   }else{
    const f=2450+rand()*620
    pulse(t,f*.69,f,.18,.029*level,pan)
    pulse(t+.21,f,f*.81,.12,.018*level,pan)
   }
  }else{
   // Bus air brakes and a receding tyre wash.
   pulse(t,2450,0,.48,.065*level,pan,true)
   pulse(t+.06,380,0,1.45,.22*level,pan*.7,true)
  }
 }
}
