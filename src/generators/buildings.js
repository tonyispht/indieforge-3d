// Buildings: cottage, tower, market stall, wall segment.
// Origin = bottom-centre (y = 0) so structures sit flush on game terrain. 1 unit = 1 m.
import * as THREE from 'three';
import { Builder, tube, lathe, xf, V, DEG, lerp, clamp } from '../utils.js';

const COT = ['cottage'];
const COT_TOWER = ['cottage', 'tower'];

export default {
  id: 'buildings',
  label: 'Buildings',
  defaultPreset: 'timber-terracotta',
  reference: 'beside',
  facetedDefault: true,
  slotLabels: ['Walls', 'Roof / Awning', 'Timber & Doors', 'Stone & Trim'],
  subtypes: [['cottage', 'Cottage'], ['tower', 'Tower'], ['stall', 'Market Stall'], ['wall', 'Wall Segment']],
  params: [
    { key: 'width', label: 'Footprint Width (m)', min: 1.5, max: 16, step: 0.1, def: 6 },
    { key: 'depth', label: 'Footprint Depth (m)', min: 1.5, max: 16, step: 0.1, def: 5, for: ['cottage', 'stall', 'wall'] },
    { key: 'stories', label: 'Story Count', min: 1, max: 6, step: 1, def: 2, for: COT_TOWER },
    { key: 'storyHeight', label: 'Story Height (m)', min: 2.2, max: 4, step: 0.05, def: 2.7, for: [...COT_TOWER, 'wall'] },
    { key: 'roofPitch', label: 'Roof Pitch (deg)', min: 10, max: 75, step: 1, def: 42, for: [...COT_TOWER, 'stall'] },
    { key: 'overhang', label: 'Roof Overhang (m)', min: 0, max: 1.4, step: 0.02, def: 0.5, for: [...COT_TOWER, 'stall'] },
    { key: 'timber', label: 'Timber Framing', min: 0, max: 1, step: 0.01, def: 0.7, for: COT_TOWER },
    { key: 'jetty', label: 'Upper-Storey Jetty (m)', min: 0, max: 0.8, step: 0.02, def: 0.3, for: COT },
    { key: 'windows', label: 'Windows per Story', min: 0, max: 5, step: 1, def: 2, for: COT_TOWER },
    { key: 'chimney', label: 'Chimney Position (-1 off)', min: -1, max: 1, step: 0.05, def: 0.55, for: COT },
    { key: 'sides', label: 'Tower Sides', min: 4, max: 12, step: 1, def: 8, for: ['tower'] },
    { key: 'towerTop', label: 'Tower Top', type: 'select', def: 'cone', for: ['tower'],
      options: [['cone', 'Conical Roof'], ['battlement', 'Battlements'], ['flat', 'Flat']] },
    { key: 'stripes', label: 'Awning Stripes', min: 2, max: 12, step: 1, def: 6, for: ['stall'] },
    { key: 'height', label: 'Stall / Wall Height (m)', min: 1.8, max: 8, step: 0.1, def: 2.3, for: ['stall', 'wall'] },
    { key: 'props', label: 'Crates & Barrels / Buttresses', min: 0, max: 8, step: 1, def: 3, for: ['stall', 'wall'], advanced: true },
    { key: 'battlements', label: 'Battlements', type: 'toggle', def: 1, for: ['wall'], advanced: true },
  ],
  subtypeDefaults: {
    cottage: {},
    tower: { width: 4.5, stories: 4, storyHeight: 3, roofPitch: 55, overhang: 0.45, windows: 1, timber: 0.2 },
    stall: { width: 3, depth: 2, height: 2.4, roofPitch: 22, overhang: 0.35, stripes: 6, props: 3 },
    wall: { width: 8, depth: 1, height: 4.5, storyHeight: 3, props: 3 },
  },

  generate({ subtype, p, rng, mats, flat }) {
    const b = new Builder();
    ({ cottage, tower, stall, wall }[subtype] || cottage)(b, p, rng);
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
