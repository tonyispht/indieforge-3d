// Armor: pauldrons, helmets, shields, chestplates.
// Origin = humanoid space (feet-centre, y = 0, character faces +Z, left = +X, 1.8 m tall).
import * as THREE from 'three';
import { Builder, patch, tube, loft, xf, V, DEG, lerp, clamp, smoothstep } from '../utils.js';

const CRESTS = [['none', 'None'], ['ridge', 'Ridge Fin'], ['spike', 'Spike'], ['horns', 'Horns'], ['plume', 'Plume'], ['wings', 'Wings']];

export default {
  id: 'armor',
  label: 'Armor',
  defaultPreset: 'steel-leather',
  reference: 'overlay',
  facetedDefault: false,
  slotLabels: ['Plate', 'Leather & Cloth', 'Trim & Rivets', 'Gem & Crest'],
  subtypes: [['pauldron', 'Pauldron'], ['helmet', 'Helmet'], ['shield', 'Shield'], ['chestplate', 'Chestplate']],
  params: [
    { key: 'size', label: 'Fit Scale', min: 0.8, max: 1.5, step: 0.01, def: 1 },
    { key: 'curvature', label: 'Curvature', min: 0, max: 1, step: 0.01, def: 0.6 },
    { key: 'layers', label: 'Layered Plates', min: 1, max: 6, step: 1, def: 3, for: ['pauldron', 'chestplate'] },
    { key: 'trim', label: 'Trim Width', min: 0, max: 0.04, step: 0.001, def: 0.016 },
    { key: 'rivets', label: 'Rivets / Studs', min: 0, max: 40, step: 1, def: 14 },
    { key: 'crest', label: 'Crest', type: 'select', def: 'none', options: CRESTS, for: ['pauldron', 'helmet', 'shield'] },
    { key: 'spikes', label: 'Spike Length', min: 0, max: 1, step: 0.01, def: 0.3, for: ['pauldron', 'shield', 'helmet'] },
    { key: 'faceOpen', label: 'Face Opening', min: 0, max: 1, step: 0.01, def: 0.5, for: ['helmet'] },
    { key: 'shieldShape', label: 'Shield Shape', type: 'select', def: 'heater', for: ['shield'],
      options: [['round', 'Round'], ['heater', 'Heater'], ['kite', 'Kite'], ['tower', 'Tower']] },
    { key: 'emblem', label: 'Emblem', type: 'select', def: 'cross', for: ['shield'],
      options: [['none', 'None'], ['cross', 'Cross'], ['saltire', 'Saltire'], ['spokes', 'Six Spokes']] },
    { key: 'keel', label: 'Breastplate Keel Ridge', min: 0, max: 1, step: 0.01, def: 0.4, for: ['chestplate'] },
    { key: 'thickness', label: 'Plate Thickness', min: 0.004, max: 0.04, step: 0.001, def: 0.014, advanced: true },
    { key: 'pair', label: 'Mirrored Pair', type: 'toggle', def: 1, advanced: true, for: ['pauldron'] },
    { key: 'gem', label: 'Gemstone', type: 'toggle', def: 1, advanced: true },
  ],
  subtypeDefaults: {
    pauldron: { size: 1, layers: 3, curvature: 0.6, rivets: 14, crest: 'none', spikes: 0.3 },
    helmet: { size: 1, curvature: 0.7, rivets: 10, crest: 'ridge', spikes: 0.3, faceOpen: 0.5 },
    shield: { size: 1, curvature: 0.5, rivets: 16, crest: 'none', spikes: 0.3, shieldShape: 'heater' },
    chestplate: { size: 1, layers: 4, curvature: 0.6, rivets: 18, keel: 0.4 },
  },

  generate({ subtype, p, rng, mats, flat }) {
    const b = new Builder();
    ({ pauldron, helmet, shield, chestplate }[subtype] || pauldron)(b, p, rng);
    return b.finish(mats, { flat, name: `Armor_${subtype}` });
  },
};

const rivet = (b, pos, r, mat = 'm2') => b.ico(mat, r, 0, pos, [1, 0.7, 1]);

