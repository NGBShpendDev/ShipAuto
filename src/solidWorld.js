import {boxes} from './layout.js'
import {shops} from './shops/locations.js'
import {booths} from './life/calendar.js'
import {rectangle,disc,spatialIndex,contact,travel} from './contacts.js'
import {vanSpec} from './dynamics.js'

export function scenery(city,bounds,collisions){
 const grid=spatialIndex()
 const {min:[x,z],max:[X,Z]}=bounds
 for(const edge of [x-5,X+5])grid.add(rectangle(edge,(z+Z)/2,0,10,Z-z+20))
 for(const edge of [z-5,Z+5])grid.add(rectangle((x+X)/2,edge,0,X-x+20,10))
 if(city==='Gumnshita'){
  for(const [a,b,c,d,h] of boxes)grid.add(rectangle((a+c)/2,(b+d)/2,0,c-a,d-b),-Infinity,h)
 }else{
  for(const {min:[a,y,b],max:[c,H,d]} of collisions)
   grid.add(rectangle((a+c)/2,(b+d)/2,0,c-a,d-b),y,H)
 }
 for(const {bx,bz,side,forward,back,y} of shops[city]){
  const k=(.6-back)/2
  grid.add(rectangle(bx+k*side,bz+k*forward,side?Math.PI/2:0,6.8,back+.6),-Infinity,y+3.66)
 }
 const booth=booths[city]
 grid.add(rectangle(booth.x,booth.z,booth.yaw,3.12,1.06),-Infinity,1.35)
 return grid
}

// Static geometry is cached per loaded district. Dynamic shapes are sampled
// from the current simulation, never from render batches or hidden cars.
export function solidWorld(map,residents,garage,traffic,peers,solidTraffic){
 const cache=new WeakMap()
 function nearby(start,feet,range){
  const {x,z}=start
  if(!cache.has(map.root))cache.set(map.root,scenery(map.name,map.bounds,map.root.userData.collisions))
  // Village boxes and Prishtina bounds use local floor elevation. Gjlian
  // exports world-space Y, including bridge decks and the east valley.
  const y=feet+(map.name==='Gjlian'?map.ground(x,z):0)
  const height=start.r?1.85:2
  const list=cache.get(map.root).near(x,z,range,y,height)
  function person(root,r){
   const p=root.position
   if(Math.abs(x-p.x)>range+r||Math.abs(z-p.z)>range+r)return
   const base=p.y-map.ground(p.x,p.z)
   if(feet>=base+1.85||feet+height<=base)return
   const body=disc(p.x,p.z,r)
   body.person=root
   list.push(body)
  }
  for(const {root} of residents.active)person(root,.34)
  for(const actor of map.root.patrons||[])person(actor,.27)
  for(const actor of map.walkers)if(actor.visible&&actor.city===map.name)person(actor,.32)
  if(map.name==='Gumnshita')for(const {group,cow,dog,settled} of map.animals){
   if(!settled||!group.visible||feet>(cow?1.45:dog?.74:.92))continue
   const p=group.position
   if(Math.abs(x-p.x)>range+1.5||Math.abs(z-p.z)>range+1.5)continue
   const body=rectangle(p.x,p.z,group.rotation.y,cow?.85:.5,cow?2.05:dog?.86:1.16)
   body.person=group
   list.push(body)
  }
  for(const {root,goal} of peers.values())if(root.visible&&goal?.seat<0)person(root,.31)
  for(const car of garage){
   const p=car.position,lift=car.flight?.height||0
   if(!car.visible||car===start.car||lift>2.2||feet>=lift+2.2||
      Math.abs(x-p.x)>range+3.2||Math.abs(z-p.z)>range+3.2)continue
   const spec=car.spec||vanSpec
   const body=rectangle(p.x,p.z,car.rotation.y,spec.width,spec.length)
   body.car=car
   list.push(body)
  }
  if(traffic.flow?.city===map.name){
   for(const pole of traffic.poles)if(feet<4)list.push(disc(pole.x,pole.z,.15))
   if(solidTraffic()&&feet<3.1)for(const v of traffic.flow.cars){
    if(feet>=(v.spec.height||2.2))continue
    if(Math.abs(x-v.x)>range+3.75||Math.abs(z-v.z)>range+3.75||traffic.diverted(v))continue
    const body=rectangle(v.x,v.z,v.yaw,v.spec.width,v.spec.length)
    body.traffic=v
    list.push(body)
   }
  }
  return list
 }
 return {
  // Test the entire route out of a car, excluding the car itself.
  passage(car,x,z){
   const p=car.position,start=disc(p.x,p.z,.31)
   start.car=car
   return !this.move(start,.07,x-p.x,z-p.z).hit
  },
  blocked(start,feet){
   return nearby(start,feet,start.reach).some(b=>contact(start,b))
  },
  move(start,feet,dx,dz,turn=0){
   const solids=nearby(start,feet,start.reach+Math.hypot(dx,dz))
   return travel(start,dx,dz,turn,solids)
  }
 }
}
