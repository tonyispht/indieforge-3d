// Terrain assets: trees (oak / pine), boulders, basalt cliffs, crystals, mushrooms, ground tiles.
// Origin = bottom-centre (y = 0) so props snap onto game terrain. 1 unit = 1 m.
import * as THREE from 'three';
import { Builder, buildSolid, tube, lathe, loft, displace, xf, V, DEG, lerp, clamp, smoothstep } from '../utils.js';

const TREES = ['oak', 'pine', 'birch', 'palm', 'deadtree'];

export default {
  id: 'terrain',
  label: 'Terrain',
  defaultPreset: 'mossy-forest',
  reference: 'beside',
  facetedDefault: true,
  slotLabels: ['Bark / Rock', 'Foliage / Cap', 'Moss / Stem', 'Crystal / Spots'],
  subtypes: [
    ['oak', 'Oak Tree'], ['pine', 'Pine Tree'], ['boulder', 'Boulder'], ['cliff', 'Cliff Columns'],
    ['birch', 'Birch Tree'], ['palm', 'Palm Tree'], ['deadtree', 'Dead Tree'], ['bush', 'Bush'], ['cactus', 'Cactus'],
    ['stump', 'Tree Stump'], ['log', 'Fallen Log'], ['arch', 'Rock Arch'], ['pillar', 'Ruin Pillar'], ['stalagmite', 'Stalagmites'],
    ['grass', 'Grass Tuft'], ['flowers', 'Flower Patch'],
    ['crystals', 'Crystal Cluster'], ['mushrooms', 'Mushrooms'], ['tile', 'Ground Tile'],
  ],
  params: [
    { key: 'size', label: 'Overall Height / Size (m)', min: 0.1, max: 14, step: 0.05, def: 6 },
    { key: 'trunk', label: 'Trunk Thickness', min: 0.4, max: 2, step: 0.01, def: 1, for: TREES },
    { key: 'branchLevels', label: 'Branch Levels', min: 1, max: 4, step: 1, def: 3, for: ['oak'] },
    { key: 'spread', label: 'Branch / Cluster Spread', min: 0, max: 1, step: 0.01, def: 0.6, for: ['oak', 'crystals', 'mushrooms', 'cliff', 'bush', 'cactus', 'stalagmite', 'grass', 'flowers', 'deadtree'] },
    { key: 'clusters', label: 'Canopy Clusters / Tiers', min: 2, max: 24, step: 1, def: 10, for: TREES },
    { key: 'canopy', label: 'Canopy Size', min: 0.4, max: 2, step: 0.01, def: 1, for: TREES },
    { key: 'lean', label: 'Lean / Wind Bend', min: 0, max: 0.5, step: 0.01, def: 0.08, for: TREES },
    { key: 'count', label: 'Item Count', min: 1, max: 16, step: 1, def: 7, for: ['crystals', 'mushrooms', 'stalagmite', 'grass', 'flowers', 'cactus'] },
    { key: 'stretch', label: 'Vertical Stretch', min: 0.4, max: 2.5, step: 0.01, def: 1, for: ['boulder', 'arch', 'pillar'] },
    { key: 'tileSize', label: 'Tile Edge Length (m)', min: 1, max: 8, step: 0.5, def: 4, for: ['tile'] },
    { key: 'displacement', label: 'Displacement Noise', min: 0, max: 1, step: 0.01, def: 0.5 },
    { key: 'density', label: 'Poly Density (LOD)', min: 1, max: 4, step: 1, def: 2 },
    { key: 'props', label: 'Surface Props (tile / rock chips)', min: 0, max: 30, step: 1, def: 8, advanced: true, for: ['tile', 'boulder'] },
  ],
  subtypeDefaults: {
    oak: { size: 6, clusters: 10, canopy: 1, lean: 0.08, displacement: 0.35 },
    pine: { size: 8, clusters: 7, canopy: 1, lean: 0.04, displacement: 0.25 },
    boulder: { size: 2, displacement: 0.55, density: 2, props: 5 },
    cliff: { size: 5, spread: 0.7, displacement: 0.5, density: 2 },
    crystals: { size: 1.4, count: 7, spread: 0.5, displacement: 0.3 },
    mushrooms: { size: 0.8, count: 5, spread: 0.55, displacement: 0.3 },
    birch: { size: 7, clusters: 9, canopy: 0.85, lean: 0.06, trunk: 0.7, displacement: 0.3 },
    palm: { size: 6, clusters: 9, canopy: 1, lean: 0.25, trunk: 0.8, displacement: 0.2 },
    deadtree: { size: 5, clusters: 4, canopy: 1, lean: 0.12, trunk: 1.1, spread: 0.7, displacement: 0.3 },
    bush: { size: 1.1, count: 6, spread: 0.5, displacement: 0.4 },
    cactus: { size: 2, count: 3, spread: 0.5, displacement: 0.15 },
    stump: { size: 0.6, trunk: 1, displacement: 0.35 },
    log: { size: 3, trunk: 1, displacement: 0.3 },
    arch: { size: 4, stretch: 1, displacement: 0.45, density: 3 },
    pillar: { size: 3.2, stretch: 1, displacement: 0.35, density: 2 },
    stalagmite: { size: 1.8, count: 8, spread: 0.6, displacement: 0.25 },
    grass: { size: 0.5, count: 14, spread: 0.5, displacement: 0.3 },
    flowers: { size: 0.45, count: 9, spread: 0.7, displacement: 0.3 },
    tile: { size: 0.6, tileSize: 4, displacement: 0.5, density: 3, props: 10 },
  },

  generate({ subtype, p, rng, noise, mats, flat }) {
    const b = new Builder();
    const ctx = { b, p, rng, noise, det: p.density };
    switch (subtype) {
      case 'oak': oak(ctx); break;
      case 'pine': pine(ctx); break;
      case 'boulder': boulder(ctx); break;
      case 'cliff': cliff(ctx); break;
      case 'crystals': crystals(ctx); break;
      case 'mushrooms': mushrooms(ctx); break;
      default: if (EXTRA[subtype]) EXTRA[subtype](ctx); else tile(ctx);
    }
    return b.finish(mats, { flat, pivot: 'bottom', name: `Terrain_${subtype}` });
  },
};

