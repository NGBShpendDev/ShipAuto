# ShipAuto menus

The menus use the title screen palette, display font and wordmark in the root game. The shared rules live in [menus.css](menus.css), loaded after the individual components. The home camera, garage renders and 3D wardrobe all use game assets. The campaign illustration and six route images load only when their panels appear.

## Player controls

- Press H for Home, Garage, Career and Friends. Use the property arrows to tour the house. Pick a car to compare vehicle specifications and see its storage status.
- Press C for the wardrobe. Rotate the preview by dragging. Switch between clothing and gear, then select **Save & play** to keep changes. Esc discards the draft.
- Press M to enter a campaign or open the route book. Choose Story, Free roam, Travel, Journal or Photos. Select a district to narrow the list of 18 routes. Open the campaign controls from the pause menu to see the current checkpoint and shared progress.
- Use Tab to focus a group. Left and Right move between tabs, colours and districts. Up and Down select a car in the vertical garage list. On narrow screens the list runs horizontally and uses Left and Right. Home and End select the first and last choices. Arrow navigation leaves commands such as purchases, saves and resets alone.

## Local verification

Use a disposable local database for the UI test. It creates a solo session and saves a checkpoint. Start the game in the project root with the campaign service built.

```sh
CAMPAIGN_DB=:memory: PORT=4196 node server.mjs
```

In another terminal, with Chrome and Playwright available, run the following from the project root.

```sh
PORT=4196 NARROW=1 node tests/menus.cjs
node --test tests/home.test.mjs tests/characters.test.mjs tests/shops.test.mjs tests/radio-locations.test.mjs tests/autoplay-routes.test.mjs
```

Set SHIP_SHOTS to an existing directory to capture the walkthrough. The browser test uses a clean profile, ordinary menu controls and the local campaign adapter. It checks tab focus, vehicle and colour selection, an outfit save, the lobby, the route book, district filters, route tracking, checkpoint creation and cancellation of a restore. NARROW adds 390 × 844, 844 × 390 and 1024 × 720 layouts to the 1440 × 900 desktop pass.

## Artwork

Both original illustrations were made with the built-in image generation tool. The route images share one texture. The CSS selects a cell from the first stop type of each route. The text, buttons, status and progress all remain live HTML.

### [Campaign artwork](../../assets/family-tape.png)

Final prompt

Create an original cinematic video game key art illustration, LANDSCAPE 16:9, frameless full bleed art, no typography or UI. Same refined collector's edition painterly realism as a premium Balkan road-trip driving game, beautiful meticulous hand-painted brush textures, crisp realistic shapes, subtle film grain, rich midnight navy blue shadows and gold amber light, cherry red accents. Nostalgic late afternoon in rural Kosovo as seen over a car dashboard. The HERO focal point is a beautifully detailed vintage portable boxy black and silver radio cassette recorder, analog tuner, handsome metal speaker grille, cassette window and chrome antenna, with a single red analog music cassette and blank cream paper postcard lying on the worn wooden windowsill next to it. Warm shaft of sunlight edges the objects with gold. Outside is the distant atmospheric valley of Gumnshita with stone houses with terracotta roofs, tiny white minaret, winding road, a tiny parked cherry red 1980s hatchback, a small windswept red Albanian flag with black double-headed eagle and majestic misty layered teal mountains under a glowing orange sunset sky with a few swallows. Emotionally resonant, cinematic composition, believable perspective, grounded specificity. Composition is critical: place the recorder in the LEFT CENTER at x=32%, y=50%, occupying roughly 33% image width, cassette clearly visible just to its left. Mountains, valley, sky and village visible in upper half above radio. Right third continues landscape, bottom quarter in deep shadow. No people, no text, no lettering, no watermarks, no game interface.

### [Free roam artwork](../../assets/route-book.png)

Final prompt

An atlas of SIX separate cinematic illustrations for a premium open-world Kosovo driving game's activity menu. Strictly a flat 2 COLUMN by 3 ROW contact sheet. Exactly TWO illustrations side by side across, THREE down. Overall image landscape ratio 4:3, each tile a WIDE cinematic panorama ratio 2:1. Each of six pictures is the exact same size, one half width and one third height. No gutters, no borders, illustrations meet exactly edge to edge at x=50%, y=33.33%, y=66.67%. Each image composed like a bold action poster thumbnail, big readable subject centered, rich amber and scarlet highlights against teal blue and navy shadows, warm golden hour glowing sky, detailed collector's edition painterly realism, visible brush texture, strong atmospheric perspective and clear silhouettes. Rural Balkan mountains, red roofs and pine trees. No lettering, titles, numbers, UI elements, logos or watermarks anywhere. TOP LEFT: a tan backpack lying open beside an unfolded vintage road map, brass compass and magnifying glass on weathered timber on a mountain lookout, warm golden light. TOP RIGHT: beautiful vintage silver and black SLR camera with big lens on a stone wall above a rich terracotta-roofed village in the mountains, light glints off lens. MIDDLE LEFT: Close-up of a vintage red 1970s portable analog radio receiver with shiny chrome knobs, antenna, atop a wall with a mountain radio tower silhouetted under pink dusk sky. MIDDLE RIGHT: Dynamic rear view of a red 1980s boxy angular hatchback coupe cornering at speed, tail lights streaking, on winding mountain asphalt at sunset. BOTTOM LEFT: A young adult athletic male runner seen from behind in a red singlet running at speed along a sunlit gravel road through green golden fields, mountainous Kosovo sunset. BOTTOM RIGHT: A white vintage European panel delivery van and wooden produce crates stacked high with red peppers, bustling Balkan farmers market lit by morning sunlight. Remember exactly two columns and three rows.
