# Village integration

The root game enters the campaign after the fifth village job. [game.js](../../src/game.js) keeps the five tutorial jobs and their local progress separate. When a campaign login succeeds, it closes the tutorial WebSocket, clears old peers and starts one campaign watch. A new campaign has a hatchback, a van and an empty journal. When starting from a parked tutorial car, the driver steps out beside the family hatchback in the same garage spot. Other starts use the family yard. Tutorial rooms and their village fleet remain available during the introduction.

[Auto play](../../src/phase4/autoplay.js) reads the active job and sends the ordinary movement, camera, interaction and dialog inputs. [Navigation](../../src/phase4/navigation.js) checks the walker's collision query and steers along road waypoints. The preview flag controls persistence independently of Auto play. Switching to manual play releases held inputs and discards the pending route. Switching back plans from the current pose and quest, including the assigned vehicle for speaker delivery. A new objective, district or restore epoch also invalidates the route. Only the solo simulation clock changes speed. The service and its commands are the same as for manual play.

The [route book](../../src/phase4/radio.js) exposes the current stop, vehicle requirement and interaction radius through `autoGoal()`. Changes to its `version` invalidate pending inputs. `operate(dt)` works through the existing tuner, decision and photo dialogs. The [road planner](../../src/phase4/roads.js) projects the current vehicle and requested beacon onto district roads, then passes the connecting segments to the steering controller. The server still validates the stop, route vehicle, frequency and saved choices.

[Campaign networking](../../src/phase4/campaign.js) handles login, snapshots, queued input, session replacement and reconnects. [The panel](../../src/phase4/panel.js) manages the roster, saved identities, invitations, journal and decisions. [Districts](../../src/phase4/districts.js) owns terrain, static collisions and lazy loading. [Vehicles](../../src/phase4/vehicles.js) owns the van model, cargo and remote interpolation.

## Connect from the prototype

Run the build and start the service with the exact browser origin as described in [README.md](README.md). The prototype's `server.mjs` serves an allowlist. The campaign server supplies the four browser modules directly. The root server also serves district JS, GLBs and map textures. The following example illustrates the adapter in isolation. The game already owns a connection.

```js
const base = 'http://127.0.0.1:8787'
const { CampaignClient, villageFrame, motion, gateways, places } =
  await import(base + '/adapter/client.js')

const game = await CampaignClient.create(base, 'private', 'Bora')
const id = game.credentials.cousinId
let epoch = game.state.epoch
let seen = game.state.quest.journal.length
const stop = game.watch(state => {
  const frame = villageFrame(state, id)
  // Replace console output with HUD, map and actor bindings.
  console.log(frame.district, frame.online, frame.job, frame.players, frame.vehicles)
  if (epoch !== state.epoch) {
    epoch = state.epoch
    seen = state.quest.journal.length
  }
  for (const line of state.quest.journal.slice(seen)) {
    console.log(line.speaker, line.sq, line.en)
  }
  seen = state.quest.journal.length
}, error => console.warn(error.code ?? error.message))
```

Keep `game.credentials` in private player storage. For another device use `CampaignClient.join(base, invite, name)`. After a reload use `CampaignClient.resume(base, credentials)`. The invite is the host's `game.invite` object. It is separate from the village's 24-hex-character URL hash. Avoid running both networking loops on the same actors. The existing `/village` socket only knows the short tutorial and its transient rooms.

## Bind the existing controls

