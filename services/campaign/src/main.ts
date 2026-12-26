import { mkdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, resolve } from 'node:path'
import { createCampaignServer } from './server.ts'

const host = process.env.CAMPAIGN_HOST ?? '127.0.0.1'
const file = resolve(process.env.CAMPAIGN_DB ?? resolve(homedir(), '.shipauto', 'campaign.sqlite'))
mkdirSync(dirname(file), { recursive: true, mode: 0o700 })
const origins = process.env.CAMPAIGN_ORIGINS?.split(',').map(s => s.trim()).filter(Boolean)
const server = createCampaignServer({ file, origins })
server.listen(Number(process.env.PORT ?? 8787), host, () => {
  const address = server.address()
  if (address && typeof address !== 'string') console.log(`Campaign ready on http://${address.address}:${address.port}`)
})
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => {
    server.close()
    server.closeAllConnections()
  })
}
