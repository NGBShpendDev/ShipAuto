// Browser-safe entry point. Never import the store or server here.
import { CampaignError } from './protocol.ts'
import type { Command, Connection, Credentials, Invite, Mode, Snapshot } from './protocol.ts'
export * from './protocol.ts'
export * as radio from './radio.ts'
export { districts, gateways, places } from './campaign.ts'
export type { District, Ending, Line, Objective, Place, Point, Pose } from './campaign.ts'

type View = Pick<Connection, 'state' | 'invite'>

async function post<T>(base: string, path: string, data: object, token?: string, signal?: AbortSignal): Promise<T> {
  const timeout = AbortSignal.timeout(15_000)
  const response = await fetch(base.replace(/\/$/, '') + '/v1/' + path, {
    method: 'POST', redirect: 'error', credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: JSON.stringify(data), signal: signal ? AbortSignal.any([timeout, signal]) : timeout,
  })
  const result = await response.json()
  if (!response.ok) throw new CampaignError(result.error, response.status)
  return result as T
}

export class CampaignClient {
  readonly credentials: Credentials
  private base: string
  private session: string
  private latest: View
  private sequence = 0
  private queue: Promise<void> = Promise.resolve()
  private closed = false
  private watcher?: AbortController
  private listener?: (snapshot: Snapshot) => void

  private constructor(base: string, connection: Connection) {
    this.base = base
    this.credentials = connection.credentials
    this.session = connection.session
    this.latest = { state: connection.state, invite: connection.invite }
  }

  static async create(base: string, mode: Mode, name: string, options: { garage?: { x: number; z: number; yaw: number }; temporary?: boolean } = {}) {
    return new CampaignClient(base, await post<Connection>(base, 'create', { mode, name, garage: options.garage, temporary: options.temporary }))
  }

  static async join(base: string, invite: Invite, name: string) {
    return new CampaignClient(base, await post<Connection>(base, 'join', { ...invite, name }))
  }

  /** Reclaim the reserved slot. The previous connection loses its write authority. */
  static async resume(base: string, credentials: Credentials) {
    const { token, ...identity } = credentials
    return new CampaignClient(base, await post<Connection>(base, 'resume', identity, token))
  }

  get state() { return this.latest.state }
  get invite() { return this.latest.invite }

  private request<T>(path: string, data: object, signal?: AbortSignal) {
    const { roomId, cousinId } = this.credentials
    return post<T>(this.base, path, { roomId, cousinId, ...data }, this.session, signal)
  }

  private accept(next: View) {
    if (!this.closed && next.state.revision > this.state.revision) {
      this.latest = next
      this.listener?.(this.state)
    }
    return this.state
  }

  /** Serialize local input. Capture epoch before queueing to fence off restored worlds. */
  send(command: Command): Promise<Snapshot> {
    if (this.closed) return Promise.reject(new CampaignError('SESSION_CLOSED', 401))
    const data = { command: structuredClone(command), sequence: ++this.sequence, epoch: this.state.epoch }
    const pending = this.queue.then(async () => {
      const next = await this.request<View>('command', data)
      return this.accept(next)
    })
    this.queue = pending.then(() => {}, () => {})
    return pending
  }

  async sync() {
    if (this.closed) throw new CampaignError('SESSION_CLOSED', 401)
    return this.accept(await this.request<View>('sync', {}))
  }

  /** One subscription per client. Long polling renews presence during quiet scenes. */
  watch(onState: (state: Snapshot) => void, onError: (error: unknown) => void = console.warn) {
    if (this.closed) throw new CampaignError('SESSION_CLOSED', 401)
    this.watcher?.abort()
    const controller = new AbortController()
    this.watcher = controller
    this.listener = onState
    const stop = () => {
      controller.abort()
      if (this.watcher === controller) this.listener = undefined
    }
    const poll = async () => {
      let delay = 250
      while (!controller.signal.aborted) {
        try {
          const next = await this.request<View>('sync', { after: this.state.revision }, controller.signal)
          if (!controller.signal.aborted) this.accept(next)
          delay = 250
        } catch (error) {
          if (controller.signal.aborted) break
          onError(error)
          if (error instanceof CampaignError && error.status < 500) {
            stop()
            break
          }
          await new Promise(resolve => setTimeout(resolve, delay))
          delay = Math.min(delay * 2, 4000)
        }
      }
    }
    onState(this.state)
    void poll()
    return stop
  }

  /** Release the seat immediately. Keep credentials for a later resume. */
  async disconnect() {
    if (this.closed) return
    this.closed = true
    this.watcher?.abort()
    this.listener = undefined
    await this.queue
    await this.request('disconnect', {})
  }
}
export { currentJob, motion, villageFrame, type VillageJob } from './village.ts'
