import { districts, gateways, places, story } from './campaign.ts'
import type { Detour, Ending, Point, Pose } from './campaign.ts'
import type { Command, Cousin, Quest, Vehicle } from './protocol.ts'
import { CampaignError } from './protocol.ts'

import {playRadio} from './radio-world.ts'
import type {Radio} from './radio.ts'

import { specials, aircraft, courses, grid, crossed, racing } from './series.ts'
import type { Special, Series } from './series.ts'

export interface World {
  series?: Series
  radio?: Radio
  poses: Record<string, Pose>
  vehicles: Vehicle[]
  detour: Detour
  actors: string[]
  ending?: Ending
}

export function spawn(): Pose { return { ...places.home, yaw: 0 } }

function specialFleet():Vehicle[]{
  return (Object.keys(specials) as Special[]).map(id=>{
    const {x,z,yaw}=specials[id]
    return {id, pose:{district:'Gumnshita',x,z,yaw}, seats:[null,null,null,null], cargo:null}
  })
}

export function upgradeFleet(world:World){
  if(world.vehicles.length<2+Object.keys(specials).length){
    for(const car of specialFleet())if(!world.vehicles.some(v=>v.id===car.id))world.vehicles.push(car)
  }
}

export function newWorld(detour: Detour): World {
  return {
    detour, poses: {}, actors: [],
    vehicles: [
      { id: 'hatchback', pose: { ...spawn(), x: 2.24, z: 0.2, yaw: -Math.PI / 2 }, seats: [null,null,null,null], cargo: null },
      { id: 'van', pose: { ...spawn(), x: -2.55, z: 3.25, yaw: -Math.PI / 2 }, seats: [null,null,null,null], cargo: null },
      ...specialFleet(),
    ],
  }
}

export function quest(world: World): Quest {
  const result: Quest = { active: null, completed: [], journal: [], ending: world.ending }
  for (const { steps, ...mission } of story(world.detour, world.ending)) {
    for (const objective of steps) {
      const by = world.actors[result.journal.length]
      if (!by) {
        result.active = { ...mission, objective }
        return result
      }
      const { id, speaker, sq, en } = objective
      result.journal.push({ by, step: id, speaker, sq, en })
    }
    result.completed.push(mission.id)
  }
  return result
}

export function requireThat(ok: unknown, code: string, status = 409): asserts ok {
  if (!ok) throw new CampaignError(code, status)
}

function near(a: Point, b: Point, radius: number) {
  requireThat(a.district === b.district && Math.hypot(a.x - b.x, a.z - b.z) <= radius, 'TOO_FAR')
}

const limits = {
  Gumnshita: [-116,116,-235,140], Prishtina: [-76,76,-70,70], Gjlian: [-260,700,-200,200],
} as const

// Clients simulate collisions. Never accept district changes through ordinary movement.
function movement(from: Point, value: Pose, flying=false): Pose {
  requireThat(value && value.district === from.district &&
    [value.x, value.z, value.yaw].every(n => Number.isFinite(n) && Math.abs(n) <= 10000),
    'BAD_POSE', 400)
  const [minX, maxX, minZ, maxZ] = limits[from.district]
  requireThat(value.x >= minX && value.x <= maxX && value.z >= minZ && value.z <= maxZ, 'BAD_POSE', 400)
  const { speed, air } = value
  requireThat((speed === undefined || (Number.isFinite(speed) && Math.abs(speed) <= 100)) &&
    (air === undefined || (Number.isFinite(air) && air >= 0 && air <= 20)), 'BAD_POSE', 400)
  const {lift=0,bank=0,nose=0}=value
  requireThat([lift,bank,nose].every(Number.isFinite)&&lift>=0&&lift<=(flying?56:0)&&
    Math.abs(bank)<=Math.PI&&Math.abs(nose)<=Math.PI,'BAD_POSE',400)
  return { district: from.district, x: value.x, z: value.z, yaw: value.yaw, speed, air,
    ...(lift?{lift,bank,nose}:{}) }
}

