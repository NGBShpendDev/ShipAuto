# ShipAuto · Prishtina

An original Dardania-inspired block around a north–south shopping passage. The ground tile measures **152 × 140 m** (21,280 m²). The planned proportion of Prishtina is recorded as `footprint.plannedShare = 0.35`. The full map dimensions were unavailable, so the tile represents the featured block and the percentage remains a planning target.

![Kurrizi passage](preview.jpg)

## Standalone preview

From this folder, run `node preview-server.mjs` and open [localhost](http://127.0.0.1:8173/). A different port can be passed as the first argument. Any static HTTP server can also serve this folder. The browser needs WebGL 2, WebAssembly and ES modules. All assets and preview libraries are local. Opening the HTML via a file URL can prevent module and GLB loading.

- Walk with WASD or arrows, hold Shift to run and drag to look. Touch users can walk with the left stick and drag elsewhere to turn.
- Press 1 for Kurrizi, 2 for the café terrace, 3 for the garage and 4 for an aerial view. In aerial view, drag to orbit, use movement keys to pan and scroll or press + / − to zoom.
- T toggles dusk, H hides or shows the HUD, F toggles fullscreen and ? opens help.
- The two garage bays and pedestrian passages are open. Café seating is outdoors. The apartments and storefront interiors are scenery. The preview cars follow the lanes without physical collisions or traffic AI.

## Integration

The standalone build uses Three.js r180. The module also loaded with the game’s r187 through a temporary browser test. The existing game server excludes the districts folder, so the supplied local preview runs independently. Use a single copy of Three.js. The included loader resolves the bare specifier `three`. In a bundled application resolve that specifier to the host package. For a plain browser application, put this import map before the first module and adjust the URL if necessary.

```html
<script type="importmap">
{"imports":{"three":"./districts/prishtina/vendor/three.module.min.js"}}
</script>
```

```js
import * as THREE from 'three';
import { createDistrict, canStand } from './districts/prishtina/index.js';

const district = createDistrict(THREE);
scene.add(district);
await district.ready;
const { entries, routes, collisions, footprint } = district.userData;
const spawn = district.localToWorld(new THREE.Vector3(...entries.south));

// On unload, after detaching any objects added by the host
scene.remove(district);
district.dispose();
```

The factory returns a `THREE.Group` synchronously. The metadata is available immediately. The two GLBs load asynchronously and `ready` resolves to the populated group or rejects on a loading error. Keep the module, vendor loaders, decoder, layout and assets together. GLB URLs are resolved relative to the module. Serve GLBs as `model/gltf-binary`. The host provides lighting, shadows, environment reflections, controllers and the render loop. The preview keeps its sky, lights, interface, vehicles and input listeners separate.

### Placement and entries

All positions are local **[x, y, z] in meters**. +Y is up, +X east and −Z north. The pavement datum is y = 0. Add eye height to a foot position. The origin lies under the central bridge. Tile edges are x = ±76 and z = ±70. The loaded visual bounds including buried geometry and rooftop details are approximately [−76, −0.05, −70] through [76, 38.34, 70].

| Entry key | Feet [x, y, z] | Facing |
|---|---|---|
| south | [0, 0, 35] | North along the passage |
| north | [0, 0, −35] | South toward the bridge |
| west | [−43, 0, −11] | East through the retail row |
| east | [43, 0, −11] | West through the retail row |
| kurrizi | [0, 0, 18] | North toward the lettering |
| garage | [−38.17, 0, 33] | North into bay 01 |
| garageEast | [−31.83, 0, 33] | North into bay 02 |

The roads are 10 m wide. The north/south connections cross z = ±70 at x = ±49. The east/west connections cross x = ±76 at z = ±43. `routes` contains two closed right-hand traffic polylines in travel order, with the first point repeated at the end. Lane centers sit 2.4 m to either side of the road center. Each corner uses six segments. The moving car model faces local +Z.

### Collision

`collisions` contains 202 local axis-aligned boxes of the form `{kind, min: [x,y,z], max: [x,y,z]}`. The same arrays are exported from `index.js`. Transform a query into group-local coordinates if the host moves or rotates the tile. Supply a ground plane at y = 0. Bounds cover building masses, shop rows, bridge, garage, trees, parked vehicles and street furniture. These are simplified walking and driving proxies. Roof trim, balcony projections, cables, foliage and awnings are visual details.

- `canStand(x,z,radius=0.32,height=1.8,feet=0)` tests a vertical cylinder against the static boxes and outer tile edges. The preview uses small, axis-separated steps to slide along walls. For seamless connections use the boxes in the host's physics system and let its world bounds replace the preview edge check.
- The retail crossing is centered at z = −11. Arcade slab bottoms are at y = 4.27. The main bridge collision box extends from [−10, 4.58, −8] to [10, 8.06, 2]. The central walking line runs along x = 0.
- The garage spans x = −42 to −28 and z = 14 to 30. The lintel starts at y = 4.24. Both bay centerlines are open to z = 18 for a 2.1 m diameter, 2.2 m high cylinder. The lift posts and rear tool cabinets have their own boxes.

### Authoring and checks

Open [source/Prishtina.blend](source/Prishtina.blend) for the editable, batched geometry, linked trees, packed maps, sun and camera. The original shapes and material textures are generated in [source/build.py](source/build.py). To regenerate from this directory, run the following with Blender 5.3.1. This replaces the local blend, GLBs and layout. Save hand edits separately first. The script uses Arial Bold on macOS and Blender's default font as a fallback.

```sh
blender --background --factory-startup --python-exit-code 1 --python source/build.py
node verify.mjs
```

The verification script checks spawn positions, bounds, the walking axes, both garage approaches, both traffic lanes and GLB structure. It needs no package installation.

| File | Geometry | Purpose |
|---|---:|---|
| assets/block.glb | 95,320 triangles, 68 primitives | Static structures, streets and props grouped by section and material |
| assets/linden.glb | 656 triangles, 2 primitives | 56 trees drawn with two instanced meshes |
| assets/traffic.glb | 520 triangles, 4 primitives | Preview vehicle shared by six cars |

The module adds a single ground contact-shadow plane. Materials use metallic/roughness shading and vertex tints. Asphalt, concrete, pavers, tile and brick have embedded base color and normal maps. The GLBs use EXT_meshopt_compression and require the included decoder when loaded directly. Three.js r180, GLTFLoader and BufferGeometryUtils are under [MIT](vendor/LICENSE). Meshoptimizer 0.22 is under [MIT](vendor/LICENSE.meshoptimizer).
