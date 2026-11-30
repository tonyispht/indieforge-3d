// Buildings: cottage, tower, market stall, wall segment.
// Origin = bottom-centre (y = 0) so structures sit flush on game terrain. 1 unit = 1 m.
import * as THREE from 'three';
import { Builder, tube, lathe, xf, V, DEG, lerp, clamp } from '../utils.js';

const COT = ['cottage', 'tavern', 'manor', 'shed'];
const COT_TOWER = [...COT, 'tower', 'watchtower'];
const ROOFED = [...COT_TOWER, 'stall', 'barn', 'chapel', 'gatehouse'];
const EXTRA_KEYS = ['barn', 'windmill', 'gatehouse', 'well', 'bridge', 'chapel', 'tent', 'fence', 'watchtower', 'lighthouse'];
const BASE = { tavern: 'cottage', manor: 'cottage', shed: 'cottage' };

export default {
  id: 'buildings',
  label: 'Buildings',
  defaultPreset: 'timber-terracotta',
  reference: 'beside',
  facetedDefault: true,
  slotLabels: ['Walls', 'Roof / Awning', 'Timber & Doors', 'Stone & Trim'],
  subtypes: [
    ['cottage', 'Cottage'], ['shed', 'Shed / Hut'], ['tavern', 'Tavern / Inn'], ['manor', 'Manor House'], ['barn', 'Barn'], ['chapel', 'Chapel'],
    ['tower', 'Tower'], ['watchtower', 'Wooden Watchtower'], ['lighthouse', 'Lighthouse'], ['windmill', 'Windmill'], ['gatehouse', 'Gatehouse'],
    ['stall', 'Market Stall'], ['tent', 'Tent'], ['well', 'Stone Well'], ['bridge', 'Stone Bridge'], ['fence', 'Fence Section'], ['wall', 'Wall Segment'],
  ],
  params: [
    { key: 'width', label: 'Footprint Width (m)', min: 1.0, max: 24, step: 0.1, def: 6 },
    { key: 'depth', label: 'Footprint Depth (m)', min: 1.0, max: 24, step: 0.1, def: 5, for: [...COT, 'stall', 'wall', 'barn', 'chapel', 'gatehouse', 'bridge', 'tent', 'fence'] },
    { key: 'stories', label: 'Story Count', min: 1, max: 8, step: 1, def: 2, for: [...COT_TOWER, 'lighthouse', 'windmill'] },
    { key: 'storyHeight', label: 'Story Height (m)', min: 2.2, max: 4, step: 0.05, def: 2.7, for: [...COT_TOWER, 'wall', 'barn', 'chapel', 'gatehouse', 'windmill', 'lighthouse'] },
    { key: 'roofPitch', label: 'Roof Pitch (deg)', min: 10, max: 75, step: 1, def: 42, for: ROOFED },
    { key: 'overhang', label: 'Roof Overhang (m)', min: 0, max: 1.4, step: 0.02, def: 0.5, for: ROOFED },
    { key: 'timber', label: 'Timber Framing', min: 0, max: 1, step: 0.01, def: 0.7, for: COT_TOWER },
    { key: 'jetty', label: 'Upper-Storey Jetty (m)', min: 0, max: 0.8, step: 0.02, def: 0.3, for: COT },
    { key: 'windows', label: 'Windows per Story', min: 0, max: 5, step: 1, def: 2, for: COT_TOWER },
    { key: 'chimney', label: 'Chimney Position (-1 off)', min: -1, max: 1, step: 0.05, def: 0.55, for: COT },
    { key: 'sides', label: 'Tower Sides', min: 4, max: 12, step: 1, def: 8, for: ['tower', 'lighthouse', 'windmill', 'well'] },
    { key: 'towerTop', label: 'Tower Top', type: 'select', def: 'cone', for: ['tower'],
      options: [['cone', 'Conical Roof'], ['battlement', 'Battlements'], ['flat', 'Flat']] },
    { key: 'stripes', label: 'Awning Stripes', min: 2, max: 12, step: 1, def: 6, for: ['stall'] },
    { key: 'height', label: 'Stall / Wall Height (m)', min: 0.6, max: 14, step: 0.1, def: 2.3, for: ['stall', 'wall', 'fence', 'tent', 'well', 'bridge', 'lighthouse', 'windmill', 'watchtower'] },
    { key: 'props', label: 'Crates & Barrels / Buttresses', min: 0, max: 8, step: 1, def: 3, for: ['stall', 'wall', 'barn', 'tavern'], advanced: true },
    { key: 'battlements', label: 'Battlements', type: 'toggle', def: 1, for: ['wall'], advanced: true },
  ],
  subtypeDefaults: {
    cottage: {},
    shed: { width: 2.6, depth: 2.4, stories: 1, storyHeight: 2.3, roofPitch: 30, overhang: 0.3, windows: 1, timber: 0.4, jetty: 0, chimney: -1 },
    tavern: { width: 10, depth: 6.5, stories: 3, storyHeight: 2.8, roofPitch: 45, windows: 3, timber: 0.9, jetty: 0.4, chimney: 0.7, props: 3 },
    manor: { width: 14, depth: 8, stories: 3, storyHeight: 3.1, roofPitch: 38, overhang: 0.7, windows: 5, timber: 0.2, jetty: 0, chimney: 0.6 },
    barn: { width: 9, depth: 6, storyHeight: 4, roofPitch: 30, overhang: 0.5, props: 3 },
    chapel: { width: 5, depth: 9, storyHeight: 4, roofPitch: 48, overhang: 0.35 },
    watchtower: { width: 3, stories: 2, storyHeight: 3, height: 7, roofPitch: 40, overhang: 0.6, windows: 0 },
    lighthouse: { width: 4.5, storyHeight: 3, stories: 5, sides: 12 },
    windmill: { width: 4.5, storyHeight: 3.2, stories: 3, sides: 8 },
    gatehouse: { width: 9, depth: 4, storyHeight: 3.2, roofPitch: 30, overhang: 0.3 },
    tent: { width: 4, depth: 5, height: 2.6 },
    well: { width: 1.8, height: 2.2, sides: 10 },
    bridge: { width: 3, depth: 10, height: 1.2 },
    fence: { width: 6, depth: 0.15, height: 1.1 },
    tower: { width: 4.5, stories: 4, storyHeight: 3, roofPitch: 55, overhang: 0.45, windows: 1, timber: 0.2 },
    stall: { width: 3, depth: 2, height: 2.4, roofPitch: 22, overhang: 0.35, stripes: 6, props: 3 },
    wall: { width: 8, depth: 1, height: 4.5, storyHeight: 3, props: 3 },
  },

  generate({ subtype, p, rng, mats, flat }) {
    const b = new Builder();
    const fn = { cottage, tower, stall, wall, ...EXTRA }[subtype] || cottage;
    fn(b, p, rng, subtype);
    return b.finish(mats, { flat, pivot: 'bottom', name: `Building_${subtype}` });
  },
};