function relocate(world: World, vehicle: Vehicle, pose: Pose) {
  vehicle.pose = pose
  for (const id of vehicle.seats) if (id) world.poses[id] = pose
}

// Disconnects and checkpoint restores clear seats. Recover airborne
// vehicles and their occupants to the actual takeoff spot first.
export function park(world:World,car:Vehicle){
  if(car.pose.lift&&car.pad)relocate(world,car,car.pad)
  delete car.pad
}

function score(world:World,player:Pick<Cousin,'id'|'name'>,from:Pose,to:Pose,now:number){
  const table=world.series, run=table?.drivers[player.id]
  if(!table||!run)return
  const course=courses.find(c=>c.id===run.id)!
  if(run.start==null){
    const start=grid(course)
    if(Math.hypot(start.x-to.x,start.z-to.z,(to.lift??0)-(start.lift??0))<.18)return
    run.start=now
  }
  if(run.field)racing.advance(course,run.field,now-run.start,to,run.next)
  if(!crossed(from,to,course.gates[run.next]!))return
  run.split=Math.max(1,now-run.start)
  if(++run.next<course.gates.length)return
  const last=table.records[course.id]
  const place=run.field?1+run.field.cars.filter(r=>r.finish!=null&&r.finish<run.split!).length:undefined
  const wins=(last?.wins??0)+Number(place?place===1:run.split<=course.target*1000)
  const best=last&&last.best<=run.split?{best:last.best,by:last.by}:{best:run.split,by:player.name}
  const proWins=(last?.proWins??0)+Number(place===1&&run.field?.pro)
  table.records[course.id]={...best,wins,proWins,place:place?Math.min(last?.place??3,place):undefined}
  table.results[player.id]={id:course.id,time:run.split,place}
  delete table.drivers[player.id]
}

export function unseat(world: World, id: string) {
  if(world.series)delete world.series.drivers[id]
  for (const car of world.vehicles) {
    const index = car.seats.indexOf(id)
    if (index >= 0) {
      if(index===0)park(world,car)
      car.seats[index] = null
      if (index === 0) relocate(world, car, { ...car.pose, speed: 0 })
      world.poses[id] = { ...car.pose, speed: 0, air: 0 }
    }
  }
}

