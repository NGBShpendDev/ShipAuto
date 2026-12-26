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

The title uses a [2560 × 1440 frame from ShipAuto](../../assets/title.webp) captured outside the kulla with the original ape, the Adriatik GT and the in-game dusk lighting. A second render of the character provided a focus mask. Finishing includes a shallow depth of field, cool shadows, warm highlights and a soft glow. The stacked lettering reuses the original wordmark outlines. The pause menu keeps the horizontal logo.
