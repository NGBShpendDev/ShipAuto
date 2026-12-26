# ShipAuto

Drive through Gumnshita, Prishtina and Gjlian. Pick up the keys in the kulla, find Fadil and follow the gold marker. Press **M** for the story and free roam, **Tab** for the world map, **I** for the local atlas or **H** for home and career. Move with **WASD**, use **E** to interact and **F** to enter or exit a vehicle. Escape opens the menu.

## Public web edition

Use Node 24 to run `node tools/web/build.mjs`. Serve `dist/web/` at the root of a static HTTP origin. Vercel runs the same build through the verification script. Open `/?low=1` for lighter rendering. The [Swamp Dock launcher](https://www.theswampdock.com/shipauto/) hosts the game in a separate frame.

New players start with the same ape as the full game. To change models, open the character editor and choose Ape or Human, then Save & play. Customized profiles keep their active character. Saves, photos and checkpoints belong to this browser and site. Clearing site storage removes them. A private window or a different embedding site may have separate progress. Glyph cloud saves and online invitations are unavailable here.

The development server and SQLite campaign service support private sessions. They require separate infrastructure, and the original development client expects private OpenApe art excluded from Git. A fresh clone should use the public build command above.

Run `node tools/web/verify.mjs` to rebuild and check the starter, wardrobe and saved profiles. Pass the path of a separate Dock release checkout to build both and compare the contents of their `dist/web` directories. After publishing, `node tools/web/verify.mjs --live` compares a fresh build against the Dock host’s `/build.json`. Standalone and earlier saves use a separate origin.

## Credits

See the [character credits](assets/people/CREDITS.md), [motion sources](assets/motion/README.md), [market credits](districts/gjlian/market/people/CREDITS.md), and the licenses in vendor and each district. The village uses Poly Haven CC0 materials, trees and skies, with the Albanian flag from Wikimedia Commons.

## Swamp Dock releases

Use the `swamp-dock` branch for the embedded edition. Publish its tested commit SHA explicitly to the `shipauto-dock` Vercel project. Automatic Git builds are disabled in this branch. The separate `main` branch powers standalone production. Keep its deployment independent.

Serve the complete output directory from the site root over HTTPS. The launcher at [Swamp Dock](https://www.theswampdock.com/shipauto/) needs permission to frame the site, WebGL 2, browser storage and DecompressionStream. Keep generated, hashed packs immutable. Serve .bin files as binary without adding a gzip content encoding for their internal compression. The landing screen uses the in-game capture in `assets/title.webp`. The build hashes that file and preloads it. The route book still uses `assets/gumnshita-pass.png`. Run `node tools/web/check-assets.mjs` after verification and point `VILLAGE_URL` at a locally served web build for `node tools/web/check-loading.cjs` with Playwright and Chrome. The launcher’s [earlier saves](https://www.theswampdock.com/shipauto/?edition=classic) route uses the previous embedded origin. No progress is copied between origins.

Before release, verify the Play button during loading, pick up the keys, drive, create a solo campaign, travel through both cities and reload the same campaign in the Dock frame. The public build requires no server secrets or database migrations.
