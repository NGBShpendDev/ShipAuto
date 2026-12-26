import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CampaignClient, villageFrame } from '../src/client.ts'
import { initial } from '../../../src/characters/catalog.js'
import { launch } from './support.ts'

test('appearance is per member and survives story restores and reconnects', async t => {
  const {base} = await launch(t)
  const host = await CampaignClient.create(base, 'private', 'Arben')
  const guest = await CampaignClient.join(base, host.invite!, 'Elira')
  await host.send({type:'save'})
  const look = {...initial('human'), hat:4, neck:5, topColor:18, cut:21, glasses:5, pack:4}
  await guest.send({type:'wear', look})
  for(const invalid of [{...look, hat:90}, {...look, pack:-1}, {...look, model:'other'}, {...look, unknown:0}]) {
    await assert.rejects(guest.send({type:'wear', look:invalid as typeof look}),{code:'BAD_LOOK'})
  }
  await host.send({type:'restore'})
  await guest.disconnect()
  const resumed = await CampaignClient.resume(base, guest.credentials)
  const frame = villageFrame(resumed.state, guest.credentials.cousinId)
  assert.deepEqual(frame.players[0]?.look,initial())
  assert.deepEqual(frame.players[1]?.look,look)
  assert.equal(frame.players[1]?.revision,1)
})
