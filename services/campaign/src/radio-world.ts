import { CampaignError } from './protocol.ts'
import type { Cousin } from './protocol.ts'
import type { World } from './world.ts'
import { features, linked, busOpen, valleyStops, hosts, support, chapters, emptyRadio, frequency, motor, radius, travelCredit, required, routes, shortcuts, timed } from './radio.ts'
import type { RadioCommand } from './radio.ts'

function check(ok:unknown, code:string):asserts ok{
  if(!ok) throw new CampaignError(code,409)
}

export function playRadio(world:World,player:Pick<Cousin,'id'|'name'>,cmd:RadioCommand,now:number,firstActDone:boolean){
  const data=world.radio??=emptyRadio()
  const pose=world.poses[player.id]!
  const ride=world.vehicles.find(v=>v.seats.includes(player.id))
  if(cmd.type==='airReport'){
    const f=features.find(f=>f.id===cmd.id)
    check(f,'BAD_REPORT')
    check(!ride,'EXIT_FIRST')
    check(pose.district===f.district&&Math.hypot(f.x-pose.x,f.z-pose.z)<=3,'TOO_FAR')
    check(!data.reports?.some(r=>r.id===cmd.id),'ALREADY_ON_AIR')
    data.reports??=[]
    data.reports.push({id:f.id,by:player.name})
    return
  }
  if(cmd.type==='contribute'){
    // Personal passport results are client-owned. This server owns the
    // on-foot handoff and first decision for each host in a shared room.
    const host=hosts.find(h=>h.name===cmd.host)
    check(host&&host.accepts.includes(cmd.event),'BAD_REPORT')
    check(cmd.option===0||cmd.option===1,'BAD_CHOICE')
    check(!ride,'EXIT_FIRST')
    check(host.district===pose.district&&Math.hypot(host.x-pose.x,host.z-pose.z)<=4.5,'TOO_FAR')
    check(!support(data,host.name),'ALREADY_ON_AIR')
    data.support??=[]
    data.support.push({host:host.name,event:cmd.event,by:player.name,option:cmd.option})
    return
  }
  if(cmd.type==='valleyBus'){
    const stop=valleyStops[cmd.stop]
    check(!ride,'EXIT_FIRST')
    check(firstActDone&&busOpen(data)&&Number.isInteger(cmd.stop)&&stop&&pose.district===stop.district,'LOCKED')
    check(!Object.values(data.runs).some(r=>r.start!=null),'IN_RACE')
    const {district,x,z}=stop
    world.poses[player.id]={district,x,z,yaw:Math.PI}
    const trips=data.busTrips??={}
    trips[player.id]=(trips[player.id]??0)+1
    return
  }
  if(cmd.type==='shuttle'){
    check(!ride,'EXIT_FIRST')
    check(pose.district!==cmd.to&&Object.hasOwn(shortcuts,cmd.to)&&travelCredit(data,cmd.to)>=2,'LOCKED')
    check(!Object.values(data.runs).some(r=>r.start!=null),'IN_RACE')
    const {district,x,z}=shortcuts[cmd.to]
    world.poses[player.id]={district,x,z,yaw:Math.PI}
    return
  }
  const route=routes.find(r=>r.id===cmd.id)
  const run=route ? data.runs[route.id]??{wins:0,next:0} : null
  if(cmd.type==='restartRoute'){
    check(route&&run&&run.next>0&&run.wins===cmd.lap,'WRONG_STEP')
    data.runs[route.id]={next:0,wins:run.wins,best:run.best}
    return
  }
  const episode=chapters(data,world.ending)[data.chapter]
  if(!route){
    check(firstActDone&&episode?.id===cmd.id&&episode&&!required(data,episode).length,'LOCKED')
  }
  const task=route??episode!
  const index=run?.next??data.scene
  const stop=task.stops[index]!
  check(cmd.step===index&&cmd.lap===(run?.wins??0),'WRONG_STEP')
  check(stop.district===pose.district&&Math.hypot(stop.x-pose.x,stop.z-pose.z)<=radius(stop),'TOO_FAR')
  if(motor(stop)){
    check(ride?.seats[0]===player.id,'DRIVER_ONLY')
    check(!run?.car||run.car===ride.id,'ROUTE_CAR')
    if(stop.kind==='courier')check(Math.abs(pose.speed??0)<1.25,'BRAKE')
  }else check(!ride,'EXIT_FIRST')
  if(stop.kind==='dial')check(cmd.input===frequency(task.id,index),'OFF_AIR')
  if(run){
    if(timed(stop)&&!index)run.start=now
    if(ride)run.car=ride.id
    run.next++
    if(run.next===task.stops.length){
      if(run.start!==undefined)run.best=Math.min(run.best??Infinity,Math.max(1,now-run.start))
      delete run.start
      delete run.car
      run.wins++
      run.next=0
    }
    data.runs[task.id]=run
  }else{
    if(stop.kind==='choice'){
      check(cmd.input===0||cmd.input===1,'BAD_CHOICE')
      data.choices.push(cmd.input)
    }
    if(task.id==='echoes'&&index===0)data.encoreFirst=!linked(data)
    if(task.id==='punch'&&index===0)data.eastFirst=data.chapter===12
    // Re-evaluate after a decision so the journal contains the selected reply.
    const [speaker,en,sq]=chapters(data,world.ending)[data.chapter]!.stops[index]!.line!
    data.journal.push({speaker,en,sq,by:player.name})
    if(++data.scene===task.stops.length){data.chapter++;data.scene=0}
  }
}
