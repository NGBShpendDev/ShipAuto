import { initial, validLook } from '../../../src/characters/catalog.js'
import { createHash, randomBytes, randomInt, randomUUID } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import type { Command, Connection, Look, Mode, Snapshot } from './protocol.ts'
import {emptyRadio} from './radio.ts'
import { apply, newWorld, quest, requireThat, spawn, unseat } from './world.ts'
import type { World } from './world.ts'

interface Member {
  id: string
  name: string
  look?: Look
  lookRevision?: number
  tokenHash: string
  sessionHash: string | null
  sequence: number
  until: number
}
interface Room {
  version: 1
  temporary?: boolean
  id: string
  mode: Mode
  code: string | null
  members: Member[] // the first member is always the host
  world: World
  revision: number
  epoch: number
  checkpoint?: { at: string; world: World }
}
export interface Access { roomId: string; cousinId: string; secret: string }

const secret = () => randomBytes(32).toString('base64url')
const inviteCode = () => randomBytes(12).toString('base64url')
const hash = (value: string) => createHash('sha256').update(value).digest('hex')
const leaseMs = 30_000

function member(name: unknown, token: string): Member {
  requireThat(typeof name === 'string' && /^[\p{L}\p{M}\p{N} .'-]{1,24}$/u.test(name) && name.trim(),
    'BAD_NAME', 400)
  return { id: randomUUID(), name: name.trim(), tokenHash: hash(token), sessionHash: null, sequence: 0, until: 0 }
}

function view(room: Room, cousinId: string) {
  const hostId = room.members[0]!.id
  const state: Snapshot = {
    roomId: room.id, hostId, mode: room.mode, epoch: room.epoch,
    revision: room.revision, savedAt: room.checkpoint?.at ?? null,
    cousins: room.members.map(({ id, name, until, look, lookRevision }) =>
      ({ id, name, look: look ?? initial(), revision: lookRevision ?? 0, pose: room.world.poses[id]!, online: until > 0 })),
    vehicles: room.world.vehicles, quest: quest(room.world), radio: {support:[],...(room.world.radio??emptyRadio())},
  }
  const invite = cousinId === hostId && room.code ? { roomId: room.id, code: room.code } : null
  return { state, invite }
}

// One synchronous writer. Every operation reads a fresh copy and publishes only
// after SQLite commits, so failed validations or writes cannot leak partial edits.
export class Store {
  private db: DatabaseSync
  private changed: (id: string) => void
  private now: () => number

  constructor(file: string, changed: (id: string) => void, now = Date.now) {
    this.changed = changed
    this.now = now
    this.db = new DatabaseSync(file)
    this.db.exec(`
      PRAGMA journal_mode=WAL;
      PRAGMA synchronous=FULL;
      CREATE TABLE IF NOT EXISTS rooms (id TEXT PRIMARY KEY, data TEXT NOT NULL, deadline INTEGER);
      CREATE INDEX IF NOT EXISTS leases ON rooms(deadline);
    `)
  }

  close() { this.db.close() }

  private write(room: Room, publish = true) {
    if (publish) room.revision++
    const times = room.members.map(m => m.until).filter(Boolean)
    if (room.temporary && !times.length) {
      this.db.prepare('DELETE FROM rooms WHERE id = ?').run(room.id)
      this.changed(room.id)
      return
    }
    this.db.prepare('INSERT OR REPLACE INTO rooms VALUES (?, ?, ?)')
      .run(room.id, JSON.stringify(room), times.length ? Math.min(...times) : null)
    if (publish) this.changed(room.id)
  }

  private read(id: string): Room {
    const row = this.db.prepare('SELECT data FROM rooms WHERE id = ?').get(id)
    requireThat(row, 'ACCESS_DENIED', 403)
    const room: Room = JSON.parse(String(row.data))
    requireThat(room.version === 1, 'SAVE_VERSION', 500)
    let expired = false
    for (const m of room.members) {
      if (m.until && m.until <= this.now()) {
        m.until = 0
        unseat(room.world, m.id)
        expired = true
      }
    }
    if (expired) {
      this.write(room)
      // An expired preview cannot be revived by an in-flight poll or resume.
      if (room.temporary) room.members = []
    }
    return room
  }

  expire() {
    for (const row of this.db.prepare('SELECT id FROM rooms WHERE deadline <= ?').all(this.now())) {
      this.read(String(row.id))
    }
  }

  private connect(room: Room, m: Member, token: string): Connection {
    const session = secret()
    m.sessionHash = hash(session)
    m.sequence = 0
    m.until = this.now() + leaseMs
    room.world.poses[m.id] ??= spawn()
    this.write(room)
    return { ...view(room, m.id), session, credentials: { roomId: room.id, cousinId: m.id, token } }
  }

  create(mode: unknown, name: unknown, garage?: unknown, temporary = false) {
    requireThat(mode === 'solo' || mode === 'private', 'BAD_MODE', 400)
    const token = secret()
    const host = member(name, token)
    requireThat(!temporary || mode === 'solo', 'BAD_MODE', 400)
    const world = newWorld(randomInt(2) ? 'oven' : 'spring')
    if (garage !== undefined) {
      const { x, z, yaw } = (garage ?? {}) as Record<string, number>
      requireThat(typeof x === 'number' && typeof z === 'number' && typeof yaw === 'number' &&
        Math.hypot(x + 13.28, z) < 1.85 && Math.abs(yaw) <= Math.PI, 'BAD_GARAGE', 400)
      // Disembark at the actual parking spot, using the same logic as a normal exit.
      world.poses[host.id] = world.vehicles[0]!.pose = { ...spawn(), x, z, yaw }
    }
    return this.connect({
      version: 1, id: randomUUID(), mode, code: mode === 'private' ? inviteCode() : null,
      members: [host], world, temporary, revision: 0, epoch: 0,
    }, host, token)
  }

  join(roomId: string, code: unknown, name: unknown) {
    const room = this.read(roomId)
    requireThat(room.mode === 'private' && room.code === code, 'ACCESS_DENIED', 403)
    requireThat(room.members.length < 4, 'FULL')
    const token = secret()
    const m = member(name, token)
    requireThat(!room.members.some(p => p.name.toLowerCase() === m.name.toLowerCase()), 'NAME_TAKEN')
    room.members.push(m)
    return this.connect(room, m, token)
  }

  resume({ roomId, cousinId, secret }: Access) {
    const room = this.read(roomId)
    const m = room.members.find(p => p.id === cousinId)
    requireThat(m && hash(secret) === m.tokenHash, 'ACCESS_DENIED', 403)
    return this.connect(room, m, secret)
  }

  private authorize(access: Access) {
    const room = this.read(access.roomId)
    const m = room.members.find(p => p.id === access.cousinId)
    requireThat(m && hash(access.secret) === m.sessionHash, 'SESSION_CLOSED', 401)
    return { room, m }
  }

  sync(access: Access, heartbeat = true) {
    const { room, m } = this.authorize(access)
    if (heartbeat && m.until < this.now() + leaseMs - 5000) {
      const back = !m.until
      m.until = this.now() + leaseMs
      this.write(room, back)
    }
    return view(room, m.id)
  }

  disconnect(access: Access) {
    const { room, m } = this.authorize(access)
    m.until = 0
    m.sessionHash = null
    unseat(room.world, m.id)
    this.write(room)
  }

  command(access: Access, epoch: unknown, sequence: number, cmd: Command) {
    const { room, m } = this.authorize(access)
    requireThat(epoch === room.epoch, 'STALE_WORLD')
    requireThat(Number.isSafeInteger(sequence) && sequence > m.sequence, 'OLD_COMMAND')
    requireThat(cmd && typeof cmd === 'object', 'BAD_COMMAND', 400)
    m.sequence = sequence
    m.until = this.now() + leaseMs
    if (cmd.type === 'wear') {
      // Appearance belongs to this member across travel and story restores.
      requireThat(validLook(cmd.look), 'BAD_LOOK', 400)
      m.look = cmd.look
      m.lookRevision = (m.lookRevision ?? 0) + 1
    } else if (cmd.type === 'save' || cmd.type === 'restore' || cmd.type === 'remove') {
      requireThat(m === room.members[0], 'HOST_ONLY', 403)
      if (cmd.type === 'save') {
        room.checkpoint = { at: new Date(this.now()).toISOString(), world: structuredClone(room.world) }
      } else if (cmd.type === 'restore') {
        requireThat(room.checkpoint, 'NO_SAVE')
        const world = structuredClone(room.checkpoint.world)
        // Identity and access stay live. Rebuild positions only for current members.
        world.poses = Object.fromEntries(room.members.map(p => [p.id, world.poses[p.id] ?? spawn()]))
        for (const car of world.vehicles) {
          car.seats.fill(null)
          if (car.pose.speed) car.pose.speed = 0
        }
        for (const pose of Object.values(world.poses)) {
          if (pose.speed) pose.speed = 0
          if (pose.air) pose.air = 0
        }
        room.world = world
        room.epoch++
      } else {
        const target = room.members.find(p => p.id === cmd.cousinId)
        requireThat(target && target !== m, 'BAD_MEMBER', 400)
        room.members.splice(room.members.indexOf(target), 1)
        unseat(room.world, target.id)
        delete room.world.poses[target.id]
        room.code = inviteCode()
      }
    } else {
      apply(room.world, m, cmd, this.now())
    }
    this.write(room)
    return view(room, m.id)
  }
}