/* ------------------------------------------------------------ helpers */
// Window on a wall face. n = outward direction ('+z','-z','+x','-x'), c = centre on the wall surface.
function addWindow(b, c, dir, w = 0.7, h = 0.9) {
  const rot = dir === '+z' ? 0 : dir === '-z' ? Math.PI : dir === '+x' ? Math.PI / 2 : -Math.PI / 2;
  const m = new THREE.Matrix4().compose(V(...c), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rot, 0)), V(1, 1, 1));
  const part = new Builder();
  part.box('m3', [w, h, 0.05], [0, 0, 0.01]); // pane
  part.box('m2', [w + 0.12, 0.07, 0.1], [0, h / 2 + 0.03, 0.04]);
  part.box('m2', [w + 0.12, 0.07, 0.1], [0, -h / 2 - 0.03, 0.04]);
  part.box('m2', [0.07, h + 0.14, 0.1], [-w / 2 - 0.03, 0, 0.04]);
  part.box('m2', [0.07, h + 0.14, 0.1], [w / 2 + 0.03, 0, 0.04]);
  part.box('m2', [0.04, h, 0.08], [0, 0, 0.05]);
  part.box('m2', [w, 0.04, 0.08], [0, 0, 0.05]);
  part.box('m2', [w + 0.2, 0.05, 0.16], [0, -h / 2 - 0.08, 0.07]); // sill
  b.addBuilder(part, m);
}

function addDoor(b, x, z, wallDirZ, w = 1.0, h = 2.0) {
  const m = new THREE.Matrix4().compose(V(x, 0, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, wallDirZ > 0 ? 0 : Math.PI, 0)), V(1, 1, 1));
  const part = new Builder();
  part.box('m2', [w, h, 0.08], [0, h / 2, 0.02]);
  part.box('m3', [w + 0.28, 0.14, 0.18], [0, h + 0.07, 0.07]);
  part.box('m3', [0.14, h + 0.14, 0.18], [-w / 2 - 0.07, (h + 0.14) / 2, 0.07]);
  part.box('m3', [0.14, h + 0.14, 0.18], [w / 2 + 0.07, (h + 0.14) / 2, 0.07]);
  part.box('m3', [w + 0.5, 0.12, 0.5], [0, 0.06, 0.28]); // step
  for (const s of [-1, 1]) part.box('m2', [0.05, h * 0.96, 0.03], [s * w * 0.28, h / 2, 0.075]);
  part.sphere('m3', 0.04, 6, 4, [w * 0.32, h * 0.5, 0.09]);
  b.addBuilder(part, m);
}

// Gable roof prism along X. Returns nothing; adds roof slabs + gable infill.
function addGableRoof(b, w, d, y0, pitch, overhang, ridgeMat = 'm2') {
  const tp = Math.tan(pitch * DEG);
  const hd = d / 2, D = hd + overhang;
  const rise = D * tp;
  const th = 0.14;
  const len = w + overhang * 2;
  // roof slab cross-section (u = depth, v = height): thick inverted V
  const s = new THREE.Shape();
  const under = (u) => rise - Math.abs(u) * tp - th;
  s.moveTo(-D, 0);
  s.lineTo(0, rise);
  s.lineTo(D, 0);
  s.lineTo(D, -th * 0.9);
  s.lineTo(0, rise - th);
  s.lineTo(-D, -th * 0.9);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false });
  g.translate(0, 0, -len / 2);
  g.rotateY(Math.PI / 2);
  b.add(g, 'm1', xf([0, y0 + 0.0, 0]));
  // gable infill
  const f = new THREE.Shape();
  f.moveTo(-hd, 0);
  f.lineTo(hd, 0);
  f.lineTo(hd, under(hd) + 0.02);
  f.lineTo(0, under(0) + 0.02);
  f.lineTo(-hd, under(hd) + 0.02);
  f.closePath();
  const fg = new THREE.ExtrudeGeometry(f, { depth: w, bevelEnabled: false });
  fg.translate(0, 0, -w / 2);
  fg.rotateY(Math.PI / 2);
  b.add(fg, 'm0', xf([0, y0, 0]));
  // ridge cap + barge boards
  b.box(ridgeMat, [len + 0.06, 0.1, 0.16], [0, y0 + rise + 0.02, 0]);
  return { rise, under };
}

