import {sin,cos,abs,min,max,clamp,damp,mix,smooth,road} from './layout.js'

// Mass (kg), static front load, front drive share, centre of mass height,
// peak dry friction, ride frequency (Hz), damping ratio, idle, redline, gears.
const setup={
 bus:      [6240,.41,0,1.02,.78,1.12,.77,630,3300,5],
 truck:    [3610,.53,0,.9,.81,1.41,.67,760,4100,6],
 diesel:   [1190,.61,1,.53,.94,1.43,.67,820,4600,5],
 adriatic: [1510,.49,0,.44,1.12,1.92,.73,890,7550,6],
 prestige: [1940,.52,.32,.52,1.02,1.32,.76,680,6600,7],
 velour:   [2310,.55,.46,.74,.92,1.26,.71,730,5400,6],
 regent:   [1600,.54,0,.56,.88,1.17,.59,780,5800,4],
 metro:    [840,.63,1,.54,.86,1.49,.54,950,6400,5],
 silber:   [2200,.53,0,.54,.99,1.12,.75,640,6200,7],
 veloce:   [1640,.46,0,.41,1.19,2.12,.78,970,8500,7],
 moor:     [2480,.54,.4,.71,.97,1.29,.79,690,6100,8],
 flaka:    [1420,.44,.34,.34,1.44,2.32,.78,1050,9100,8],
 deti:     [1570,.48,.27,.37,1.29,2.03,.76,860,8100,8],
 rrufe:    [1300,.46,.44,.32,1.54,2.55,.83,1130,9800,8],
 bora:     [1380,.51,.5,.61,.99,1.53,.73,860,5800,5],
 shqipe:   [1790,.49,.46,.51,1.08,1.92,.76,940,7200,6],
 van:      [1980,.59,1,.78,.84,1.34,.58,860,4400,5]
}
export const vanSpec={id:'van',length:4.62,width:1.94,accel:6.8,limit:23}
export function dynamics(spec,base=spec.length*.61){
 const [mass,front,drive,h,mu,hz,damping,idle,redline,gears]=setup[spec.id]
 return {spec,base,mass,front,drive,h,mu,hz,damping,idle,redline,gears,
  rpm:idle,gear:1,shift:0,load:0,speed:0,steer:0,delta:0,lat:0,yawRate:0,ax:0,ay:0,
  slip:0,slide:0,spin:0,lock:0,rough:false,braking:false,springs:[]}
}
export function offroad(city,x,z){
 if(city==='Gumnshita')return abs(x-road(z))>3.36&&(abs(x)>32||abs(z)>32)
 return city==='Gjlian'&&abs(x)<100&&abs(z)<80&&abs(x)>5&&abs(abs(x)-64)>4&&abs(z)>6&&abs(abs(z)-52)>4
}

export function transmission(d,dt,gas){
 const v=abs(d.speed),g=d.gears
 const ratio=k=>(d.spec.limit*1.07)*Math.pow(k/g,.81)
 d.shift=max(0,d.shift-dt)
 if(d.speed<-.1)d.gear=-1
 else if(v<.5)d.gear=1
 else if(!d.shift){
  if(d.gear<g&&v>ratio(d.gear)*(.71+.22*gas)){d.gear++;d.shift=.19}
  else if(d.gear>1&&v<ratio(d.gear-1)*(.51+.2*gas)){d.gear--;d.shift=.13}
 }
 const revs=v/(d.gear<0?9:ratio(d.gear))
 const load=gas*(d.shift?.17:1)
 d.load=damp(d.load,load,13,dt)
 const target=max(d.idle+gas*d.redline*.17,d.redline*(revs+.22*d.spin))
 d.rpm=damp(d.rpm,min(d.redline,target),d.shift?19:11,dt)
}

