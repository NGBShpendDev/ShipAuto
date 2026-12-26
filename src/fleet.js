import {carSpawn,ground,cos,sin,abs,hypot} from './layout.js'

// Body dimensions in metres. Local -Z is forward. Order is shared with the room protocol.
export const fleet=[
 ['diesel','Besa D',3.95,1.72,7.9,24,carSpawn.x,carSpawn.z,carSpawn.yaw],
 ['adriatic','Adriatik GT',4.48,1.79,10.6,35,-5.73,4.45,-1.89],
 ['prestige','Iliria S',5.16,2.02,10,34,2.95,-10.81,3.08],
 ['velour','Bjeshka 4×4',4.87,2.08,9.1,29,17.39,-12.67,3.16],
 ['regent','Regent 280',4.78,1.92,8.3,27,23.1,-5.42,1.51],
 ['metro','Mira 1.1',3.48,1.72,6.5,20,4.42,15.8,-1.2],
 ['silber','Silber 600 L',5.39,2.02,9.3,35,2.34,-18.86,-1.57],
 ['veloce','Veloce 12',5.02,2,12.5,42,2.48,-25.16,-1.57],
 ['moor','Moor Sovereign',4.96,2.08,10.7,32,2.5,-28.92,-1.57],
 ['flaka','Flaka R',4.78,2.04,16.6,70,-2.5,21.3,Math.PI],
 ['deti','Deti GT',4.9,2.06,14.7,65,1.05,21.3,Math.PI],
 ['rrufe','Rrufe S',4.68,2.05,18.3,74,4.6,21.3,Math.PI],
 // Width on the ground with outriggers stowed. Flight uses the deployed span.
 ['bora','Bora 4',4.54,2.08,7.1,20,23.1,-21.45,-Math.PI/2,{span:4.96,cruise:32,climb:7,turn:1.48}],
 ['shqipe','Shqipë X',5.05,2.08,9.7,26,30.7,-21.45,-Math.PI/2,{span:5.9,cruise:52,climb:11,turn:1.08}]
].map(([id,name,length,width,accel,limit,x,z,yaw,flight])=>({id,name,length,width,accel,limit,x,z,yaw,flight}))
export const parked=()=>fleet.map(({x,z,yaw})=>({x,z,yaw,speed:0}))

export function placeCar(car,{x,z,yaw,lift=0,bank=0,nose=0}){
 if(car.flight){
  Object.assign(car.flight,{height:lift,vertical:0,blocked:false,launch:false})
  if(!lift)for(const wheel of car.wheels)wheel.position.y=wheel.userData.radius
 }
 car.position.set(x,ground(x,z)+.012+lift,z)
 car.rotation.set(nose,yaw,bank,'YXZ')
}
export function nearest(cars,p){
 let index=-1,range=3.7
 cars.forEach(({position:v,flight},i)=>{
  if(flight?.height>0)return
  const d=hypot(p.x-v.x,p.z-v.z)
  if(d<range){range=d;index=i}
 })
 return index
}
export function touchesCar(cars,x,z,r,except=-1){
 return cars.some(({position:p,rotation:{y:a},spec,flight},i)=>{
  if(flight?.height>2.2)return false
  spec??=fleet[i]
  if(i===except||abs(p.x-x)>4||abs(p.z-z)>4)return false
  const dx=x-p.x,dz=z-p.z
  return abs(dx*cos(a)-dz*sin(a))<spec.width/2+r&&
         abs(dx*sin(a)+dz*cos(a))<spec.length/2+r
 })
}
