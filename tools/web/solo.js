// Web edition. Use the campaign's actual world reducer, with one local player.
import {apply, newWorld, quest, spawn, unseat, upgradeFleet} from './world.js'
import {CampaignError} from './protocol.js'
import {emptyRadio} from './radio.js'
import {current, loadProfiles} from '../../src/characters/profiles.js'
export * from './protocol.js'
export * as series from './series.js'
export * as radio from './radio.js'
export {districts, gateways, places} from './campaign.js'
export {currentJob, motion, villageFrame} from './village.js'

const key = id => 'shipauto.web.world.v1.' + id
export class CampaignClient {
  constructor(data) {
    upgradeFleet(data.world)
    this.data = data
    this.credentials = data.credentials
    this.state = this.snapshot()
    this.invite = null
  }
  static async create(base, mode, name, {garage, temporary=false}={}) {
    if (mode !== 'solo') throw new CampaignError('BAD_MODE')
    if (!/^[\p{L}\p{M}\p{N} .'-]{1,24}$/u.test(name) || !name.trim()) throw new CampaignError('BAD_NAME')
    const credentials = {roomId:crypto.randomUUID(), cousinId:crypto.randomUUID()}
    const world = newWorld(Math.random() < .5 ? 'oven' : 'spring')
    const pose = {...spawn(), ...garage}
    world.poses[credentials.cousinId] = pose
    if (garage) world.vehicles[0].pose = {...pose}
    const client = new CampaignClient({credentials, temporary, world, epoch:0, revision:0,
      member:{id:credentials.cousinId, name:name.trim(), look:current(loadProfiles()), revision:0, online:true}})
    client.persist()
    return client
  }
  static async resume(base, credentials) {
    const data = JSON.parse(localStorage.getItem(key(credentials.roomId)))
    if (data?.credentials.cousinId !== credentials.cousinId) throw new CampaignError('NO_SAVE')
    return new CampaignClient(data)
  }
  snapshot() {
    const {world,member,credentials,epoch,revision,checkpoint} = this.data
    return structuredClone({roomId:credentials.roomId,hostId:member.id,mode:'solo',epoch,revision,
      savedAt:checkpoint?.at ?? null,cousins:[{...member,pose:world.poses[member.id]}],
      vehicles:world.vehicles,series:world.series,quest:quest(world),radio:world.radio ?? emptyRadio()})
  }
  persist() {
    if (!this.data.temporary) localStorage.setItem(key(this.credentials.roomId), JSON.stringify(this.data))
  }
  watch(listener) {
    this.listener = listener
    listener(this.state)
    return () => {this.listener = null}
  }
  async send(cmd) {
    const prev = this.data
    if (!prev.temporary && JSON.parse(localStorage.getItem(key(prev.credentials.roomId)))?.revision !== prev.revision)
      throw new CampaignError('STALE_WORLD',409)
    const next = structuredClone(prev)
    if (cmd.type === 'wear') {
      next.member.look = structuredClone(cmd.look)
      next.member.revision++
    } else if (cmd.type === 'save') {
      next.checkpoint = {at:new Date().toISOString(), world:structuredClone(next.world)}
    } else if (cmd.type === 'restore') {
      if (!next.checkpoint) throw new CampaignError('NO_SAVE')
      next.world = structuredClone(next.checkpoint.world)
      upgradeFleet(next.world)
      unseat(next.world,next.member.id)
      for (const car of next.world.vehicles) car.pose.speed = 0
      Object.assign(next.world.poses[next.member.id],{speed:0,air:0})
      next.epoch++
    } else apply(next.world,next.member,structuredClone(cmd))
    next.revision++
    this.data = next
    try { this.persist() } catch (e) { this.data = prev; throw e }
    this.state = this.snapshot()
    this.listener?.(this.state)
    return this.state
  }
  async sync() { return this.state }
  async disconnect() { this.listener = null }
}