const sides = (det) => [4, 5, 6, 8][clamp(det, 1, 4) - 1];

// Noisy low-poly blob (icosphere displaced by fbm) — foliage clumps and rocks.
function blob(noise, r, det, disp, stretch = 1, off = 0) {
  const g = new THREE.IcosahedronGeometry(1, Math.min(3, det - 1));
  return displace(g, (v) => {
    const n = noise.fbm(v.x * 1.4 + off, v.y * 1.4 + off * 0.7, v.z * 1.4 + off * 1.3, 2);
    v.multiplyScalar(r * (1 + (n - 0.5) * 2 * disp));
    v.y *= stretch;
  });
}

/* ------------------------------------------------------------------ trees */
function oak({ b, p, rng, noise, det }) {
  const H = p.size, th = p.trunk;
  const trunkH = H * 0.42, r0 = H * 0.035 * th;
  const anchors = [];
  const lean = V(rng.range(-1, 1), 0, rng.range(-1, 1)).normalize().multiplyScalar(p.lean * H * 0.3);

  const limb = (start, dir, len, r, level) => {
    const pts = [start.clone()];
    const n = 4;
    const d = dir.clone().normalize();
    let cur = start.clone();
    for (let i = 1; i <= n; i++) {
      d.x += rng.range(-0.12, 0.12) * (1 + p.spread);
      d.z += rng.range(-0.12, 0.12) * (1 + p.spread);
      d.normalize();
      cur = cur.clone().addScaledVector(d, len / n);
      pts.push(cur);
    }
    const rEnd = r * 0.55;
    b.add(tube(pts, (t) => lerp(r, rEnd, t), { sides: sides(det), segs: 6, smooth: true, capped: false }), 'm0');
    anchors.push({ p: cur.clone(), r, level });
    if (level < p.branchLevels) {
      const k = level === 0 ? rng.int(2, 3) : 2;
      for (let i = 0; i < k; i++) {
        const a = rng.range(0, Math.PI * 2) + i * 2.4;
        const tilt = lerp(0.35, 1.1, p.spread) * rng.range(0.7, 1.2);
        const nd = V(Math.sin(a) * Math.sin(tilt), Math.cos(tilt) * (1 - p.spread * 0.4) + 0.2, Math.cos(a) * Math.sin(tilt));
        const from = pts[Math.max(2, pts.length - 1 - (i % 2))];
        limb(from, nd, len * rng.range(0.55, 0.75), rEnd * 0.75, level + 1);
      }
    }
    if (level >= 1) anchors.push({ p: pts[3].clone(), r, level });
  };
  // root flare + trunk
  b.add(lathe([[r0 * 1.9, 0], [r0 * 1.35, trunkH * 0.06], [r0 * 1.05, trunkH * 0.2]], sides(det) + 1, true), 'm0');
  limb(V(0, trunkH * 0.18, 0), V(lean.x, 1, lean.z), trunkH * 0.85, r0 * 1.02, 0);
  // canopy
  const want = p.clusters;
  const pick = [];
  const pool = anchors.filter((a) => a.level >= 1 || anchors.length < 3);
  const src = pool.length ? pool : anchors;
  for (let i = 0; i < want; i++) pick.push(src[i % src.length]);
  pick.forEach((a, i) => {
    const jit = H * 0.07 * p.spread;
    const pos = a.p.clone().add(V(rng.range(-jit, jit), rng.range(-0.1, 0.35) * H * 0.1, rng.range(-jit, jit)));
    const r = H * 0.17 * p.canopy * rng.range(0.7, 1.15);
    b.add(blob(noise, r, det + 1, p.displacement, rng.range(0.75, 0.95), i * 3.1), i % 3 === 2 ? 'm2' : 'm1', xf(pos.toArray()));
  });
  // crown cap
  const top = anchors.reduce((m, a) => (a.p.y > m.p.y ? a : m), anchors[0]);
  b.add(blob(noise, H * 0.15 * p.canopy, det + 1, p.displacement, 0.85, 91), 'm1', xf([top.p.x, top.p.y + H * 0.06, top.p.z]));
}

function pine({ b, p, rng, noise, det }) {
  const H = p.size, th = p.trunk;
  const seg = 5 + det;
  const bend = (y) => V(Math.sin(y / H * 2) * p.lean * H * 0.15, y, 0);
  const trunkTop = H * 0.95;
  b.add(tube([bend(0), bend(trunkTop * 0.35), bend(trunkTop * 0.7), bend(trunkTop)], (t) => lerp(H * 0.03 * th, H * 0.006, t), { sides: sides(det), segs: 6, capped: false }), 'm0');
  b.add(lathe([[H * 0.062 * th, 0], [H * 0.04 * th, H * 0.05]], sides(det) + 1, true), 'm0');
  const tiers = p.clusters;
  const start = H * 0.16, end = H * 0.96;
  for (let i = 0; i < tiers; i++) {
    const t = i / Math.max(1, tiers - 1);
    const y = lerp(start, end - H * 0.14, t);
    const r = lerp(H * 0.3, H * 0.075, Math.pow(t, 0.9)) * p.canopy;
    const h = lerp(H * 0.3, H * 0.2, t);
    const g = new THREE.ConeGeometry(r, h, seg, 1, false);
    const gd = displace(g, (v) => {
      if (v.y < 0) {
        const n = noise.fbm(v.x * 2 + i * 7, 0, v.z * 2, 2);
        const s = 1 + (n - 0.5) * p.displacement * 1.6;
        v.x *= s; v.z *= s; v.y -= (n - 0.5) * p.displacement * h * 0.4;
      }
    });
    const c = bend(y);
    b.add(gd, i % 2 ? 'm2' : 'm1', xf([c.x, y + h * 0.45, 0], [0, rng.range(0, Math.PI), 0]));
  }
}

