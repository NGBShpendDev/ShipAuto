// Reuse the original projected image between captures. Track real elapsed
// time rather than relying on the display's refresh rate or playback speed.
export function mirrorTiming(){
 let last=-Infinity,previous=0,pressure=0
 return (now,move2,dot,invalid=false)=>{
  const interval=now-previous
  previous=now
  if(interval>0&&interval<120)pressure+=((interval>20?1:0)-pressure)*.11
  const still=move2<.0025&&dot>.99994
  const due=still?54+19*pressure:32+14*pressure
  if(!invalid&&move2<.6&&dot>.993&&now-last<due)return false
  last=now
  return true
 }
}
