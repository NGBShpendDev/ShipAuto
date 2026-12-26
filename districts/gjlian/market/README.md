# Gjlian · Market and campaign

The local ShipAuto campaign loads this market in Gjlian. Run `node server.mjs` from the project root and continue to the pepper stall in **The travelling microphone**. On foot, press **V** for eye level and hold the right mouse button to focus. Scroll while holding it to adjust the close-up between 10° and 38°. The next press starts at 24°. Press **E** at the recording prompt for Rrahman’s reply. Press **V** again to return to third person. The original district remains available separately. Deployment is unchanged.

[In-game contact and portrait walkthrough](../../../previews/Gjlian-Counter.mp4) · [Grip](../../../previews/Gjlian-Grip.jpg) · [Shopper](../../../previews/Gjlian-Inspection.jpg) · [Rrahman](../../../previews/Gjlian-Reply.jpg)

[Previous close-up campaign walkthrough](../../../previews/Gjlian-Portraits.mp4) · [Shopper](../../../previews/Gjlian-Shopper.jpg) · [Vendor](../../../previews/Gjlian-Vendor.jpg) · [Handoff](../../../previews/Gjlian-Exchange.jpg)

[Earlier full-game walkthrough](../../../previews/Gjlian-Gameplay.mp4) · [Handoff](../../../previews/Gjlian-Handoff.jpg) · [Campaign reply](../../../previews/Gjlian-Rrahman.jpg)

The silent recording uses a fresh solo campaign on a temporary SQLite database. Service commands advance to Gjlian and place the player in the approach aisle. After the root game loads, keyboard and mouse input control the entire walk. The capture steps the game frame clock at 30 Hz and includes the HUD. It does not measure real-time frame rate.

## Pedestrian detail

[Portraits](../portraits.js) adds geometry to the dressed, skinned meshes before the expression targets are built. Shared edge midpoints carry interpolated weights, UVs and eyelid deltas. The fitted meshes include asymmetric cheeks, lower lids, folds by the nose and changes in depth around the lips. Each actor receives the shape pass. The 13 at the stalls have extra topology, with the most detail on the three people at the pepper counter.

[Grooming](../groom.js) traces the vendor’s and shopper’s short hairs to the forehead and temple triangles. A shared distance field blends the scalp tint and the edge of the longer locks. The braid uses the shared wind motion. [Skin shading](performance.js) softens the light at the boundary of the lit and shaded parts of the face. It models the longer scattering distance of red light with an approximation per light. Pore normals fade with distance.

[The handoff](exchange.js) uses the same lobed surface for the visible pepper and the contact tests. The wrists turn with the sample during inspection. The fingers open before the wrist withdraws. Local shadows track the ten distal finger joints. Run `node --test tests/gjlian-market.test.mjs` at the project root to check the posed palm and finger vertices during approach and release. At each transfer the test checks that each of the ten pads has a vertex within 2 mm of the modeled peel. It allows up to 2.5 mm of penetration during the sampled frames. The test uses a radial estimate and does not simulate soft tissue.

The shopper’s fringe sweeps back from the eyes. The vendor’s jaw motion follows his speech. [The apron](../apron.js) samples the underlying posed shirt weights for the woven bib, straps, stitching, pocket and hardware. The fabric shader adds filtered weave at close range. The script places wrinkles at elbows, knees and waist level. This uses fitted meshes and scripted deformations. Clipping and visible hair cards remain possible.

[Gjlian-Pedestrians.blend](Gjlian-Pedestrians.blend) contains a separate editable, static study of the two main characters and the sample at 5.70 s. It includes 25 meshes in three collections and 14 packed images. The source of animation, custom materials and final lighting is the game. Blender’s materials approximate the live shaders.

The 2K maps in `../assets/maps/people` come from the local MakeHuman system pack (skin and male_casualsuit03), culturalibre (hair), Elvaerwyn (braid) and Mindfront (knitted sweater). The maps were resized or repacked for this build. See [author and license details](people/CREDITS.md) and [CC0](people/CC0.md). To regenerate the study and optional maps from this directory, use the same merged MakeHuman packs as the game, Node 24, sharp and Blender 5.3.

```sh
node source/portrait-maps.cjs /path/to/merged-packs
node source/portrait-pose.mjs /tmp/gjlian-pose.json
blender -b --factory-startup --python-exit-code 1 --python source/portrait-study.py -- /tmp/gjlian-pose.json
```

## Standalone review

