// World Scene: a diorama that assembles terrain, trees, rocks, flora, ruins and a village from the other generators.
// Origin = scene centre at ground level (y = 0). 1 unit = 1 m. Everything is merged into 8 material slots.
import * as THREE from 'three';
import { Builder, makeRng, makeNoise, xf, V, lerp, clamp, smoothstep } from '../utils.js';
import terrain from './terrain.js';
import buildings from './buildings.js';

const TAU = Math.PI * 2;
// scene slots: 0 grass, 1 soil, 2 bark/timber, 3 foliage, 4 rock/stone, 5 walls/plaster, 6 roof, 7 water/accent
const D = { m0: 4, m1: 3, m2: 3, m3: 7 };
const MAP = {
  oak: { m0: 2, m1: 3, m2: 3, m3: 3 }, pine: { m0: 2, m1: 3, m2: 3, m3: 3 }, birch: { m0: 2, m1: 3, m2: 5, m3: 2 },
  palm: { m0: 2, m1: 3, m2: 3, m3: 2 }, deadtree: { m0: 2, m1: 2, m2: 2, m3: 2 }, bush: { m0: 2, m1: 3, m2: 3, m3: 7 },
  stump: { m0: 2, m1: 6, m2: 3, m3: 2 }, log: { m0: 2, m1: 6, m2: 3, m3: 2 },
  boulder: { m0: 4, m1: 4, m2: 3, m3: 4 }, cliff: { m0: 4, m1: 3, m2: 3, m3: 4 }, arch: { m0: 4, m1: 3, m2: 3, m3: 4 },
  pillar: { m0: 4, m1: 3, m2: 3, m3: 4 }, crystals: D, mushrooms: { m0: 2, m1: 6, m2: 5, m3: 5 },
  grass: { m0: 3, m1: 3, m2: 3, m3: 3 }, flowers: { m0: 1, m1: 7, m2: 3, m3: 6 },
  buildings: { m0: 5, m1: 6, m2: 2, m3: 4 },
};
const defaults = (gen, sub, over) => {
  const p = {};
  gen.params.forEach((d) => (p[d.key] = d.def));
  return Object.assign(p, gen.subtypeDefaults[sub] || {}, over);
};