/* ------------------------------------------------------------------ rocks */
function boulder({ b, p, rng, noise, det }) {
  const R = p.size / 2;
  const cut = -0.38 * R;
  const g = displace(new THREE.IcosahedronGeometry(1, det), (v) => {
    const n = noise.fbm(v.x * 1.3 + 5, v.y * 1.3, v.z * 1.3, 3);
    const ridge = 1 - Math.abs(noise(v.x * 2.4 + 9, v.y * 2.4, v.z * 2.4) * 2 - 1);
    const s = R * (1 + (n - 0.5) * 1.6 * p.displacement + ridge * 0.25 * p.displacement);
    v.multiplyScalar(s);
    v.y *= p.stretch;
    v.x *= 1.1; // slightly oblong
    if (v.y < cut) v.y = cut;
  });
  b.add(g, 'm0', xf([0, 0, 0]));
  // moss cap
  const moss = displace(new THREE.IcosahedronGeometry(1, Math.max(1, det - 1)), (v) => {
    const n = noise.fbm(v.x * 1.7 + 30, v.y * 1.7, v.z * 1.7, 2);
    v.multiplyScalar(R * 0.72 * (1 + (n - 0.5) * p.displacement));
    v.y = Math.max(v.y * 0.35, 0) * p.stretch;
  });
  b.add(moss, 'm2', xf([-R * 0.08, R * 0.5 * p.stretch, 0]));
  // chips
  const n = p.props;
  for (let i = 0; i < n; i++) {
    const a = (i / Math.max(1, n)) * Math.PI * 2 + rng.range(-0.3, 0.3);
    const d = R * rng.range(1.05, 1.9);
    const s = R * rng.range(0.07, 0.22);
    b.add(blob(noise, s, Math.max(1, det - 1), p.displacement, 0.7, i * 5), 'm0', xf([Math.cos(a) * d * 1.1, s * 0.15, Math.sin(a) * d]));
  }
}

function cliff({ b, p, rng, noise, det }) {
  const H = p.size, rings = det + 1;
  const spreadR = H * (0.28 + 0.55 * p.spread);
  const add = (x, z, h, r, ang) => {
    const g = new THREE.CylinderGeometry(r * 0.88, r, h, 6, 1, false);
    const gd = displace(g, (v) => {
      if (v.y > 0) v.y += (noise(v.x * 3 + x, 0, v.z * 3 + z) - 0.5) * r * 1.3 * p.displacement + v.x * 0.25 * p.displacement;
    });
    b.add(gd, h > H * 0.55 ? 'm0' : 'm0', xf([x, h / 2 - 0.02, z], [0, ang, 0]));
    if (h > H * 0.2 && rng.chance(0.55)) b.add(blob(noise, r * 0.55, Math.max(2, det), 0.4, 0.4, x), 'm2', xf([x, h - 0.02, z]));
  };
  add(0, 0, H, spreadR * 0.34, rng.range(0, 1));
  for (let ring = 1; ring <= rings; ring++) {
    const cnt = 5 + ring * 3;
    const rr = (ring / rings) * spreadR;
    for (let i = 0; i < cnt; i++) {
      const a = (i / cnt) * Math.PI * 2 + rng.range(-0.2, 0.2) + ring;
      const fall = 1 - Math.pow(ring / (rings + 0.6), 1.3);
      const n = 0.55 + 0.9 * noise.fbm(Math.cos(a) * 2 + ring, ring, Math.sin(a) * 2, 2);
      const h = Math.max(H * 0.1, H * fall * n * rng.range(0.55, 1));
      add(Math.cos(a) * rr * rng.range(0.9, 1.1), Math.sin(a) * rr * rng.range(0.9, 1.1), h, (spreadR / rings) * rng.range(0.3, 0.46), rng.range(0, 1));
    }
  }
}

/* ------------------------------------------------------------------ crystals & mushrooms */
function crystals({ b, p, rng, noise, det }) {
  const H = p.size, n = p.count;
  const baseR = H * (0.2 + 0.5 * p.spread);
  b.add(displace(new THREE.CylinderGeometry(baseR * 0.85, baseR * 1.1, H * 0.1, 7 + det), (v) => {
    v.x += (noise(v.x * 4, 0, v.z * 4) - 0.5) * baseR * 0.3 * p.displacement * 2;
    v.z += (noise(v.x * 4 + 7, 0, v.z * 4) - 0.5) * baseR * 0.3 * p.displacement * 2;
  }), 'm0', xf([0, H * 0.05, 0]));
  for (let i = 0; i < n; i++) {
    const main = i === 0;
    const a = rng.range(0, Math.PI * 2);
    const d = main ? 0 : baseR * rng.range(0.25, 0.9) * (0.4 + p.spread);
    const h = (main ? 1 : rng.range(0.3, 0.75)) * H;
    const r = h * rng.range(0.07, 0.11) * (main ? 1.2 : 1);
    const tilt = main ? rng.range(0, 0.12) : lerp(0.15, 0.55, d / (baseR * 1.2)) + rng.range(0, 0.25);
    const prof = [[r, 0], [r * 1.05, h * 0.62], [r * 0.65, h * 0.82], [0, h]];
    const geo = lathe(prof, 6, false);
    const g2 = p.displacement > 0.05 ? displace(geo, (v) => { v.x += (noise(v.y * 3 + i, 0, 0) - 0.5) * r * 0.25 * p.displacement; }) : geo;
    b.add(g2, i % 4 === 3 ? 'm2' : 'm3', xf([Math.cos(a) * d, H * 0.08, Math.sin(a) * d], [Math.sin(a) * tilt, rng.range(0, 3), -Math.cos(a) * tilt]));
  }
}