From this directory, run `node ../preview-server.mjs` and open [the walkable preview](http://127.0.0.1:4384/market/index.html). No package installation or external requests are needed. Use a modern browser with WebGL 2, WebAssembly and DecompressionStream.

![The handoff at the pepper stall](stills/three-exchange.jpg)

[Play the standalone 24-second walkthrough](http://127.0.0.1:4384/market/index.html?tour) or [open the earlier standalone recording](stills/market-walk.mp4). Click the canvas or press a movement key to leave the tour. The recording uses the same scene, camera path and animations, advanced at a fixed 30 frames per second. The continuous live camera rate depends on hardware.

Use WASD or the arrows to move, drag to look and hold Shift to walk faster. On touch screens hold Walk or Back while dragging the scene. Press 1–6 for the square, Rrahman's stall, the café entrance, the bar, the fountain and the close view of the exchange. T cycles daylight, sunset, night and rain. H hides or restores the interface. Walking is confined to the review block.

Inspect the [square](stills/three-square.jpg), [shopper](stills/three-inspection.jpg), [pepper stand](stills/three-peppers.jpg), [square at sunset](stills/three-dusk.jpg) and [café entrance](stills/three-sunset.jpg). These standalone stills and the standalone MP4 show a previous build in Chrome. The [square](stills/square.jpg), [fountain approach](stills/pazari.jpg), [peppers](stills/peppers.jpg) and [café](stills/cafe.jpg) stills are separate offline Cycles renders of the same market geometry. Only the Three.js preview includes the neighboring Phase 3 blocks, people and animated wind. The first-person camera sits 1.66 m above the paving.

## Street details

Eight linden planters, balcony flowers, 20 terracotta pots and weeds along the paving use cutouts from the local tree_small_02 and shrub_02 scans. The leaf tips and their shadows move together. The Blender file includes a four-part wear atlas for runoff under the sills, patches of damaged plaster, deposits and branching cracks. The paving has chipped edges and separate roughness and relief maps. The geometry includes individual peppers, fixing bolts, produce crates and price cards.

The 25 adults include seven stallholders, a barista, browsing customers and four walkers. [The crowd script](crowd.js) positions them in district coordinates and animates glances, gestures, weight shifts, walking and carried bags. The cast uses the [local ShipAuto wardrobe and fitted meshes](people/README.md) and [motion capture tracks](people/MOTION.md). [Facial and garment animation](performance.js) layers brow lifts, lip movement, glances and smiles over the blink poses. Relative mesh deformations gather the sleeves and knees and let the hems settle with a damped spring. [The exchange](exchange.js) shares a timeline between speakers and listeners. A two-link arm solve and fitted finger poses let both people handle one pepper during a repeating 14-second inspection. Each grip closes in stages, with the thumb opposing the fingers on the far side of the sample. The vendor and shopper track the pepper and each other with head and eye motion. Rrahman turns toward the player for the campaign reply. Eyelids narrow with gaze and expression. Lip rounding, cheek folds and surface shading follow the dialogue beats. These are scripted movements, with no speech audio or purchase simulation. Fingers and fabric can still intersect at close range.

The four walkers follow a fixed circuit. In the full game they slow for the player and one another. Each customer has a 0.27 m collision radius. Vendor positions lie inside the counter bounds. The third-person camera can pass through the crowd to keep sight of the player. The market cast sleeps beyond 78 m from the block center at (−30, −22).

## Design references

- The paving, low planters, fountain and perimeter shopfronts draw on [Gjilan’s city square](https://commons.wikimedia.org/wiki/File:Sheshi_Qytetit_n%C3%AB_Gjilan.jpg).
- Exposed brick infill, utility cables and residential windows above retail draw on [a Gjilan street corner](https://www.turus.net/fotostrecke/reise/kosovo/gjilan-im-kosovo-143944).
- The building heights and relationship between shops and balconies draw on [this square view](https://www.turus.net/fotostrecke/reise/kosovo/gjilan-im-kosovo-143940). The [PTK Street photo](https://commons.wikimedia.org/wiki/File:Gjilan_PTK_Street_-_panoramio.jpg) informed the glass-fronted retail.
- [Radio Evropa e Lirë’s regional market reporting](https://www.evropaelire.org/a/kontrolli-cmimet-tregu-qytetaret-/32941330.html) informed the pepper crates and handwritten price cards. That market is in Prishtina.

These are visual references. No reference photos are embedded as building textures. The street plan, clock tower, signage, prices and businesses are fictional. The in-game district is named **Gjlian**. The texture bakes use ShipAuto's local Poly Haven scans, including old_stone_wall_02, brick_wall_04, clay_roof_tiles_02, cobblestone_floor_08, plastered_wall_02, weathered_brown_planks and autumn_field_puresky. The hand-authored UV atlas, paving and patinated metal are generated in [materials.py](source/materials.py). Existing Three.js and meshoptimizer licenses are in the parent vendor directory.

## Integration boundary

Import `createDistrict(THREE)` from [this folder's entry](index.js) for standalone use. It returns a Group synchronously. Await `group.ready` for the scenery, people and bounds. Call `group.update(deltaSeconds)` once per rendered frame for walking, gestures and wind, and update shadow maps for moving objects. Call `group.dispose()` when unloading. The wrapper hides the previous market batches, filters the old in-block instances and replaces the corresponding collision boxes. The scene retains the original meters, Y-up axes, roads, terrain, garage, outer buildings, countryside and entries. Keep the parent module available. The [game loader](../../../src/phase4/districts.js) supplies native character factories and forwards player position, weather and quest progress. The root import map resolves the district’s Three.js modules to the same engine as the game. The local server serves only the runtime market scripts, GLB, bounds, reflection probe and decoder from this extension. The Blender source, snapshots and build scripts stay outside that allowlist.

[market.glb](market.glb) contains only the upgraded block in district coordinates. It uses EXT_meshopt_compression with 27 embedded images, 615,000 triangles and 210 primitives. The player-facing façades have inset windows, blinds, curtains, condenser units, ironwork, utility runs and shaded shopfronts. The tower uses a 4K stone tile. Other principal surfaces use 2K color maps with separate normal and packed occlusion/roughness maps. [Gjlian-Market.blend](Gjlian-Market.blend) holds the editable section meshes, 28 packed images, cameras and lights.

[The 85 local bounds](bounds.json) use the same min/max XYZ schema as Phase 3. The merged district has 597 static bounds. Use `group.userData.collisions` after loading and `group.pedestrianBlocked(x,z,radius)` for crowd clearance. Rrahman's stall faces the mission approach at X −19.6, Z −24. The café threshold is at X −47.8, Z −25 with a 2.04 m clear span. Only Kafe Lisi has a walkable interior. Other shops use display interiors. The reflection probe is static. This build loads the detailed block in full and retains the hidden original batches. Streaming, distance variants and sustained device qualification remain for the rollout decision.

## Verification and rebuild

Run `node --test tests/gjlian-market.test.mjs tests/radio-locations.test.mjs` from the project root for the native rigs, both grip positions, player response and mission clearance. Run `node verify.mjs` and `node ../verify.mjs` from this directory. These check the upgraded block and the unchanged Phase 3 baseline separately. The market test checks the full path around the tower steps to the café, the mission anchor, six viewpoints, road clearance, decoded mesh indices and surface tangents. It also checks 800 positions on the walking circuit and advances all 25 rigs through a full 420-frame exchange, checks hand-to-fruit distances at both transfers, validates joint transforms and confirms that the face and sweater deform.

Run `node source/sync.mjs --check` from the market directory in the full workspace to compare the [recorded source hashes](people/sources.json), character adapters, fitted assets, motion and textures against the current root game. Run `node source/sync.mjs` to refresh the isolated files, then rerun the checks and review the scene. The synchronizer reads the main game and writes only to this market folder. A source mismatch means the root build has changed since the review. Existing captures remain historical until regenerated.

The following rebuild uses Blender 5.3 and Node 24. It replaces the market Blender file, bounds, GLB and generated images. Preserve manual edits first. Run in this directory with Blender on the path.

```sh
stage=$(mktemp -d)
blender -b Gjlian-Market.blend --python-exit-code 1 --python source/unpack.py -- "$stage"
blender -b --factory-startup --python-exit-code 1 --python source/build.py -- "$stage"
node source/pack.mjs "$stage"
blender -b Gjlian-Market.blend --python-exit-code 1 --python source/reflection.py
blender -b Gjlian-Market.blend --python-exit-code 1 --python source/render.py
node verify.mjs
```

To rebake the source maps instead of unpacking them, use `python3 source/materials.py /path/to/original-scans "$stage/maps"` with Pillow, NumPy and the macOS fonts named in the script. The full game uses its own lighting, weather, postprocessing and shadows. The standalone viewer has separate review lighting and terrain contact shading. The standalone GLB needs host lighting.

## Street review checks

The earlier 25-person preview was measured before the facial, garment and handoff changes. Chrome 159 in headless mode reported the Apple M5 Metal renderer and a 2560 × 1440 WebGL drawing buffer. With the camera turning continuously and the crowd active, two 12-second samples recorded 46.4 animation callbacks per second in daylight and 51.6 in rain. The 95th percentile interval was 33.4 ms in both samples. Neither run had an interval over 50 ms. These are short browser callback samples. They do not measure sustained GPU throughput, co-op, or the complete game.

Chrome captures of the [café interior after walking in](stills/three-entered.jpg), [night square](stills/three-night.jpg) and [rain](stills/three-rain.jpg) are included. The optional Blender renders can be reproduced from the packed file with the scripts above.
