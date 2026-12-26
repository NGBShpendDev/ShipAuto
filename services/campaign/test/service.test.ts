import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { CampaignClient as Client, places, motion, villageFrame } from '../src/client.ts'
import type { Snapshot, Command } from '../src/client.ts'
import { launch } from './support.ts'

test('private roster caps at four, hides credentials and isolates solo campaigns', async t => {
  const { base } = await launch(t)
  const host = await Client.create(base, 'private', 'Arbër')
  const solo = await Client.create(base, 'solo', 'Arbër')
  assert.equal(solo.invite, null)
  const invite = host.invite!
  await assert.rejects(Client.join(base, { ...invite, code: 'bad' }, 'Dardan'), { code: 'ACCESS_DENIED' })
  await assert.rejects(Client.join(base, { ...invite, roomId: solo.state.roomId }, 'Dardan'), { code: 'ACCESS_DENIED' })
  await assert.rejects(Client.join(base, invite, 'arbër'), { code: 'NAME_TAKEN' })
  await assert.rejects(Client.create(base, 'solo', '  '), { code: 'BAD_NAME' })
  const guests = await Promise.all(['Era','Yll','Lis'].map(name => Client.join(base, invite, name)))
  const guest = guests[0]!
  assert.equal(guest.invite, null)
  assert.equal((await guest.sync()).cousins.length, 4)
  for (const secret of [invite.code, host.credentials.token, guest.credentials.token, 'sessionHash', 'tokenHash']) {
    assert(!JSON.stringify(guest.state).includes(secret))
  }
  await guest.disconnect()
  await assert.rejects(Client.join(base, invite, 'Lina'), { code: 'FULL' })
  await assert.rejects(Client.resume(base, { ...guest.credentials, token: host.credentials.token }), { code: 'ACCESS_DENIED' })
  await host.send({ type: 'interact', step: 'call' })
  assert.equal((await solo.sync()).quest.journal.length, 0)
  const back = await Client.resume(base, guest.credentials)
  assert.equal(back.state.quest.journal.length, 1)
  assert.equal(back.state.cousins.length, 4)
})

test('watch receives remote state, a driver race has one winner, passengers follow and take over', async t => {
  const { base } = await launch(t)
  const a = await Client.create(base, 'private', 'A')
  const b = await Client.join(base, a.invite!, 'B')
  const c = await Client.join(base, a.invite!, 'C')
  const d = await Client.join(base, a.invite!, 'D')
  const enter = { type: 'enter', vehicle: 'hatchback', seat: 0 } as const
  const claims = await Promise.allSettled([a.send(enter), b.send(enter)])
  assert.equal(claims.filter(r => r.status === 'fulfilled').length, 1)
  assert(claims.some(r => r.status === 'rejected' && r.reason.code === 'SEAT_TAKEN'))
  const [driver, passenger] = claims[0]!.status === 'fulfilled' ? [a,b] as const : [b,a] as const
  await passenger.send({ ...enter, seat: 1 })
  await c.send({ ...enter, seat: 2 })
  await d.send({ ...enter, seat: 3 })
  const pose = { ...places.junction, yaw: 1, speed: 16 }
  const drive = { type: 'drive', vehicle: 'hatchback', pose } as const
  await assert.rejects(passenger.send(drive), { code: 'DRIVER_ONLY' })
  await assert.rejects(driver.send({ type: 'walk', pose }), { code: 'EXIT_FIRST' })
  assert.equal(motion(passenger.state, passenger.credentials.cousinId, pose), null)
  assert.deepEqual(motion(driver.state, driver.credentials.cousinId, pose), drive)
  const remote = Promise.withResolvers<Snapshot>()
  const stop = d.watch(state => {
    if (state.vehicles[0]?.pose.district === 'Prishtina') remote.resolve(state)
  }, remote.reject)
  t.after(stop)
  const frame = villageFrame(await driver.send(drive), passenger.credentials.cousinId)
  assert.equal(frame.car?.speed, 16)
  assert.equal(frame.players.length, 4)
  assert(frame.players.every(p => p.vehicle === 'hatchback' && p.speed === 16))
  assert.equal(frame.players.find(p => p.id === passenger.credentials.cousinId)?.seat, 1)
  await driver.send({ type: 'travel', to: 'Prishtina' })
  const state = await Promise.race([remote.promise, new Promise<never>((_, reject) =>
    setTimeout(() => reject(new Error('watch timed out')), 3000).unref())])
  stop()
  assert(state.cousins.every(p => p.pose.district === 'Prishtina'))
  await driver.disconnect()
  const handover = await passenger.send(enter)
  assert.deepEqual(handover.vehicles[0]!.seats, [
    passenger.credentials.cousinId, null, c.credentials.cousinId, d.credentials.cousinId,
  ])
})

