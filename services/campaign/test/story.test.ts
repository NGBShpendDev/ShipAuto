import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CampaignClient as Client, currentJob, places } from '../src/client.ts'
import type { District, Ending, Place, VehicleId } from '../src/client.ts'
import { story } from '../src/campaign.ts'
import { launch } from './support.ts'

test('every detour and mix has a complete bilingual script and unique ordered objectives', () => {
  for (const detour of ['oven', 'spring'] as const) {
    const endings = new Set<string>()
    for (const mix of ['village','voices'] as const) {
      const steps = story(detour, mix).flatMap(m => m.steps)
      assert.equal(steps.length, 15)
      assert.equal(new Set(steps.map(s => s.id)).size, steps.length)
      assert.equal(steps[2]!.place, detour)
      for (const step of steps) {
        assert(step.speaker && step.sq && step.en && step.sq !== step.en && step.prompt)
      }
      endings.add(steps.find(s => s.id === 'play')!.en)
    }
    assert.equal(endings.size, 2)
  }
})

const walk = (c: Client, target: Place) => c.send({ type: 'walk', pose: { ...places[target], yaw: 0 } })
const drive = (c: Client, target: Place, vehicle: VehicleId = 'hatchback') =>
  c.send({ type: 'drive', vehicle, pose: { ...places[target], yaw: 0 } })
const travel = (c: Client, to: District) => c.send({ type: 'travel', to })
const board = (c: Client, vehicle: VehicleId = 'hatchback') => c.send({ type: 'enter', vehicle, seat: 0 })
const exit = (c: Client) => c.send({ type: 'exit' })
const act = (c: Client, step: string, choice?: Ending) => c.send({ type: 'interact', step, choice })

for (const mode of ['solo','private'] as const) {
  test(mode + ' plays all five missions, including speaker custody and the final mix', async t => {
    const { base } = await launch(t)
    const host = await Client.create(base, mode, 'Nora')
    const partner = mode === 'private' ? await Client.join(base, host.invite!, 'Drin') : null
    const driver = partner ?? host
    assert.equal(currentJob(host.state, 'Gumnshita')!.length, 7)
    if (partner) {
      const race = await Promise.allSettled([act(host, 'call'), act(partner, 'call')])
      assert.equal(race.filter(x => x.status === 'fulfilled').length, 1)
      assert(race.some(x => x.status === 'rejected' && x.reason.code === 'WRONG_STEP'))
      // Move the second vehicle to the hall for a later custody check.
      await board(partner, 'van')
      await drive(partner, 'junction', 'van')
      await travel(partner, 'Gjlian')
      await drive(partner, 'hall', 'van')
    } else await act(host, 'call')
    await walk(host, 'shop')
    const detour = (await act(host, 'borrow')).quest.active!.objective
    await walk(host, detour.place)
    await act(host, detour.id)
    await walk(host, 'home')
    await board(host)
    await drive(host, 'junction')
    await exit(host)
    await act(host, 'ticket')
    assert.deepEqual(currentJob(host.state, 'Gumnshita')!.slice(1,4),
      ['Travel to Prishtina', places.junction.x, -117])
    await board(host)
    await travel(host, 'Prishtina')
    await exit(host)
    await walk(host, 'kurrizi')
    await act(host, 'belt')
    await walk(host, 'studio')
    await act(host, 'listen')
    await walk(host, 'terminal')
    await act(host, 'dispatch')
    await board(host)
    await travel(host, 'Gjlian')
    await drive(host, 'market')
    await exit(host)
    await act(host, 'peppers')
    await board(host)
    await drive(host, 'hall')
    await exit(host)
    await act(host, 'promise')
    await assert.rejects(act(host, 'collect'), { code: 'DRIVER_ONLY' })
    await board(host)
    await act(host, 'collect')
    assert.equal(host.state.vehicles[0]!.cargo, 'speaker')
    await host.send({ type: 'save' })
    if (partner) {
      await drive(partner, 'station', 'van')
      await travel(partner, 'Gumnshita')
      await drive(partner, 'school', 'van')
      await assert.rejects(act(partner, 'deliver'), { code: 'WRONG_VEHICLE' })
      await exit(partner)
      await walk(partner, 'junction')
      await travel(partner, 'Gjlian')
      await walk(partner, 'hall')
      await host.disconnect()
      await board(partner)
    }
    await drive(driver, 'station')
    await travel(driver, 'Gumnshita')
    await drive(driver, 'school')
    await act(driver, 'deliver')
    assert.equal(driver.state.vehicles[0]!.cargo, null)
    await exit(driver)
    await act(driver, 'crowd')
    await walk(driver, 'shop')
    await assert.rejects(act(driver, 'cut'), { code: 'CHOOSE_MIX' })
    const mix = partner ? 'voices' : 'village'
    await act(driver, 'cut', mix)
    await walk(driver, 'school')
    await act(driver, 'play')
    await walk(driver, 'home')
    const final = await act(driver, 'reply')
    assert.equal(currentJob(final, 'Gumnshita'), null)
    assert.equal(final.quest.ending, mix)
    assert.equal(final.quest.journal.length, 15)
    assert.equal(final.quest.completed.length, 5)
    assert.equal(final.quest.journal.at(-1)?.by, partner ? 'Drin' : 'Nora')
    await assert.rejects(act(driver, 'reply'), { code: 'WRONG_STEP' })
    const back = await Client.resume(base, host.credentials)
    assert.deepEqual(back.state.quest, final.quest)
    const restored = await back.send({ type: 'restore' })
    assert.equal(restored.vehicles[0]!.cargo, 'speaker')
    assert.deepEqual(currentJob(restored, 'Gjlian', back.credentials.cousinId)!.slice(1,4),
      ['Take the wheel of the hatchback', places.hall.x, places.hall.z])
    assert.equal(restored.quest.active?.objective.id, 'deliver')
    assert(restored.vehicles.every(car => car.seats.every(s => s === null)))
  })
}
