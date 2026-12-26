import {soundscape} from './life/soundscape.js'
import {engineMixer} from './engines.js'
// Small procedural effects, activated by the first user gesture.
let audio,buffer,master,engine,drizzle,ambient
function source(freq,type,gain){
 const o=audio.createOscillator()
 o.type=type;o.frequency.value=freq;o.connect(gain);o.start()
 return o
}
function volume(value){
 const g=audio.createGain();g.gain.value=value;g.connect(master);return g
}
function noise(cutoff,gain){
 const s=audio.createBufferSource();s.buffer=buffer;s.loop=true
 const f=audio.createBiquadFilter();f.type='lowpass';f.frequency.value=cutoff
 s.connect(f);f.connect(gain);s.start()
 return s
}
let outputLevel=1
export function outputVolume(percent){
 outputLevel=percent/100
 if(master)master.gain.setTargetAtTime(.32*outputLevel,audio.currentTime,.025)
}
export function unlock(){
 if(audio){if(audio.state==='suspended')audio.resume();return}
 audio=new AudioContext()
 master=audio.createGain();master.gain.value=.32*outputLevel;master.connect(audio.destination)
 buffer=audio.createBuffer(1,audio.sampleRate*2,audio.sampleRate)
 const data=buffer.getChannelData(0)
 for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
 engine=engineMixer(audio,master,buffer)
 ambient=soundscape(audio,master,buffer)
 drizzle=volume(0);noise(4200,drizzle)
}
export function footstep(grass){
 if(!audio)return
 const t=audio.currentTime,g=volume(.0001)
 const s=noise(grass?1600:570,g)
 g.gain.exponentialRampToValueAtTime(.58,t+.011)
 g.gain.exponentialRampToValueAtTime(.0001,t+.16)
 s.stop(t+.17);s.onended=()=>g.disconnect()
}
export function sound(d,wet,paused,cabin,near,place){
 if(ambient&&!paused&&place)ambient(place.city,place.phase,wet,place.booth,!!d)
 if(!audio)return
 const t=audio.currentTime
 engine(d,wet,paused,cabin,near)
 drizzle.gain.setTargetAtTime(wet&&!paused?.19:0,t,.32)
}

// Short, non-looping transients. The existing gesture-unlocked mixer owns them.
export function effect(kind,level=1){
 if(!audio)return
 const t=audio.currentTime
 function transient(hz,end,amplitude,duration,offset=0){
  const g=volume(.0001),start=t+offset
  const s=end?source(hz,'sine',g):noise(hz,g)
  if(end)s.frequency.exponentialRampToValueAtTime(end,start+duration)
  g.gain.setValueAtTime(.0001,start)
  g.gain.exponentialRampToValueAtTime(amplitude*level,start+.003)
  g.gain.exponentialRampToValueAtTime(.0001,start+duration)
  s.stop(start+duration+.01);s.onended=()=>g.disconnect()
 }
 if(kind==='swing'){transient(780,0,.29,.17)}
 else if(kind==='strike'){transient(154,49,.71,.19);transient(630,0,.72,.15);transient(2400,0,.32,.064)}
 else if(kind==='parry'){transient(217,103,.42,.09);transient(1480,0,.77,.105)}
 else if(kind==='thunder'){
  // A near strike cracks first. Distance leaves only the long roll.
  if(level>.62){transient(3100,0,.5,.21);transient(900,0,.8,.5,.04)}
  transient(190,0,.95,1.3,.07);transient(95,0,1.5,2.7,.35);transient(62,0,1.7,4.2,1.1)
 }
 else if(kind==='xp'){transient(790,1560,.15,.18)}
 else if(kind==='rank'){transient(220,1160,.27,.54);transient(5800,0,.15,.34)}
 else if(kind==='tick'){
  transient(1360,510,.11,.05);transient(2300,0,.13,.043)
 }else if(kind==='door'||kind==='latch'){
  transient(1400,0,.53,.12);transient(315,95,.26,.082,.047)
  if(kind==='door')transient(131,38,.84,.265)
 }else if(kind==='crash'||kind==='shatter'){
  transient(164,35,1.6,.47);transient(1400,0,2,.67)
  for(let i=0;i<6;i++)transient(290+i*97,63,.28,.23,i*.039)
  if(kind==='shatter'){
   transient(7900,0,1.26,.62,.041)
   for(let i=0;i<17;i++)transient(4000+Math.random()*2900,1980,.088,.14,.074+Math.random()*.58)
  }
 }else if(kind==='load'){
  transient(4300,0,.63,.076);transient(1800,0,.8,.09,.19)
 }else if(kind==='steel'){
  transient(1480,1060,.17,.38);transient(3280,3090,.07,.18)
 }else if(kind==='empty')transient(2500,0,.4,.05)
 else{
  const heavy=kind==='shotgun'
  transient(heavy?185:265,42,1.65,heavy?.42:.24)
  transient(7800,0,1.95,heavy?.25:.14)
  transient(1380,0,1.04,heavy?.72:.44,.027)
  transient(940,0,.44,.32,.127)
 }
}

// Twin diaphragm horns. Short envelopes avoid clicks, and the stereo
// position is relative to the camera, independent of vehicle heading.
export function trafficHorn(id,pan,distance,inside){
 if(!audio||distance>43||document.hidden)return
 const out=audio.createStereoPanner(),filter=audio.createBiquadFilter()
 out.pan.value=pan;out.connect(master)
 filter.frequency.value=(inside?1150:3100)/(1+.026*distance);filter.connect(out)
 const t=audio.currentTime,hz=[408,477,384,365,392,526,391,455,348][id]
 const duration=.21+.045*(id%4)
 for(const ratio of [1,1.215]){
  const amp=audio.createGain();amp.connect(filter)
  amp.gain.setValueAtTime(.0001,t)
  amp.gain.exponentialRampToValueAtTime((inside?.21:.37)/(1+(distance/10)**2),t+.015)
  amp.gain.setTargetAtTime(.0001,t+duration,.026)
  const voice=source(hz*ratio*.976,'sawtooth',amp)
  voice.frequency.setTargetAtTime(hz*ratio,t,.013)
  voice.stop(t+duration+.15)
  voice.onended=()=>{amp.disconnect();if(ratio>1){filter.disconnect();out.disconnect()}}
 }
}