function mushrooms({ b, p, rng, noise, det }) {
  const H = p.size, n = p.count;
  const seg = 5 + det * 2;
  const base = H * (0.25 + 0.7 * p.spread);
  for (let i = 0; i < n; i++) {
    const a = i === 0 ? 0 : rng.range(0, Math.PI * 2);
    const d = i === 0 ? 0 : base * rng.range(0.35, 1);
    const s = i === 0 ? 1 : rng.range(0.35, 0.8);
    const h = H * s, sr = h * 0.09, cr = h * rng.range(0.28, 0.4);
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    const lean = rng.range(-0.12, 0.12);
    const tf = xf([x, 0, z], [lean, rng.range(0, 6), lean * 0.7]);
    b.add(lathe([[sr * 1.5, 0], [sr * 1.05, h * 0.2], [sr * 0.85, h * 0.55], [sr, h * 0.72]], seg, true), 'm2', tf);
    const capProf = [[sr, h * 0.62], [cr * 0.55, h * 0.58], [cr * 0.95, h * 0.64], [cr, h * 0.72], [cr * 0.88, h * 0.86], [cr * 0.55, h * 0.96], [cr * 0.2, h * 1.02], [0, h * 1.03]];
    const cap = displace(lathe(capProf, seg, false), (v) => { const k = 1 + (noise(v.x * 6 + i, v.y * 6, v.z * 6) - 0.5) * p.displacement * 0.25; v.x *= k; v.z *= k; });
    b.add(cap, 'm1', tf);
    const spots = rng.int(3, 6);
    for (let k = 0; k < spots; k++) {
      const aa = rng.range(0, Math.PI * 2), rr = cr * rng.range(0.25, 0.6);
      const yy = h * (1.0 - 0.18 * (rr / cr)) + h * 0.01;
      const sp = new THREE.Vector3(Math.cos(aa) * rr, yy, Math.sin(aa) * rr).applyMatrix4(tf);
      b.ico('m3', cr * 0.11, 0, sp.toArray(), [1, 0.5, 1]);
    }
  }
}

/* ------------------------------------------------------------------ ground tile */
function tile({ b, p, rng, noise, det }) {
  const S = p.tileSize, thick = p.size, n = [4, 8, 14, 22][det - 1];
  const half = S / 2;
  const edge = (u, v) => {
    const e = Math.min(u, 1 - u, v, 1 - v);
    return smoothstep(0, 0.2, e); // 0 at the border => tiles snap seamlessly
  };
  const hAt = (u, v) => thick + (noise.fbm(u * 3.2, v * 3.2, 0.5, 3) - 0.5) * 2 * p.displacement * thick * 1.1 * edge(u, v);
  const cols = n + 1;
  const pos = [];
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) pos.push(-half + (i / n) * S, hAt(i / n, j / n), -half + (j / n) * S);
  const top = [];
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const a = j * cols + i, c = j * cols + i + 1, d = (j + 1) * cols + i + 1, e = (j + 1) * cols + i;
      top.push(a, e, d, a, d, c);
    }
  b.add(buildSolid(pos, top, [], false), 'm1');
  // dirt skirt + bottom (shares border heights)
  const sp = [], st = [];
  const addWall = (pts) => {
    const base = sp.length / 3;
    pts.forEach(([x, y, z]) => sp.push(x, y, z, x, 0, z));
    for (let k = 0; k < pts.length - 1; k++) {
      const a = base + k * 2, bb = a + 1, c = a + 2, d = a + 3;
      st.push(a, bb, d, a, d, c);
    }
  };
  const row = (j) => Array.from({ length: n + 1 }, (_, i) => [pos[(j * cols + i) * 3], pos[(j * cols + i) * 3 + 1], pos[(j * cols + i) * 3 + 2]]);
  const col = (i) => Array.from({ length: n + 1 }, (_, j) => [pos[(j * cols + i) * 3], pos[(j * cols + i) * 3 + 1], pos[(j * cols + i) * 3 + 2]]);
  addWall(row(0)); addWall(row(n).reverse()); addWall(col(0).reverse()); addWall(col(n));
  const bi = sp.length / 3;
  sp.push(-half, 0, -half, half, 0, -half, half, 0, half, -half, 0, half);
  st.push(bi, bi + 1, bi + 2, bi, bi + 2, bi + 3);
  // orient the skirt by comparing against the up-facing top (skirt faces must point outward)
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  sg.setIndex(st);
  const ng = sg.toNonIndexed();
  ng.computeVertexNormals();
  // fix: wall normals must point away from tile centre, bottom must point down
  const pa = ng.attributes.position, na = ng.attributes.normal;
  const c = new THREE.Vector3(), nn = new THREE.Vector3();
  for (let i = 0; i < pa.count; i += 3) {
    c.set((pa.getX(i) + pa.getX(i + 1) + pa.getX(i + 2)) / 3, (pa.getY(i) + pa.getY(i + 1) + pa.getY(i + 2)) / 3, (pa.getZ(i) + pa.getZ(i + 1) + pa.getZ(i + 2)) / 3);
    nn.fromBufferAttribute(na, i);
    const isBottom = Math.abs(pa.getY(i)) < 1e-6 && Math.abs(pa.getY(i + 1)) < 1e-6 && Math.abs(pa.getY(i + 2)) < 1e-6;
    const want = isBottom ? V(0, -1, 0) : V(c.x, 0, c.z).normalize();
    if (nn.dot(want) < 0) {
      for (const a of ['position', 'normal']) {
        const at = ng.attributes[a];
        const x = at.getX(i + 1), y = at.getY(i + 1), z = at.getZ(i + 1);
        at.setXYZ(i + 1, at.getX(i + 2), at.getY(i + 2), at.getZ(i + 2));
        at.setXYZ(i + 2, x, y, z);
      }
    }
  }
  ng.computeVertexNormals();
  b.add(ng, 'm0');
  // props: pebbles / grass tufts / flowers
  const cnt = p.props;
  for (let i = 0; i < cnt; i++) {
    const x = rng.range(-half * 0.8, half * 0.8), z = rng.range(-half * 0.8, half * 0.8);
    const u = (x + half) / S, v = (z + half) / S;
    const y = hAt(u, v);
    const kind = i % 3;
    if (kind === 0) b.add(blob(noise, 0.07 + rng.range(0, 0.1), 1, 0.4, 0.6, i), 'm0', xf([x, y, z]));
    else if (kind === 1) {
      for (let k = 0; k < 3; k++) b.cone('m2', 0.03, 0.22 + rng.range(0, 0.12), 3, [x + k * 0.04, y + 0.1, z + (k % 2) * 0.03], [rng.range(-0.25, 0.25), 0, rng.range(-0.25, 0.25)]);
    } else {
      b.cyl('m2', 0.008, 0.01, 0.2, 3, [x, y + 0.1, z]);
      b.ico('m3', 0.045, 0, [x, y + 0.22, z], [1, 0.7, 1]);
    }
  }
}

