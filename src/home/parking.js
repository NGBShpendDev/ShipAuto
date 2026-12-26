import {fleet} from '../fleet.js'

export const bays=[-11,-14,-17,-12.8,-15.39,-17.98].map((x,i)=>({
 x,z:i<3?-12.3:10.65,yaw:i<3?Math.PI:0
}))
export const driveway={x:-4,z:0,yaw:-Math.PI/2}
export const bayOf=(state,id)=>state.bays.indexOf(id)
export function parkingSpot(state,spec){
 return bays[bayOf(state,spec.id)]??spec
}

// Project both rectangles onto each of their local axes, including the
// bumpers. Delivery and recovery must never materialize on top of a player.
export function clearSpot(pose,index,cars,player,blocked,skip=index){
 const spec=fleet[index]
 const axes=a=>[[Math.cos(a),-Math.sin(a)],[Math.sin(a),Math.cos(a)]]
 const basis=axes(pose.yaw)
 function intersects(x,z,yaw,width,length){
  const other=axes(yaw)
  return [...basis,...other].every(([a,b])=>{
   const reach=([[u,v],[s,t]],w,l)=>(Math.abs(u*a+v*b)*w+Math.abs(s*a+t*b)*l)/2
   return Math.abs(a*(x-pose.x)+b*(z-pose.z))<reach(basis,spec.width,spec.length)+reach(other,width,length)+.05
  })
 }
 if(player&&[player].flat().some(p=>intersects(p.x,p.z,0,.7,.7)))return false
 if(cars.some((car,i)=>car&&i!==skip&&intersects(car.position.x,car.position.z,car.rotation.y,(car.spec??fleet[i]).width,(car.spec??fleet[i]).length)))return false
 const r=spec.width/2,d=spec.length/2-r
 return [-d,0,d].every(t=>!blocked(pose.x+t*basis[1][0],pose.z+t*basis[1][1],r))
}
