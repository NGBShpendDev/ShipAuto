import {abs,clamp,sin,cos,hypot,damp,max,min,buildings,boxes,road} from './layout.js'
import {transmission} from './dynamics.js'

export const ceiling=56

// Full disc clearance is required to unfold. Open-sided buildings need
// separate roof volumes because walking collisions only cover their walls.
export function clearAir(x,z,h,r){
 if(abs(x)+r>=116||z+r>=140||z-r<=-235)return false
 if(h>19)return true
 if(h<11)for(const [name,X,Z] of buildings){
  const [w,d,roof]=name==='Kulla'?[5.45,4.9,10.6]:name==='Garazhi'?[3.55,4,5.7]:name==='Dyqan'?[5,4,5.8]:[5.5,6,8.6]
  if(h<roof&&abs(X-x)<w+r&&abs(Z-z)<d+r)return false
 }
 // Leave room above the village power lines as well as the poles.
 if(h<8.2&&abs(x-road(z)-4.7)<r+1.15&&z>=-183&&z<=141)return false
 for(const [a,b,c,d,high] of boxes){
  const tree=high>5&&c-a<.95&&d-b<.95&&c-a>.21
  const reach=r+(tree?min(3.5,high*.27):0)
  if(h<high+(tree?1.2:.15)&&x>a-reach&&x<c+reach&&z>b-reach&&z<d+reach)return false
 }
 return true
}

export function fitFlight(car,shadows){
 const fans=[],hinges=[],gear=car.getObjectByName('Undercarriage')
 car.traverse(o=>{
  if(o.name.startsWith('Rotor_'))fans.push(o)
  if(o.name.startsWith('Wing_'))hinges.push(o)
 })
 const f=car.flight={height:0,vertical:0,spin:0,fold:0,blocked:false,
  animate(dt,occupied){
   const flying=f.height>0
   const onPad=hypot(car.position.x-car.spec.x,car.position.z-car.spec.z)<.7
   const deploy=flying||onPad||f.launch
   f.fold=damp(f.fold,deploy?0:1.48,9,dt)
   f.spin=damp(f.spin,flying?37+abs(f.vertical)*1.4:occupied?8:0,4,dt)
   for(const wing of hinges)wing.rotation.z=Math.sign(wing.position.x)*f.fold
   for(const rotor of fans)rotor.rotation.y+=Math.sign(rotor.position.x)*dt*f.spin
   if(gear){
    const travel=clamp((f.height-1.65)/4,0,1)
    const rise=.56*travel*travel*(3-2*travel)
    gear.position.y=rise
    gear.visible=travel<1
    for(const wheel of car.wheels){
     wheel.visible=gear.visible
     if(flying)wheel.position.y=wheel.userData.radius+rise
    }
   }
   for(const mesh of shadows)mesh.visible=f.height<.09
  }}
}

// Altitude is measured from the terrain. Sample each leg of a sweep so
// a fast jet can't cross a tree, roof or landing obstacle in one slow frame.
export function fly(car,d,dt,input,ground,free,clear=clearAir){
 const {flight:f,position:q,rotation:rot}=car
 const {cruise,climb,span,turn}=car.spec.flight
 const radius=span*.5+.09
 const {pedal,side,lift,brake}=input
 const was=f.height>0
 const good=(x,z,h)=>clear(x,z,h,radius)&&free(x,z,h,radius)
 f.blocked=false
 f.launch=lift>0&&car.cabin.health!==0
 if(!was){
  if(!f.launch)return false
  if(!good(q.x,q.z,0)){
   f.launch=false
   f.blocked=true
   return false
  }
  if(f.fold>.09)return false
  d.springs.length=0
  d.lat=d.spin=d.slip=d.lock=d.slide=0
  for(const wheel of car.wheels){wheel.rotation.y=0;wheel.position.y=wheel.userData.radius}
 }
 const target=car.cabin.health===0?-1:lift
 const rate=target<0?min(climb,1.6+f.height*1.12):climb
 f.vertical=damp(f.vertical,target*rate,6.6,dt)
 if(abs(f.vertical)<.012&&!target)f.vertical=0
 const next=clamp(f.height+dt*f.vertical,0,ceiling)
 if(!good(q.x,q.z,next)&&next<f.height){
  f.vertical=0;f.blocked=true
 }else f.height=next
 if(f.height>=ceiling)f.vertical=0
 const power=1-car.cabin.damage*.006
 const requested=brake||car.cabin.health===0?0:pedal*(pedal>0?cruise:9)*power
 const previous=d.speed
 const acc=brake?30:pedal?cruise*.46:9
 d.speed+=clamp(requested-d.speed,-acc*dt,acc*dt)
 d.steer=damp(d.steer,-side,6,dt)
 d.yawRate=d.steer*turn/(1+abs(d.speed)*.019)
 d.braking=brake||pedal<0
 const a=rot.y+d.yawRate*dt
 const n=max(1,Math.ceil(abs(d.speed*dt)/.38))
 for(let i=0;i<n;i++){
  const x=q.x-sin(a)*d.speed*dt/n,z=q.z-cos(a)*d.speed*dt/n
  if(!good(x,z,f.height)){
   d.speed=0;f.blocked=true;break
  }
  q.x=x;q.z=z
 }
 rot.y=a
 const bank=clamp(f.height/2,0,1)
 rot.z=damp(rot.z,bank*d.steer*(.066+abs(d.speed)*.009),5,dt)
 rot.x=damp(rot.x,bank*clamp(.015*f.vertical-.008*(d.speed-previous)/dt-.07*d.speed/cruise,-.23,.2),5,dt)
 q.y=ground(q.x,q.z)+.012+f.height
 transmission(d,dt,max(abs(pedal),abs(f.vertical)/climb))
 d.rpm=max(d.rpm,d.redline*(.45+.4*abs(d.speed)/cruise))
 if(!f.height){
  f.vertical=0
  d.speed=clamp(d.speed,-6,car.spec.limit*.8)
  d.springs.length=0
  rot.x=rot.z=0
 }
 return true
}