/* ================================================================ extra terrain builders */
const TAU = Math.PI * 2;

function birch(c) {
  const { b, p, rng, noise, det } = c;
  const H = p.size, r0 = H * 0.022 * p.trunk;
  const lean = V(rng.range(-1, 1), 0, rng.range(-1, 1)).normalize().multiplyScalar(p.lean * H * 0.3);
  const pts = [V(0, 0, 0), V(lean.x * 0.3, H * 0.3, lean.z * 0.3), V(lean.x * 0.7, H * 0.65, lean.z * 0.7), V(lean.x, H * 0.92, lean.z)];
  b.add(tube(pts, (t) => lerp(r0, r0 * 0.35, t), { sides: sides(det) + 1, segs: 8, capped: false }), 'm2');
  for (let i = 0; i < 9; i++) { // dark bark marks
    const y = H * (0.06 + i * 0.085), a = rng.range(0, TAU), rr = r0 * lerp(1, 0.55, y / H) * 1.02;
    b.box('m0', [rr * 0.9, H * 0.012, rr * 0.5], [lean.x * (y / H) + Math.cos(a) * rr * 0.55, y, lean.z * (y / H) + Math.sin(a) * rr * 0.55], [0, -a, 0]);
  }
  const anchors = [];
  for (let i = 0; i < p.clusters; i++) {
    const t = lerp(0.45, 0.95, i / Math.max(1, p.clusters - 1)), a = i * 2.4 + rng.range(0, 0.6);
    const len = H * lerp(0.28, 0.1, t);
    const st = V(lean.x * t, H * t, lean.z * t), en = st.clone().add(V(Math.cos(a) * len, len * 0.55, Math.sin(a) * len));
    b.limb('m2', st, en, r0 * 0.3, r0 * 0.15, 4);
    anchors.push(en);
  }
  anchors.forEach((a, i) => b.add(blob(noise, H * 0.1 * p.canopy * rng.range(0.8, 1.2), det + 1, p.displacement, 0.85, i * 2.3), 'm1', xf(a.toArray())));
  b.add(blob(noise, H * 0.11 * p.canopy, det + 1, p.displacement, 0.85, 7), 'm1', xf([lean.x, H * 1.0, lean.z]));
}

function palm(c) {
  const { b, p, rng, det } = c;
  const H = p.size, r0 = H * 0.03 * p.trunk;
  const dir = rng.range(0, TAU), bend = p.lean * H;
  const at = (t) => V(Math.cos(dir) * bend * t * t, H * t, Math.sin(dir) * bend * t * t);
  const pts = [0, 0.25, 0.5, 0.75, 1].map(at);
  b.add(tube(pts, (t) => lerp(r0 * 1.3, r0 * 0.7, t), { sides: sides(det) + 2, segs: 10, capped: false }), 'm0');
  for (let i = 1; i < 16; i++) { const q = at(i / 16); b.cyl('m0', r0 * 1.0, r0 * 1.1, H * 0.014, sides(det) + 2, q.toArray()); }
  const top = at(1), n = Math.max(5, p.clusters);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rng.range(-0.2, 0.2), len = H * 0.45 * p.canopy * rng.range(0.85, 1.1);
    const droop = rng.range(0.35, 0.6);
    const lp = [];
    for (let k = 0; k <= 6; k++) { const t = k / 6; lp.push(V(Math.cos(a) * len * t, Math.sin(Math.PI * 0.3 * (1 - t)) * len * 0.35 - droop * len * t * t * 0.9, Math.sin(a) * len * t).add(top)); }
    b.add(tube(lp, (t) => lerp(0.02, 0.004, t), { sides: 3, segs: 6 }), 'm0');
    const w = len * 0.17, N = 5;
    const sp = [], tri = [];
    for (let k = 0; k <= N; k++) {
      const t = k / N, pt = lp[Math.min(6, Math.round(t * 6))];
      const ww = w * Math.sin(Math.PI * (0.15 + 0.85 * t)) * (1 - t * 0.5) + 0.002;
      const nx = -Math.sin(a), nz = Math.cos(a);
      sp.push(pt.x + nx * ww, pt.y - ww * 0.55, pt.z + nz * ww, pt.x, pt.y, pt.z, pt.x - nx * ww, pt.y - ww * 0.55, pt.z - nz * ww);
    }
    for (let k = 0; k < N; k++) for (let j = 0; j < 2; j++) {
      const a0 = k * 3 + j, a1 = a0 + 1, b0 = a0 + 3, b1 = a1 + 3;
      tri.push(a0, a1, b1, a0, b1, b0);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); g.setIndex(tri);
    const g2 = g.toNonIndexed(); g2.computeVertexNormals();
    b.add(g2, 'm1');
    const back = g2.clone(); const pa = back.attributes.position;
    for (let i2 = 0; i2 < pa.count; i2 += 3) { const x = pa.getX(i2 + 1), y = pa.getY(i2 + 1), z = pa.getZ(i2 + 1); pa.setXYZ(i2 + 1, pa.getX(i2 + 2), pa.getY(i2 + 2), pa.getZ(i2 + 2)); pa.setXYZ(i2 + 2, x, y, z); }
    back.computeVertexNormals(); b.add(back, 'm1');
  }
  for (let i = 0; i < 3; i++) b.ico('m3', H * 0.03, 0, top.clone().add(V(Math.cos(i * 2.1) * H * 0.03, -H * 0.03, Math.sin(i * 2.1) * H * 0.03)).toArray());
}