export function apply(world: World, player: Pick<Cousin, 'id' | 'name'>, cmd: Command, now=Date.now()) {
  const { id } = player
  const pose = world.poses[id]!
  const ride = world.vehicles.find(v => v.seats.includes(id))
  const driving = ride?.seats[0] === id
  const run=world.series?.drivers[id]
  if(run)requireThat(['grid','withdraw','drive','exit'].includes(cmd.type),'IN_RACE')
  if(ride?.pose.lift)requireThat(['grid','drive','withdraw'].includes(cmd.type),'LAND_FIRST')
  switch (cmd.type) {
    case 'grid': {
      const course=courses.find(c=>c.id===cmd.course)
      requireThat(course,'BAD_COURSE',400)
      const car=world.vehicles.find(v=>v.id===course.car)
      requireThat(car&&!car.cargo&&!car.seats.some(p=>p&&p!==id),'CAR_BUSY')
      requireThat(!ride||driving&&!ride.cargo&&!ride.seats.slice(1).some(Boolean),'EXIT_FIRST')
      // An accepted solo grid transfer parks the previous aircraft through unseat().
      requireThat(!Object.values(world.radio?.runs??{}).some(r=>r.start!=null||r.next&&r.car===car.id),'IN_RACE')
      const target=grid(course)
      requireThat(!world.vehicles.some(v=>v!==car&&v.pose.district===target.district&&
        Math.hypot(v.pose.x-target.x,v.pose.z-target.z)<5.5),'GRID_BUSY')
      unseat(world,id)
      car.seats[0]=id
      if(target.lift)car.pad={...target,lift:0}
      relocate(world,car,target)
      const table:Series=world.series??={drivers:{},records:{},results:{},serial:0}
      table.drivers[id]={id:course.id,next:1,serial:++table.serial,field:racing.field(course,cmd.pro===true)}
      delete table.results[id]
      break
    }
    case 'withdraw':
      requireThat(run,'NO_RACE')
      delete world.series!.drivers[id]
      break
    case 'radio': case 'restartRoute': case 'shuttle': case 'valleyBus': case 'contribute': case 'airReport':
      playRadio(world,player,cmd,now,!quest(world).active)
      break
    case 'walk':
      requireThat(!ride, 'EXIT_FIRST')
      world.poses[id] = movement(pose, cmd.pose)
      break
    case 'enter': {
      const vehicle = world.vehicles.find(v => v.id === cmd.vehicle)
      requireThat(vehicle && Number.isInteger(cmd.seat) && cmd.seat >= 0 && cmd.seat < 4, 'BAD_SEAT', 400)
      requireThat(!ride || ride === vehicle, 'EXIT_FIRST')
      requireThat(!vehicle.pose.lift,'LAND_FIRST')
      near(pose, vehicle.pose, 5)
      requireThat(!vehicle.seats[cmd.seat], 'SEAT_TAKEN')
      unseat(world, id)
      vehicle.seats[cmd.seat] = id
      world.poses[id] = vehicle.pose
      break
    }
    case 'exit':
      requireThat(ride, 'ON_FOOT')
      unseat(world, id)
      break
    case 'drive': {
      requireThat(ride && ride.id === cmd.vehicle && driving, 'DRIVER_ONLY', 403)
      const next=movement(pose,cmd.pose,aircraft(ride.id))
      if(next.lift&&!pose.lift)ride.pad={...pose,speed:0}
      if(!next.lift)delete ride.pad
      score(world,player,pose,next,now)
      relocate(world,ride,next)
      break
    }
    case 'travel': {
      requireThat(districts.includes(cmd.to) && cmd.to !== pose.district, 'BAD_DESTINATION', 400)
      requireThat(!ride || driving, 'DRIVER_ONLY', 403)
      near(pose, places[gateways[pose.district]], 8)
      // Vehicle forward is local -Z. Point down the inbound lane at each gate.
      const heading = { Prishtina: 0, Gjlian: Math.PI, Gumnshita: 2.63 }[cmd.to]
      const target: Pose = { ...places[gateways[cmd.to]], yaw: ride ? heading : heading - Math.PI }
      // Check every arriving vehicle, including exotics already at the gate.
      const arrivals=world.vehicles.filter(v=>v.pose.district===cmd.to&&!v.pose.lift)
      while(ride){
        const parked=arrivals.find(v=>Math.hypot(v.pose.x-target.x,v.pose.z-target.z)<5)?.pose
        if(!parked)break
        const dx = -Math.sin(heading), dz = -Math.cos(heading)
        const offset = 5.5 + Math.max(0, (parked.x - target.x) * dx + (parked.z - target.z) * dz)
        target.x += dx * offset
        target.z += dz * offset
      }
      if (ride) relocate(world, ride, target)
      else world.poses[id] = target // public minibus
      break
    }
    case 'interact': {
      const objective = quest(world).active?.objective
      requireThat(objective && objective.id === cmd.step, 'WRONG_STEP')
      const { action, place } = objective
      near(pose, places[place], action === 'load' || action === 'unload' ? 8 : 5)
      if (action === 'load' || action === 'unload') {
        requireThat(ride && driving, 'DRIVER_ONLY', 403)
        if (action === 'unload') requireThat(ride.cargo === 'speaker', 'WRONG_VEHICLE')
        ride.cargo = action === 'load' ? 'speaker' : null
      } else {
        requireThat(!ride, 'EXIT_FIRST')
      }
      if (action === 'mix') {
        requireThat(cmd.choice === 'village' || cmd.choice === 'voices', 'CHOOSE_MIX', 400)
        world.ending = cmd.choice
      }
      world.actors.push(player.name)
      break
    }
    default:
      throw new CampaignError('BAD_COMMAND')
  }
}