test('resume fences old sessions, short drops keep seats and idle leases release them', async t => {
  let time = 1000
  const { base } = await launch(t, { now: () => time })
  const h = await Client.create(base, 'private', 'Bora')
  const g = await Client.join(base, h.invite!, 'Lis')
  const enter = { type: 'enter', vehicle: 'van', seat: 0 } as const
  await g.send(enter)
  time += 10_000
  const resumed = await Client.resume(base, g.credentials)
  assert.equal(resumed.state.vehicles[1]!.seats[0], g.credentials.cousinId)
  await assert.rejects(g.send({ type: 'exit' }), { code: 'SESSION_CLOSED' })
  await assert.rejects(g.disconnect(), { code: 'SESSION_CLOSED' })
  time += 31_000
  const state = await h.sync()
  assert(!state.cousins[1]!.online)
  assert.equal(state.vehicles[1]!.seats[0], null)
  await h.send(enter)
  assert((await resumed.sync()).cousins[1]!.online)
  await assert.rejects(resumed.send(enter), { code: 'SEAT_TAKEN' })
})

test('durable live state and host checkpoint survive restart, restore fences stale input and preserves membership', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'shipauto-test-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const file = join(dir, 'campaign.sqlite')
  const first = await launch(t, { file })
  const host = await Client.create(first.base, 'private', 'Era')
  await assert.rejects(host.send({ type: 'restore' }), { code: 'NO_SAVE' })
  await host.send({ type: 'interact', step: 'call' })
  const saved = await host.send({ type: 'save' })
  const guest = await Client.join(first.base, host.invite!, 'Dren')
  for (const cmd of [{ type: 'save' }, { type: 'restore' }, { type: 'remove', cousinId: host.credentials.cousinId }] as const) {
    await assert.rejects(guest.send(cmd), { code: 'HOST_ONLY' })
  }
  await guest.send({ type: 'walk', pose: { ...places.shop, yaw: 0 } })
  await guest.send({ type: 'interact', step: 'borrow' })
  await host.send({ type: 'enter', vehicle: 'van', seat: 0 })
  await host.send({ type: 'drive', vehicle: 'van', pose: { ...places.junction, yaw: 0 } })
  await first.close()
  const { base } = await launch(t, { file })
  const h = await Client.resume(base, host.credentials)
  const g = await Client.resume(base, guest.credentials)
  assert.equal(h.state.vehicles[1]!.pose.z, -117)
  assert.deepEqual(h.state.quest, guest.state.quest)
  assert.equal(h.state.savedAt, saved.savedAt)
  const restored = await h.send({ type: 'restore' })
  assert.equal(restored.cousins.length, 2)
  assert.deepEqual(restored.quest, saved.quest)
  assert.deepEqual(restored.vehicles, saved.vehicles)
  await assert.rejects(g.send({ type: 'interact', step: 'borrow' }), { code: 'STALE_WORLD' })
  await g.sync()
  await assert.rejects(g.send({ type: 'interact', step: 'borrow' }), { code: 'TOO_FAR' })
  await h.send({ type: 'remove', cousinId: guest.credentials.cousinId })
  assert.notEqual(h.invite!.code, host.invite!.code)
  await assert.rejects(Client.join(base, host.invite!, 'A'), { code: 'ACCESS_DENIED' })
  await h.send({ type: 'restore' })
  await assert.rejects(Client.resume(base, guest.credentials), { code: 'ACCESS_DENIED' })
  assert.equal((await Client.join(base, h.invite!, 'A')).state.cousins.length, 2)
})

test('bad world input cannot move a cousin, skip dialogue, or claim invalid seats', async t => {
  const { base } = await launch(t)
  const h = await Client.create(base, 'solo', 'Lira')
  const input: [unknown,string][] = [
    [{ type: 'walk', pose: { ...places.home, yaw: NaN } },'BAD_POSE'],
    [{ type: 'walk', pose: { ...places.studio, yaw: 1 } },'BAD_POSE'],
    [{ type: 'walk', pose: { ...places.home, x: 200, yaw: 1 } },'BAD_POSE'],
    [{ type: 'travel', to: 'Gjlian' },'TOO_FAR'],
    [{ type: 'interact', step: 'reply' },'WRONG_STEP'],
    [{ type: 'enter', vehicle: 'van', seat: 4 },'BAD_SEAT'],
    [{ type: 'unlock' },'BAD_COMMAND'],
  ]
  for (const [command,code] of input) await assert.rejects(h.send(command as Command), { code })
  assert.equal((await h.sync()).revision, 1)
})