function deadtree(c) {
  const { b, p, rng, det } = c;
  const H = p.size, r0 = H * 0.035 * p.trunk;
  const lean = V(rng.range(-1, 1), 0, rng.range(-1, 1)).normalize().multiplyScalar(p.lean * H * 0.4);
  b.add(lathe([[r0 * 2.0, 0], [r0 * 1.3, H * 0.05], [r0 * 1.05, H * 0.12]], sides(det) + 1, true), 'm0');
  const limb = (st, d, len, r, lvl) => {
    const pts = [st.clone()]; let cur = st.clone(); const dd = d.clone().normalize();
    for (let i = 1; i <= 4; i++) { dd.x += rng.range(-0.25, 0.25); dd.z += rng.range(-0.25, 0.25); dd.normalize(); cur = cur.clone().addScaledVector(dd, len / 4); pts.push(cur); }
    b.add(tube(pts, (t) => lerp(r, r * 0.2, t), { sides: 5, segs: 5, capped: false }), 'm0');
    if (lvl < 3) { const k = 2 + (lvl === 0 ? 1 : 0); for (let i = 0; i < k; i++) {
      const a = rng.range(0, TAU), tilt = rng.range(0.5, 1.2);
      limb(pts[2 + (i % 2)], V(Math.sin(a) * Math.sin(tilt), Math.cos(tilt) + 0.3, Math.cos(a) * Math.sin(tilt)), len * rng.range(0.5, 0.7), r * 0.5, lvl + 1); } }
  };
  limb(V(0, H * 0.1, 0), V(lean.x, 1, lean.z), H * 0.55, r0, 0);
  const jag = V(lean.x, H * 0.62, lean.z);
  b.cone('m0', r0 * 0.5, H * 0.1, 5, jag.toArray(), [rng.range(-0.2, 0.2), 0, rng.range(-0.2, 0.2)]);
}

function bush(c) {
  const { b, p, rng, noise, det } = c;
  const H = p.size, base = H * (0.35 + 0.6 * p.spread);
  for (let i = 0; i < p.count; i++) {
    const a = rng.range(0, TAU), d = i === 0 ? 0 : base * rng.range(0.3, 1), r = H * rng.range(0.28, 0.45);
    b.add(blob(noise, r, det + 1, p.displacement, rng.range(0.7, 0.95), i * 2.7), i % 3 === 2 ? 'm2' : 'm1', xf([Math.cos(a) * d, r * 0.75, Math.sin(a) * d]));
  }
  for (let i = 0; i < 6; i++) { const a = rng.range(0, TAU), d = base * rng.range(0.2, 0.9); b.ico('m3', H * 0.035, 0, [Math.cos(a) * d, H * rng.range(0.4, 0.8), Math.sin(a) * d]); }
}

function cactus(c) {
  const { b, p, rng, det } = c;
  const H = p.size, r = H * 0.09, sg = 8 + det * 2;
  const col = (x, z, h, rr) => {
    b.add(lathe([[rr * 0.95, 0], [rr, h * 0.1], [rr, h * 0.88], [rr * 0.7, h * 0.97], [0.001, h]], sg, true), 'm1', xf([x, 0, z]));
    for (let i = 0; i < 8; i++) { const yy = h * (0.15 + 0.7 * (i / 8)); b.cone('m2', rr * 0.1, rr * 0.35, 3, [x + rr, yy, z], [0, 0, -Math.PI / 2]); b.cone('m2', rr * 0.1, rr * 0.35, 3, [x - rr, yy, z], [0, 0, Math.PI / 2]); }
  };
  col(0, 0, H, r);
  const arms = Math.max(0, p.count - 1);
  for (let i = 0; i < arms; i++) {
    const a = (i / Math.max(1, arms)) * TAU + rng.range(0, 1), yy = H * rng.range(0.35, 0.6), out = r * 2.6, rr = r * 0.65, up = H * rng.range(0.25, 0.4);
    const c0 = V(0, yy, 0), c1 = V(Math.cos(a) * out, yy, Math.sin(a) * out);
    b.limb('m1', c0, c1, rr, rr, sg, false);
    b.sphere('m1', rr, sg, 6, c1.toArray());
    b.add(lathe([[rr * 0.95, 0], [rr, up * 0.1], [rr, up * 0.85], [rr * 0.6, up * 0.97], [0.001, up]], sg, true), 'm1', xf([c1.x, yy, c1.z]));
  }
  b.ico('m3', r * 0.4, 0, [0, H + r * 0.1, 0]);
}