function timberWall(b, { w, h, cx, cy, cz, dir, spacing, rng, braces = true, mat = 'm2' }) {
  // dir: '+z','-z','+x','-x' (outward). cy = base y. Posts + rails + a few diagonal braces on the wall plane.
  const rot = dir === '+z' ? 0 : dir === '-z' ? Math.PI : dir === '+x' ? Math.PI / 2 : -Math.PI / 2;
  const m = new THREE.Matrix4().compose(V(cx, cy, cz), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rot, 0)), V(1, 1, 1));
  const part = new Builder();
  const t = 0.12, pr = 0.07;
  part.box(mat, [w + t, t, pr * 2], [0, t / 2, 0]);
  part.box(mat, [w + t, t, pr * 2], [0, h - t / 2, 0]);
  const n = Math.max(1, Math.round(w / spacing));
  for (let i = 0; i <= n; i++) {
    const x = -w / 2 + (w * i) / n;
    part.box(mat, [t, h, pr * 2], [x, h / 2, 0]);
    if (braces && i < n && rng.chance(0.55)) {
      const x2 = -w / 2 + (w * (i + 1)) / n;
      const s = rng.chance(0.5) ? 1 : -1;
      const a = V(s > 0 ? x : x2, t, 0), c = V(s > 0 ? x2 : x, h - t, 0);
      part.limb(mat, a, c, t * 0.4, t * 0.4, 4, false);
    }
  }
  b.addBuilder(part, m);
}

function crenellations(b, pts, closed, mat, merlonW = 0.5, merlonH = 0.55, depth = 0.35, y = 0) {
  // pts: Vector2-like [x,z] polyline along which merlons are spaced
  let acc = 0;
  for (let i = 0; i < pts.length - (closed ? 0 : 1); i++) {
    const a = pts[i], c = pts[(i + 1) % pts.length];
    const dx = c[0] - a[0], dz = c[1] - a[1];
    const L = Math.hypot(dx, dz);
    const cnt = Math.max(1, Math.round(L / (merlonW * 2)));
    const ang = Math.atan2(dx, dz);
    for (let k = 0; k < cnt; k++) {
      const t = (k + 0.5) / cnt;
      b.box(mat, [Math.min(merlonW, (L / cnt) * 0.62), merlonH, depth], [a[0] + dx * t, y + merlonH / 2, a[1] + dz * t], [0, ang, 0]);
    }
  }
}

/* ------------------------------------------------------------ cottage */
function cottage(b, p, rng) {
  const W = p.width, D = p.depth, SH = p.storyHeight;
  const plinth = 0.35;
  b.box('m3', [W + 0.3, plinth, D + 0.3], [0, plinth / 2 - 0.02, 0]);
  let y = plinth - 0.02;
  const doorX = rng.range(-0.15, 0.15) * W;
  for (let s = 0; s < p.stories; s++) {
    const j = s > 0 ? p.jetty : 0;
    const depthS = D + (s > 0 ? j : 0);
    const cz = s > 0 ? j / 2 : 0;
    b.box('m0', [W, SH, depthS], [0, y + SH / 2, cz]);
    if (s > 0 && j > 0.02) {
      // floor-joist beam + corbels under the jetty
      b.box('m2', [W + 0.1, 0.18, 0.18], [0, y + 0.09, D / 2 + j - 0.02]);
      const n = Math.max(2, Math.round(W / 1.2));
      for (let i = 0; i <= n; i++) b.box('m2', [0.14, 0.14, j + 0.1], [-W / 2 + (W * i) / n, y - 0.02, D / 2 + j / 2 - 0.06]);
    }
    if (p.timber > 0.05) {
      const sp = lerp(2.8, 0.95, p.timber);
      const frontZ = cz + depthS / 2, backZ = cz - depthS / 2;
      timberWall(b, { w: W, h: SH, cx: 0, cy: y, cz: frontZ, dir: '+z', spacing: sp, rng, braces: p.timber > 0.35 });
      timberWall(b, { w: W, h: SH, cx: 0, cy: y, cz: backZ, dir: '-z', spacing: sp, rng, braces: p.timber > 0.35 });
      timberWall(b, { w: depthS, h: SH, cx: W / 2, cy: y, cz, dir: '+x', spacing: sp, rng, braces: p.timber > 0.35 });
      timberWall(b, { w: depthS, h: SH, cx: -W / 2, cy: y, cz, dir: '-x', spacing: sp, rng, braces: p.timber > 0.35 });
    }
    // windows
    const frontZ = cz + depthS / 2, backZ = cz - depthS / 2;
    const nw = p.windows;
    for (let i = 0; i < nw; i++) {
      const x = -W / 2 + (W * (i + 0.5)) / nw;
      const wy = y + SH * 0.55;
      const blocked = s === 0 && Math.abs(x - doorX) < 0.95;
      if (!blocked) addWindow(b, [x, wy, frontZ], '+z');
      addWindow(b, [x, wy, backZ], '-z');
    }
    if (nw > 0 && D > 3.2) {
      addWindow(b, [W / 2, y + SH * 0.55, cz], '+x', 0.55, 0.8);
      addWindow(b, [-W / 2, y + SH * 0.55, cz], '-x', 0.55, 0.8);
    }
    y += SH;
  }
  addDoor(b, doorX, D / 2, 1, 1.0, Math.min(2.0, SH * 0.78));
  const topD = D + (p.stories > 1 ? p.jetty : 0);
  const topCz = p.stories > 1 ? p.jetty / 2 : 0;
  const roof = new Builder();
  const info = addGableRoof(roof, W, topD, 0, p.roofPitch, p.overhang);
  b.addBuilder(roof, xf([0, y, topCz]));
  if (p.chimney > -0.99) {
    const cx = p.chimney * (W / 2 - 0.5);
    const cz = topCz - topD * 0.18;
    const chH = Math.max(0.6, (topD / 2 - topD * 0.18) * Math.tan(p.roofPitch * DEG) + 1.0);
    b.box('m3', [0.7, chH + 0.9, 0.7], [cx, y + (chH + 0.9) / 2 - 0.9, cz]);
    b.box('m3', [0.88, 0.14, 0.88], [cx, y + chH, cz]);
    b.box('m3', [0.5, 0.22, 0.5], [cx, y + chH + 0.18, cz]);
  }
}

