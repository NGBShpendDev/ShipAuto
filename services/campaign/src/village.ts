import { gateways, places } from './campaign.ts'
import type { District, Point, Pose } from './campaign.ts'
import type { Command, Snapshot } from './protocol.ts'

/** Same tuple order as src/layout.js jobs. Resolve district before placing a marker. */
export type VillageJob = [
  titleSq: string, prompt: string, x: number, z: number, speaker: string, sq: string, en: string,
]

/** Supply cousinId to guide a player who needs to fetch the delivery vehicle. */
export function currentJob(state: Snapshot, district: District, cousinId?: string): VillageJob | null {
  const active = state.quest.active
  if (!active) return null
  const { action, place, prompt, speaker, sq, en } = active.objective
  let target: Point = places[place]
  let pickup = ''
  if (cousinId && (action === 'load' || action === 'unload')) {
    const cars = state.vehicles.filter(car => action === 'load' || car.cargo === 'speaker')
    if (!cars.some(car => car.seats.includes(cousinId))) {
      const free = cars.filter(car => !car.seats[0])
      const car = free.find(car => car.pose.district === district) ?? free[0] ?? cars[0]
      if (car) {
        target = car.pose
        pickup = (car.seats[0] ? 'Meet the ' : 'Take the wheel of the ') + car.id
      }
    }
  }
  if (district !== target.district) {
    const gate = places[gateways[district]]
    return [active.titleSq, 'Travel to ' + target.district, gate.x, gate.z, '', '', '']
  }
  if (pickup) return [active.titleSq, pickup, target.x, target.z, '', '', '']
  return [active.titleSq, prompt, target.x, target.z, speaker, sq, en]
}

/** Provide the controller's local pose, in metres and radians. Passengers only render. */
export function motion(state: Snapshot, cousinId: string, pose: Pose): Command | null {
  const cousin = state.cousins.find(p => p.id === cousinId)
  if (!cousin?.online || cousin.pose.district !== pose.district) return null
  const car = state.vehicles.find(v => v.seats.includes(cousinId))
  if (!car) return { type: 'walk', pose }
  if (car.seats[0] !== cousinId) return null
  return { type: 'drive', vehicle: car.id, pose }
}

/** Project only this district's online actors and assets for the prototype's renderer. */
export function villageFrame(state: Snapshot, cousinId: string) {
  const self = state.cousins.find(p => p.id === cousinId)
  if (!self) throw new Error('Cousin is not in this room')
  const district = self.pose.district
  const vehicles = state.vehicles.filter(v => v.pose.district === district)
  const players = state.cousins.filter(p => p.online && p.pose.district === district).map(p => {
    const vehicle = vehicles.find(v => v.seats.includes(p.id))
    return {
      id: p.id, name: p.name, look: p.look, revision: p.revision, ...p.pose, speed: p.pose.speed ?? 0, air: p.pose.air ?? 0,
      seat: vehicle?.seats.indexOf(p.id) ?? -1, vehicle: vehicle?.id ?? null,
    }
  })
  const car = vehicles.find(v => v.id === 'hatchback')?.pose
  return {
    district, players, vehicles, car: car ? { ...car, speed: car.speed ?? 0 } : null,
    job: currentJob(state, district, cousinId),
    online: state.cousins.filter(p => p.online).length,
  }
}