function stump({ b, p, rng, noise, det }) {
  const H = p.size, R = H * 0.55 * p.trunk, sg = 8 + det * 3;
  const prof = [[R * 1.5, 0], [R * 1.12, H * 0.2], [R * 1.0, H * 0.7], [R * 0.97, H]];
  const g = displace(lathe(prof, sg, false), (v) => { const k = 1 + (noise(v.x * 3, v.y * 3, v.z * 3) - 0.5) * p.displacement * 0.4; v.x *= k; v.z *= k; });
  b.add(g, 'm0');
  b.add(new THREE.CircleGeometry(R * 0.97, sg).rotateX(-Math.PI / 2), 'm1', xf([0, H + 0.002, 0]));
  for (let i = 1; i <= 3; i++) b.add(new THREE.RingGeometry(R * 0.17 * i, R * 0.17 * i + R * 0.02, sg).rotateX(-Math.PI / 2), 'm0', xf([0, H + 0.004, 0]));
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + rng.range(0, 1); b.limb('m0', V(Math.cos(a) * R, H * 0.1, Math.sin(a) * R), V(Math.cos(a) * R * 2.0, 0, Math.sin(a) * R * 2.0), R * 0.3, R * 0.12, 5, false); }
  for (let i = 0; i < 3; i++) { const a = rng.range(0, TAU); b.add(blob(noise, R * 0.25, 2, 0.4, 0.5, i), 'm2', xf([Math.cos(a) * R * 0.8, H * 0.98, Math.sin(a) * R * 0.8])); }
}

function log({ b, p, rng, noise, det }) {
  const L = p.size, R = L * 0.075 * p.trunk, sg = 8 + det * 3;
  const g = displace(new THREE.CylinderGeometry(R, R * 1.1, L, sg, 6, false).toNonIndexed(), (v) => { const k = 1 + (noise(v.x * 3, v.y * 3, v.z * 3) - 0.5) * p.displacement * 0.35; v.x *= k; v.z *= k; });
  b.add(g, 'm0', xf([0, R, 0], [0, 0, Math.PI / 2]));
  for (const s of [-1, 1]) for (let i = 1; i <= 3; i++)
    b.add(new THREE.RingGeometry(R * 0.2 * i, R * 0.2 * i + R * 0.025, sg).rotateY(s * Math.PI / 2), 'm1', xf([s * (L / 2 + 0.003 + i * 0.0003), R, 0]));
  b.add(new THREE.CircleGeometry(R * 0.98, sg).rotateY(Math.PI / 2), 'm1', xf([L / 2 + 0.002, R, 0]));
  b.add(new THREE.CircleGeometry(R * 1.08, sg).rotateY(-Math.PI / 2), 'm1', xf([-L / 2 - 0.002, R, 0]));
  for (let i = 0; i < 3; i++) { const x = rng.range(-L * 0.35, L * 0.35); b.limb('m0', V(x, R * 1.6, rng.range(-1, 1) * R * 0.3), V(x + rng.range(-0.1, 0.1), R * 2.3, R * rng.range(0.5, 1.2) * (i % 2 ? 1 : -1)), R * 0.15, R * 0.05, 5); }
  for (let i = 0; i < 4; i++) b.add(blob(noise, R * 0.3, 2, 0.4, 0.4, i), 'm2', xf([rng.range(-L * 0.4, L * 0.4), R * 1.85, rng.range(-R * 0.5, R * 0.5)]));
}

function pillar({ b, p, rng, noise, det }) {
  const H = p.size, R = H * 0.07 * p.stretch, sg = 8;
  const brk = rng.range(0.7, 1.0);
  b.cyl('m0', R * 1.5, R * 1.7, H * 0.06, sg, [0, H * 0.03, 0]);
  b.cyl('m0', R * 1.3, R * 1.4, H * 0.06, sg, [0, H * 0.09, 0]);
  const sh = H * 0.8 * brk;
  const body = displace(new THREE.CylinderGeometry(R * 0.9, R, sh, sg * 2, 6, false).toNonIndexed(), (v) => { const k = 1 + (noise(v.x * 4, v.y * 4, v.z * 4) - 0.5) * p.displacement * 0.12; v.x *= k; v.z *= k; if (v.y > sh * 0.4) v.y -= Math.max(0, noise(v.x * 3, 1, v.z * 3) - 0.4) * sh * 0.25 * p.displacement * 2; });
  b.add(body, 'm0', xf([0, H * 0.12 + sh / 2, 0]));
  for (let i = 0; i < sg; i++) { const a = (i / sg) * TAU; b.box('m0', [R * 0.1, sh * 0.96, R * 0.1], [Math.cos(a) * R * 0.97, H * 0.12 + sh / 2, Math.sin(a) * R * 0.97], [0, -a, 0]); }
  if (brk > 0.92) { b.cyl('m0', R * 1.25, R * 0.95, H * 0.06, sg, [0, H * 0.12 + sh + H * 0.03, 0]); b.box('m0', [R * 3, H * 0.05, R * 3], [0, H * 0.12 + sh + H * 0.085, 0]); }
  else for (let i = 0; i < 3; i++) b.add(blob(noise, R * 0.55, 2, 0.5, 0.6, i), 'm0', xf([rng.range(-1, 1) * R * 2.2, R * 0.3, rng.range(-1, 1) * R * 2.2 + R * 1.5]));
  for (let i = 0; i < 4; i++) { const a = rng.range(0, TAU); b.add(blob(noise, R * 0.35, 2, 0.4, 0.4, i), 'm2', xf([Math.cos(a) * R * 1.3, H * rng.range(0.1, 0.5), Math.sin(a) * R * 1.3])); }
}