/* ------------------------------------------------------------ tower */
function tower(b, p, rng) {
  const N = p.sides, r = p.width / 2;
  const SH = p.storyHeight, S = p.stories;
  const H = SH * S;
  const taper = 0.9;
  const rAt = (y) => lerp(r, r * taper, y / H);
  const base = 0.7;
  b.cyl('m3', r * 1.12, r * 1.2, base, N, [0, base / 2 - 0.02, 0]);
  // shaft, one segment per story with stone bands between
  for (let s = 0; s < S; s++) {
    const y0 = base - 0.02 + s * SH, y1 = y0 + SH;
    b.cyl('m0', rAt(y1 - base) , rAt(y0 - base), SH, N, [0, (y0 + y1) / 2, 0], [0, Math.PI / N, 0]);
    b.cyl('m3', rAt(y1 - base) * 1.06, rAt(y1 - base) * 1.06, 0.2, N, [0, y1, 0], [0, Math.PI / N, 0]);
    if (p.timber > 0.05 && s > 0) {
      for (let i = 0; i < N; i++) {
        const ang = (i / N) * Math.PI * 2;
        const rr = rAt(y0 + SH * 0.5 - base) + 0.02;
        b.box('m2', [0.13, SH - 0.2, 0.13], [Math.sin(ang) * rr, y0 + SH / 2, Math.cos(ang) * rr], [0, ang, 0]);
      }
    }
    // windows (arched slits) or doors
    for (let i = 0; i < p.windows; i++) {
      const a = ((i + (s % 2) * 0.5) / Math.max(1, p.windows)) * Math.PI * 2 + (s * 0.9);
      const rr = rAt(y0 + SH * 0.55 - base) * Math.cos(Math.PI / N) * 1.0;
      const wx = Math.sin(a) * rr, wz = Math.cos(a) * rr;
      const m = new THREE.Matrix4().compose(V(wx, y0 + SH * 0.58, wz), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, a, 0)), V(1, 1, 1));
      const part = new Builder();
      part.box('m3', [0.34, 0.8, 0.06], [0, 0, 0.02]);
      part.box('m2', [0.46, 0.08, 0.12], [0, 0.44, 0.05]);
      part.box('m2', [0.46, 0.08, 0.14], [0, -0.44, 0.06]);
      part.box('m2', [0.08, 0.96, 0.1], [-0.2, 0, 0.04]);
      part.box('m2', [0.08, 0.96, 0.1], [0.2, 0, 0.04]);
      b.addBuilder(part, m);
    }
  }
  const rTop = rAt(H) ;
  const yTop = base - 0.02 + H;
  // door at +z base
  {
    const rr = rAt(0) * Math.cos(Math.PI / N);
    const m = new THREE.Matrix4().compose(V(0, base - 0.02, rr), new THREE.Quaternion(), V(1, 1, 1));
    const part = new Builder();
    part.box('m2', [1.0, 2.0, 0.08], [0, 1.0, 0.02]);
    part.box('m3', [1.28, 0.14, 0.2], [0, 2.07, 0.06]);
    part.box('m3', [0.14, 2.14, 0.2], [-0.57, 1.07, 0.06]);
    part.box('m3', [0.14, 2.14, 0.2], [0.57, 1.07, 0.06]);
    b.addBuilder(part, m);
  }
  if (p.towerTop === 'cone') {
    const rr = rTop + p.overhang;
    const h = rr * Math.tan(p.roofPitch * DEG);
    b.cyl('m3', rTop * 1.08, rTop * 1.08, 0.25, N, [0, yTop + 0.1, 0], [0, Math.PI / N, 0]);
    b.cone('m1', rr / Math.cos(Math.PI / N), h, N, [0, yTop + 0.22 + h / 2, 0], [0, Math.PI / N, 0]);
    b.cyl('m2', 0.03, 0.03, 0.9, 5, [0, yTop + 0.22 + h + 0.4, 0]);
    b.box('m1', [0.4, 0.22, 0.02], [0.2, yTop + 0.22 + h + 0.7, 0]);
  } else if (p.towerTop === 'battlement') {
    b.cyl('m3', rTop * 1.2, rTop * 1.05, 0.5, N, [0, yTop + 0.15, 0], [0, Math.PI / N, 0]);
    const pts = Array.from({ length: N }, (_, i) => {
      const a = (i / N) * Math.PI * 2 + Math.PI / N;
      return [Math.sin(a) * rTop * 1.18, Math.cos(a) * rTop * 1.18];
    });
    crenellations(b, pts, true, 'm3', 0.5, 0.6, 0.35, yTop + 0.4);
  } else {
    b.cyl('m3', rTop * 1.12, rTop * 1.12, 0.3, N, [0, yTop + 0.13, 0], [0, Math.PI / N, 0]);
  }
}

/* ------------------------------------------------------------ market stall */
function stall(b, p, rng) {
  const W = p.width, D = p.depth, H = p.height;
  const pr = 0.055;
  const px = W / 2 - 0.08, pz = D / 2 - 0.08;
  for (const [x, z, h] of [[-px, pz, H], [px, pz, H], [-px, -pz, H + 0.35], [px, -pz, H + 0.35]]) b.box('m2', [pr * 2, h, pr * 2], [x, h / 2, z]);
  // counter
  b.box('m2', [W - 0.1, 0.1, 0.7], [0, 0.95, pz - 0.2]);
  b.box('m2', [W - 0.25, 0.9, 0.5], [0, 0.45, pz - 0.2]);
  b.box('m2', [W - 0.1, 0.1, 0.08], [0, 0.45, -pz]);
  b.box('m3', [W - 0.2, 0.1, D - 0.1], [0, 0.04, 0]); // stone plinth
  // awning (striped sloped planes)
  const tp = Math.tan(p.roofPitch * DEG);
  const front = D / 2 + p.overhang, back = -D / 2 - 0.15;
  const yF = H - 0.05, yB = H + 0.3;
  const total = W + p.overhang * 0.4;
  const n = p.stripes;
  const aw = new Builder();
  for (let i = 0; i < n; i++) {
    const x0 = -total / 2 + (total * i) / n, x1 = x0 + total / n;
    const slope = Math.hypot(front - back, yB - yF);
    const ang = Math.atan2(yB - yF, front - back);
    aw.box(i % 2 ? 'm0' : 'm1', [x1 - x0 - 0.005, 0.05, slope], [(x0 + x1) / 2, (yF + yB) / 2 + 0.025, (front + back) / 2], [ang, 0, 0]);
    // scalloped valance
    aw.cone(i % 2 ? 'm0' : 'm1', (x1 - x0) / 2, 0.22, 3, [(x0 + x1) / 2, yF - 0.08, front - 0.02], [Math.PI, 0, 0]);
  }
  b.addBuilder(aw);
  b.box('m2', [total + 0.1, 0.08, 0.08], [0, yF + 0.0, front]);
  // goods & props
  for (let i = 0; i < p.props; i++) {
    const x = rng.range(-W / 2 + 0.3, W / 2 - 0.3);
    const kind = i % 3;
    if (kind === 0) b.box('m2', [0.4, 0.3, 0.4], [x, 1.1, pz - 0.2], [0, rng.range(0, 1), 0]);
    else if (kind === 1) b.cyl('m2', 0.22, 0.2, 0.55, 8, [rng.chance(0.5) ? -W / 2 - 0.35 : W / 2 + 0.35, 0.275, rng.range(-D / 4, D / 2)]);
    else for (let k = 0; k < 4; k++) b.sphere('m1', 0.08, 6, 4, [x + k * 0.1 - 0.15, 1.04, pz - 0.15 + (k % 2) * 0.1]);
  }
}