/* ------------------------------------------------------------ pauldron */
function pauldronPiece(p, rng) {
  const b = new Builder();
  const s = p.size, R = 0.115 * s, th = p.thickness;
  const rx = R * 1.15, ry = R * lerp(0.55, 0.95, p.curvature), rz = R * 1.05;
  const layers = p.layers;
  const aMax = lerp(70, 105, p.curvature) * DEG;
  const bands = [];
  const step = aMax / layers;
  for (let k = 0; k < layers; k++) {
    const a0 = k === 0 ? 0 : step * k - step * 0.25;
    const a1 = step * (k + 1);
    const grow = 1 + 0.07 * k;
    bands.push({ a0, a1, grow, k });
  }
  const dome = (a, phi, grow, off = 0) => {
    const sx = Math.sin(a) * Math.cos(phi), sz = Math.sin(a) * Math.sin(phi), cy = Math.cos(a);
    return V((rx * grow + off) * sx, (ry * grow + off) * cy - k0Drop(grow), (rz * grow + off) * sz);
  };
  const k0Drop = (grow) => (grow - 1) * ry * 0.8;
  const norm = (a, phi, grow) => {
    const sx = Math.sin(a) * Math.cos(phi), sz = Math.sin(a) * Math.sin(phi), cy = Math.cos(a);
    return V(sx / (rx * grow), cy / (ry * grow), sz / (rz * grow));
  };
  for (const { a0, a1, grow, k } of bands) {
    const geo = patch({
      nu: 14, nv: Math.max(2, Math.round((a1 - a0) / (8 * DEG))), wrapU: true, thickness: th, smooth: true,
      point: (u, v) => dome(lerp(a0, a1, v), u * Math.PI * 2, grow),
      normal: (u, v) => norm(lerp(a0, a1, v), u * Math.PI * 2, grow),
    });
    b.add(geo, 'm0');
    if (p.trim > 0.001) {
      const tw = p.trim, aw = tw / (R * grow);
      const tg = patch({
        nu: 14, nv: 1, wrapU: true, thickness: th * 1.4, smooth: true,
        point: (u, v) => dome(lerp(a1 - aw, a1 + aw * 0.4, v), u * Math.PI * 2, grow, 0.003),
        normal: (u, v) => norm(lerp(a1 - aw, a1 + aw * 0.4, v), u * Math.PI * 2, grow),
      });
      b.add(tg, 'm2');
    }
  }
  // rivets along the lowest rim
  const last = bands[bands.length - 1];
  for (let i = 0; i < p.rivets; i++) {
    const phi = (i / Math.max(1, p.rivets)) * Math.PI * 2;
    const a = last.a1 - 0.18 * (last.a1 - last.a0) - 0.02;
    const pt = dome(a, phi, last.grow, 0.004);
    rivet(b, pt.toArray(), 0.0075 * s);
  }
  // crown: spike / crest / gem
  const crown = dome(0, 0, 1, 0.004);
  if (p.crest === 'spike' || p.spikes > 0.05 && p.crest === 'none') {
    const len = 0.02 + p.spikes * 0.14 * s;
    b.cone('m2', 0.02 * s, len, 8, [0, crown.y + len / 2 - 0.004, 0]);
  } else if (p.crest === 'horns') {
    for (const sg of [-1, 1]) b.add(tube([V(sg * 0.02, crown.y - 0.01, 0), V(sg * 0.05, crown.y + 0.05, 0), V(sg * 0.04, crown.y + 0.11 + p.spikes * 0.08, 0)], (t) => 0.014 * (1 - t) + 0.002, { sides: 6, segs: 6 }), 'm2');
  } else if (p.crest === 'ridge' || p.crest === 'wings' || p.crest === 'plume') {
    b.box('m3', [0.012, 0.04 + p.spikes * 0.06, 0.12 * s], [0, crown.y + 0.02, 0]);
  }
  if (p.gem) b.octa('m3', 0.016 * s, [rx * 0.55 * Math.sin(0.5), crown.y - 0.004, 0], [1, 1, 1]);
  return b;
}

function pauldron(b, p, rng) {
  const piece = pauldronPiece(p, rng);
  const tilt = 28 * DEG;
  const pos = [0.205 * p.size, 1.47, 0];
  const left = xf(pos, [0, 0, -tilt]);
  b.addBuilder(piece, left);
  if (p.pair) b.addBuilder(piece, new THREE.Matrix4().makeScale(-1, 1, 1).multiply(left));
}