function arch({ b, p, rng, noise, det }) {
  const H = p.size, W = H * 0.9 * p.stretch, T = H * 0.22, D = H * 0.3, n = [10, 14, 18, 24][det - 1];
  const rows = [], inner = W * 0.28, outer = W * 0.5;
  const pos = [], idx = [];
  const seg = 14;
  const prof = (i) => { const a = Math.PI * (i / n); return [Math.cos(a), Math.sin(a)]; };
  // build as lofted rings along the arch curve
  const rings = [];
  for (let i = 0; i <= n; i++) {
    const [cx, cy] = prof(i);
    const cxp = cx * (inner + outer) / 2, cyp = cy * H * 0.75;
    const th = lerp(T, T * 0.7, Math.sin(Math.PI * i / n)); // pier thicker than keystone
    const ring = [];
    for (let k = 0; k < seg; k++) {
      const a = (k / seg) * TAU, u = Math.cos(a), v = Math.sin(a);
      const nx = noise(cxp * 2 + u, cyp * 2 + v, i * 0.5) - 0.5;
      const tx = -Math.sin(Math.PI * i / n), ty = Math.cos(Math.PI * i / n);
      const radial = V(cx, cy, 0).normalize();
      const off = radial.multiplyScalar(u * (outer - inner) * 0.5 * (1 + nx * p.displacement));
      ring.push(V(cxp + off.x, cyp + off.y, v * D * 0.5 * (1 + nx * p.displacement)));
    }
    rings.push(ring);
  }
  b.add(loft(rings, { caps: [true, true], smooth: false }), 'm0');
  b.add(blob(noise, W * 0.18, det + 1, p.displacement, 0.45, 3), 'm0', xf([-(inner + outer) / 2 - W * 0.04, W * 0.07, 0]));
  b.add(blob(noise, W * 0.16, det + 1, p.displacement, 0.45, 5), 'm0', xf([(inner + outer) / 2 + W * 0.05, W * 0.06, W * 0.04]));
  for (let i = 0; i < 5; i++) { const a = rng.range(0.4, 2.7); b.add(blob(noise, T * 0.3, 2, 0.4, 0.5, i), 'm1', xf([Math.cos(a) * (inner + outer) / 2, Math.sin(a) * H * 0.75 + T * 0.35, rng.range(-1, 1) * D * 0.2])); }
}

function stalagmite({ b, p, rng, noise, det }) {
  const H = p.size, n = p.count, sg = 5 + det;
  for (let i = 0; i < n; i++) {
    const a = rng.range(0, TAU), d = i === 0 ? 0 : H * (0.1 + 0.7 * p.spread) * rng.range(0.4, 1);
    const h = H * (i === 0 ? 1 : rng.range(0.25, 0.8)), r = h * rng.range(0.1, 0.18);
    const g = displace(lathe([[r * 1.4, 0], [r, h * 0.2], [r * 0.7, h * 0.55], [r * 0.35, h * 0.85], [0.001, h]], sg, false), (v) => { const k = 1 + (noise(v.x * 5 + i, v.y * 5, v.z * 5) - 0.5) * p.displacement * 0.5; v.x *= k; v.z *= k; });
    b.add(g, i % 4 === 3 ? 'm2' : 'm0', xf([Math.cos(a) * d, 0, Math.sin(a) * d], [rng.range(-0.05, 0.05), 0, rng.range(-0.05, 0.05)]));
  }
  for (let i = 0; i < 4; i++) { const a = rng.range(0, TAU); b.ico('m3', H * 0.03, 0, [Math.cos(a) * H * 0.3, H * 0.02, Math.sin(a) * H * 0.3], [1, 0.6, 1]); }
}

function grass({ b, p, rng }) {
  const H = p.size, n = p.count * 4, R = H * (0.3 + 0.6 * p.spread);
  for (let i = 0; i < n; i++) {
    const a = rng.range(0, TAU), d = R * Math.sqrt(rng.next ? rng.next() : Math.random()) * 0.9, h = H * rng.range(0.55, 1.1), w = H * 0.03;
    const sx = Math.cos(a) * d, sz = Math.sin(a) * d, lean = rng.range(0.1, 0.45), ang = Math.atan2(sz, sx) + rng.range(-0.5, 0.5);
    const pts = [V(sx, 0, sz), V(sx + Math.cos(ang) * h * lean * 0.3, h * 0.5, sz + Math.sin(ang) * h * lean * 0.3), V(sx + Math.cos(ang) * h * lean, h, sz + Math.sin(ang) * h * lean)];
    b.add(tube(pts, (t) => lerp(w, 0.002, t), { sides: 3, segs: 3, capped: false }), i % 4 === 3 ? 'm2' : 'm1');
  }
}

function flowers({ b, p, rng }) {
  const H = p.size, n = p.count, R = H * (0.4 + 0.9 * p.spread);
  b.add(new THREE.CylinderGeometry(R * 1.05, R * 1.15, H * 0.05, 9), 'm0', xf([0, H * 0.025, 0]));
  for (let i = 0; i < n; i++) {
    const a = rng.range(0, TAU), d = i === 0 ? 0 : R * rng.range(0.15, 0.95), h = H * rng.range(0.7, 1.15), x = Math.cos(a) * d, z = Math.sin(a) * d;
    const lx = rng.range(-0.08, 0.08) * h, lz = rng.range(-0.08, 0.08) * h;
    b.add(tube([V(x, H * 0.04, z), V(x + lx * 0.5, h * 0.5, z + lz * 0.5), V(x + lx, h, z + lz)], 0.007, { sides: 3, segs: 4, capped: false }), 'm2');
    b.cone('m2', H * 0.05, H * 0.2, 3, [x + lx * 0.3, h * 0.28, z + lz * 0.3], [0, rng.range(0, 3), 0.9]);
    const pet = 5 + (i % 3), pr = H * 0.1, cy = h + 0.012;
    for (let k = 0; k < pet; k++) { const aa = (k / pet) * TAU; b.ico(i % 2 ? 'm1' : 'm3', pr * 0.55, 0, [x + lx + Math.cos(aa) * pr, cy, z + lz + Math.sin(aa) * pr], [1, 0.45, 1]); }
    b.ico('m1', pr * 0.4, 0, [x + lx, cy + 0.005, z + lz], [1, 0.8, 1]);
  }
}

const EXTRA = { birch, palm, deadtree, bush, cactus, stump, log, arch, pillar, stalagmite, grass, flowers };