/* ------------------------------------------------------------ wall segment */
function wall(b, p, rng) {
  const L = p.width, T = p.depth, H = p.height;
  b.box('m3', [L + 0.2, 0.45, T + 0.45], [0, 0.225, 0]);
  b.box('m0', [L, H - 0.45, T], [0, 0.45 + (H - 0.45) / 2, 0]);
  // stone course bands
  const courses = Math.floor(H / 0.9);
  for (let i = 1; i <= courses; i++) b.box('m3', [L + 0.04, 0.07, T + 0.06], [0, 0.45 + i * 0.85, 0]);
  // walkway + merlons
  b.box('m3', [L + 0.1, 0.22, T + 0.5], [0, H + 0.11, 0]);
  if (p.battlements) {
    const mw = 0.55;
    const cnt = Math.max(2, Math.round(L / (mw * 2)));
    for (let i = 0; i < cnt; i++) {
      const x = -L / 2 + (L * (i + 0.5)) / cnt;
      b.box('m3', [(L / cnt) * 0.58, 0.65, 0.3], [x, H + 0.22 + 0.325, T / 2 + 0.1]);
      b.box('m3', [(L / cnt) * 0.58, 0.65, 0.3], [x, H + 0.22 + 0.325, -T / 2 - 0.1]);
    }
  }
  // buttresses
  const n = p.props;
  for (let i = 0; i < n; i++) {
    const x = -L / 2 + (L * (i + 0.5)) / Math.max(1, n);
    b.add(new THREE.CylinderGeometry(0.26, 0.4, H * 0.8, 4), 'm3', xf([x, H * 0.4, T / 2 + 0.2], [0, Math.PI / 4, 0], [1, 1, 0.9]));
  }
}

/* ================================================================ extra building builders */
const TAU = Math.PI * 2;
const lat = (b, w, h, d) => { b.box('m2', [w, 0.1, 0.1], [0, h, d]); };

function box4(b, w, d, y0, h, mat = 'm0') { b.box(mat, [w, h, d], [0, y0 + h / 2, 0]); }

function barn(b, p) {
  const w = p.width, d = p.depth, h = p.storyHeight;
  b.box('m3', [w + 0.3, 0.4, d + 0.3], [0, 0.2, 0]);
  b.box('m0', [w, h, d], [0, 0.4 + h / 2, 0]);
  for (let i = 0; i <= 5; i++) { const x = -w / 2 + (w * i) / 5; b.box('m2', [0.14, h, 0.1], [x, 0.4 + h / 2, d / 2 + 0.05]); b.box('m2', [0.14, h, 0.1], [x, 0.4 + h / 2, -d / 2 - 0.05]); }
  addGableRoof(b, w, d, 0.4 + h, p.roofPitch, p.overhang);
  const dw = Math.min(3.2, w * 0.4), dh = Math.min(h * 0.9, 3.4);
  for (const s of [-1, 1]) b.box('m2', [dw / 2, dh, 0.1], [s * dw / 4, 0.4 + dh / 2, d / 2 + 0.07]);
  b.box('m3', [dw + 0.3, 0.14, 0.16], [0, 0.4 + dh + 0.07, d / 2 + 0.09]);
  b.box('m3', [dw * 0.9, dh * 0.1, 0.05], [0, 0.4 + dh * 0.5, d / 2 + 0.15], [0, 0, 0.7]);
  b.box('m3', [dw * 0.9, dh * 0.1, 0.05], [0, 0.4 + dh * 0.5, d / 2 + 0.15], [0, 0, -0.7]);
  b.box('m2', [1.0, 0.8, 0.1], [0, 0.4 + h + 0.7, d / 2 + 0.08]); // hayloft
  for (let i = 0; i < p.props; i++) { const x = w / 2 + 0.6, z = -d / 2 + (d * (i + 0.5)) / Math.max(1, p.props); b.cyl('m2', 0.35, 0.35, 0.9, 10, [x, 0.45, z]); b.cyl('m3', 0.36, 0.36, 0.06, 10, [x, 0.3, z]); b.cyl('m3', 0.36, 0.36, 0.06, 10, [x, 0.65, z]); }
}