/* ------------------------------------------------------------ helmet */
function helmet(b, p, rng) {
  const s = p.size, th = p.thickness;
  const rx = 0.118 * s, rz = 0.138 * s, ryUp = 0.13 * s * lerp(0.85, 1.25, p.curvature), ryDn = 0.16 * s;
  const cy = 1.69;
  const at = (a, phi, off = 0) => {
    const sx = Math.sin(a) * Math.sin(phi), sz = Math.sin(a) * Math.cos(phi), c = Math.cos(a);
    const ry = c >= 0 ? ryUp : ryDn;
    return V((rx + off) * sx, cy + (ry + off) * c, (rz + off) * sz);
  };
  const nrm = (a, phi) => {
    const sx = Math.sin(a) * Math.sin(phi), sz = Math.sin(a) * Math.cos(phi), c = Math.cos(a);
    const ry = c >= 0 ? ryUp : ryDn;
    return V(sx / rx, c / ry, sz / rz);
  };
  const aEq = 92 * DEG;
  // skull cap
  b.add(patch({ nu: 18, nv: 7, wrapU: true, thickness: th, point: (u, v) => at(v * aEq, u * Math.PI * 2), normal: (u, v) => nrm(v * aEq, u * Math.PI * 2) }), 'm0');
  // lower band with the face opening (phi = 0 is the front, +Z)
  const gap = lerp(0, 105, p.faceOpen) * DEG;
  const aLow = 140 * DEG;
  if (p.faceOpen < 0.04) {
    b.add(patch({ nu: 18, nv: 4, wrapU: true, thickness: th, point: (u, v) => at(lerp(aEq - 0.02, aLow, v), u * Math.PI * 2), normal: (u, v) => nrm(lerp(aEq - 0.02, aLow, v), u * Math.PI * 2) }), 'm0');
    // visor slit
    b.box('m3', [rx * 1.5, 0.026, 0.02], [0, cy - 0.01, rz + 0.001 - 0.004 + 0.0]);
  } else {
    const phi0 = gap, phi1 = Math.PI * 2 - gap;
    b.add(patch({
      nu: 14, nv: 4, wrapU: false, thickness: th,
      point: (u, v) => at(lerp(aEq - 0.02, aLow, v), lerp(phi0, phi1, u)),
      normal: (u, v) => nrm(lerp(aEq - 0.02, aLow, v), lerp(phi0, phi1, u)),
    }), 'm0');
    if (p.faceOpen < 0.7) b.box('m2', [0.016, 0.1 * s, 0.014], [0, cy - 0.04, rz + 0.01]); // nose guard
  }
  // brow trim + rivets
  if (p.trim > 0.001) {
    b.add(patch({ nu: 18, nv: 1, wrapU: true, thickness: th * 1.4, point: (u, v) => at(lerp(aEq - 0.1, aEq + 0.02, v), u * Math.PI * 2, 0.003), normal: (u, v) => nrm(aEq, u * Math.PI * 2) }), 'm2');
  }
  for (let i = 0; i < p.rivets; i++) {
    const phi = (i / p.rivets) * Math.PI * 2;
    if (p.faceOpen >= 0.04 && Math.abs(Math.atan2(Math.sin(phi), Math.cos(phi))) < gap) continue;
    rivet(b, at(aEq - 0.1, phi, 0.004).toArray(), 0.0065 * s);
  }
  // crest
  const top = at(0, 0, 0.002);
  const cl = p.spikes;
  const arc = (h, from = 0.18, to = 2.95) => {
    const sh = new THREE.Shape();
    const pts = 14;
    const outer = [], inner = [];
    for (let i = 0; i <= pts; i++) {
      const t = i / pts, ang = lerp(from, to, t);
      const bump = 1 + h * Math.sin(Math.PI * t);
      inner.push([-(rz * Math.cos(ang)), cy + ryUp * Math.sin(ang)]);
      outer.push([-(rz * bump * Math.cos(ang)), cy + ryUp * bump * Math.sin(ang)]);
    }
    sh.moveTo(...inner[0]);
    outer.forEach((q) => sh.lineTo(...q));
    for (let i = pts; i >= 0; i--) sh.lineTo(...inner[i]);
    sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.016, bevelEnabled: false });
    g.translate(0, 0, -0.008);
    g.rotateY(Math.PI / 2);
    return g;
  };
  switch (p.crest) {
    case 'ridge': b.add(arc(0.28 + cl * 0.5), 'm3'); break;
    case 'spike': b.cone('m3', 0.022 * s, 0.05 + cl * 0.22, 8, [0, top.y + (0.05 + cl * 0.22) / 2 - 0.004, 0]); break;
    case 'horns':
      for (const sg of [-1, 1]) b.add(tube([at(70 * DEG, sg * Math.PI / 2), V(sg * (rx + 0.06), cy + 0.09, 0.02), V(sg * (rx + 0.12 + cl * 0.05), cy + 0.2 + cl * 0.15, 0.0)], (t) => 0.02 * (1 - t) + 0.003, { sides: 6, segs: 8 }), 'm3');
      break;
    case 'plume': {
      const pts = [V(0, top.y - 0.01, 0.02), V(0, top.y + 0.1, -0.03), V(0, top.y + 0.13 + cl * 0.06, -0.14), V(0, top.y + 0.04, -0.27 - cl * 0.12)];
      b.add(tube(pts, (t) => [0.008 + 0.022 * Math.sin(Math.PI * Math.min(1, t * 1.15)), 0.028 * Math.sin(Math.PI * t * 0.9) + 0.004], { sides: 6, segs: 10 }), 'm1');
      break;
    }
    case 'wings':
      for (const sg of [-1, 1]) {
        const sh = new THREE.Shape();
        sh.moveTo(0, 0); sh.lineTo(0.05, 0.025); sh.lineTo(0.12 + cl * 0.1, 0.1 + cl * 0.08); sh.lineTo(0.09, 0.045); sh.lineTo(0.15 + cl * 0.1, 0.05); sh.lineTo(0.07, 0.0); sh.lineTo(0.05, -0.03); sh.closePath();
        const g = new THREE.ExtrudeGeometry(sh, { depth: 0.012, bevelEnabled: false });
        g.translate(0, 0, -0.006);
        b.add(g, 'm3', xf([sg * (rx - 0.004), cy + 0.01, 0.0], [0, sg > 0 ? 0 : Math.PI, 0], [1, 1, 1]));
      }
      break;
    default:
      if (p.spikes > 0.05) b.cone('m2', 0.015 * s, p.spikes * 0.08, 6, [0, top.y + p.spikes * 0.04 - 0.003, 0]);
  }
  if (p.gem) b.octa('m3', 0.014 * s, [0, cy + ryUp * 0.62, rz * 0.8], [1, 1.3, 0.7]);
}