export default {
  id: 'scene',
  label: 'Scene',
  defaultPreset: 'scene-meadow',
  reference: 'none',
  facetedDefault: true,
  slotLabels: ['Grass', 'Soil & Paths', 'Bark & Timber', 'Foliage', 'Rock & Stone', 'Walls', 'Roofs', 'Water & Accents'],
  subtypes: [['world', 'Village Valley'], ['wild', 'Wilderness'], ['ruins', 'Ancient Ruins']],
  params: [
    { key: 'size', label: 'Terrain Size (m)', min: 36, max: 120, step: 2, def: 64 },
    { key: 'hills', label: 'Hill Height', min: 0, max: 1, step: 0.01, def: 0.5 },
    { key: 'trees', label: 'Trees', min: 0, max: 200, step: 1, def: 60 },
    { key: 'rocks', label: 'Rocks & Boulders', min: 0, max: 40, step: 1, def: 14 },
    { key: 'flora', label: 'Flowers, Grass & Mushrooms', min: 0, max: 60, step: 1, def: 26 },
    { key: 'houses', label: 'Village Buildings', min: 0, max: 10, step: 1, def: 7 },
    { key: 'pond', label: 'Pond', type: 'toggle', def: 1 },
    { key: 'path', label: 'Dirt Path', type: 'toggle', def: 1 },
    { key: 'ruinsOn', label: 'Ruins (arch, pillars, crystals)', type: 'toggle', def: 1 },
    { key: 'fences', label: 'Fences & Props', type: 'toggle', def: 1 },
    { key: 'timeOfDay', label: 'Lighting (viewer)', type: 'select', def: 'golden', options: [['day', 'Midday'], ['golden', 'Golden Hour'], ['dusk', 'Dusk'], ['night', 'Moonlight']] },
    { key: 'detail', label: 'Ground Detail', min: 1, max: 3, step: 1, def: 2, advanced: true },
  ],
  subtypeDefaults: {
    world: {},
    wild: { houses: 0, trees: 90, rocks: 22, flora: 40, fences: 0, path: 0, hills: 0.75 },
    ruins: { houses: 0, trees: 30, rocks: 16, flora: 18, fences: 0, path: 1, ruinsOn: 1, hills: 0.4, timeOfDay: 'dusk' },
  },

  generate({ seed, subtype, p, rng, noise, mats, flat }) {
    const b = new Builder();
    const S = p.size, half = S / 2;
    const wild = subtype === 'wild', ruins = subtype === 'ruins';
    const rv = Math.min(15, S * 0.24); // village plateau radius
    const vx = ruins ? -half * 0.35 : 0, vz = ruins ? -half * 0.1 : 0;
    const hasVillage = p.houses > 0;
    const px = half * 0.42, pz = half * 0.3, rp = Math.max(3, S * 0.07); // pond
    const amp = 2 + p.hills * 14;
    const wl = -0.4;

    const hills = (x, z) => (noise.fbm(x * 0.028 + 11, z * 0.028 - 7, 0.5, 4) - 0.5) * 2 * amp + (noise.fbm(x * 0.09, z * 0.09, 3.3, 2) - 0.5) * 1.2;
    const height = (x, z) => {
      let h = hills(x, z);
      const edge = smoothstep(half * 0.6, half, Math.max(Math.abs(x), Math.abs(z)));
      h *= 1 - edge * 0.55;
      if (hasVillage || ruins) h = lerp(0.35, h, smoothstep(rv, rv + 11, Math.hypot(x - vx, z - vz)));
      if (p.pond) h = lerp(-1.3, h, smoothstep(rp * 0.55, rp * 1.5, Math.hypot(x - px, z - pz)));
      return h;
    };
    // dirt path polyline: village -> map edge
    const pathPts = [];
    if (p.path) {
      const ang = ruins ? Math.PI * 0.9 : 0.9;
      for (let i = 0; i <= 14; i++) {
        const t = i / 14, r = t * half * 1.6;
        pathPts.push([vx + Math.sin(ang + Math.sin(t * 4) * 0.35) * r, vz + Math.cos(ang + Math.sin(t * 4) * 0.35) * r]);
      }
    }
    const pathDist = (x, z) => {
      let m = 1e9;
      for (let i = 0; i < pathPts.length - 1; i++) {
        const [ax, az] = pathPts[i], [bx, bz] = pathPts[i + 1];
        const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
        m = Math.min(m, Math.hypot(x - ax - dx * t, z - az - dz * t));
      }
      return m;
    };

    /* ---------------- ground */
    const cell = [2.0, 1.2, 0.8][p.detail - 1];
    const N = Math.max(8, Math.round(S / cell));
    const hv = new Float32Array((N + 1) * (N + 1));
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) hv[j * (N + 1) + i] = height(-half + (i / N) * S, -half + (j / N) * S);
    const gx = (i) => -half + (i / N) * S;
    const H = (i, j) => hv[j * (N + 1) + i];
    const grass = [], soil = [];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const A = V(gx(i), H(i, j), gx(j)), B = V(gx(i + 1), H(i + 1, j), gx(j)), C = V(gx(i + 1), H(i + 1, j + 1), gx(j + 1)), E = V(gx(i), H(i, j + 1), gx(j + 1));
      for (const tri of [[A, E, C], [A, C, B]]) {
        const cx = (tri[0].x + tri[1].x + tri[2].x) / 3, cz = (tri[0].z + tri[1].z + tri[2].z) / 3, cy = (tri[0].y + tri[1].y + tri[2].y) / 3;
        const n = new THREE.Triangle(tri[0], tri[1], tri[2]).getNormal(new THREE.Vector3());
        const isSoil = n.y < 0.62 || cy < wl + 0.25 || (p.path && pathDist(cx, cz) < 1.25) || ((hasVillage || ruins) && Math.hypot(cx - vx, cz - vz) < rv * 0.35);
        (isSoil ? soil : grass).push(...tri[0].toArray(), ...tri[1].toArray(), ...tri[2].toArray());
      }
    }
    const mk = (arr) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3)); g.computeVertexNormals(); return g; };
    if (grass.length) b.add(mk(grass), 'm0');
    if (soil.length) b.add(mk(soil), 'm1');
    // diorama skirt + base (soil colour)
    const skirt = [];
    const base = -1.8;
    const wall = (get, outward) => {
      for (let k = 0; k < N; k++) {
        const a = get(k), c = get(k + 1);
        const ta = [a[0], a[1], a[2]], tc = [c[0], c[1], c[2]];
        const quad = outward ? [ta, [a[0], base, a[2]], [c[0], base, c[2]], ta, [c[0], base, c[2]], tc] : [ta, tc, [c[0], base, c[2]], ta, [c[0], base, c[2]], [a[0], base, a[2]]];
        quad.forEach((q) => skirt.push(...q));
      }
    };
    wall((k) => [gx(k), H(k, 0), -half], true);
    wall((k) => [gx(k), H(k, N), half], false);
    wall((k) => [-half, H(0, k), gx(k)], false);
    wall((k) => [half, H(N, k), gx(k)], true);
    skirt.push(-half, base, -half, half, base, -half, half, base, half, -half, base, -half, half, base, half, -half, base, half * 1 + 0 * 1);
    skirt.length -= 18; // drop the malformed bottom quad above; rebuilt below with correct winding
    skirt.push(-half, base, -half, -half, base, half, half, base, half, -half, base, -half, half, base, half, half, base, -half);
    const sg = mk(skirt).toNonIndexed ? mk(skirt) : mk(skirt);
    // orient skirt outward / bottom downward
    { const pa = sg.attributes.position, c = V(), n = new THREE.Triangle(), nn = V();
      for (let i = 0; i < pa.count; i += 3) {
        const t = new THREE.Triangle(V().fromBufferAttribute(pa, i), V().fromBufferAttribute(pa, i + 1), V().fromBufferAttribute(pa, i + 2));
        t.getNormal(nn);
        t.getMidpoint(c);
        const bottom = Math.abs(t.a.y - base) < 1e-6 && Math.abs(t.b.y - base) < 1e-6 && Math.abs(t.c.y - base) < 1e-6;
        const want = bottom ? V(0, -1, 0) : V(c.x, 0, c.z).normalize();
        if (nn.dot(want) < 0) { const x = pa.getX(i + 1), y = pa.getY(i + 1), z = pa.getZ(i + 1); pa.setXYZ(i + 1, pa.getX(i + 2), pa.getY(i + 2), pa.getZ(i + 2)); pa.setXYZ(i + 2, x, y, z); }
      }
      sg.computeVertexNormals(); }
    b.add(sg, 'm1');
    // pond water
    if (p.pond) {
      const wg = new THREE.CylinderGeometry(rp * 2.4, rp * 2.4, 0.12, 28);
      b.add(wg, 'm7', xf([px, wl, pz]));
    }

    /* ---------------- kit: generated once per variant, instanced across the map */
    const cache = new Map();
    const dummy = { m0: { name: 'm0' }, m1: { name: 'm1' }, m2: { name: 'm2' }, m3: { name: 'm3' } };
    const kit = (gen, sub, v, over = {}, mapKey = sub) => {
      const key = `${sub}:${v}`;
      if (!cache.has(key)) {
        const r = makeRng(`${seed}:scene:${key}`), nz = makeNoise(makeRng(`${seed}:scene:${key}:n`));
        const g = gen.generate({ seed: `${seed}:${key}`, subtype: sub, p: defaults(gen, sub, over), rng: r, noise: nz, mats: dummy, flat });
        const map = MAP[mapKey] || D;
        cache.set(key, g.children.map((m) => ['m' + map[m.material.name], m.geometry]));
      }
      return cache.get(key);
    };
    const put = (parts, x, z, rotY = 0, sc = 1, sink = 0.05, y = null) => {
      const yy = (y == null ? height(x, z) : y) - sink * sc;
      const m = xf([x, yy, z], [0, rotY, 0], [sc, sc, sc]);
      for (const [slot, geo] of parts) b.add(geo, slot, m);
    };

    const taken = [];
    const free = (x, z, r) => taken.every((t) => Math.hypot(t.x - x, t.z - z) > t.r + r);
    const claim = (x, z, r) => taken.push({ x, z, r });
    const margin = 3;
    const spot = (r, pred, tries = 40) => {
      for (let k = 0; k < tries; k++) {
        const x = rng.range(-half + margin, half - margin), z = rng.range(-half + margin, half - margin);
        if (!free(x, z, r) || !pred(x, z, height(x, z))) continue;
        return [x, z];
      }
      return null;
    };
    const onLand = (x, z, h) => h > wl + 0.5 && (!p.path || pathDist(x, z) > 2.2) && Math.hypot(x - px, z - pz) > (p.pond ? rp * 2.6 : 0);
    const outsideVillage = (x, z) => !(hasVillage || ruins) || Math.hypot(x - vx, z - vz) > rv + 2;
    const slopeAt = (x, z) => Math.hypot(height(x + 1, z) - height(x - 1, z), height(x, z + 1) - height(x, z - 1)) / 2;

    // keep out zones
    if (p.pond) claim(px, pz, rp * 2.4);
    if (hasVillage || ruins) claim(vx, vz, rv * 0.5);

    /* ---------------- village */
    if (hasVillage || ruins) {
      const order = ['cottage', 'tavern', 'cottage', 'barn', 'chapel', 'cottage', 'windmill', 'tower', 'shed', 'cottage'];
      const nB = ruins ? 0 : p.houses;
      for (let i = 0; i < nB; i++) {
        const sub = order[i % order.length];
        const a = (i / Math.max(5, nB)) * TAU + 0.5;
        const r = rv * (sub === 'windmill' || sub === 'tower' ? 0.95 : 0.72 + (i % 2) * 0.08);
        const x = vx + Math.sin(a) * r, z = vz + Math.cos(a) * r;
        const rot = Math.atan2(vx - x, vz - z);
        const parts = kit(buildings, sub, i % 2, { windows: 2 }, 'buildings');
        const sc = sub === 'tavern' ? 0.9 : 1;
        put(parts, x, z, rot, sc, 0.2, 0.35);
        claim(x, z, sub === 'tavern' ? 6 : sub === 'barn' ? 5.5 : sub === 'windmill' ? 4 : 4.2);
      }
      if (nB > 0 || ruins) {
        const well = kit(buildings, 'well', 0, {}, 'buildings');
        put(well, vx, vz, 0, 1, 0.1, 0.35);
        if (!ruins) {
          for (let i = 0; i < 2; i++) { const a = 1.2 + i * 2.1; put(kit(buildings, 'stall', 0, {}, 'buildings'), vx + Math.sin(a) * rv * 0.32, vz + Math.cos(a) * rv * 0.32, a + Math.PI, 1, 0.1, 0.35); }
        }
      }
      if (p.fences && !ruins && nB > 0) {
        for (let i = 0; i < 6; i++) { const a = 0.2 + i * 0.5 + 2.4; const x = vx + Math.sin(a) * (rv + 1.5), z = vz + Math.cos(a) * (rv + 1.5); if (p.path && pathDist(x, z) < 3) continue; put(kit(buildings, 'fence', 0, { width: 5 }, 'buildings'), x, z, a + Math.PI / 2, 1, 0.05); }
        if (nB > 3) put(kit(buildings, 'watchtower', 0, {}, 'buildings'), vx - rv * 1.15, vz + rv * 0.9, 0.8, 1, 0.3);
      }
    }
    if (p.pond && p.fences && !ruins) {
      put(kit(buildings, 'bridge', 0, { width: 3, depth: rp * 3 }, 'buildings'), px, pz + rp * 0.2, Math.PI / 2, 0.9, 0.6, wl + 0.1);
    }

    /* ---------------- ruins */
    if (p.ruinsOn) {
      const ax = ruins ? half * 0.45 : -half * 0.55, az = ruins ? half * 0.4 : -half * 0.5;
      const ah = height(ax, az);
      put(kit(terrain, 'arch', 0, { size: 5.5, density: 2 }), ax, az, 0.6, 1, 0.1, ah);
      claim(ax, az, 5);
      for (let i = 0; i < (ruins ? 7 : 3); i++) {
        const a = rng.range(0, TAU), r = rng.range(5, ruins ? 12 : 8);
        const x = ax + Math.sin(a) * r, z = az + Math.cos(a) * r;
        if (!free(x, z, 1.2) || Math.abs(x) > half - 2 || Math.abs(z) > half - 2) continue;
        put(kit(terrain, 'pillar', i % 2, { size: 3 + (i % 3) * 0.4, density: 1 }), x, z, rng.range(0, TAU), 1, 0.1);
        claim(x, z, 1.2);
      }
      put(kit(terrain, 'crystals', 0, { size: 2.2, count: 8 }), ax + 2.2, az - 1.5, 0, 1, 0.05);
      put(kit(terrain, 'crystals', 1, { size: 1.4, count: 6 }), ax - 2.8, az + 1.2, 1, 1, 0.05);
      claim(ax + 2.2, az - 1.5, 2);
    }

    /* ---------------- rocks */
    for (let i = 0; i < p.rocks; i++) {
      const big = i % 6 === 0;
      const s = spot(big ? 2.4 : 1.2, (x, z, h) => h > wl + 0.15 && outsideVillage(x, z));
      if (!s) continue;
      const v = i % 3;
      if (big && i % 12 === 0) put(kit(terrain, 'cliff', 0, { size: 5, density: 1 }), s[0], s[1], rng.range(0, TAU), 1.1, 0.4);
      else put(kit(terrain, 'boulder', v, { size: 1.2 + v * 0.6, props: 0, density: 1 }), s[0], s[1], rng.range(0, TAU), rng.range(0.7, 1.7), 0.2);
      claim(s[0], s[1], big ? 2.4 : 1.2);
    }

    /* ---------------- trees (forest zones driven by noise) */
    let placed = 0;
    for (let k = 0; k < p.trees * 4 && placed < p.trees; k++) {
      const x = rng.range(-half + margin, half - margin), z = rng.range(-half + margin, half - margin);
      const h = height(x, z);
      if (!onLand(x, z, h) || !outsideVillage(x, z) || slopeAt(x, z) > 0.75) continue;
      const zone = noise.fbm(x * 0.06 + 3, z * 0.06 - 2, 1.7, 3);
      if (rng() > 0.25 + zone * 0.95) continue;
      const nearPond = p.pond && Math.hypot(x - px, z - pz) < rp * 5;
      const sub = nearPond && rng() < 0.5 ? 'palm' : h > amp * 0.35 || zone > 0.62 ? 'pine' : zone < 0.42 ? 'birch' : rng() < 0.12 ? 'deadtree' : 'oak';
      const sizes = { oak: 6, pine: 9, birch: 7, palm: 6, deadtree: 5 };
      const r = sub === 'pine' ? 1.4 : 2.0;
      if (!free(x, z, r)) continue;
      put(kit(terrain, sub, (placed % 3), { size: sizes[sub], density: 1, displacement: 0.3 }), x, z, rng.range(0, TAU), rng.range(0.7, 1.35), 0.15);
      claim(x, z, r * 0.6);
      placed++;
    }
    // understorey: bushes, stumps, logs
    for (let i = 0; i < Math.round(p.trees * 0.25); i++) {
      const s = spot(1.2, (x, z, h) => onLand(x, z, h) && outsideVillage(x, z));
      if (!s) continue;
      const t = i % 4;
      const sub = t === 0 ? 'stump' : t === 1 ? 'log' : 'bush';
      put(kit(terrain, sub, i % 2, sub === 'bush' ? { size: 1.1, count: 5, density: 1 } : { density: 1 }), s[0], s[1], rng.range(0, TAU), rng.range(0.8, 1.3), 0.05);
      claim(s[0], s[1], 0.9);
    }

    /* ---------------- flora */
    for (let i = 0; i < p.flora; i++) {
      const s = spot(0.7, (x, z, h) => h > wl + 0.3 && (!p.path || pathDist(x, z) > 1.6) && Math.hypot(x - px, z - pz) > (p.pond ? rp * 2.3 : 0) && (!(hasVillage) || Math.hypot(x - vx, z - vz) > rv * 0.5));
      if (!s) continue;
      const t = i % 5;
      const sub = t < 2 ? 'grass' : t < 4 ? 'flowers' : 'mushrooms';
      const over = sub === 'grass' ? { size: 0.6, count: 7 } : sub === 'flowers' ? { size: 0.5, count: 6 } : { size: 0.5, count: 4 };
      put(kit(terrain, sub, i % 2, over), s[0], s[1], rng.range(0, TAU), rng.range(0.8, 1.5), 0.02);
      claim(s[0], s[1], 0.35);
    }

    return b.finish(mats, { flat, pivot: 'none', name: `Scene_${subtype}` });
  },
};