function chapel(b, p) {
  const w = p.width, d = p.depth, h = p.storyHeight;
  b.box('m3', [w + 0.3, 0.4, d + 0.3], [0, 0.2, 0]);
  b.box('m0', [w, h, d], [0, 0.4 + h / 2, 0]);
  for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) { const z = -d / 2 + (d * (i + 1)) / 4; b.box('m3', [0.3, h, 0.4], [sx * (w / 2), 0.4 + h / 2, z]); }
  { const rb = new Builder(); addGableRoof(rb, d, w, 0, p.roofPitch, p.overhang); b.addBuilder(rb, xf([0, 0.4 + h, 0], [0, Math.PI / 2, 0])); }
  // addGableRoof ridge runs along X; rotate by building along z instead: rebuild via transform
  const tw = w * 0.5, th = h * 1.5;
  b.box('m0', [tw, th, tw], [0, 0.4 + th / 2, d / 2 + tw / 2 - 0.1]);
  b.box('m3', [tw + 0.2, 0.2, tw + 0.2], [0, 0.4 + th, d / 2 + tw / 2 - 0.1]);
  const bx = [0, 0.4 + th + 0.1, d / 2 + tw / 2 - 0.1];
  b.cone('m1', tw * 0.78, tw * 2.2, 4, [bx[0], bx[1] + tw * 1.1, bx[2]], [0, Math.PI / 4, 0]);
  b.box('m3', [0.08, 0.5, 0.08], [0, bx[1] + tw * 2.2 + 0.2, bx[2]]); b.box('m3', [0.3, 0.08, 0.08], [0, bx[1] + tw * 2.2 + 0.28, bx[2]]);
  for (const s of [-1, 1]) { b.box('m3', [0.05, 1.5, 0.7], [s * (w / 2 + 0.02), 0.4 + h * 0.55, -d * 0.1]); b.cone('m3', 0.35, 0.5, 3, [s * (w / 2 + 0.02), 0.4 + h * 0.55 + 1.0, -d * 0.1], [0, 0, 0]); }
  b.cyl('m2', 0.6, 0.6, 0.06, 10, [0, 0.4 + h * 0.75, -d / 2 - 0.02], [Math.PI / 2, 0, 0]);
  b.box('m2', [1.2, 2.2, 0.1], [0, 1.5, d / 2 + tw - 0.1 + 0.02]);
}

function windmill(b, p, rng) {
  const R0 = p.width / 2, h = p.storyHeight * p.stories, sg = Math.max(6, p.sides), R1 = R0 * 0.62;
  b.add(lathe([[R0 * 1.1, 0], [R0 * 1.1, 0.4], [R0, 0.4], [R1, h]], sg, false), 'm0');
  for (let i = 0; i < 3; i++) b.cyl('m3', lerp(R0, R1, (i + 1) / 4) * 1.04, lerp(R0, R1, (i + 1) / 4) * 1.04, 0.12, sg, [0, 0.4 + ((h - 0.4) * (i + 1)) / 4, 0]);
  b.box('m2', [1.0, 2.0, 0.1], [0, 1.0, R0 * 0.99]);
  for (let i = 0; i < 4; i++) { const y = 0.4 + (h - 0.4) * (0.25 + i * 0.18), a = i * 1.7; b.box('m3', [0.6, 0.8, 0.1], [Math.sin(a) * lerp(R0, R1, (y - 0.4) / h) * 0.97, y, Math.cos(a) * lerp(R0, R1, (y - 0.4) / h) * 0.97], [0, a, 0]); }
  b.cone('m1', R1 * 1.35, R1 * 1.4, sg, [0, h + R1 * 0.7, 0]);
  const hub = V(0, h + R1 * 0.35, R1 * 1.1);
  b.cyl('m2', 0.22, 0.22, 0.6, 8, [hub.x, hub.y, hub.z - 0.1], [Math.PI / 2, 0, 0]);
  const L = R0 * 3.0;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.35, c = Math.cos(a), sn = Math.sin(a);
    const at = (r, side = 0) => [hub.x + c * 0 - sn * r * -1 * 0 + (-sn) * r * 0 + (Math.cos(a + Math.PI / 2) * 0), hub.y, hub.z];
    // arm lies in the XY plane of the hub, rotated by a around Z
    const dir = V(-sn, c, 0);
    const mid = V(hub.x, hub.y, hub.z + 0.3).addScaledVector(dir, L / 2);
    b.box('m2', [0.16, L, 0.14], mid.toArray(), [0, 0, a]);
    const sm = V(hub.x, hub.y, hub.z + 0.38).addScaledVector(dir, L * 0.58).addScaledVector(V(c, sn, 0), 0.38);
    b.box('m3', [0.7, L * 0.7, 0.04], sm.toArray(), [0, 0, a]);
    for (let k = 1; k < 5; k++) b.box('m2', [0.74, 0.04, 0.05], V(hub.x, hub.y, hub.z + 0.4).addScaledVector(dir, L * (0.23 + k * 0.1)).addScaledVector(V(c, sn, 0), 0.38).toArray(), [0, 0, a]);
  }
}

function gatehouse(b, p) {
  const w = p.width, d = p.depth, h = p.storyHeight * 1.6, gw = Math.min(3.2, w * 0.35), gh = Math.min(h * 0.75, 3.6);
  const sw = (w - gw) / 2;
  for (const s of [-1, 1]) {
    b.box('m0', [sw, h, d], [s * (gw / 2 + sw / 2), h / 2, 0]);
    b.box('m3', [sw + 0.2, 0.25, d + 0.2], [s * (gw / 2 + sw / 2), 0.125, 0]);
    for (let k = 0; k < 2; k++) b.box('m3', [0.1, 0.9, 0.04], [s * (gw / 2 + sw / 2), h * 0.55 + k * 0.01, d / 2 + 0.02]);
    b.cyl('m3', sw * 0.8, sw * 0.85, 0.3, 8, [s * (gw / 2 + sw / 2), h + 0.15, 0]);
    b.cone('m1', sw * 0.85, sw * 1.2, 8, [s * (gw / 2 + sw / 2), h + 0.3 + sw * 0.6, 0]);
  }
  b.box('m0', [gw, h - gh, d], [0, gh + (h - gh) / 2, 0]);
  const arch = new THREE.Shape(); arch.moveTo(-gw / 2, 0); arch.lineTo(gw / 2, 0); arch.lineTo(gw / 2, gh - gw / 2);
  arch.absarc(0, gh - gw / 2, gw / 2, 0, Math.PI, false); arch.lineTo(-gw / 2, 0);
  b.add(new THREE.ShapeGeometry(arch, 10).translate(0, 0, d / 2 + 0.02), 'm2');
  b.add(new THREE.ShapeGeometry(arch, 10).rotateY(Math.PI).translate(0, 0, -d / 2 - 0.02), 'm2');
  for (let i = -3; i <= 3; i++) b.box('m3', [0.06, gh, 0.06], [i * gw * 0.13, gh / 2, d / 2 - 0.2]);
  for (let k = 1; k < 6; k++) b.box('m3', [gw, 0.05, 0.05], [0, gh * k / 6, d / 2 - 0.2]);
  crenellations(b, [[-gw / 2, 0], [gw / 2, 0]], false, 'm0', 0.5, 0.55, d, h);
}