// Local velocities are positive forward and left. Integrate tire forces in the
// rotating body frame, blending to no-slip steering at parking speeds.
export function advance(d,dt,input){
 const {pedal,turn,brake,hand,wet,rough,grade,damage}=input
 const {spec,mass,base,front,drive,h}=d
 const v=d.speed,u=abs(v),stopped=damage>=100
 const grip=d.mu*(wet?.73:1)*(rough?.65:1),limit=9.81*grip
 const braking=brake||pedal*v<0
 const gas=braking||stopped?0:abs(pedal)
 d.steer=damp(d.steer,turn,turn?8.5:11,dt)
 d.delta=d.steer*.57/(1+.007*u*u)
 d.lock=damp(d.lock,hand?1:0,hand?17:5,dt)
 if(d.lock<.001)d.lock=0
 d.rough=rough;d.braking=braking||hand
 const load=clamp(front-d.ax*h/(base*9.81),.25,.78)
 const capacity=limit*min(load/drive,(1-load)/(1-drive))
 const power=1-damage*.006,top=(pedal<0?8:spec.limit)*power
 const traction=1-(1-drive)*smooth((abs(d.lat)-.7)/3)*.46*(1-d.lock)
 const demand=gas*traction*spec.accel*power*(d.shift?.23:1)*(pedal<0?.64:1)*(1-.9*min(1,u/top)**2)
 d.spin=damp(d.spin,clamp((demand-capacity)/6,0,1)*(1-.88*smooth(u/10)),8,dt)
 const thrust=Math.sign(pedal)*min(demand,capacity)*(1-d.lock*(1-drive))
 const drag=(.14+(.46*u*u/mass)+(gas?0:.62)+(rough?.58:0)+(stopped?5:0))
 const decel=(braking?limit*(brake?1:abs(pedal)):0)+d.lock*limit*.39+drag
 const next=v+dt*(thrust-9.81*grade)
 const long=Math.sign(next)*max(0,abs(next)-decel*dt)
 const lf=base*(1-front),lr=base*front
 const alpha=d.delta-Math.atan2(d.lat+lf*d.yawRate,max(2,u))
 const beta=Math.atan2(lr*d.yawRate-d.lat,max(2,u))
 // Friction ellipses: accelerating uses available lateral traction, and
 // locking the rear tires lets the tail step out under steering.
 const lateral=(slip,normal,split)=>{
  const peak=normal*limit
  const effort=braking?.88:abs(thrust*split)/peak
  return peak*Math.sqrt(max(.11,1-effort*effort))*Math.tanh(slip*10)
 }
 const fy=lateral(alpha,load,drive),ry=lateral(beta,1-load,1-drive)*(1-.92*d.lock)
 const yawAccel=(fy*lf-ry*lr)/(.245*base*base)
 const turnRate=v*Math.tan(d.delta)/base,blend=smooth((v-3)/4)
 const stability=1.25+(1-d.lock)*smooth((abs(d.lat)-.5)/3)*2.5+smooth((abs(beta)-.22)/.42)*6
 const dynamic=(d.yawRate+dt*yawAccel)/(1+dt*stability)
 d.yawRate=mix(turnRate,clamp(dynamic,-1.5,1.5),blend)
 const sideways=d.lat+dt*(fy+ry-v*d.yawRate)
 d.lat=mix(lr*turnRate,sideways,blend)
 d.speed=clamp(long+blend*dt*(d.lat*d.yawRate-fy*sin(d.delta)),-8*power,spec.limit*power)
 d.ax=damp(d.ax,clamp((d.speed-v)/dt,-12,10),12,dt)
 d.ay=damp(d.ay,mix(v*turnRate,fy+ry,blend),13,dt)
 d.slide=blend*clamp(max((abs(beta)-.105)*2.7,d.lock*.85),0,1)
 d.slip=max(d.slide,d.spin*.55,blend*clamp((abs(alpha)-.13)*2.1,0,.75))
 transmission(d,dt,gas)
}

export function settle(car,wheels){
 for(const w of wheels){w.position.y=w.userData.radius;w.rotation.y=0}
 car.rotation.x=car.rotation.z=0
 car.cabin.drive=null
}

// Four damped corners support the sprung mass. The hubs follow the actual
// road beneath them while the body follows the spring heights.
export function suspension(d,dt,car,wheels,ground){
 const {x,z}=car.position,a=car.rotation.y,S=sin(a),C=cos(a),omega=2*Math.PI*d.hz
 let center=0,pitch=0,roll=0
 for(const [i,w] of wheels.entries()){
  const {x:u,z:v}=w.position,X=x+C*u+S*v,Z=z-S*u+C*v
  const ripple=(d.rough?.027:.003)*(sin(X*3+Z*1.8)+.45*sin(7*Z-X))
  const y=ground(X,Z)+.025+ripple
  const spring=d.springs[i]??={height:y,velocity:0}
  spring.front=v<0;spring.floor=y;spring.x=X;spring.z=Z
  const transfer=-d.h*(1.7*d.ax*v/(d.base*d.base)+d.ay*u/(4*u*u))
  const target=y+clamp(transfer*4/(omega*omega),-.105,.105)
  spring.velocity+=dt*(omega*omega*(target-spring.height)-2*d.damping*omega*spring.velocity)
  spring.height+=dt*spring.velocity
  center+=spring.height*.25
  pitch-=spring.height*Math.sign(v)/(2*d.base)
  roll+=spring.height/(4*u)
 }
 car.position.y=center
 car.rotation.x=clamp(pitch,-.35,.35);car.rotation.z=clamp(roll,-.23,.23)
 for(const [i,w] of wheels.entries()){
  const {x:u,z:v}=w.position,r=w.userData.radius
  w.position.y=r+clamp(d.springs[i].floor-center+pitch*v-roll*u,-.15,.15)
  const front=v<0,drive=front?d.drive:1-d.drive
  w.rotation.y=front?Math.atan2(Math.tan(d.delta),1+u*Math.tan(d.delta)/d.base):0
  const travel=(d.speed+u*d.yawRate+Math.sign(d.speed)*drive*d.spin*6)*(front?1:1-d.lock)
  w.rotation.x-=dt*travel/r
 }
}
