# IndieForge 3D — Procedural Asset Suite

Client-side procedural 3D asset generator (Vite + vanilla JS + Three.js) that exports game-ready `.GLB` files.
No backend, no paid APIs, no textures. This repository is source only: build it yourself (below) or buy the ready-to-run offline package.

## Don't want to build it? Get the ready-to-run offline package
IndieForge 3D is free and open source (MIT). If you'd rather skip Node, npm and the terminal, the **offline package** is a single `index.html` you double-click to run: no install, no server, no internet. Buying it supports development and includes free updates for the 1.x version.
Get it on **itch.io**: https://tonyispht.itch.io/indieforge-3d (also buildable yourself: `npm run build:offline` produces `dist-offline/index.html`).

## Run
```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # static site in dist/  (relative base, works from any sub-path)
npm run build:offline  # single self-contained dist-offline/index.html (works from file://)
npm test           # headless geometry checks on every generator
```

## Categories & sub-types
| Category | Sub-types | Origin (1 unit = 1 m, Y-up, +Z forward) |
|---|---|---|
| Weapons (31) | Sword, Short Sword, Katana, Rapier, Scimitar, Cutlass, Greatsword, Claymore, Machete, Dagger, Axe, Battle Axe, Halberd, War Hammer, War Pick, Maul, Flanged Mace, Morning Star, Flail, Club, Spear, Pike, Javelin, Glaive, Trident, Magic Staff, Wand, Short Bow, Longbow, Recurve Bow, Crossbow | Hand-grip centre; points +Y |
| Armor (21) | Chestplate, Pauldrons, Helmet, Great Helm, Kettle Hat, Horned Helm, Plumed Knight Helm, Winged Helm, Crown, Heater / Round / Kite / Tower Shields, Buckler, Gorget, Vambraces, Gauntlets, Tassets, Greaves, Knee Cops, Full Plate Set | Humanoid space: feet-centre, y = 0, 1.8 m character |
| Clothing (22) | Cloak, Short Cape, Tunic, Tabard, Long Coat, Robe, Trousers, Kilt, Apron, Belt & Pouches, Wizard / Witch / Adventurer Hats, Soft Cap, Boots, Shoes, Thigh Boots, Gloves, Backpack, Satchel, Quiver, Scarf | Humanoid space (same as armor) |
| Buildings (17) | Cottage, Shed, Tavern, Manor, Barn, Chapel, Tower, Watchtower, Lighthouse, Windmill, Gatehouse, Market Stall, Tent, Well, Stone Bridge, Fence, Wall Segment | Bottom-centre (y = 0) |
| Terrain (19) | Oak, Pine, Birch, Palm, Dead Tree, Bush, Cactus, Stump, Fallen Log, Boulder, Cliff Columns, Rock Arch, Ruin Pillar, Stalagmites, Crystals, Mushrooms, Grass Tuft, Flower Patch, Ground Tile | Bottom-centre (y = 0); tile edges are flat so tiles snap seamlessly |
| Characters (5) | Male, Female, Male Brute, Dwarf, Elf (hair, beard, outfit, pose, build, height sliders) | Feet-centre, y = 0, facing +Z |
| Scene (3) | Village Valley, Wilderness, Ancient Ruins — a full diorama (heightfield terrain, pond, path, village, trees, rocks, flora) assembled from the other generators, with sky, fog, sun and shadows (day / golden hour / dusk / night) | Scene centre, ground level |

## Export
* **Download .GLB** exports only the asset group (never lights, grid, wireframe or the humanoid reference).
* **Batch Export 5 Variations (.ZIP)** writes five `.glb` files (variation 1 = exactly what you see; 2-5 jitter parameters and seed) plus `manifest.json` with seed, params, triangle count and bounds.
* Meshes are merged per material (2-4 draw calls per asset), vertices welded, normals outward, materials named after their role (`Blade_Head`, `Walls`, …). Output passes the Khronos glTF Validator with 0 errors / 0 warnings.

## Adding a generator
Each file in `src/generators/` default-exports `{ id, label, subtypes, params, subtypeDefaults, slotLabels, reference, generate(ctx) }`.
`generate` receives `{ subtype, p, rng, noise, mats, flat }` and returns a `THREE.Group` built with the `Builder` from `src/utils.js` (`b.box/cyl/…`, `loft`, `patch`, `tube`, `lathe`, then `b.finish(mats, …)`). Register it in `src/generators/index.js`.

Controls: orbit with mouse, `F` frames the asset.


## License
MIT, see [LICENSE](LICENSE). Generated `.glb` assets are yours to use in any project, commercial or not.
