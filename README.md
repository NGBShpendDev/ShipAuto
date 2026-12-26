# ShipAuto

Drive through Gumnshita, Prishtina and Gjlian. Pick up the keys in the kulla, find Fadil and follow the gold marker. Press **M** for the story and free roam, **I** for the atlas or **H** for home and career. Move with **WASD**, use **E** to interact and **F** to enter or exit a vehicle. Escape opens the menu.

## Public web edition

Use Node 24 to run `node tools/web/build.mjs`. Serve `dist/web/` at the root of a static HTTP origin. Vercel uses this same command. Open `/?low=1` for lighter rendering. The [Swamp Dock launcher](https://www.theswampdock.com/?game=shipauto) hosts the game in a separate frame.

The public build uses the human wardrobe and the campaign's world rules in the browser. Saves, photos and checkpoints belong to this browser and site. Clearing site storage removes them. A private window or a different embedding site may have separate progress. Glyph cloud saves and online invitations are unavailable here.

The development server and SQLite campaign service support private sessions. They require separate infrastructure, and the original development client expects private OpenApe art excluded from Git. A fresh clone should use the public build command above.

## Credits

See the [character credits](assets/people/CREDITS.md), [motion sources](assets/motion/README.md), [market credits](districts/gjlian/market/people/CREDITS.md), and the licenses in vendor and each district. The village uses Poly Haven CC0 materials, trees and skies, with the Albanian flag from Wikimedia Commons.
