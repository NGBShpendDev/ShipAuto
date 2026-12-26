// Firing pulses over a four-stroke cycle. Cylinder count, pulse sharpness,
// bank imbalance, intake resonance, exhaust cutoff and induction noise.
export const engines={
 diesel:   [4,.84,.33,187,680,.21],
 adriatic: [6,.77,.13,410,1840,.12],
 prestige: [8,.62,.24,252,970,.08],
 velour:   [6,.8,.32,167,720,.22],
 regent:   [6,.65,.06,306,1180,.09],
 metro:    [3,.72,.41,370,1510,.16],
 silber:   [12,.56,.08,226,820,.05],
 veloce:   [12,.88,.16,610,2820,.14],
 moor:     [8,.76,.43,192,1090,.17],
 flaka:    [10,.92,.17,617,3550,.24],
 deti:     [12,.74,.2,407,2410,.18],
 rrufe:    [8,.94,.12,672,3760,.3],
 bora:     [7,.54,.09,283,990,.52],
 shqipe:   [11,.49,.08,781,3290,.66],
 van:      [5,.87,.38,142,565,.28]
}
function exhaust(audio,id){
 const [cyl,sharp,uneven]=engines[id]
 const real=new Float32Array(129),imag=new Float32Array(129)
 for(let k=1;k<real.length;k++){
  const envelope=Math.pow(sharp,k/cyl)/(1+.044*k)
  for(let j=0;j<cyl;j++){
   const phase=k*Math.PI*2*(j+uneven*.24*Math.sin(j*2.4))/cyl
   const strength=envelope*(1+uneven*Math.cos(j*1.76))
   real[k]+=strength*Math.cos(phase)
   imag[k]+=strength*Math.sin(phase)
  }
  if(k===2||k===cyl/2)imag[k]+=cyl*.19
 }
 return audio.createPeriodicWave(real,imag)
}

export function engineMixer(audio,master,buffer){
 const waves=new Map()
 function connect(type,out,hz,Q){
  const f=audio.createBiquadFilter();f.type=type;f.frequency.value=hz;f.Q.value=Q;f.connect(out);return f
 }
 function hiss(out,cutoff,q){
  const gain=audio.createGain(),src=audio.createBufferSource()
  gain.gain.value=0;gain.connect(out)
  const filter=connect('bandpass',gain,cutoff,q)
  src.buffer=buffer;src.loop=true;src.connect(filter);src.start()
  return {gain:gain.gain,hz:filter.frequency}
 }
 const target=(param,value,time=.054)=>param.setTargetAtTime(value,audio.currentTime,time)
 function voice(){
  const pan=audio.createStereoPanner();pan.connect(master)
  const gain=audio.createGain();gain.gain.value=0;gain.connect(pan)
  const muffler=connect('lowpass',gain,720,.72)
  const chamber=connect('peaking',muffler,200,1.8);chamber.gain.value=6
  const pulse=audio.createOscillator();pulse.connect(chamber);pulse.start()
  const intake=hiss(gain,850,.84)
  let current
  return (id,rpm,load,volume,cabin=false,side=0)=>{
   target(gain.gain,volume,.083)
   if(!volume)return
   if(id!==current){
    if(!waves.has(id))waves.set(id,exhaust(audio,id))
    pulse.setPeriodicWave(waves.get(id));current=id
   }
   const [,,,body,cut,air]=engines[id]
   const flutter=Math.sin(audio.currentTime*19)*maxIdle(rpm)
   target(pan.pan,side)
   target(pulse.frequency,(rpm+flutter)/120,.033)
   target(chamber.frequency,body*(.91+.22*load))
   target(muffler.frequency,cut*(.61+load*.87+rpm/9400)*(cabin?.56:1))
   target(intake.gain,air*(.16+load)*(cabin?.45:1))
   target(intake.hz,cut*.8+rpm*.31)
  }
 }
 const maxIdle=rpm=>Math.max(0,(1500-rpm)*.032)
 const driver=voice(),passer=voice(),rolling=hiss(master,520,.7),squeal=hiss(master,1060,13)
 return (d,wet,paused,cabin,near)=>{
  const speed=d?Math.abs(d.speed):0
  driver(d?.spec.id,d?.rpm,d?.load,d&&!paused?.18+.18*d.load:0,cabin)
  passer(near?.id,850+115*(near?.speed||0),.3,near&&!paused?.21*(1-near.dist/26)**2*(cabin?.4:1):0,false,near?.pan)
  target(rolling.gain,paused?0:Math.min(1,speed/26)*(wet?.45:.18)*(cabin?.51:1))
  target(rolling.hz,wet?2150:d?.rough?230:510)
  target(squeal.gain,paused||!d?.slip||d.rough?0:d.slip*Math.min(1,speed/6)*(wet?.24:.74))
  target(squeal.hz,780+speed*16+Math.sin(audio.currentTime*24)*62)
 }
}
