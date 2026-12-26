// Hold a steady frame rate by trading a little sharpness. Every step down is
// a trial: when fewer pixels do not help, the processor is the limit, so the
// picture goes back to full detail instead of staying soft for nothing.
export function steady({floor=.6,step=.1}={}){
 let scale=1,average=16,cool=1500,calm=0,strain=0,patience=7000,lock=0,penalty=30000,trial=null,raised=Infinity
 function set(next){
  scale=Math.round(Math.max(floor,Math.min(1,next))*100)/100
  cool=1200;calm=strain=0
  return true
 }
 return {
  get scale(){return scale},
  get average(){return average},
  // Returns true when the drawing buffer needs a new size.
  sample(ms){
   // Loading hitches and background tabs say nothing about the resolution.
   if(!(ms>0)||ms>120)return false
   average+=(ms-average)*Math.min(.2,ms/420)
   lock=Math.max(0,lock-ms);raised+=ms
   if(cool>0){cool-=ms;return false}
   if(trial){
    const {from,before}=trial
    trial=null
    if(before/average<1.035){
     lock=penalty;penalty=Math.min(300000,penalty*2)
     return set(from)
    }
   }
   if(average>21.5){
    // Judge a settled average, or the trial compares against a passing dip.
    calm=0;strain+=ms
    if(strain<1100||lock||scale<=floor)return false
    if(raised<6000)patience=Math.min(90000,patience*2.5)
    trial={from:scale,before:average}
    return set(scale-step)
   }
   strain=0
   if(average>17.6||scale>=1){calm=0;return false}
   calm+=ms
   if(calm<patience)return false
   raised=0
   return set(scale+step)
  },
  reset(){average=16;cool=1500;calm=strain=0;trial=null;lock=0;scale=1}
 }
}