/* ------------------------------------------------------------ shield */
function outline(shape, size) {
  const S = size;
  let poly;
  switch (shape) {
    case 'round': return { rayR: () => 0.3 * S, cy: 0 };
    case 'kite':
      poly = [[0, 0.46], [-0.12, 0.34], [-0.22, 0.14], [-0.2, -0.08], [-0.1, -0.34], [0, -0.58], [0.1, -0.34], [0.2, -0.08], [0.22, 0.14], [0.12, 0.34]];
      break;
    case 'tower':
      poly = [[-0.15, 0.58], [0.15, 0.58], [0.26, 0.5], [0.28, 0.2], [0.28, -0.4], [0.2, -0.56], [-0.2, -0.56], [-0.28, -0.4], [-0.28, 0.2], [-0.26, 0.5]];
      break;
    default: // heater
      poly = [[-0.27, 0.34], [-0.1, 0.38], [0, 0.34], [0.1, 0.38], [0.27, 0.34], [0.28, 0.1], [0.23, -0.14], [0.12, -0.34], [0, -0.5], [-0.12, -0.34], [-0.23, -0.14], [-0.28, 0.1]];
  }
  const cy = shape === 'tower' ? 0 : shape === 'kite' ? 0.0 : 0.0;
  const pts = poly.map(([x, y]) => [x * S, y * S]);
  const rayR = (theta) => {
    const dx = Math.cos(theta), dy = Math.sin(theta);
    let best = 0;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], c = pts[(i + 1) % pts.length];
      const ex = c[0] - a[0], ey = c[1] - a[1];
      const den = dx * ey - dy * ex;
      if (Math.abs(den) < 1e-9) continue;
      const t = ((a[0]) * ey - (a[1]) * ex) / den;
      const u = ((a[0]) * dy - (a[1]) * dx) / den;
      if (t > 0 && u >= 0 && u <= 1 && t > best) best = t;
    }
    return best || 0.3 * S;
  };
  return { rayR, cy };
}

