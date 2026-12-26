# ShipAuto motion capture

The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.

The [Carnegie Mellon Graphics Lab](https://mocap.cs.cmu.edu/) recorded the performances. The build uses [CodePawl’s skeleton-only GLB conversions](https://huggingface.co/datasets/codepawl/cmu-mocap-glb/tree/main/skeleton). No meshes or textures from the conversion project are included. See [CMU’s usage terms](https://mocap.cs.cmu.edu/) before redistributing. Do not sell the motion data itself.

## Takes

Frame numbers refer to the 60 Hz conversions, starting at zero. Both endpoints are included.

| In-game use | CMU trial | Frames | Opposite contact |
| --- | --- | --- | --- |
| Standing | 113_21 | 12–570 | |
| Looking around | 82_08 | 10–498 | |
| Waiting | 40_10 | 5–295 | |
| Walk | 16_15 | 65–134 | 99 |
| Brisk walk | 07_12 | 10–64 | 37 |
| Jog | 35_17 | 16–63 | 39 |
| Run | 09_01 | 0–43 | 21 |
| Start walking | 82_08 | 500–577 | |
| Walk to stop | 16_33 | 68–141 | |
| Sudden stop | 16_57 | 35–129 | |

## Jumps and turns

Each jump includes the landing and recovery from the same performance. The three markers below are toe-off, apex and first contact.

| In-game use | CMU trial | Frames | Markers |
| --- | --- | --- | --- |
| Standing jump | 13_39 | 62–154 | 78, 96, 114 |
| Forward jump | 75_03 | 76–146 | 86, 103, 122 |
| Sprint leap | 127_21 | 28–99 | 36, 49, 66 |
| Midair turn | 83_51 | 145–208 | 155, 167, 182 |
| Turn in place | 69_16 | 0–72 | |
| Walking corner | 16_27 | 39–105 | |
| Running cut | 16_42 | 19–78 | |
| Change of direction | 39_11 | 217–302 | |

These cuts retain the 60 Hz sample rate. The baker removes the heading of the path and separates the pelvis and ankle movements from the vertical travel of each jump. The runtime mirrors steps for either direction. It samples the recorded launch and flight against jump velocity, switches to recovery at the physics contact and blends back to the supporting leg. Remote characters use elapsed flight time and height updates. The visual preload leaves the controller’s travel and collision checks unchanged.

## Vehicles

| In-game use | CMU trial | Frames |
| --- | --- | --- |
| Reach toward the door and withdraw | 15_06 | 620–725 |
| Lower into the seat | 143_18 | 32–112 |
| Stand up from the seat | 143_18 | 128–192 |
| Bring the arms up to drive | 79_76 | 70–133 |
| Steering loop | 79_76 | 470–680 |
| Shoulder check in reverse | 80_38 | 1220–1460 |

The two driving performances are mimed. The door and seat sequences combine a recorded forward reach, a chair transfer and the driving takes. There is no continuous in-car capture. The game supplies the approach path, door swing, crossing of the sill, grip timing and pedal response. The active rig blends the recorded torso and arm channels, then solves the shoulder, elbow and wrist to put the middle knuckle on the handle or rim. Cockpit gloves and traffic drivers use lighter meshes driven by the same steering targets. Each cabin uses its own wheel, eye and hinge coordinates. The player can interrupt entry by switching to cockpit view. Applying throttle speeds up entry.

Run `node tests/vehicle-motion.cjs` with Playwright and a local game server. It checks three builds across all ten cabins at 61 steering angles per cycle. The contact checks measure joint positions, not full skin or garment clearance.

## Weapon handling

| In-game use | CMU trial | Frames |
| --- | --- | --- |
| Sidearm draw | 139_05 | 58–89 |
| Lower and stow | 139_05 | 155–191 |
| Raise the Walnut | 80_03 | 96–144 |
| Holding and breathing | 80_03 | 264–392 |
| Aim | 79_96 | 182–254 |
| Fire and recover | 79_96 | 290–334 |
| Support hand withdrawal and return | 79_96 | 371–418 |

CMU labels 139_05 “Pulling a Gun” and the other two performances “Shooting a Gun.” The last cut supplies the upper-body motion for a composite reload. The magazine, hinge, cartridges and finger contacts are animated for the in-game props. There is no independently verified recording of either exact reload. Recoil uses recorded hand displacement with different timing and rotation per model.

The first-person rig uses articulated gloves. Press **V** while equipped to see the current avatar. Both views use the same sampled motion and prop coordinates. The skinned characters solve both arms after the walking or airborne pose, with a variable grip along the fore-end. Village rooms transmit aim and reload progress along with the firing event. Ammo and practice scores remain local.

Run `node --test tests/weapon-motion.test.mjs` for joint contacts and recoil. The browser gameplay check is `node tests/weapons.cjs`. The village synchronization check is `node tests/room.mjs`.

## Melee

On foot, press **3** to square up, **K** or left click to punch, **J** for a front kick, hold **L** or right click to block, and tap **X** to evade. Hold **A** with **X** to step left. **0** lowers the guard. The stance takes priority over parked vehicle controls. Co-op peers see the stance and timed moves in village rooms. Encounters and damage are local to the player and NPCs.

| Use | CMU trial | Frames at 60 Hz |
| --- | --- | --- |
| Guard | 143_23 | 0–18 |
| Jab | 143_23 | 16–54 |
| Cross | 143_23 | 54–92 |
| Front kick | 144_05 | 142–222 |
| High block | 144_07 | 45–115 |
| Evade | 76_03 | 312–384 |
| Recoil from boxing | 13_17 | 225–261 |
| Backward fall | 90_18 | 28–110 |
| Rise from the back | 140_08 | 48–326 |

The hit response uses a recoil from the boxing performance timed to the incoming strike. No live impact is established for that recording. The fall and recovery come from two performers. Their supine poses overlap before the sit-up. Movement timing, step length, mirrored actions, contact tests and counters are game logic. Hava uses custom skin weights fitted to her scan. The right hand inside her pocket is reconstructed from the visible left hand when she raises her guard.

The baker packs model-space rotations at 30 Hz into `combat.js`. Each row holds pelvis displacement followed by rotations for pelvis, thorax, head and six joints on each side. Values are scaled by 10,000. The runtime interpolates quaternions, adjusts for each rig's rest axes and limb lengths, and grounds the lowest support point. A close target shortens the step before the kick extends.

Run `node --test tests/melee-motion.test.mjs` for character and encounter checks. Use `node tests/room.mjs` against a fresh local game server to check village pose synchronization.

## Traversal

In Gumnshita, face a low wall or rail with empty hands and press Space to vault. At a taller, clear ledge Space catches the edge. Hold W or press Space again to climb onto the roof. S drops back to the approach side. Try the timber stores beside the workshop and in the pasture. The normal jump remains available away from eligible surfaces.

| Runtime motion | CMU take | Source frames | Use |
| --- | --- | --- | --- |
| Hurdle | 127_26 | 16–84 | Running jump over an obstacle |
| Catch | 01_12 | 20–108 | Jump and reach for support |
| Hang | 01_12 | 202–238 | Suspended weight shifts |
| Pull | 01_12 | 226–324 | Pull-up from a hang |
| Press | 01_02 | 314–402 | Weight transfer onto both arms |
| Knee | 81_14 | 784–926 | Backwards ledge descent played in reverse |
| Stand | 140_08 | 254–326 | Final weight transfer to standing |

The vault combines the recorded running jump and climbing press. There is no dedicated speed-vault recording in this set. The controller supplies travel, the tuck, hand release, wall bracing and the drop to the ground. It blends the recorded reach into a hang, then into a pull, press, knee plant and stand. Each character keeps its own limb lengths. A shared reach correction moves the torso before a two-bone solve places the wrists and ankles relative to the obstacle. The village room transmits the phase, progress and dimensions. NPCs keep their existing schedules.

Run `node --test tests/traversal.test.mjs` to check seven rigs, obstacles and wind-driven pivots. With the local game server running and Playwright available, `node tests/traversal.cjs` exercises the keyboard controls, including dropping, re-grabbing and walking off a roof.

## Rebuilding

The game loads the baked tracks in `takes.js`, `combat.js` and `traversal.js` locally. To regenerate them, collect the files matching `skeleton/<id>/<id>_skeleton.glb` in one directory. The full IDs and frame selections are in `tools/bake-motion.mjs`. From the project root run `node tools/bake-motion.mjs /path/to/directory`. Set `STATS=1` to print channel ranges.

The baker evaluates the skeleton hierarchy, converts bone directions and angles to a common forward frame, filters marker jitter, removes drift and matches the ends of looping cuts. The output stores metres and radians in units of 0.0001. Left and right contacts align at 0 and 0.5 of each stride. The controller owns travel and turning. Each rig solves its own ankle positions from the sampled foot paths and the ground surface.

The player, peers, Razz and fitted humans use the same distance-driven motion controller. Sage, Fadil and Hava use the upper-body channels while staying at their posts. The authored greeting clips and nearby-player reactions retain control of attention. Their changes of focus also use the upper body of the pivot. Foot placement, contact correction, gaze and clip timing adapt to gameplay.
