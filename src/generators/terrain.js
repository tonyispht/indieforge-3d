// Terrain assets: trees (oak / pine), boulders, basalt cliffs, crystals, mushrooms, ground tiles.
// Origin = bottom-centre (y = 0) so props snap onto game terrain. 1 unit = 1 m.
import * as THREE from 'three';
import { Builder, buildSolid, tube, lathe, displace, xf, V, DEG, lerp, clamp, smoothstep } from '../utils.js';

const TREES = ['oak', 'pine'];

export default {
  id: 'terrain',
  label: 'Terrain',
  defaultPreset: 'mossy-forest',
  reference: 'beside',
  facetedDefault: true,
  slotLabels: ['Bark / Rock', 'Foliage / Cap', 'Moss / Stem', 'Crystal / Spots'],
  subtypes: [
    ['oak', 'Oak Tree'], ['pine', 'Pine Tree'], ['boulder', 'Boulder'], ['cliff', 'Cliff Columns'],
    ['crystals', 'Crystal Cluster'], ['mushrooms', 'Mushrooms'], ['tile', 'Ground Tile'],
  ],
  params: [
    { key: 'size', label: 'Overall Height / Size (m)', min: 0.3, max: 14, step: 0.1, def: 6 },
    { key: 'trunk', label: 'Trunk Thickness', min: 0.4, max: 2, step: 0.01, def: 1, for: TREES },
    { key: 'branchLevels', label: 'Branch Levels', min: 1, max: 4, step: 1, def: 3, for: ['oak'] },
    { key: 'spread', label: 'Branch / Cluster Spread', min: 0, max: 1, step: 0.01, def: 0.6, for: ['oak', 'crystals', 'mushrooms', 'cliff'] },
    { key: 'clusters', label: 'Canopy Clusters / Tiers', min: 2, max: 24, step: 1, def: 10, for: TREES },
    { key: 'canopy', label: 'Canopy Size', min: 0.4, max: 2, step: 0.01, def: 1, for: TREES },
    { key: 'lean', label: 'Lean / Wind Bend', min: 0, max: 0.5, step: 0.01, def: 0.08, for: TREES },
    { key: 'count', label: 'Item Count', min: 1, max: 16, step: 1, def: 7, for: ['crystals', 'mushrooms'] },
    { key: 'stretch', label: 'Vertical Stretch', min: 0.4, max: 2.5, step: 0.01, def: 1, for: ['boulder'] },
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
      default: tile(ctx);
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
