import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CampaignClient } from '../src/client.ts'

test('CLI starts on loopback, serves health and reopens a host save', { timeout: 15000 }, async t => {
  const folder = await mkdtemp(join(tmpdir(), 'shipauto-cli-'))
  const children = new Set<ReturnType<typeof spawn>>()
  t.after(async () => {
    for (const child of children) {
      if (child.exitCode === null && child.signalCode === null) {
        const done = once(child, 'exit')
        child.kill('SIGTERM')
        await done
      }
    }
    await rm(folder, { recursive: true, force: true })
  })
  async function start() {
    const child = spawn(process.execPath, ['src/main.ts'], {
      cwd: new URL('../', import.meta.url),
      env: { CAMPAIGN_HOST: '127.0.0.1', PORT: '0', CAMPAIGN_DB: join(folder, 'state', 'campaign.sqlite') },
      stdio: ['ignore', 'pipe', 'inherit'],
    })
    children.add(child)
    const ready = new Promise<string>((resolve, reject) => {
      child.once('error', reject)
      child.once('exit', () => reject(new Error('server exited before startup')))
      let text = ''
      child.stdout.on('data', data => {
        text += data
        const url = text.match(/http:\/\/127\.0\.0\.1:\d+(?=\n)/)?.[0]
        if (url) resolve(url)
      })
    })
    const base = await ready
    const health = await fetch(base + '/health')
    assert.deepEqual(await health.json(), { ok: true, protocol: 1 })
    return { base, child }
  }
  const first = await start()
  const host = await CampaignClient.create(first.base, 'solo', 'Besa')
  const saved = await host.send({ type: 'save' })
  const done = once(first.child, 'exit')
  first.child.kill('SIGTERM')
  assert.equal((await done)[0], 0)
  const second = await start()
  const resumed = await CampaignClient.resume(second.base, host.credentials)
  assert.equal(resumed.state.savedAt, saved.savedAt)
  await resumed.disconnect()
})