function well(b, p) {
  const R = p.width / 2, sg = Math.max(8, p.sides), H = Math.min(0.9, p.height * 0.4);
  b.add(lathe([[R * 1.15, 0], [R * 1.15, H], [R * 0.78, H], [R * 0.78, 0.02]], sg, false), 'm0');
  b.add(new THREE.CircleGeometry(R * 0.78, sg).rotateX(-Math.PI / 2), 'm3', xf([0, H * 0.55, 0]));
  for (let i = 0; i < sg; i++) { const a = (i / sg) * TAU; b.box('m3', [R * 0.4, 0.07, R * 0.5], [Math.cos(a) * R * 0.97, H + 0.03, Math.sin(a) * R * 0.97], [0, -a + Math.PI / 2, 0]); }
  const ph = p.height;
  for (const s of [-1, 1]) b.box('m2', [0.12, ph - H, 0.12], [s * R * 1.0, H + (ph - H) / 2, 0]);
  const ry = ph - 0.2;
  b.cyl('m2', 0.06, 0.06, R * 2.0, 8, [0, ph - H * 0.35, 0], [0, 0, Math.PI / 2]);
  b.cyl('m3', 0.02, 0.02, ph - H * 0.35 - H - 0.25, 4, [0.1, (ph - H * 0.35 + H + 0.25) / 2, 0]);
  b.cyl('m2', 0.17, 0.14, 0.26, 8, [0.1, H + 0.2, 0]);
  const rf = p.roofPitch ? 0 : 0;
  b.add(new THREE.ConeGeometry(R * 1.9, 0.7, 4, 1), 'm1', xf([0, ph + 0.3, 0], [0, Math.PI / 4, 0]));
}

function bridge(b, p) {
  const L = p.depth, W = p.width, H = p.height, n = 14;
  // arched deck along Z
  for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 1) / n, z0 = -L / 2 + L * t0, z1 = -L / 2 + L * t1;
    const y = (t) => H * Math.sin(Math.PI * t) * 0.9;
    const zc = (z0 + z1) / 2, yc = (y(t0) + y(t1)) / 2, ang = Math.atan2(y(t1) - y(t0), z1 - z0);
    const len = Math.hypot(z1 - z0, y(t1) - y(t0)) + 0.04;
    b.box('m3', [W, 0.35, len], [0, yc + 0.5 * 0 - 0.17 + 0.3, zc], [-ang, 0, 0]);
    for (const s of [-1, 1]) b.box('m0', [0.35, 0.8, len], [s * (W / 2 - 0.17), yc + 0.55, zc], [-ang, 0, 0]);
    b.box('m0', [W - 0.7, yc + 0.05, len * 0.9], [0, (yc - 0.2) / 2 + 0.1, zc]);
  }
  for (const s of [-1, 1]) { b.box('m3', [0.5, H * 0.5 + 0.6, 0.5], [s * (W / 2 - 0.17), (H * 0.5 + 0.6) / 2 + 0.2, -L / 2 - 0.0]); b.box('m3', [0.5, H * 0.5 + 0.6, 0.5], [s * (W / 2 - 0.17), (H * 0.5 + 0.6) / 2 + 0.2, L / 2]); }
  b.box('m3', [W + 0.6, 0.5, 1.2], [0, 0.25, -L / 2 - 0.2]); b.box('m3', [W + 0.6, 0.5, 1.2], [0, 0.25, L / 2 + 0.2]);
}

function tent(b, p) {
  const w = p.width, d = p.depth, h = p.height;
  const hw = w / 2, hd = d / 2;
  const roof = new THREE.Shape(); roof.moveTo(-hw, 0); roof.lineTo(0, h); roof.lineTo(hw, 0); roof.closePath();
  const g = new THREE.ExtrudeGeometry(roof, { depth: d, bevelEnabled: false }); g.translate(0, 0, -hd);
  b.add(g, 'm1', xf([0, 0.02, 0]));
  b.box('m3', [w + 0.4, 0.04, d + 0.4], [0, 0.02, 0]);
  const slope = Math.atan2(h, hw), sl = Math.hypot(hw, h);
  for (let i = 0; i < 6; i++) { const z = -hd + (d * i) / 5; for (const s of [-1, 1]) b.box('m2', [0.04, sl, 0.04], [s * hw / 2, h / 2, z], [0, 0, -s * (Math.PI / 2 - slope)]); }
  b.box('m2', [0.08, 0.08, d + 0.5], [0, h + 0.04, 0]);
  for (const s of [-1, 1]) { b.cyl('m2', 0.04, 0.04, h + 0.5, 6, [0, (h + 0.5) / 2, s * (hd + 0.25)]); b.cone('m3', 0.14, 0.3, 4, [0, h + 0.55, s * (hd + 0.25)]); }
  for (let i = 0; i < 4; i++) { const s = i < 2 ? -1 : 1, t = i % 2 ? -1 : 1; b.cone('m2', 0.03, 0.4, 4, [t * (hw + 0.4), 0.1, s * hd * 0.8], [0, 0, t * 0.9]); }
  b.add(new THREE.PlaneGeometry(w * 0.3, h * 0.7).translate(0, h * 0.35, hd + 0.015), 'm2'); // door flap
  b.add(new THREE.PlaneGeometry(w * 0.3, h * 0.7).rotateY(Math.PI).translate(0, h * 0.35, -hd - 0.015), 'm2');
}

