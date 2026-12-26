# ShipAuto · Gjlian

Gjlian is a compact second city at a crossroads. The clock tower marks the cobbled market and fountain. The western arcade and the high street across the boulevard have café terraces. Workshop Street leads to a drive-in service bay. Beyond the outer blocks, four dirt drives serve the farms, orchards, grain silos and barns.

![Market square in the standalone WebGL preview](preview.jpg)

The campaign loads the [updated market and pedestrians](market/README.md). This page covers the original surrounding district and its standalone preview.

## Preview

Run `node preview-server.mjs` here and open [Gjlian](http://127.0.0.1:4384/). The optional first argument sets the port. Any static HTTP server can serve the folder. The preview uses WebGL 2 and local ES modules, with no CDN or installation step. The [baked preview](http://127.0.0.1:4384/?baked) loads the two compressed GLBs with WebAssembly.

- Use **1–5** for Market, Boulevard, Garage, Farms and Map.
- Drag to orbit, Shift-drag or right-drag to pan, and scroll or pinch to zoom.
- **R** shows centerlines and labeled connections. **B** outlines collision boxes. The top-right buttons also expose these controls and full screen.

## Module

```js
import { createDistrict } from './districts/gjlian/index.js'

const district = createDistrict(THREE)
scene.add(district)
const { plan, roads, farmTracks, entries, collisions } = district.userData
await district.ready
const west = entries.find(entry => entry.name === 'Prishtina')
const spawn = district.localToWorld(new THREE.Vector3(...west.spawn))

// On unload
scene.remove(district)
district.dispose()
```

The factory builds a populated Group synchronously using the caller's Three.js. In browsers, `ready` resolves when the local maps load. In Node, it resolves without DOM textures for export and testing. The host owns lighting, fog, environment, rendering, controls and physics. The factory does not change global Three.js settings or add a canvas. Keep the JS modules and `assets/maps/` together. The preview and export tools use the vendored libraries.

All positions are local meters. **+Y is up, +X is east and −Z is north.** The origin is the main crossing. The road datum is Y = 0. Small surface offsets of up to 24 mm separate asphalt, paint and crossings. Pavement is about 0.14 m high. Apply the parent transform when placing the district. Transform collision queries back into local coordinates.

## Area budget

ShipAuto specifies planning shares. A total map size and final world placement have yet to be assigned. This standalone layout uses a provisional **320,000 m²** reference area. The 520 × 400 m tile covers 65% of it. Roads count toward the zone they cross.

| Zone | Local footprint in X, Z | Area | Map share |
| --- | --- | ---: | ---: |
| Gjlian | [−100, −80] to [100, 80] | 32,000 m² | 10% |
| Countryside | [−260, −200] to [260, 200] outside the city | 176,000 m² | 55% |
| Prishtina allocation | Outside this module | 112,000 m² | 35% |

The other districts remain separate. Keep meter scale when fitting the final map. Adjust the outer fields and connector lengths if the world dimensions change.

## Roads and entries

[layout.json](assets/layout.json) contains the full sampled centerlines, entry metadata and collision boxes. The first two roads run west to east and north to south. Each has two lanes with right-hand traffic. `roadWidth(index,x,z)` returns the paved width at a sample. For direction [dx,dz] of unit length, the inbound lane lies at [−dz,dx] times one quarter of that width from the centerline.

| Road | Alignment | Width |
| --- | --- | ---: |
| Prishtina road | West through [0,0] to the eastern fields | 12 m, tapering to 10 m between X = −190 and −232 |
| Gumnshita road | North through [0,0] to the southern fields | 10 m, tapering to 6.54 m between Z = −141 and −177 |
| Market and Garden streets | Z = −52 and +52, X from −64 to +64 | 8 m |
| West and Workshop streets | X = −64 and +64, Z from −52 to +52 | 8 m |
| Farm drives | X = −154, 145, −115 and 137 | 6 m, shared access |

| Destination | Edge center [x,y,z] | Inward | Inbound spawn [x,y,z] |
| --- | --- | --- | --- |
| Prishtina | [−260,0,−48] | +X | [−253,0,−45.5] |
| Gumnshita | [−39,0,−200] | +Z | [−40.635,0,−193] |
| East farms | [260,0,48] | −X | [253,0,45] |
| South fields | [33,0,200] | −Z | [35.5,0,193] |

The west end matches the width of Prishtina's east–west roads. A candidate join is its eastern road end at [76,0,−43]. With Gjlian at the origin, translating the Prishtina block by [−336,0,−5] aligns those center points. The north end matches Gumnshita's nominal rural carriageway. Blend the receiving road's slope and heading into the straight approach when the world origin is fixed. These are proposed connections only. The module places no neighboring scenes or transitions.

## Collision and terrain

The 546 local AABBs use `{kind,min:[x,y,z],max:[x,y,z]}`. Use them for static obstacles, including building masses, terrace and market furniture, trunks, posts, parked vehicles, farm equipment and fences. Test the vertical interval as well as the footprint. The boxes omit small trim, awnings, foliage and decorative pedestrians. People and parked cars are static scenery. Storefronts are exterior shells.

The garage entrance faces +Z at X = 84, Z ≈ −17.5. Drive north from the boulevard on X = 84 to Z = −27. The center bay has about 4.62 m between lift posts and a 4.64 m clear height over the apron. The rear wall, closed side shutters and overhead structure have individual boxes.

The terrain and driveable surfaces are separate from the solid boxes. Use a downward ray against the appropriate ground meshes for exact wheel contact. `terrain(x,z)` gives the underlying valley height used to sample a 4 m triangulated grid. Its −0.13 m roadbed sits beneath the paved and dirt layers. The open boundaries allow neighboring road connections.

## Assets and rebuild

| Asset | Size | Mesh batches | Triangles including instances |
| --- | ---: | ---: | ---: |
| [gjlian.glb](assets/gjlian.glb) | 3.42 MB | 91 | 150,870 |
| [countryside.glb](assets/countryside.glb) | 4.52 MB | 22 | 406,551 |

Both GLBs share an origin. Load both once for the baked scene. Countryside includes the continuous road network and terrain beneath the town. Each GLB embeds its own materials and uses EXT_meshopt_compression and EXT_mesh_gpu_instancing. The supplied loader and decoder setup is in [preview.js](preview.js). The default factory uses the same source geometry directly. Adding both versions to the same scene would duplicate it.

[The Blender file](source/Gjlian.blend) contains separate collections, linked instances, geometry batched by section, 30 packed images, daylight and a camera. Blender uses Z up internally. The GLBs and module use Y up. The JS scene definitions are the rebuild source. Save manual Blender changes separately before regenerating.

Run the following from this folder with Node 24 and Blender 5.3 on the path. The first step writes the optimized GLBs and JSON plus intermediate files for Blender. The Blender command overwrites the local .blend.

```sh
staging=$(mktemp -d)
node source/export.mjs "$staging"
blender --background --factory-startup --python-exit-code 1 --python source/blender.py -- "$staging"
node verify.mjs
```

The standalone test checks the area math, collision overlaps, lanes, farm tracks, entries, garage and decoded GLB positions and instance counts. The optional [maps script](source/maps.py) regenerates the supplied texture sizes and sign atlas using Python, Pillow, the parent project's scans and macOS fonts. It is unnecessary for a normal rebuild.

The PBR surfaces and sky use local copies of ShipAuto's Poly Haven scans. The source mapping is in the parent project's tools/pack.cjs. The signs and clock faces share a locally typeset atlas. Three.js r180, GLTFLoader and BufferGeometryUtils are covered by the [Three.js license](vendor/LICENSE). The encoder and decoder use the [meshoptimizer license](vendor/LICENSE.md).
