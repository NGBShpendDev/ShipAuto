// Read-only contract check for the village and district exports.
import assert from 'node:assert/strict'
import { places } from '../src/campaign.ts'
import { newWorld } from '../src/world.ts'

const load = (file: string) => import(new URL('../../../' + file, import.meta.url).href)
const village = await load('src/layout.js')
const prishtina = await load('districts/prishtina/index.js')
const gjlian = await load('districts/gjlian/index.js')
const three = await load('vendor/three.module.js')
const hatchback = newWorld('oven').vehicles[0]!
assert.deepEqual(hatchback.pose, { ...village.carSpawn, district: 'Gumnshita' })
assert.equal(village.jobs[1].length, 7)
assert.equal(village.jobs[1][4], 'Fadil')
assert(Math.hypot(village.jobs[1][2] - places.shop.x, village.jobs[1][3] - places.shop.z) < 5)
assert(Math.abs(village.road(places.junction.z) - places.junction.x) < 0.01)
assert.deepEqual(prishtina.entries.kurrizi, [places.kurrizi.x, 0, places.kurrizi.z])
assert.deepEqual(prishtina.entries.south, [places.terminal.x, 0, places.terminal.z])
assert.deepEqual(gjlian.entries.find((e: { name: string }) => e.name === 'Gumnshita').spawn,
  [places.station.x, 0, places.station.z])
const root = gjlian.createDistrict(three)
await root.ready
try {
  for (const [key, { x, z, district }] of Object.entries(places)) {
    if (district === 'Gumnshita') assert(!village.blocked(x, z), key)
    if (district === 'Prishtina') assert(prishtina.canStand(x, z), key)
    if (district === 'Gjlian') {
      for (const { min, max, kind } of root.userData.collisions) {
        assert(x < min[0] - .33 || x > max[0] + .33 || z < min[2] - .33 || z > max[2] + .33,
          key + ' intersects ' + kind)
      }
    }
  }
} finally {
  root.dispose()
}
console.log('Village jobs, hatchback, road, district entries and all mission markers match.')
