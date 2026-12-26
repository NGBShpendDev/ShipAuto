import { once } from 'node:events'
import type { TestContext } from 'node:test'
import { createCampaignServer } from '../src/server.ts'
import type { ServerOptions } from '../src/server.ts'

export async function launch(t: TestContext, options: Partial<ServerOptions> = {}) {
  const server = createCampaignServer({ file: ':memory:', ...options })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('no local port')
  const close = async () => {
    if (!server.listening) return
    const done = once(server, 'close')
    server.close()
    server.closeAllConnections()
    await done
  }
  t.after(close)
  return { base: 'http://127.0.0.1:' + address.port, close }
}