function shield(b, p, rng) {
  const S = p.size, th = p.thickness;
  const o = outline(p.shieldShape, S);
  const bulge = lerp(0.02, 0.17, p.curvature) * S;
  const cx = 0.3, cyy = 1.12, cz = 0.13; // strapped to the left forearm (+X)
  const at = (u, v, off = 0, rscale = 1) => {
    const th2 = u * Math.PI * 2;
    const R = o.rayR(th2) * rscale;
    const rr = v * R;
    const x = Math.cos(th2) * rr, y = Math.sin(th2) * rr;
    const bz = bulge * (1 - Math.pow(v, 2)) * (1 - Math.pow(Math.abs(x) / (0.34 * S), 2) * 0.15);
    return V(cx + x, cyy + y, cz + bz + off);
  };
  const hint = V(0, cyy, cz - 3);
  b.add(patch({ nu: 36, nv: 6, wrapU: true, thickness: th * 1.3, point: (u, v) => at(u, v), hint }), 'm0');
  // rim trim
  const tw = Math.max(0.004, p.trim);
  b.add(patch({ nu: 36, nv: 1, wrapU: true, thickness: th * 1.8, point: (u, v) => at(u, lerp(0.94, 1.0, v), 0.004, lerp(1, 1.015, v)), hint }), 'm2');
  // emblem spokes
  const spokes = p.emblem === 'cross' ? 4 : p.emblem === 'saltire' ? 4 : p.emblem === 'spokes' ? 6 : 0;
  const off0 = p.emblem === 'saltire' ? 0.125 : p.emblem === 'spokes' ? 0.0 : 0.0;
  for (let k = 0; k < spokes; k++) {
    const u0 = off0 + k / spokes;
    const hw = p.emblem === 'spokes' ? 0.028 : 0.03;
    b.add(patch({
      nu: 4, nv: 5, thickness: 0.008,
      point: (u, v) => at(u0 + lerp(-hw, hw, u) * (0.55 + 0.45 * lerp(0.25, 0.94, v)) * 1.0, lerp(0.25, 0.94, v), 0.007),
      hint,
    }), 'm1');
  }
  // boss
  const br = 0.075 * S;
  const boss = at(0, 0, 0);
  b.sphere('m2', br, 10, 6, [boss.x, boss.y, boss.z + 0.006], [1, 1, 0.55]);
  if (p.spikes > 0.05) b.cone('m2', br * 0.5, p.spikes * 0.2 * S + 0.02, 8, [boss.x, boss.y, boss.z + 0.01 + (p.spikes * 0.2 * S + 0.02) / 2 + br * 0.35], [Math.PI / 2, 0, 0]);
  if (p.gem) b.octa('m3', br * 0.4, [boss.x, boss.y, boss.z + br * 0.55 + 0.004], [1, 1, 0.8]);
  for (let i = 0; i < p.rivets; i++) {
    const u = i / Math.max(1, p.rivets);
    rivet(b, at(u, 0.88, 0.006).toArray(), 0.008 * S);
  }
  // simple crest: top fin
  if (p.crest !== 'none') {
    const top = at(0.25, 1, 0.0);
    b.cone('m3', 0.03 * S, 0.06 + p.spikes * 0.12, 6, [top.x, top.y + 0.03, top.z]);
  }
  // left-arm strap on back (decorative grip)
  b.box('m1', [0.05, 0.28 * S, 0.012], [0, cyy, cz - th * 2.4 - 0.012]);
  b.box('m1', [0.2 * S, 0.04, 0.012], [0, cyy - 0.02, cz - th * 2.4 - 0.02]);
}

/* ------------------------------------------------------------ chestplate */
const Y = [0.95, 1.05, 1.2, 1.35, 1.46, 1.52];
const RX = [0.17, 0.18, 0.21, 0.225, 0.2, 0.125];
const RZ = [0.112, 0.118, 0.135, 0.142, 0.118, 0.085];
function interp(arr, y) {
  if (y <= Y[0]) return arr[0];
  for (let i = 0; i < Y.length - 1; i++) {
    if (y <= Y[i + 1]) {
      const t = (y - Y[i]) / (Y[i + 1] - Y[i]);
      const s = t * t * (3 - 2 * t);
      return lerp(arr[i], arr[i + 1], s);
    }
  }
  return arr[arr.length - 1];
}