test('HTTP boundary enforces browser origins, JSON limits, bearer separation and command ordering', async t => {
  const origin = 'http://127.0.0.1:7777'
  const { base } = await launch(t, { origins: [origin] })
  for (const file of ['server.js','store.js','campaign.sqlite','client.ts']) {
    assert.equal((await fetch(base + '/adapter/' + file)).status, 404)
  }
  async function request(path: string, body: string, headers: Record<string,string> = {}) {
    return fetch(base + '/v1/' + path, { method: 'POST', body,
      headers: { 'Content-Type': 'application/json', Origin: origin, ...headers } })
  }
  assert.equal((await request('create', '{}', { Origin: 'https://example.org' })).status, 403)
  assert.equal((await request('create', '{}', { 'Content-Type': 'text/plain' })).status, 415)
  assert.equal((await request('create', '{')).status, 400)
  assert.equal((await request('create', 'x'.repeat(8193))).status, 413)
  const response = await request('create', JSON.stringify({ name: 'Ylli', mode: 'solo' }))
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), origin)
  assert.equal(response.headers.get('Cache-Control'), 'no-store')
  const { session, credentials: { token, roomId, cousinId } } = await response.json()
  const command = JSON.stringify({ roomId, cousinId, epoch: 0, sequence: 1, command: { type: 'save' } })
  assert.equal((await request('command', command, { Authorization: 'Bearer ' + token })).status, 401)
  const headers = { Authorization: 'Bearer ' + session }
  assert.equal((await request('command', command, headers)).status, 200)
  const replay = await request('command', command, headers)
  assert.equal(replay.status, 409)
  assert.deepEqual(await replay.json(), { error: 'OLD_COMMAND' })
})

test('browser entry serves a self-contained module graph after building', async t => {
  const { existsSync, readFileSync } = await import('node:fs')
  const entry = new URL('../dist/client.js', import.meta.url)
  if (!existsSync(entry)) return t.skip('Run the build to test the browser modules')
  const origin = 'http://127.0.0.1:4178'
  const { base } = await launch(t, { origins: [origin] })
  const modules = new Set(['client.js'])
  for (const name of modules) {
    const res = await fetch(base + '/adapter/' + name, { headers: { Origin: origin } })
    assert.equal(res.status, 200)
    assert.equal(res.headers.get('access-control-allow-origin'), origin)
    assert.match(res.headers.get('content-type')!, /javascript/)
    const code = await res.text()
    assert.equal(code, readFileSync(new URL(name, entry), 'utf8'))
    for (const [, path] of code.matchAll(/from ['"]([^'"]+)['"]/g)) {
      assert(path && path.startsWith('./') && path.endsWith('.js'))
      modules.add(path.slice(2))
    }
  }
  assert.deepEqual(modules, new Set(['client.js', 'protocol.js', 'village.js', 'campaign.js', 'radio.js']))
  const built = await import(entry.href)
  const client = await built.CampaignClient.create(base, 'solo', 'Luan')
  const frame = built.villageFrame(client.state, client.credentials.cousinId)
  assert.equal(frame.district, 'Gumnshita')
  assert.equal(frame.job[4], 'Drita')
  await client.disconnect()
})

test('arriving vehicles face inland and have distinct road positions', async t => {
  const { base } = await launch(t)
  const a=await Client.create(base,'private','Bora')
  const b=await Client.join(base,a.invite!,'Trim')
  for (const [player,vehicle] of [[a,'van'],[b,'hatchback']] as const) {
    await player.send({type:'enter',vehicle,seat:0})
    await player.send({type:'drive',vehicle,pose:{...places.junction,yaw:0}})
    await player.send({type:'travel',to:'Gjlian'})
  }
  const [first,second]=b.state.vehicles.map(v=>v.pose)
  assert(first && second)
  assert.equal(first.yaw,Math.PI)
  assert.equal(second.yaw,Math.PI)
  assert(Math.hypot(first.x-second.x,first.z-second.z)>=5)
})

test('a garage handoff preserves parking and temporary runs leave no resumable room', async t => {
  let now = 1000
  const { base } = await launch(t, { now: () => now })
  const garage = { x: -12.65, z: 0.1, yaw: 1.58 }
  const demo = await Client.create(base, 'solo', 'Arta', { garage, temporary: true })
  const parked = { ...garage, district: 'Gumnshita' }
  assert.deepEqual(demo.state.vehicles[0]!.pose, parked)
  assert.deepEqual(demo.state.cousins[0]!.pose, parked)
  await assert.rejects(demo.send({ type: 'interact', step: 'call' }))
  await demo.disconnect()
  await assert.rejects(Client.resume(base, demo.credentials), { code: 'ACCESS_DENIED' })
  const abandoned = await Client.create(base, 'solo', 'Arta', { temporary: true })
  now += 31000
  await assert.rejects(Client.resume(base, abandoned.credentials), { code: 'ACCESS_DENIED' })
  await assert.rejects(Client.create(base, 'solo', 'Arta', { garage: { ...garage, x: 23 } }), { code: 'BAD_GARAGE' })
  await assert.rejects(Client.create(base, 'private', 'Arta', { temporary: true }), { code: 'BAD_MODE' })
})
