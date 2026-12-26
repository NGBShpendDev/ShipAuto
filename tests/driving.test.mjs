import test from 'node:test'
import assert from 'node:assert/strict'
import {fleet} from '../src/fleet.js'
import {advance,dynamics,vanSpec,suspension} from '../src/dynamics.js'
import {engines} from '../src/engines.js'
import {populate,moveTraffic,overlaps} from '../src/lanes.js'

function run(d,t,controls){
 const input={pedal:0,turn:0,hand:false,brake:false,wet:false,rough:false,grade:0,damage:0,...controls}
 for(let i=0;i<120*t;i++)advance(d,1/120,input)
}
for(const spec of [...fleet,vanSpec])test(spec.name||'Kombi',()=>{
 const d=dynamics(spec)
 assert(engines[spec.id])
 run(d,3,{pedal:1})
 assert(d.speed>10&&d.gear>1&&d.rpm>d.idle&&d.rpm<=d.redline)
 const dry={...d},wet={...d}
 run(dry,.75,{brake:true})
 run(wet,.75,{brake:true,wet:true})
 assert(wet.speed>dry.speed)
 run(d,.35,{pedal:1,turn:1})
 run(d,.62,{hand:true,turn:1,pedal:1})
 assert(d.slide>.55&&d.lat<-.5)
 run(d,3,{})
 assert(Math.abs(d.lat)<.1&&d.slide===0)
 run(d,5,{brake:true})
 assert.equal(d.speed,0)
 run(d,2,{pedal:-1})
 assert(d.gear===-1&&d.speed<0&&d.speed>=-8)
})
test('Independent wheel contact, body pitch, roll and rebound',()=>{
 const d=dynamics(fleet[1],2.6)
 const wheels=[-1,1].flatMap(x=>[-1,1].map(z=>({position:{x:x*.8,z:z*1.3,y:.3},userData:{radius:.3},rotation:{x:0}})))
 const car={position:{x:0,y:0,z:0},rotation:{y:0}}
 const tick=(height=()=>0)=>suspension(d,1/60,car,wheels,height)
 for(let i=0;i<30;i++)tick()
 tick((x,z)=>x<0&&z<0?.1:0)
 assert(wheels[0].position.y-wheels[2].position.y>.07)
 d.ax=5;d.ay=6
 for(let i=0;i<60;i++)tick()
 assert(car.rotation.x>.01&&car.rotation.z<-.01)
 d.ax=d.ay=0
 for(let i=0;i<60;i++)tick()
 assert(Math.abs(car.rotation.x)<.005&&Math.abs(car.rotation.z)<.005)
})
for(const city of ['Gumnshita','Prishtina','Gjlian'])test(city+' lights, separation and queue release',()=>{
 const flow=populate(city),stopped=new Set(),resumed=new Set()
 for(let i=0;i<60*100;i++){
  const t=i/60
  const before=flow.cars.map(v=>v.at)
  moveTraffic(flow,1/60,t,[],t>50)
  if(city==='Gjlian')assert(flow.lanes[0].phase==='red'||flow.lanes[1].phase==='red')
  for(const [k,v] of flow.cars.entries()){
   const stop=v.lane.stop-v.spec.length/2
   if(v.lane.phase==='red'){
    if(before[k]<=stop)assert(v.at<=stop,city+' ran red')
    if(!v.speed&&Math.abs(stop-v.at)<1)stopped.add(v.lane)
   }else if(stopped.has(v.lane)&&v.speed>1&&v.at>stop&&v.at<stop+4)resumed.add(v.lane)
   if(i%6===0)for(const other of flow.cars.slice(k+1)){
    assert(!overlaps(v,other.x,other.z,other.spec.width*.5),'overlapping cars in '+city)
   }
  }
 }
 assert.equal(stopped.size,flow.lanes.length)
 assert.equal(resumed.size,flow.lanes.length)
})
test('Driver waits for a pedestrian in the lane, then restarts',()=>{
 const flow=populate('Gumnshita'),v=flow.cars[0]
 const person={...v.lane.pose(v.at+16),spec:{width:.65,length:.65}}
 for(let i=0;i<240;i++)moveTraffic(flow,1/60,i/60,[person],false)
 assert(v.braking&&v.speed===0&&!overlaps(v,person.x,person.z,.34))
 for(let i=0;i<90;i++)moveTraffic(flow,1/60,4+i/60,[],false)
 assert(v.speed>2)
})
