import { districts, gateways, places, story } from './campaign.ts'
import type { Detour, Ending, Point, Pose } from './campaign.ts'
import type { Command, Cousin, Quest, Vehicle } from './protocol.ts'
import { CampaignError } from './protocol.ts'

import {playRadio} from './radio-world.ts'
import type {Radio} from './radio.ts'

export interface World {
  radio?: Radio
  poses: Record<string, Pose>
  vehicles: Vehicle[]
  detour: Detour
  actors: string[]
  ending?: Ending
}

export function spawn(): Pose { return { ...places.home, yaw: 0 } }

export function newWorld(detour: Detour): World {
  return {
    detour, poses: {}, actors: [],
    vehicles: [
      { id: 'hatchback', pose: { ...spawn(), x: 2.24, z: 0.2, yaw: -Math.PI / 2 }, seats: [null,null,null,null], cargo: null },
      { id: 'van', pose: { ...spawn(), x: -2.55, z: 3.25, yaw: -Math.PI / 2 }, seats: [null,null,null,null], cargo: null },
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
  Gumnshita: [116, -235, 140], Prishtina: [76, -70, 70], Gjlian: [260, -200, 200],
} as const

// Clients simulate collisions. Never accept district changes through ordinary movement.
function movement(from: Point, value: Pose): Pose {
  requireThat(value && value.district === from.district &&
    [value.x, value.z, value.yaw].every(n => Number.isFinite(n) && Math.abs(n) <= 10000),
    'BAD_POSE', 400)
  const [width, minZ, maxZ] = limits[from.district]
  requireThat(Math.abs(value.x) <= width && value.z >= minZ && value.z <= maxZ, 'BAD_POSE', 400)
  const { speed, air } = value
  requireThat((speed === undefined || (Number.isFinite(speed) && Math.abs(speed) <= 100)) &&
    (air === undefined || (Number.isFinite(air) && air >= 0 && air <= 20)), 'BAD_POSE', 400)
  return { district: from.district, x: value.x, z: value.z, yaw: value.yaw, speed, air }
}

function relocate(world: World, vehicle: Vehicle, pose: Pose) {
  vehicle.pose = pose
  for (const id of vehicle.seats) if (id) world.poses[id] = pose
}

export function unseat(world: World, id: string) {
  for (const car of world.vehicles) {
    const index = car.seats.indexOf(id)
    if (index >= 0) {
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
  switch (cmd.type) {
    case 'radio': case 'restartRoute': case 'shuttle': case 'contribute':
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
    case 'drive':
      requireThat(ride && ride.id === cmd.vehicle && driving, 'DRIVER_ONLY', 403)
      relocate(world, ride, movement(pose, cmd.pose))
      break
    case 'travel': {
      requireThat(districts.includes(cmd.to) && cmd.to !== pose.district, 'BAD_DESTINATION', 400)
      requireThat(!ride || driving, 'DRIVER_ONLY', 403)
      near(pose, places[gateways[pose.district]], 8)
      // Vehicle forward is local -Z. Point down the inbound lane at each gate.
      const heading = { Prishtina: 0, Gjlian: Math.PI, Gumnshita: 2.63 }[cmd.to]
      const target: Pose = { ...places[gateways[cmd.to]], yaw: ride ? heading : heading - Math.PI }
      // Stagger a second arriving car so both can depart the same narrow gate.
      const parked = world.vehicles.find(v => v.pose.district === cmd.to)?.pose
      if (ride && parked && Math.hypot(parked.x - target.x, parked.z - target.z) < 5) {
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
