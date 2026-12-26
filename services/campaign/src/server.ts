import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { CampaignError } from './protocol.ts'
import type { Command } from './protocol.ts'
import { Store } from './store.ts'
import { requireThat } from './world.ts'

export interface ServerOptions {
  file: string
  origins?: string[]
  now?: () => number
  checkpoint?: () => Promise<void>
}

async function body(req: IncomingMessage): Promise<Record<string, unknown>> {
  requireThat(req.headers['content-type']?.split(';')[0] === 'application/json', 'EXPECTED_JSON', 415)
  const parts: Buffer[] = []
  let size = 0
  for await (const part of req) {
    size += part.length
    requireThat(size <= 8192, 'BODY_TOO_LARGE', 413)
    parts.push(part)
  }
  try {
    const value = JSON.parse(Buffer.concat(parts).toString('utf8'))
    if (value && typeof value === 'object' && !Array.isArray(value)) return value
  } catch { /* handled below */ }
  throw new CampaignError('BAD_JSON')
}

export function createCampaignServer(options: ServerOptions) {
  const waiting = new Map<string, Set<() => void>>()
  const store = new Store(options.file, id => {
    for (const finish of waiting.get(id) ?? []) finish()
  }, options.now)

  function wait(id: string, res: ServerResponse) {
    return new Promise<void>(resolve => {
      const set = waiting.get(id) ?? new Set()
      waiting.set(id, set)
      function finish() {
        clearTimeout(timer)
        res.off('close', finish)
        set.delete(finish)
        if (!set.size) waiting.delete(id)
        resolve()
      }
      const timer = setTimeout(finish, 8000)
      set.add(finish)
      res.once('close', finish)
    })
  }

  async function handle(req: IncomingMessage, res: ServerResponse) {
    const origin = req.headers.origin
    if (origin) {
      requireThat(options.origins?.includes(origin), 'ORIGIN_DENIED', 403)
      res.setHeader('Vary', 'Origin')
      res.setHeader('Access-Control-Allow-Origin', origin)
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
      res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
    }
    if (req.method === 'OPTIONS') return {}
    if (req.method === 'GET' && req.url === '/health') return { ok: true, protocol: 1 }
    // Only publish the compiled modules reachable from the browser entry.
    const asset = /^\/adapter\/(client|protocol|campaign|village|radio)\.js$/.exec(req.url ?? '')
    if (req.method === 'GET' && asset) {
      const file = new URL('../dist/' + asset[1] + '.js', import.meta.url)
      const script = await readFile(file).catch(() => { throw new CampaignError('BUILD_ADAPTER', 404) })
      res.setHeader('Content-Type', 'text/javascript; charset=utf-8')
      res.end(script)
      return
    }
    requireThat(req.method === 'POST', 'NOT_FOUND', 404)
    const data = await body(req)
    async function durable<T>(result: T) {
      await options.checkpoint?.()
      return result
    }
    if (req.url === '/v1/create') return durable(store.create(data.mode, data.name, data.garage, data.temporary === true))
    const { roomId, cousinId } = data
    requireThat(typeof roomId === 'string', 'BAD_ROOM', 400)
    if (req.url === '/v1/join') return durable(store.join(roomId, data.code, data.name))
    const bearer = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization ?? '')
    requireThat(bearer && typeof cousinId === 'string', 'ACCESS_DENIED', 403)
    const access = { roomId, cousinId, secret: bearer[1]! }
    switch (req.url) {
      case '/v1/resume': return durable(store.resume(access))
      case '/v1/sync': {
        const current = store.sync(access)
        if (data.after !== current.state.revision) return current
        // No await between checking the revision and registering the waiter.
        await wait(roomId, res)
        if (!res.destroyed) return store.sync(access, false)
        return {}
      }
      case '/v1/command': {
        const command = data.command as Command
        const result = store.command(access, data.epoch, data.sequence as number, command)
        return ['walk','drive','move'].includes(command.type) ? result : durable(result)
      }
      case '/v1/disconnect':
        store.disconnect(access)
        return durable({})
      default: throw new CampaignError('NOT_FOUND', 404)
    }
  }

  const server = createServer({ requestTimeout: 15_000 }, async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    try {
      const result = await handle(req, res)
      if (!res.destroyed && !res.writableEnded) res.end(JSON.stringify(result))
    } catch (error) {
      if (res.destroyed) return
      const known = error instanceof CampaignError
      if (!known) console.error('Campaign request failed', error)
      res.statusCode = known ? error.status : 500
      res.end(JSON.stringify({ error: known ? error.code : 'INTERNAL' }))
    }
  })
  const sweep = setInterval(() => {
    try { store.expire() } catch (error) { console.error('Presence sweep failed', error) }
  }, 1000).unref()
  server.once('close', () => { clearInterval(sweep); store.close() })
  return server
}
