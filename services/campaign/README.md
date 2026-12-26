# ShipAuto · Campaign and co-op

Local TypeScript service for one player or a private household of up to four, including the host. One Node process owns the SQLite database. Both modes use the same commands and story. A solo run works locally with no internet connection.

[Village integration](VILLAGE.md) · [HTTP contract](PROTOCOL.md) · [Mission script](src/campaign.ts) · [Client API](src/client.ts)

## Run locally

From `services/campaign/`, use Node 24.12 or newer. The server and TypeScript tests use built-in Node modules. Building the browser adapter and checking types require the two development dependencies.

```sh
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run build
node --test test/*.test.ts
node test/prototype.ts
CAMPAIGN_ORIGINS=http://127.0.0.1:4178,http://localhost:4178 node src/main.ts
```

In a second terminal run `node server.mjs` from the ShipAuto root and open [the integrated game](http://127.0.0.1:4178/). Use the root game for Phase 4. The archived Gumnshita release on port 4186 only includes the tutorial.

The build writes ES modules and declarations to `dist/`. Keep this service in the project tree. The server uses the shared character catalog from `src/characters/`. The prototype check reads the village and both city layouts. A build is required for the browser adapter.

- `GET http://127.0.0.1:8787/health` returns `{"ok":true,"protocol":1}`.
- `CAMPAIGN_HOST` defaults to loopback. `PORT` defaults to 8787. For a private LAN test, explicitly bind a local interface and use its address on the other devices. Plain HTTP carries bearer credentials. Keep it on a trusted network.
- `CAMPAIGN_ORIGINS` accepts comma-separated exact browser origins, including the scheme and port, without trailing slashes. By default only requests without an Origin header are accepted.
- `CAMPAIGN_DB` defaults to `~/.shipauto/campaign.sqlite`. Keep the directory private and outside any static server. Use one service process per database. Stop the process before copying the database and any SQLite sidecar files.

## Play

Complete the five village jobs. Park in the garage and press **E**, then wait for the final line or press **E** again. Enter your name and choose **Play solo** or **Host private session**. In a private room, choose **Esc → Session & saves → Copy invite link**. A guest opens that link and enters a different name. Local links work in different tabs or profiles on this computer. The integrated browser client connects to loopback on port 8787.

**F** enters or exits the nearest vehicle. A passenger can press **E** to take a vacant driver's seat. Stop at a gold marker and press **E** to interact. At a gateway, use **E** to choose a district. The minibus carries pedestrians and leaves vehicles behind. For the speaker delivery, bring the same loaded vehicle back to school.

Open **Esc → Session & saves** to read the bilingual journal or leave. The host can also create or restore a checkpoint and remove guests. On a fresh visit, open **Esc → Campaign & saves → Continue** to resume a saved identity. Each browser profile stores its own logins, available to anyone using that profile. Keep the same origin and avoid clearing site data.

## Take over and resume

Press **P** or **Auto play** to continue from your current position in the same game. Press **P** again or **Take over** to play manually, including while paused. Walking and steering keys also take control. Manual play runs at normal speed. When you switch back, Auto play uses the latest objective, district, vehicle and cargo, and remembers your chosen solo speed (0.5×, 1×, 2×, 4×, 8× or 16×). Shared sessions stay at 1×. A passenger waits for the driver. In a shared tutorial, choose the campaign session yourself after parking.

The main game keeps its ordinary saves. If you let Auto play start a solo campaign, it uses the last cousin name or Arta. The [temporary preview](http://127.0.0.1:4178/?watch=1&rate=2) starts at the beginning and supports the same handoffs. Exiting or reloading the preview ends that run. Keep both local servers running.

English appears first in dialogue and the journal, with Albanian alongside it. Use **Pause** to read a caption or take over and open **M → Journal** to review both parts of the story.

Auto play follows the tutorial, the five Family Tape missions, all 12 Radio Ura chapters and all 18 free-roam routes, including optional jobs. To pick a job yourself, take over, open **M → Free roam**, track a route and press **P**. The pinned job goes first. Finished jobs are skipped unless you choose **Replay**. Race times use the service clock even when playback is accelerated.

The driver follows the road to each gate. Walkers use the minibus there. All district crossings use the gate menu. No direct shuttles or route resets are needed. The player uses the on-screen tuner, captures photos from the game view and picks Village sounds, Farmers, Approved recordings and School studio when those decisions are still open. Take over on a decision screen to choose differently. Resume with **P** on the same screen or after you finish the interaction.

With both servers running, Chrome installed and Playwright available, run `node tests/handoff.cjs` and `node tests/playthrough.cjs` from the project root. The handoff test uses its own in-memory service. Use `EARLY_ROUTE=1 node tests/handoff.cjs` to test taking over a tuner during a pinned route before the first family mission. It checks that switching on foot, in the car and during a choice keeps the same page, campaign and objectives. Set `HIGH=1` for full graphics and `RATE=4` for a different playback speed. Set `DROP_MOTION=1` to delay and drop a driving update on the approach to Gjlian. The full preview audit checks movement distances, vehicle impacts, all 109 Radio Ura and free-roam stops, district changes, 56 bilingual lines, handoffs, the journal, photo counts, a post-finale replay and save isolation. Use a disposable `CAMPAIGN_DB` for `node tests/ride.cjs`, which creates a private room and drives with two browser clients.

## First adapter session

With the service running, try this in a Node REPL started in this directory. In a browser use the module URL in [VILLAGE.md](VILLAGE.md).

```js
const { CampaignClient: Client } = await import('./src/client.ts')
const base = 'http://127.0.0.1:8787'
const host = await Client.create(base, 'private', 'Bora')
const cousin = await Client.join(base, host.invite, 'Arbër')
const stop = cousin.watch(s => console.log(s.quest.active?.objective.prompt))
await host.send({ type: 'interact', step: 'call' })
await host.send({ type: 'save' })
const identity = cousin.credentials
stop()
await cousin.disconnect()
const back = await Client.resume(base, identity)
console.log(back.state.quest.journal.at(-1))
await back.disconnect()
await host.disconnect()
```

Use `Client.create(base, 'solo', 'Bora')` for a solo save. Persist **each player's own** `credentials` privately on that device before leaving. The host needs theirs to reopen a save. Only share `host.invite` with the intended cousins. A lost resume token cannot be recovered from a display name. The host can remove a stranded guest slot and send a fresh invite.

## A postcard with no picture

Drita wants to hear home. A family recording turns up on the back of an old cassette. All five missions work solo, and a cousin can pick up another's task at any point.

| Mission | What the cousins do |
| --- | --- |
| Kartolinë pa fotografi | Answer Drita in Gumnshita. Cousin Fadil, the arms shop owner, has stashed his recorder either by the saç or in a milk churn. Record the first sound. |
| Ana B te Kurrizi | Follow Luan's tip, visit Besa in Prishtina and copy the unexpected interview on side B. |
| Mikrofoni në udhëtim | Find the pepper seller in Gjlian and record the answer he owes Drita. |
| Katër ulëse e një altoparlant | Collect a borrowed speaker and drive it to the schoolyard. Custody follows the vehicle through driver changes. |
| Mos e mbyll telefonin | Choose Drita's voice or the sound of the village to open the show. Call home and hear the result. |

[Radio Ura and free roam](../../RADIO-URA.md) continue this campaign with 12 chapters, 36 scenes and 18 replayable routes. The original quest state stays intact for existing saves. The additional room state lives in `Snapshot.radio`.

The original 15 shared objectives have Albanian dialogue (`sq`) and English subtitles (`en`). The journal records who completed each one. Fadil's hiding place is chosen once per room. The opening sound and the final phone call reflect the recorded branch and the players' mix. Recording and playback are story actions represented by text and state. The service captures no microphone audio.

## Persistence and scope

Every successful change commits before acknowledgement. Reopen with `resume` for the latest state. The host also has one explicit rollback slot per room. A new `save` overwrites that slot. A `restore` reloads progress, positions, cargo and choices, stops vehicles and puts everyone on foot. Guests who joined after the save spawn in the family yard. Current membership, login rights and the latest invite remain in force.

Cousins can continue when the host goes offline. An idle player loses their seat after 30 seconds but keeps their place on the roster. An explicit disconnect releases the seat immediately. The first member always owns the save.

The service validates room access, seat and cargo ownership, map bounds, travel gates, interaction distances, story order and save privileges. Movement inside a district comes from the trusted game controller. The renderer owns collisions, acceleration and terrain. The service targets a small private group and has no public matchmaking or anti-cheat simulation.
