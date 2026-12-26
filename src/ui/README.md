# ShipAuto interface

Open [the local game](http://127.0.0.1:4178/) for the title screen. Use the arrow keys and Enter, or the mouse. F1 opens the control reference from the title or pause menu. Esc opens the pause menu during play. Use the title screen button in a solo game to return without starting a new session. Online sessions and temporary previews use their own leave controls.

## Entry points

- Plain visits open the title screen. Existing campaign reconnects and invitations retain their direct entry.
- `?play=1` goes directly to the game. The low-graphics shortcut `?low` also keeps its direct entry. Use `?low&title=1` for the low-graphics title screen.
- `?watch=1` starts a temporary run. The Auto play action on the title screen continues the ordinary game with its usual saves.
- Volume, render scale, sensitivity, larger captions, contrast and guidance reuse the Touring preferences. The title badge and pause summary use the current career and chapter data.

## Verification

Run `node tests/interface.cjs` with Playwright and Chrome available and the village running. Set `VILLAGE_URL` to a different local game URL or `SHIP_SHOTS` to an existing directory to save screenshots. The test uses a fresh browser profile and regular controls.

## Art

The title illustration [Gumnshita Pass](../../assets/gumnshita-pass.png) was created with the built-in image generation tool. The Besa D in the game was the visual reference for the description. The wordmark and icons are vector artwork in the game UI.

### Final image prompt

An original, widescreen 16:9 cinematic key art painting for a premium open-world driving game set in rural Kosovo. Landscape background art ONLY, no type no interface. Breathtaking Balkan hills glowing at golden hour after a passing storm, with monumental hazy blue-green mountain silhouettes in layers, a village of red terracotta roofs and stone houses and a single slender white minaret, telephone lines and cypress trees, sunlight breaking through apricot clouds in the upper right, a winding country road with puddles catching gold highlights. In the RIGHT HALF of frame a gorgeous, deeply saturated cherry RED early 1980s boxy compact 3-door hatchback, very angular, small silver steel wheels, simple black bumpers, slim black trim, rectangular lamps, no manufacturer logos, shown large in rear three-quarter view, the rear closest to us on the right, nose pointing slightly left into the valley. Orange-red tail lamps. Car sits on shoulder of road on the overlook. Charismatic, personal and nostalgic. One small windswept red Albanian flag with a black double-headed eagle on a roadside pole on far right, above the car. No people. Precisely art-directed like illustrated collector's edition cover art with very refined stylized realism, fine dry-brushed textures, sharp graphic shadows, subtle film grain, no outlines. Red and warm amber accents against deep petrol teal and midnight navy cool shadows. Powerful shape design, expansive atmosphere. CRITICAL COMPOSITION: car entirely within x=46%-94% and y=44%-80% of canvas, fully visible silhouette with space beneath its wheels. The LEFT THIRD should be a continuous dark quiet foreground in the shadow of tall dark pine trees, forming a natural backdrop for a menu added later. No other cars, no text, lettering, watermarks or graphic elements.