| Prototype surface | Campaign binding |
| --- | --- |
| `hud()`, gold marker and radar | Read `frame.job`, a tuple in the same order as `src/layout.js` jobs. Null means complete. Travel and vehicle pickup hints have empty dialogue fields. |
| `advance(n)` and subtitle overlay | Append new `state.quest.journal` entries in order. Render the speaker, English `en` caption and Albanian `sq` line as text in that order. Use `quest.active.title` as the English heading above `frame.job[0]`. Reset the journal cursor on epoch changes. |
| `network(dt)`, actor interpolation | Use `frame.players` for online actors in the local district. IDs are stable UUID strings. Use roster order for tint selection. Keep `peers` keyed by ID and prune missing entries. |
| `board(i)`, `exit()`, F | Choose a free seat and send `{type:'enter',vehicle:'hatchback',seat:0}` or `{type:'exit'}`. Apply confirmed seat changes only. Seat -1 means on foot. After exit place the avatar beside the vehicle with the existing collision probe and publish a walk sample. |
| `setCar()` and driver prediction | Use `frame.car` for the hatchback or hide it when null. Bind both models by `frame.vehicles[].id`. The van uses the same wheel meshes as the hatchback. Interpolate remote poses. Only the driver sends car motion. |
| `interact()`, E | Flush the latest pose first. At a marker send `{type:'interact',step:objective.id}` for the current `state.quest.active.objective`. Include `choice:'voices'` or `choice:'village'` for the mix. At a gate use `{type:'travel',to:'Prishtina'}` with the selected destination. |
| Menu | Show save, restore and remove only for `state.hostId === id`. Read the refreshed invite after removing someone. Start a new room for replay. Disable local-only vehicle resets while connected. |
| Leave | Call `stop()` to unsubscribe and `await game.disconnect()` to release the seat. A dropped connection can resume from the same credentials. |

The adapter starts a long poll immediately on `watch` and calls the listener with the current state. It also delivers successful local changes. Keep one subscription, treat snapshots as read-only and keep callbacks synchronous. Ignore old animation targets after reload, travel or a changed epoch. A temporary loss of connectivity retries the watch. A replaced session stops with `SESSION_CLOSED`.

## Movement and travel

Sample controller state at about 10–20 Hz. Keep one movement request in flight, discard intermediate samples and send the latest on the next tick. Pause the sampling loop during seat or district changes. The optional speed and air fields are animation hints. Preserve the prototype's car Y rotation and avatar root Y rotation, in radians.

```js
let pending
async function sample(pose) {
  if (pending) return
  const command = motion(game.state, id, pose)
  if (!command) return // passenger or an obsolete district
  pending = game.send(command)
  try { await pending } finally { pending = undefined }
}
// Example at the family yard
await sample({ district: 'Gumnshita', x: 0, z: 0, yaw: 0, speed: 0, air: 0 })
await game.send({ type: 'interact', step: 'call' })
```

Travel changes the local district in the snapshot. Load that district, set elevation from its terrain and rebind its actors. Coordinates are local metres on X/Z, with Y up. The service uses the following anchors.

| District | Gateway | Reference |
| --- | --- | --- |
| Gumnshita | `places.junction` | Ridge on `road(-117)`. The hatchback uses `carSpawn`. Fadil's marker stands just in front of his shop counter. |
| Prishtina | `places.terminal` | South entry. Besa's marker uses `entries.kurrizi`. |
| Gjlian | `places.station` | The entry from Gumnshita. The pepper stall is in the old market. |

Use `places[gateways[district]]` for a gate. On foot the minibus leaves parked vehicles behind. A driver transports all seated cousins. If the speaker job needs a vehicle, `villageFrame` points to a suitable car or its district first. The speaker must arrive in the car that collected it.

The oven, spring, schoolyard, studio and hall are interaction markers. The renderer loads each city once and reuses it on return. Run `node test/prototype.ts` from the service after layout changes to check spawn, job shape, gateways and static marker clearance.

## End-to-end test

Build the adapter, run the root village server on 4178 and leave 8787 free. With Chrome and Playwright available, run `node tests/campaign.cjs` from the project root. The test launches its own campaign service with temporary SQLite storage, restarts it during play, and cleans up. It uses two isolated rendered profiles and two additional adapter identities. As in the tutorial smoke tests, it moves the local controller between waypoints to reduce travel time. It exercises the actual keys, dialogs, renderer and service, including driving and passenger replication. It never writes quest progress directly.
