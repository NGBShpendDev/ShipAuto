import {MathUtils} from '../../vendor/three.module.min.js'

// Compile once per channel layout. Feet and arms have outward-facing
// coordinates, so reflection swaps them. Only centreline angles about Y/Z
// and lateral displacement change sign.
export function sampler(reference){
  const keys=Object.keys(reference.channels)
  const mirror=keys.map(key=>{
    const other=(key[0]==='l'?'r':'l')+key.slice(1)
    if(keys.includes(other))return {key:other,sign:1}
    return {key,sign:['lean','nod','sink'].includes(key)?1:-1}
  })
  // Each channel includes both endpoints. The default mode accumulates a
  // weighted pose. Actions use replacement to crossfade over a prior pose.
  function mix(out,take,u,weight,flip=false,replace=false){
    if(weight<=0)return
    const c=take.channels,k=MathUtils.clamp(u,0,1)*(c.yaw.length-1)
    const i=Math.floor(k),j=Math.ceil(k)
    for(let n=0;n<keys.length;n++){
      const key=keys[n],track=c[flip?mirror[n].key:key]
      const value=MathUtils.lerp(track[i],track[j],k-i)*.0001*(flip?mirror[n].sign:1)
      out[key]=replace?(weight===1?value:MathUtils.lerp(out[key],value,weight)):out[key]+weight*value
    }
  }
  return {keys,mix}
}
