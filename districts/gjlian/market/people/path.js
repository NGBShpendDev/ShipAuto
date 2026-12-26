import {MathUtils} from '../../vendor/three.module.min.js'
const {smoothstep:S,lerp,clamp}=MathUtils
const {abs,sin,cos,PI,min,max,hypot}=Math

// Each path is measured from the near lip. This same coordinate system
// drives collision travel, hand targets and the shared room animation.
export function path({name,u,height:h,start,depth}){
  if(name==='vault'){
    const peak=.5*depth
    const tuck=-max(.52,start*.63)
    const z=u<.26?lerp(-start,tuck,u/.26):u<.52?lerp(tuck,peak,(u-.26)/.26):lerp(peak,depth+.91,(u-.52)/.48)
    const lift=S(u,.08,.4)*(1-S(u,.51,.81))
    return {z,y:lift*(h-.54),lift}
  }
  if(name==='catch'){
    return {z:lerp(-start,-.34,S(u,0,.87)),y:(h-1.78)*S(u,.12,.81)+.08*sin(PI*u)}
  }
  if(name==='hang')return {z:-.34,y:h-1.78}
  if(name==='drop')return {z:-.34-.31*S(u,0,1),y:(h-1.78)*(1-S(u,0,.67))}
  return {
    z:-.34+.13*S(u,.08,.28)-.16*S(u,.3,.46)+.82*S(u,.46,.95),
    y:h-1.78+.58*S(u,0,.33)+.62*S(u,.27,.55)+.58*S(u,.64,1)
  }
}