function chestplate(b, p, rng) {
  const s = p.size, th = p.thickness;
  const zk = lerp(0.82, 1.28, p.curvature);
  const rxAt = (y, g = 1) => (interp(RX, y) * s + 0.012) * g;
  const rzAt = (y, g = 1) => (interp(RZ, y) * s * zk + 0.012) * g;
  const keelAt = (phi, y) => 1 + p.keel * 0.16 * Math.exp(-Math.pow(phi / 0.22, 2)) * smoothstep(1.0, 1.25, y);
  const pt = (phi, y, g = 1, off = 0) => {
    const k = keelAt(phi, y);
    return V(Math.sin(phi) * (rxAt(y, g) + off), y, Math.cos(phi) * (rzAt(y, g) * k + off));
  };
  const nm = (phi, y, g = 1) => V(Math.sin(phi) / rxAt(y, g), 0.0, Math.cos(phi) / rzAt(y, g));
  const front = [-72 * DEG, 72 * DEG], back = [(180 - 68) * DEG, (180 + 68) * DEG];
  const addBand = (y0, y1, g, range, mat = 'm0') => {
    b.add(patch({
      nu: 14, nv: 3, thickness: th, smooth: true,
      point: (u, v) => pt(lerp(range[0], range[1], u), lerp(y0, y1, v), g),
      normal: (u, v) => nm(lerp(range[0], range[1], u), lerp(y0, y1, v), g),
    }), mat);
  };
  // upper chest / back (solid), abdomen as overlapping lames
  const yChest = 1.2;
  addBand(yChest, 1.5, 1, front);
  addBand(yChest, 1.5, 1, back);
  const L = p.layers;
  for (let i = 0; i < L; i++) {
    const t0 = i / L, t1 = (i + 1) / L;
    const yTop = lerp(yChest + 0.02, 0.95, t0), yBot = lerp(yChest + 0.02, 0.95, t1) - 0.005;
    const g = 1 + 0.018 * (L - i) * 0.6;
    addBand(yBot, yTop + 0.012, g, front);
    addBand(yBot, yTop + 0.012, g, back);
    // trim line on each lame
    if (p.trim > 0.001) {
      for (const range of [front, back]) {
        b.add(patch({
          nu: 14, nv: 1, thickness: th * 1.3, smooth: true,
          point: (u, v) => pt(lerp(range[0], range[1], u), yBot + v * Math.min(0.02, p.trim), g, 0.003),
          normal: (u, v) => nm(lerp(range[0], range[1], u), yBot, g),
        }), 'm2');
      }
    }
  }
  // collar & arm-hole trim, neckline gorget
  b.add(patch({ nu: 22, nv: 1, wrapU: true, thickness: 0.01, point: (u, v) => V(Math.sin(u * 6.2832) * (0.125 + v * 0.01) * s, 1.5 + v * 0.045, Math.cos(u * 6.2832) * (0.088 + v * 0.01) * s), hint: V(0, 1.2, 0) }), 'm2');
  // side straps (leather) linking front & back
  for (const sg of [-1, 1]) {
    for (const y of [1.1, 1.28]) b.box('m1', [0.012, 0.045, 0.1 * s], [sg * (rxAt(y) - 0.004), y, 0]);
  }
  // shoulder straps
  for (const sg of [-1, 1]) b.box('m1', [0.045, 0.012, 0.13], [sg * 0.1 * s, 1.51, 0]);
  // rivets across the chest edge
  for (let i = 0; i < p.rivets; i++) {
    const t = i / Math.max(1, p.rivets - 1);
    const y = lerp(1.0, 1.47, (i % 3) / 2.2 + 0.05);
    const phi = lerp(front[0] + 0.06, front[1] - 0.06, t);
    rivet(b, pt(phi, Math.min(1.46, y), 1, 0.005).toArray(), 0.0075 * s);
  }
  if (p.gem) b.octa('m3', 0.026 * s, [0, 1.36, rzAt(1.36) * (1 + p.keel * 0.16) + 0.012], [1, 1.3, 0.55]);
}