function fence(b, p, rng) {
  const L = p.width, H = p.height, n = Math.max(2, Math.round(L / 1.5));
  for (let i = 0; i <= n; i++) { const x = -L / 2 + (L * i) / n; b.box('m2', [0.12, H * 1.1, 0.12], [x, H * 0.55, 0]); b.cone('m2', 0.085, 0.12, 4, [x, H * 1.1 + 0.06, 0], [0, Math.PI / 4, 0]); }
  for (const y of [H * 0.35, H * 0.8]) b.box('m1', [L, 0.1, 0.06], [0, y, 0.06]);
  const k = Math.round(L / 0.22);
  for (let i = 0; i < k; i++) { const x = -L / 2 + 0.11 + (L - 0.22) * (i / Math.max(1, k - 1)); const hh = H * rng.range(0.92, 1.0); b.box('m1', [0.14, hh, 0.04], [x, hh / 2 + 0.05, -0.02]); b.box('m1', [0.14, 0.04, 0.04], [x, hh + 0.07, -0.02]); }
}

function watchtower(b, p) {
  const w = p.width, H = p.height, top = H;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.limb('m2', V(sx * w * 0.6, 0, sz * w * 0.6), V(sx * w * 0.42, H, sz * w * 0.42), 0.1, 0.08, 6, false);
  for (let k = 1; k <= 3; k++) { const y = (H * k) / 4, ww = lerp(w * 0.6, w * 0.42, y / H) * 2; for (const s of [-1, 1]) { b.box('m2', [ww, 0.1, 0.08], [0, y, s * ww / 2]); b.box('m2', [0.08, 0.1, ww], [s * ww / 2, y, 0]); } b.box('m2', [ww * 1.3, 0.06, 0.06], [0, y - H / 8, ww / 2], [0, 0, 0.6]); }
  const pw = w * 1.15;
  b.box('m1', [pw * 1.05, 0.15, pw * 1.05], [0, top, 0]);
  for (const s of [-1, 1]) { b.box('m2', [pw, 0.9, 0.08], [0, top + 0.6, s * pw / 2]); b.box('m2', [0.08, 0.9, pw], [s * pw / 2, top + 0.6, 0]); }
  const lh = 1.6;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box('m2', [0.1, lh, 0.1], [sx * pw / 2, top + 0.075 + lh / 2, sz * pw / 2]);
  b.cone('m1', pw * 0.95, 1.1, 4, [0, top + lh + 0.65, 0], [0, Math.PI / 4, 0]);
  b.box('m2', [0.06, 1.6, 0.06], [pw / 2 + 0.3, top + 1.2, 0]); b.box('m3', [0.5, 0.3, 0.02], [pw / 2 + 0.55, top + 1.85, 0]);
  const ang = Math.atan2(H, w * 0.5);
  for (let i = 0; i < Math.round(H / 0.35); i++) b.box('m2', [0.4, 0.04, 0.05], [0, 0.2 + i * 0.35, w * 0.52 - (i * 0.35 / H) * w * 0.1 + 0.05]);
  for (const s of [-1, 1]) b.box('m2', [0.05, H + 0.3, 0.05], [s * 0.22, H / 2, w * 0.54 - 0.04], [0.0, 0, 0]);
}

function lighthouse(b, p) {
  const R0 = p.width / 2, H = p.storyHeight * p.stories, sg = Math.max(8, p.sides), R1 = R0 * 0.6;
  b.cyl('m3', R0 * 1.6, R0 * 1.8, 0.8, sg, [0, 0.4, 0]);
  const bands = 6;
  for (let i = 0; i < bands; i++) {
    const t0 = i / bands, t1 = (i + 1) / bands;
    b.cyl('m' + (i % 2 ? '1' : '0'), lerp(R0, R1, t1), lerp(R0, R1, t0), (H * 0.98) / bands, sg, [0, 0.8 + (H * 0.98 * (i + 0.5)) / bands, 0]);
  }
  const y0 = 0.8 + H * 0.98;
  b.cyl('m3', R1 * 1.5, R1 * 1.25, 0.25, sg, [0, y0 + 0.12, 0]);
  for (let i = 0; i < sg; i++) { const a = (i / sg) * TAU; b.box('m3', [0.07, 0.8, 0.07], [Math.cos(a) * R1 * 1.45, y0 + 0.65, Math.sin(a) * R1 * 1.45]); }
  b.cyl('m3', R1 * 1.5, R1 * 1.5, 0.07, sg, [0, y0 + 1.05, 0]);
  b.cyl('m3', R1 * 0.85, R1 * 0.85, 1.1, sg, [0, y0 + 0.8, 0], [0, 0, 0], false);
  b.cyl('m1', R1 * 0.5, R1 * 0.5, 1.0, sg, [0, y0 + 0.78, 0]);
  b.cone('m1', R1 * 1.2, R1 * 1.0, sg, [0, y0 + 1.82, 0]);
  b.sphere('m3', 0.14, 8, 6, [0, y0 + 2.4, 0]);
  b.box('m2', [1.0, 2.0, 0.1], [0, 1.8, R0 * 0.99 + 0.0]);
  for (let i = 0; i < 3; i++) { const a = 0.3 + i * 1.9, y = 0.8 + H * (0.25 + i * 0.25), r = lerp(R0, R1, (y - 0.8) / H); b.box('m3', [0.5, 0.7, 0.1], [Math.sin(a) * r * 0.97, y, Math.cos(a) * r * 0.97], [0, a, 0]); }
}

const EXTRA = { barn, windmill, gatehouse, well, bridge, chapel, tent, fence, watchtower, lighthouse };
