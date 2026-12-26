# Campaign HTTP v1

The canonical TypeScript shapes live in [protocol.ts](src/protocol.ts) and [campaign.ts](src/campaign.ts). All game calls are JSON POSTs under `/v1/` with `Content-Type: application/json`, up to 8192 bytes. Use the adapter for ordinary clients.

| Path | Body fields | Authorization bearer | Response |
| --- | --- | --- | --- |
| create | `mode` (solo or private), `name`, optional `garage` and `temporary` | none | Connection |
| join | `roomId`, `code`, `name` | none | Connection |
| resume | `roomId`, `cousinId` | credentials.token | Connection |
| sync | `roomId`, `cousinId`, optional `after` | session | View |
| command | `roomId`, `cousinId`, `epoch`, `sequence`, `command` | session | View |
| disconnect | `roomId`, `cousinId` | session | `{}` |

- The optional fourth argument to `CampaignClient.create` accepts `{ garage, temporary }`. A garage handoff carries `{ x, z, yaw }` from the parked tutorial car. The server accepts a position within 1.85 metres of the garage marker and a heading in [−π, π]. The host starts on foot there. A solo session created with `temporary: true` is discarded on disconnect or lease expiry. Playback uses this option and discards its credentials.
- **Connection** contains `credentials: { roomId, cousinId, token }`, a replaceable `session` bearer and both View fields. Resume replaces the last session for that identity. Explicit disconnect invalidates that session. The private resume token stays valid until removal.
- **View** contains the shared `state: Snapshot` and `invite`. Only a private host sees `{ roomId, code }`. All other views have a null invite. No roster endpoint or public list exists. Names must be unique within the room, 1–24 letters, combining marks, digits, spaces, periods, apostrophes or hyphens.
- **Snapshot** contains `roomId, mode, hostId, revision, epoch, savedAt, cousins, vehicles, quest`. `revision` increases for visible changes. Supplying the current revision as `after` waits for a change or eight seconds. Reissue immediately while playing. Sync refreshes presence, even after the 30-second idle lease has expired. Expiry releases seats and leaves the session usable.
- **Commands** carry the observed world epoch and a strictly increasing positive safe integer sequence per connection. Start at 1. The server commits a whole room synchronously, then wakes waiting clients. Concurrent claims are decided in commit order. Restore advances the epoch while keeping revision monotonic. Commands from before restore fail with `STALE_WORLD`.
- The simple health route and built adapter modules are GETs outside v1. Only `/adapter/{client,protocol,campaign,village}.js` are served. Rebuild after editing the adapter.

## Commands

| type | Additional fields | Rule |
| --- | --- | --- |
| wear | look | The shared character catalog validates the outfit. Each member keeps their appearance through restores. |
| walk | pose | On foot in the same district. |
| enter | vehicle, seat | Within 5 m. Seat 0 drives, seats 1–3 ride. Switch seats in the same vehicle by claiming a free one. |
| exit | none | Unseat at the car position. A vacant driver's seat stays vacant. |
| drive | vehicle, pose | Current driver only. Updates all occupied seats. |
| travel | to | Within 8 m of the local gateway. Drivers take all passengers. Pedestrians take the minibus. Arriving vehicles face into the district and stagger if another car occupies the entrance. |
| interact | step, optional choice | Step is the active objective ID. Talk, record and mix on foot within 5 m. Load and unload from the driver's seat within 8 m. Mix requires `voices` or `village`. |
| save, restore | none | Host only. One checkpoint per room. |
| remove | cousinId | Host only. Evicts a guest, releases their seat, revokes access and rotates the invite. |

Vehicle IDs are `hatchback` and `van`. A pose has `district, x, z, yaw` and optional animation hints `speed, air`. Use finite metres, radians, metres/second and metres above ground. District IDs are exactly `Gumnshita`, `Prishtina`, `Gjlian`. The exported `places` and `gateways` tables supply all marker positions.

## Errors and retries

HTTP failures carry `{ "error": "CODE" }`. The adapter throws `CampaignError` with `code` and `status`. A rejected game command does not commit its changes.

| Status | Examples | Client response |
| --- | --- | --- |
| 400, 413, 415 | BAD_POSE, BAD_SEAT, CHOOSE_MIX, BODY_TOO_LARGE, EXPECTED_JSON | Correct the input. |
| 401 | SESSION_CLOSED | Stop the old connection. A different tab may own the session. |
| 403 | ACCESS_DENIED, ORIGIN_DENIED, HOST_ONLY, DRIVER_ONLY | Check the invite, origin, identity or role. |
| 409 | FULL, NAME_TAKEN, TOO_FAR, SEAT_TAKEN, WRONG_STEP, WRONG_VEHICLE, OLD_COMMAND, STALE_WORLD, NO_SAVE | Read the current state and update prompts before another action. |
| 500 | INTERNAL, SAVE_VERSION | Preserve the database and check the service logs and schema version. |

A lost HTTP response can follow a successful commit. Read `sync()` before deciding whether to retry an action. The adapter automatically retries interrupted watches with bounded backoff and never automatically resends commands. A resumed connection invalidates older writes. Do not loop on resume across tabs.
