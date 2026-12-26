# ShipAuto human assets

The human characters use CC0 and CC BY mesh and texture data from [MakeHuman](https://static.makehumancommunity.org/assets/assetpacks.html) and [MPFB](https://github.com/makehumancommunity/mpfb2). See [asset credits, authors, licenses and changes](CREDITS.md) and [CC0](CC0.md). The original ape has separate assets and licensing.

- [MPFB data](https://github.com/makehumancommunity/mpfb2/tree/master/src/mpfb/data) supplies the HM08 base, shape targets, game engine rig and skin weights.
- [System assets](https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip) supply skin, eyes, brows, lashes, hair, suits, shirts and shoes.
- [Shirts](https://files.makehumancommunity.org/asset_packs/shirts01/shirts01_cc0.zip) include Margaret Toigo's sweater and tank and Namuhekam's polo.
- [Pants](https://files.makehumancommunity.org/asset_packs/pants01/pants01_cc0.zip) include Cortu's cargos and shorts.

The game loads these files locally. To rebuild them in the development project, extract the packs listed above plus bodyparts05, eyebrows01, eyelashes01, hair01, hair03, shirts02, pants02 and shoes01 into one directory. Keep the packs folder for attribution. With Node and sharp available, run `node tools/people.cjs /path/to/mpfb2/src/mpfb/data /path/to/merged-packs` from the project root. The packer splits garments, remaps UV seams, bakes skin weights and writes the compressed control data and WebP textures here.
