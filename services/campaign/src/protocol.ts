import type { Look } from '../../../src/characters/catalog.js'
export type { Look }
import type { District, Ending, Line, Objective, Pose } from './campaign.ts'

export type Mode = 'solo' | 'private'
export type Seat = 0 | 1 | 2 | 3
import type { Special, Series } from './series.ts'
export type VehicleId = Special | 'hatchback' | 'van'
export interface Cousin {
  id: string
  name: string
  pose: Pose
  online: boolean
  look: Look
  revision: number
}
export interface Vehicle {
  id: VehicleId
  pose: Pose
  seats: [string | null, string | null, string | null, string | null]
  pad?: Pose
  cargo: 'speaker' | null
}
export interface JournalEntry extends Line {
  step: string
  by: string
}
export interface Quest {
  completed: string[]
  active: { id: string; title: string; titleSq: string; objective: Objective } | null
  journal: JournalEntry[]
  ending?: Ending
}
import type {Radio,RadioCommand} from './radio.ts'
export interface Snapshot {
  series?: Series
  radio?: Radio
  roomId: string
  mode: Mode
  hostId: string
  revision: number
  epoch: number
  savedAt: string | null
  cousins: Cousin[]
  vehicles: Vehicle[]
  quest: Quest
}

export type Command =
  | RadioCommand
  | { type: 'grid'; course: string; pro?: boolean }
  | { type: 'withdraw' }
  | { type: 'wear'; look: Look }
  | { type: 'walk'; pose: Pose }
  | { type: 'enter'; vehicle: VehicleId; seat: Seat }
  | { type: 'exit' }
  | { type: 'drive'; vehicle: VehicleId; pose: Pose }
  | { type: 'travel'; to: District }
  | { type: 'interact'; step: string; choice?: Ending }
  | { type: 'save' }
  | { type: 'restore' }
  | { type: 'remove'; cousinId: string }

export interface Credentials { roomId: string; cousinId: string; token: string }
export interface Invite { roomId: string; code: string }
export interface Connection {
  credentials: Credentials
  session: string
  invite: Invite | null
  state: Snapshot
}

export class CampaignError extends Error {
  readonly code: string
  readonly status: number
  constructor(code: string, status = 400) {
    super(code)
    this.name = 'CampaignError'
    this.code = code
    this.status = status
  }
}
