import * as T from 'three'
import {actor} from './characters/actor.js'
import {applyPreset,initial} from './characters/catalog.js'
import {passage} from './driver.js'
import {contact} from './detail.js'
import {layover} from './trafficRoutes.js'
import {smooth} from './layout.js'

// The simulation owns the stop clock. A client arriving midway through
// boarding can seek straight to the corresponding point in the performance.
export function boarding(scene){
 const cast=[]
 function release(person){
  if(!person.car)return
  person.motionPath.clear()
  person.car.cabin.doors[person.seat].rotation.y=0
  person.root.visible=false;person.car=null
 }
 function hire(car,seat,variant){
  let person=cast.find(o=>!o.car&&o.variant===variant)
  if(!person){
   const look=initial('human')
   applyPreset(look,variant?'Luan':'Dren')
   Object.assign(look,{hat:variant?1:2,hatColor:1,top:variant?2:7,topColor:variant?8:4,bottom:0,shoes:1})
   person=actor(scene,null,look)
   person.variant=variant
   person.root.name='Curbside traveller'
   person.shadow=contact(person.root,1,.8,.8)
   person.motionPath=passage(person,true)
   cast.push(person)
  }
  Object.assign(person,{car,seat,stage:null,last:0})
  return person
 }
 function update(obj,v,dist){
  const car=obj.root
  if(v.job==='bus'){
   const u=v.dwell==null?0:smooth((v.dwell-.3)/.84)*smooth((layover.bus-.4-v.dwell)/.94)
   for(const leaf of obj.leaves){
    leaf.position.z=leaf.userData.closed+leaf.userData.slide*u*.424
    leaf.position.x=v.spec.width/2+.027+u*.095
   }
   return
  }
  if(!['taxi','park'].includes(v.job)||v.dwell==null||dist>42)return
  const seat=v.job==='taxi'?1:0,s=seat?1:-1
  const duration=layover[v.job],t=v.dwell
  if(t<.3||t>duration-.34)return
  const person=cast.find(o=>o.car===car)||hire(car,seat,seat?(v.slot+v.id+seat)%2:1)
  person.used=true
  const {root,motionPath}=person
  const c=car.cabin,foot=new T.Vector3(s*(v.spec.width*.5+.56),.004,1.78)
  car.localToWorld(foot)
  root.position.copy(foot)
  if(seat)obj.passenger.visible=false
  else obj.figure.visible=false
  const dt=Math.max(0,Math.min(.07,t-person.last))
  const stage=t<3.93?'exit':t>duration-3.89?'enter':'wait'
  const enter=stage==='enter'
  const age=enter?t-(duration-3.89):t-.3
  root.rotation.y=car.rotation.y+Math.PI*smooth((t-3.8)/(duration-7.8))
  let delta=t-person.last
  if(person.stage!==stage||delta<0){
   motionPath.clear()
   c.doors[seat].rotation.y=0
   if(stage!=='wait')motionPath.start(car,seat,foot,enter)
   delta=age
  }
  person.last=t;person.stage=stage
  if(motionPath.active)motionPath.update(delta,t,enter,false)
  const door=c.doors[seat]
  door.rotation.y=s*1.15*(c.pulls.get(seat)||0)
  if(motionPath.active||enter){
   root.visible=false
   motionPath.pose(dt,t,car,seat)
  }else{
   root.visible=true
   person.motion(dt,t,{speed:0,distance:dist,lookYaw:.58*Math.sin(t*1.7)})
  }
 }
 return {
  begin(){for(const o of cast)o.used=false},
  update,
  end(){for(const o of cast)if(!o.used)release(o)}
 }
}
