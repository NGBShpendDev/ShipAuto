# ShipAuto human assets

The base characters use CC0 mesh and texture data from [MakeHuman](https://static.makehumancommunity.org/assets/assetpacks.html) and [MPFB](https://github.com/makehumancommunity/mpfb2). See [CC0](CC0.md) for the asset license. 

- [MPFB data](https://github.com/makehumancommunity/mpfb2/tree/master/src/mpfb/data) supplies the HM08 base, shape targets, game engine rig and skin weights.
- [System assets](https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip) supply skin, eyes, brows, lashes, hair, suits, shirts and shoes.
- [Shirts](https://files.makehumancommunity.org/asset_packs/shirts01/shirts01_cc0.zip) include Margaret Toigo's sweater and tank and Namuhekam's polo.
- [Pants](https://files.makehumancommunity.org/asset_packs/pants01/pants01_cc0.zip) include Cortu's cargos and shorts.


The additional hairstyles, clothes and body parts include CC BY and CC0 content. See [creator credits, source links and changes](CREDITS.md). The walking and idle tracks are derived from the [CMU Graphics Lab motion archive](MOTION.md). The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.

This folder is a self-contained snapshot of ShipAuto’s human model and wardrobe code adapted to the district's vendored Three.js. It uses the local geometry data and bundles the WebP files as data URLs in `maps.js` so the isolated preview server can serve them without changes. No campaign code is imported. The textures are shared by the 25 rigs and decoded before the preview opens. [Crowd placement and movement](../crowd.js) controls the poses, gait, bags and walking route.

After changing the outfits, run `node source/pack-people.mjs` from the market folder in the ShipAuto workspace to collect the textures used by the current roster. The preview needs only the bundled files.
