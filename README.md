# IndieForge 3D — Procedural Asset Suite

Client-side procedural 3D asset generator (Vite + vanilla JS + Three.js) that exports game-ready `.GLB` files.
No backend, no paid APIs, no textures: host the `dist/` folder anywhere static (GitHub Pages, Cloudflare Pages, Itch.io HTML5).

## Run
```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # static site in dist/  (relative base, works from any sub-path)
npm test           # headless geometry checks on every generator
```

## Categories & sub-types
| Category | Sub-types | Origin (1 unit = 1 m, Y-up, +Z forward) |
|---|---|---|
| Weapons | Sword, Dagger, Axe, Battle Axe, War Hammer, Maul, Spear | Hand-grip centre; points +Y (or +Z via *Pointing Axis*) |
| Armor | Pauldron (mirrored pair), Helmet, Shield, Chestplate | Humanoid space: feet-centre, y = 0, 1.8 m character |
| Clothing | Cloak, Tunic, Belt & Pouches, Hat, Boots (pair) | Humanoid space (same as armor) |
| Buildings | Cottage, Tower, Market Stall, Wall Segment | Bottom-centre (y = 0) |
| Terrain | Oak, Pine, Boulder, Cliff Columns, Crystals, Mushrooms, Ground Tile | Bottom-centre (y = 0); tile edges are flat so tiles snap seamlessly |

## Export
* **Download .GLB** exports only the asset group (never lights, grid, wireframe or the humanoid reference).
* **Batch Export 5 Variations (.ZIP)** writes five `.glb` files (variation 1 = exactly what you see; 2-5 jitter parameters and seed) plus `manifest.json` with seed, params, triangle count and bounds.
* Meshes are merged per material (2-4 draw calls per asset), vertices welded, normals outward, materials named after their role (`Blade_Head`, `Walls`, …). Output passes the Khronos glTF Validator with 0 errors / 0 warnings.

## Adding a generator
Each file in `src/generators/` default-exports `{ id, label, subtypes, params, subtypeDefaults, slotLabels, reference, generate(ctx) }`.
`generate` receives `{ subtype, p, rng, noise, mats, flat }` and returns a `THREE.Group` built with the `Builder` from `src/utils.js` (`b.box/cyl/…`, `loft`, `patch`, `tube`, `lathe`, then `b.finish(mats, …)`). Register it in `src/generators/index.js`.

Controls: orbit with mouse, `F` frames the asset.
