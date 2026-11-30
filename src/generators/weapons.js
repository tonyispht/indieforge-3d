// Weapons: swords, daggers, axes, hammers, spears.
// Origin = centre of the hand grip. Weapon points +Y (or +Z via the Axis option). 1 unit = 1 m.
import * as THREE from 'three';
import { Builder, loft, lathe, tube, xf, V, DEG, lerp, clamp, smoothstep } from '../utils.js';

const BLADED = ['sword', 'katana', 'rapier', 'scimitar', 'cutlass', 'greatsword', 'claymore', 'shortsword', 'machete', 'dagger'];
const SPEARS = ['spear', 'pike', 'javelin', 'glaive'];
const HAFTED = ['axe', 'battleaxe', 'halberd', 'hammer', 'warpick', 'maul', 'mace', 'morningstar', 'flail', 'club', ...SPEARS, 'trident', 'staff', 'wand'];
const HEADS = ['axe', 'battleaxe', 'halberd', 'hammer', 'warpick', 'maul', 'mace', 'morningstar', 'flail', 'club', 'staff', 'wand'];
const BOWS = ['shortbow', 'longbow', 'recurve'];
const RANGED = [...BOWS, 'crossbow'];
const BLADEY = [...BLADED, ...SPEARS, 'halberd', 'trident'];
const KIND = {
  axe: 'axe', battleaxe: 'axe', hammer: 'hammer', maul: 'hammer',
  mace: 'mace', morningstar: 'mace', flail: 'flail', halberd: 'halberd', trident: 'trident', club: 'club',
  staff: 'staff', wand: 'wand', warpick: 'pick', crossbow: 'crossbow',
  shortbow: 'bow', longbow: 'bow', recurve: 'bow',
  ...Object.fromEntries(SPEARS.map((k) => [k, 'spear'])),
  ...Object.fromEntries(BLADED.map((k) => [k, 'blade'])),
};

export default {
  id: 'weapons',
  label: 'Weapons',
  defaultPreset: 'steel-leather',
  reference: 'hand',
  facetedDefault: false,
  slotLabels: ['Blade / Head', 'Grip & Haft', 'Fittings', 'Gem'],
  subtypes: [
    ['sword', 'Sword'], ['shortsword', 'Short Sword'], ['katana', 'Katana'], ['rapier', 'Rapier'], ['scimitar', 'Scimitar'],
    ['cutlass', 'Cutlass'], ['greatsword', 'Greatsword'], ['claymore', 'Claymore'], ['machete', 'Machete'], ['dagger', 'Dagger'],
    ['axe', 'Axe'], ['battleaxe', 'Battle Axe'], ['halberd', 'Halberd'], ['hammer', 'War Hammer'], ['warpick', 'War Pick'],
    ['maul', 'Maul'], ['mace', 'Flanged Mace'], ['morningstar', 'Morning Star'], ['flail', 'Flail'], ['club', 'Club'],
    ['spear', 'Spear'], ['pike', 'Pike'], ['javelin', 'Javelin'], ['glaive', 'Glaive'], ['trident', 'Trident'],
    ['staff', 'Magic Staff'], ['wand', 'Wand'],
    ['shortbow', 'Short Bow'], ['longbow', 'Longbow'], ['recurve', 'Recurve Bow'], ['crossbow', 'Crossbow'],
  ],
  params: [
    { key: 'bladeLength', label: 'Blade / Spearhead Length', min: 0.12, max: 1.5, step: 0.01, def: 0.85, for: BLADEY },
    { key: 'bladeWidth', label: 'Blade Width', min: 0.02, max: 0.18, step: 0.002, def: 0.065, for: BLADEY },
    { key: 'curve', label: 'Curvature (saber / crescent)', min: 0, max: 1, step: 0.01, def: 0, for: [...BLADED, 'axe', 'battleaxe', 'halberd'] },
    { key: 'fuller', label: 'Fuller / Midrib Groove', min: 0, max: 1, step: 0.01, def: 0.5, for: BLADEY },
    { key: 'guardStyle', label: 'Crossguard Style', type: 'select', def: 'straight', for: BLADED,
      options: [['straight', 'Straight'], ['curved', 'Curved Quillons'], ['winged', 'Winged'], ['disc', 'Disc / Tsuba'], ['knuckle', 'Knuckle Bow']] },
    { key: 'guardWidth', label: 'Crossguard Width', min: 0.06, max: 0.42, step: 0.005, def: 0.22, for: BLADED },
    { key: 'shaftLength', label: 'Haft / Shaft Length', min: 0.3, max: 3.2, step: 0.01, def: 1, for: HAFTED },
    { key: 'headSize', label: 'Head Size', min: 0.08, max: 0.5, step: 0.005, def: 0.22, for: HEADS },
    { key: 'gripLength', label: 'Grip Length', min: 0.08, max: 0.5, step: 0.005, def: 0.2 },
    { key: 'pommelStyle', label: 'Pommel Shape', type: 'select', def: 'round', for: BLADED,
      options: [['round', 'Round'], ['disc', 'Disc'], ['faceted', 'Faceted Gem'], ['spike', 'Spike'], ['fishtail', 'Fishtail']] },
    { key: 'bladeThickness', label: 'Blade Thickness', min: 0.004, max: 0.04, step: 0.001, def: 0.012, advanced: true, for: BLADEY },
    { key: 'taper', label: 'Blade Taper', min: 0, max: 1, step: 0.01, def: 0.45, advanced: true, for: BLADEY },
    { key: 'bevel', label: 'Edge Bevel Profile', min: 0.1, max: 0.9, step: 0.01, def: 0.55, advanced: true, for: BLADEY },
    { key: 'gripWraps', label: 'Grip Wrap Segments', min: 0, max: 16, step: 1, def: 8, advanced: true },
    { key: 'pommelSize', label: 'Pommel Size', min: 0.02, max: 0.09, step: 0.002, def: 0.04, advanced: true, for: BLADED },
    { key: 'spikeCount', label: 'Spikes / Flanges', min: 3, max: 24, step: 1, def: 8, for: ['mace', 'morningstar', 'flail', 'club'] },
    { key: 'chainLength', label: 'Chain Length', min: 0.12, max: 0.9, step: 0.01, def: 0.4, for: ['flail'] },
    { key: 'bowLength', label: 'Bow / Prod Span', min: 0.3, max: 1.9, step: 0.01, def: 1.4, for: RANGED },
    { key: 'bowCurve', label: 'Limb Curve', min: 0, max: 1, step: 0.01, def: 0.5, for: RANGED },
    { key: 'recurve', label: 'Recurve Tips', min: 0, max: 1, step: 0.01, def: 0, for: BOWS },
    { key: 'ammo', label: 'Loaded Arrow / Bolt', type: 'toggle', def: 1, for: RANGED },
    { key: 'gem', label: 'Gemstones', type: 'toggle', def: 1, advanced: true },
    { key: 'axis', label: 'Pointing Axis', type: 'select', def: 'y', advanced: true,
      options: [['y', '+Y (up)'], ['z', '+Z (forward)']] },
  ],
  subtypeDefaults: {
    sword: {},
    dagger: { bladeLength: 0.28, bladeWidth: 0.042, bladeThickness: 0.008, taper: 0.6, fuller: 0.25, guardWidth: 0.12, gripLength: 0.11, gripWraps: 5, pommelSize: 0.026 },
    axe: { shaftLength: 0.8, headSize: 0.2, curve: 0.5, gripLength: 0.22, gripWraps: 7 },
    battleaxe: { shaftLength: 1.15, headSize: 0.27, curve: 0.55, gripLength: 0.26, gripWraps: 9 },
    hammer: { shaftLength: 0.85, headSize: 0.11, gripLength: 0.22, gripWraps: 7 },
    maul: { shaftLength: 1.4, headSize: 0.2, gripLength: 0.3, gripWraps: 10 },
    shortsword: { bladeLength: 0.55, bladeWidth: 0.055, guardWidth: 0.15, gripLength: 0.14, gripWraps: 6, pommelSize: 0.032 },
    katana: { bladeLength: 0.72, bladeWidth: 0.032, bladeThickness: 0.009, curve: 0.3, taper: 0.35, fuller: 0.2, guardStyle: 'disc', guardWidth: 0.075, gripLength: 0.27, gripWraps: 12, pommelStyle: 'disc', pommelSize: 0.022, gem: 0 },
    rapier: { bladeLength: 1.0, bladeWidth: 0.022, bladeThickness: 0.008, taper: 0.12, fuller: 0.1, guardStyle: 'knuckle', guardWidth: 0.2, gripLength: 0.13, gripWraps: 6, pommelStyle: 'faceted', pommelSize: 0.028 },
    scimitar: { bladeLength: 0.78, bladeWidth: 0.085, curve: 0.8, taper: 0.1, fuller: 0.3, guardStyle: 'curved', guardWidth: 0.15, gripLength: 0.14, pommelStyle: 'fishtail', pommelSize: 0.03 },
    cutlass: { bladeLength: 0.65, bladeWidth: 0.07, curve: 0.45, taper: 0.2, fuller: 0.3, guardStyle: 'knuckle', guardWidth: 0.12, gripLength: 0.13, pommelStyle: 'spike', pommelSize: 0.028 },
    greatsword: { bladeLength: 1.3, bladeWidth: 0.1, bladeThickness: 0.017, taper: 0.4, fuller: 0.7, guardWidth: 0.34, gripLength: 0.34, gripWraps: 12, pommelStyle: 'faceted', pommelSize: 0.055 },
    claymore: { bladeLength: 1.1, bladeWidth: 0.075, bladeThickness: 0.014, taper: 0.45, fuller: 0.6, guardStyle: 'winged', guardWidth: 0.36, gripLength: 0.3, gripWraps: 10, pommelStyle: 'disc', pommelSize: 0.05 },
    machete: { bladeLength: 0.5, bladeWidth: 0.08, bladeThickness: 0.007, curve: 0.12, taper: 0.1, fuller: 0, guardStyle: 'disc', guardWidth: 0.05, gripLength: 0.13, gripWraps: 0, pommelStyle: 'disc', pommelSize: 0.026, gem: 0 },
    halberd: { shaftLength: 2.0, headSize: 0.2, curve: 0.45, gripLength: 0.3, gripWraps: 11, bladeLength: 0.3 },
    warpick: { shaftLength: 0.85, headSize: 0.16, gripLength: 0.22, gripWraps: 7 },
    mace: { shaftLength: 0.8, headSize: 0.16, gripLength: 0.2, gripWraps: 7, spikeCount: 7 },
    morningstar: { shaftLength: 0.85, headSize: 0.17, gripLength: 0.2, gripWraps: 7, spikeCount: 14 },
    flail: { shaftLength: 0.6, headSize: 0.15, gripLength: 0.18, gripWraps: 6, spikeCount: 12, chainLength: 0.4 },
    club: { shaftLength: 0.8, headSize: 0.2, gripLength: 0.2, gripWraps: 6, spikeCount: 0 },
    pike: { bladeLength: 0.28, bladeWidth: 0.06, bladeThickness: 0.012, taper: 0.3, fuller: 0.2, shaftLength: 3.0, gripLength: 0.3, gripWraps: 10 },
    javelin: { bladeLength: 0.22, bladeWidth: 0.034, bladeThickness: 0.008, taper: 0.3, fuller: 0.1, shaftLength: 1.4, gripLength: 0.2, gripWraps: 5 },
    glaive: { bladeLength: 0.6, bladeWidth: 0.1, bladeThickness: 0.012, taper: 0.25, fuller: 0.4, shaftLength: 1.8, gripLength: 0.28, gripWraps: 10 },
    trident: { bladeLength: 0.3, bladeWidth: 0.05, bladeThickness: 0.012, taper: 0.3, fuller: 0.2, shaftLength: 1.7, gripLength: 0.28, gripWraps: 9 },
    staff: { shaftLength: 1.6, headSize: 0.11, gripLength: 0.3, gripWraps: 0 },
    wand: { shaftLength: 0.34, headSize: 0.08, gripLength: 0.1, gripWraps: 4 },
    shortbow: { bowLength: 1.0, bowCurve: 0.5, gripLength: 0.12, gripWraps: 5, recurve: 0 },
    longbow: { bowLength: 1.8, bowCurve: 0.3, gripLength: 0.14, gripWraps: 6, recurve: 0 },
    recurve: { bowLength: 1.25, bowCurve: 0.55, gripLength: 0.13, gripWraps: 5, recurve: 0.8 },
    crossbow: { bowLength: 0.62, bowCurve: 0.5, gripLength: 0.1, gripWraps: 4 },
    spear: { bladeLength: 0.34, bladeWidth: 0.085, bladeThickness: 0.014, taper: 0.3, fuller: 0.35, shaftLength: 1.9, gripLength: 0.28, gripWraps: 10 },
  },

  generate({ subtype, p, rng, mats, flat }) {
    const b = new Builder();
    const kind = KIND[subtype] || 'blade';
    if (kind === 'blade') buildBladed(b, subtype, p, rng);
    else if (EXTRA[kind]) EXTRA[kind](b, p, rng, subtype);
    else buildHafted(b, kind, subtype, p, rng);
    const matrix = p.axis === 'z' ? new THREE.Matrix4().makeRotationX(Math.PI / 2) : null;
    return b.finish(mats, { flat, matrix, name: `Weapon_${subtype}` });
  },
};

/* ---------------------------------------------------------------- blade */
function addBlade(b, { y0, len, w, t, taper, bevel, fuller, curve = 0, leaf = false }) {
  const segs = Math.max(6, Math.round(len * 9));
  const useFuller = fuller > 0.04;
  const e = clamp(bevel, 0.1, 0.9);
  const rings = [];
  const tipLen = lerp(0.1, 0.3, taper);
  for (let k = 0; k <= segs; k++) {
    const u = k / segs;
    let wf;
    if (leaf) {
      wf = Math.pow(Math.sin(Math.PI * Math.pow(u * 0.92 + 0.04, 0.75)), 0.8) * 1.15;
      wf *= 1 - smoothstep(0.93, 1, u);
      wf = Math.max(wf, 0);
    } else {
      wf = lerp(1, 1 - taper * 0.7, u);
      const tipStart = 1 - tipLen;
      if (u > tipStart) wf *= Math.pow(1 - (u - tipStart) / tipLen, 0.85);
    }
    const x = (w / 2) * wf;
    const z = (t / 2) * lerp(1, 0.65, u) * (u > 0.97 ? 0.4 : 1);
    const fade = (1 - smoothstep(0.55, 0.88, u)) * smoothstep(0, 0.1, u);
    const d = z * 0.55 * fuller * fade;
    const ex = x * (1 - e);
    const fw = Math.min(ex * 0.65, x * 0.3);
    const pts = useFuller
      ? [[-x, 0], [-ex, z], [-fw, z], [-fw * 0.8, z - d], [fw * 0.8, z - d], [fw, z], [ex, z], [x, 0], [ex, -z], [fw, -z], [fw * 0.8, -(z - d)], [-fw * 0.8, -(z - d)], [-fw, -z], [-ex, -z]]
      : [[-x, 0], [-ex, z], [ex, z], [x, 0], [ex, -z], [-ex, -z]];
    const off = curve * len * 0.3 * u * u;
    rings.push(pts.map(([px, pz]) => V(px + off, y0 + u * len, pz)));
  }
  b.add(loft(rings, { smooth: false }), 'm0');
}

function addGrip(b, gl, wraps, r = 0.0165, mat = 'm1') {
  const prof = [];
  if (wraps <= 0) prof.push([r, -gl / 2], [r, gl / 2]);
  else {
    const n = wraps * 2 + 1;
    for (let i = 0; i < n; i++) {
      const y = -gl / 2 + (gl * i) / (n - 1);
      prof.push([r * (i % 2 ? 1.28 : 0.98), y]);
    }
  }
  b.add(lathe(prof, 8, true), mat);
}

function addGem(b, p, pos, r = 0.012, scale = [1, 1.3, 1]) {
  if (p.gem) b.octa('m3', r, pos, scale);
}

function buildBladed(b, subtype, p, rng) {
  const gl = p.gripLength, gy = gl / 2;
  addGrip(b, gl, p.gripWraps);
  const pr = p.pommelSize;
  const py = -gy - pr * 0.7;
  switch (p.pommelStyle) {
    case 'disc': b.cyl('m2', pr * 1.1, pr * 0.9, pr * 0.7, 12, [0, py, 0]); break;
    case 'faceted': b.ico('m2', pr * 1.1, 0, [0, py, 0]); addGem(b, p, [0, py, 0], pr * 0.75, [1, 1, 1]); break;
    case 'spike': b.cone('m2', pr * 0.9, pr * 2.6, 8, [0, py - pr * 0.4, 0], [Math.PI, 0, 0]); b.cyl('m2', pr * 0.75, pr * 0.9, pr * 0.5, 8, [0, -gy - pr * 0.1, 0]); break;
    case 'fishtail': {
      const s = new THREE.Shape();
      s.moveTo(-pr * 1.4, -pr * 1.4); s.lineTo(pr * 1.4, -pr * 1.4); s.lineTo(pr * 0.35, pr * 0.8); s.lineTo(-pr * 0.35, pr * 0.8); s.closePath();
      const g = new THREE.ExtrudeGeometry(s, { depth: pr * 0.7, bevelEnabled: false });
      g.translate(0, 0, -pr * 0.35);
      b.add(g, 'm2', xf([0, py - pr * 0.1, 0]));
      break;
    }
    default: b.sphere('m2', pr, 10, 8, [0, py, 0]); addGem(b, p, [0, py - pr * 0.55, 0], pr * 0.35, [1, 0.6, 1]);
  }
  // guard + collar
  const g0 = gy;
  const gw = p.guardWidth;
  b.cyl('m2', 0.02, 0.021, 0.02, 8, [0, g0 - 0.005, 0]);
  switch (p.guardStyle) {
    case 'curved': {
      const pts = [V(-gw / 2, g0 + gw * 0.16, 0), V(-gw * 0.28, g0 + 0.005, 0), V(0, g0 + 0.012, 0), V(gw * 0.28, g0 + 0.005, 0), V(gw / 2, g0 + gw * 0.16, 0)];
      b.add(tube(pts, (t) => 0.012 * (1 - 0.45 * Math.abs(t - 0.5) * 2) + 0.004, { sides: 6, segs: 10 }), 'm2');
      b.sphere('m2', 0.011, 6, 5, [-gw / 2, g0 + gw * 0.16, 0]);
      b.sphere('m2', 0.011, 6, 5, [gw / 2, g0 + gw * 0.16, 0]);
      break;
    }
    case 'winged': {
      const s = new THREE.Shape();
      const h = gw / 2;
      s.moveTo(0, -0.012); s.lineTo(h * 0.55, -0.02); s.lineTo(h, -0.005); s.lineTo(h * 0.88, 0.035);
      s.lineTo(h * 0.62, 0.02); s.lineTo(h * 0.45, 0.05); s.lineTo(h * 0.3, 0.03); s.lineTo(0, 0.02);
      s.lineTo(-h * 0.3, 0.03); s.lineTo(-h * 0.45, 0.05); s.lineTo(-h * 0.62, 0.02); s.lineTo(-h * 0.88, 0.035);
      s.lineTo(-h, -0.005); s.lineTo(-h * 0.55, -0.02); s.closePath();
      const g = new THREE.ExtrudeGeometry(s, { depth: 0.022, bevelEnabled: false });
      g.translate(0, 0, -0.011);
      b.add(g, 'm2', xf([0, g0 + 0.008, 0]));
      break;
    }
    case 'disc':
      b.cyl('m2', gw / 2, gw / 2, 0.012, 16, [0, g0 + 0.006, 0]);
      b.cyl('m2', gw / 2 - 0.006, gw / 2 - 0.006, 0.018, 16, [0, g0 + 0.006, 0]);
      break;
    case 'knuckle': {
      b.box('m2', [gw, 0.022, 0.03], [0, g0 + 0.011, 0]);
      const pts = [V(gw / 2, g0 + 0.011, 0), V(gw / 2 + 0.03, g0 - gl * 0.2, 0), V(gw / 2 + 0.03, g0 - gl * 0.7, 0), V(0.03, -gy - 0.02, 0), V(0, py + 0.01, 0)];
      b.add(tube(pts, 0.0075, { sides: 5, segs: 12 }), 'm2');
      break;
    }
    default:
      b.box('m2', [gw, 0.024, 0.032], [0, g0 + 0.012, 0]);
      b.box('m2', [0.03, 0.03, 0.044], [0, g0 + 0.014, 0]);
      b.sphere('m2', 0.0135, 6, 5, [-gw / 2, g0 + 0.012, 0]);
      b.sphere('m2', 0.0135, 6, 5, [gw / 2, g0 + 0.012, 0]);
  }
  addGem(b, p, [0, g0 + 0.018, 0.024], 0.011);
  addBlade(b, { y0: g0 + 0.02, len: p.bladeLength, w: p.bladeWidth, t: p.bladeThickness, taper: p.taper, bevel: p.bevel, fuller: p.fuller, curve: p.curve });
}

/* ---------------------------------------------------------------- hafted */
function axeShape(w, hh, curve) {
  const s = new THREE.Shape();
  s.moveTo(0, hh * 0.28);
  s.lineTo(w * 0.32, hh * 0.3);
  s.quadraticCurveTo(w * 0.72, hh * 0.46 + curve * hh * 0.2, w, hh * 0.5 + curve * hh * 0.34);
  s.quadraticCurveTo(w * (1 - 0.55 * curve) , 0, w, -hh * 0.5 - curve * hh * 0.34);
  s.quadraticCurveTo(w * 0.72, -hh * 0.46 - curve * hh * 0.2, w * 0.32, -hh * 0.3);
  s.lineTo(0, -hh * 0.28);
  s.closePath();
  return s;
}

function buildHafted(b, kind, subtype, p, rng) {
  const L = p.shaftLength, y0 = -L * 0.35, top = L * 0.65;
  const gl = Math.min(p.gripLength, L * 0.6);
  // haft
  const rh = 0.0175;
  b.add(lathe([[rh * 0.8, y0], [rh, y0 + 0.04], [rh, top]], 8, true), 'm1');
  addGrip(b, gl, p.gripWraps, rh * 1.02, 'm1');
  b.cyl('m2', rh * 1.35, rh * 1.35, 0.018, 8, [0, -gl / 2 - 0.009, 0]);
  b.cyl('m2', rh * 1.35, rh * 1.35, 0.018, 8, [0, gl / 2 + 0.009, 0]);
  // butt cap
  b.cone('m2', rh * 1.5, 0.07, 8, [0, y0 - 0.02, 0], [Math.PI, 0, 0]);

  if (kind === 'axe') {
    const hs = p.headSize, w = hs, hh = hs * 1.15;
    const ext = Math.max(0.018, hs * 0.1);
    const g = new THREE.ExtrudeGeometry(axeShape(w, hh, p.curve), { depth: ext, bevelEnabled: true, bevelThickness: ext * 0.45, bevelSize: ext * 0.5, bevelSegments: 1, curveSegments: 6 });
    g.translate(0, 0, -ext / 2);
    const hy = top - hh * 0.38;
    b.add(g, 'm0', xf([rh * 0.5, hy, 0]));
    if (subtype === 'battleaxe') b.add(g, 'm0', xf([-rh * 0.5, hy, 0], [0, 0, 0], [-1, 1, 1]));
    else b.cone('m0', hs * 0.09, hs * 0.55, 6, [-rh - hs * 0.2, hy, 0], [0, 0, Math.PI / 2]); // back spike
    b.cyl('m2', rh * 1.6, rh * 1.6, hh * 0.62, 8, [0, hy, 0]);
    b.cone('m2', rh * 1.3, 0.09, 8, [0, top + 0.03, 0]);
    if (p.gem) b.octa('m3', 0.013, [0, hy, rh * 1.6 + 0.004], [1, 1.2, 0.6]);
  } else if (kind === 'hammer') {
    const hs = p.headSize;
    const hy = top - hs * 0.2;
    const L2 = hs * 1.9;
    b.add(new THREE.CylinderGeometry(hs * 0.5, hs * 0.5, L2, 8), 'm0', xf([0, hy, 0], [0, 0, Math.PI / 2]));
    for (const s of subtype === 'maul' ? [-1, 1] : [-1]) {
      b.cyl('m2', hs * 0.58, hs * 0.58, hs * 0.22, 8, [s * (L2 / 2 + hs * 0.05), hy, 0], [0, 0, Math.PI / 2]);
    }
    if (subtype === 'hammer') {
      b.cone('m0', hs * 0.3, hs * 1.15, 6, [L2 / 2 + hs * 0.45, hy, 0], [0, 0, -Math.PI / 2]);
      b.cyl('m2', hs * 0.38, hs * 0.38, hs * 0.14, 8, [L2 / 2 + hs * 0.02, hy, 0], [0, 0, Math.PI / 2]);
    }
    b.cyl('m2', rh * 1.6, rh * 1.6, hs * 0.7, 8, [0, hy - hs * 0.55, 0]);
    b.cone('m2', rh * 1.5, 0.08, 8, [0, hy + hs * 0.5 + 0.03, 0]);
    if (p.gem) b.octa('m3', hs * 0.13, [0, hy, hs * 0.5 + 0.004], [1, 1, 0.6]);
  } else {
    // spear
    b.cyl('m2', rh * 1.5, rh * 1.3, 0.1, 8, [0, top + 0.02, 0]);
    b.cyl('m2', rh * 1.7, rh * 1.7, 0.016, 8, [0, top - 0.04, 0]);
    addBlade(b, { y0: top + 0.05, len: p.bladeLength, w: p.bladeWidth, t: p.bladeThickness, taper: p.taper, bevel: p.bevel, fuller: p.fuller, leaf: true });
    if (p.gem) b.octa('m3', 0.012, [0, top - 0.04, rh * 1.7 + 0.004], [1, 1.2, 0.6]);
  }
}

/* ================================================================ extra weapon builders */
const radialCone = (b, mat, center, dir, r, len, seg = 5) => {
  const d = dir.clone().normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
  const m = new THREE.Matrix4().compose(center.clone().addScaledVector(d, len / 2), q, new THREE.Vector3(1, 1, 1));
  b.add(new THREE.ConeGeometry(r, len, seg), mat, m);
};

// plain wooden / leather haft with grip, collars and butt cap (shared by all pole weapons below)
function baseHaft(b, p, rh = 0.0175) {
  const L = p.shaftLength, y0 = -L * 0.35, top = L * 0.65;
  const gl = Math.min(p.gripLength, L * 0.6);
  b.add(lathe([[rh * 0.8, y0], [rh, y0 + 0.04], [rh, top]], 8, true), 'm1');
  if (p.gripWraps > 0) addGrip(b, gl, p.gripWraps, rh * 1.02, 'm1');
  b.cyl('m2', rh * 1.35, rh * 1.35, 0.018, 8, [0, -gl / 2 - 0.009, 0]);
  b.cyl('m2', rh * 1.35, rh * 1.35, 0.018, 8, [0, gl / 2 + 0.009, 0]);
  b.cone('m2', rh * 1.5, 0.07, 8, [0, y0 - 0.02, 0], [Math.PI, 0, 0]);
  return { rh, L, y0, top, gl };
}

function spikeBall(b, center, R, count, mat = 'm0', spikeMat = 'm0') {
  b.ico(mat, R, 1, center.toArray());
  const g = new THREE.IcosahedronGeometry(1, 1).toNonIndexed();
  const pa = g.attributes.position, seen = new Map();
  for (let i = 0; i < pa.count; i++) {
    const k = [pa.getX(i), pa.getY(i), pa.getZ(i)].map((v) => v.toFixed(3)).join(',');
    if (!seen.has(k)) seen.set(k, V(pa.getX(i), pa.getY(i), pa.getZ(i)));
  }
  const dirs = [...seen.values()];
  const n = clamp(Math.round(count), 0, dirs.length);
  for (let i = 0; i < n; i++) {
    const d = dirs[Math.floor((i * dirs.length) / n)];
    radialCone(b, spikeMat, center.clone().addScaledVector(d, R * 0.92), d, R * 0.2, R * 0.75, 5);
  }
}

function buildMace(b, p, rng, subtype) {
  const { rh, top } = baseHaft(b, p);
  const hs = p.headSize;
  b.cyl('m2', rh * 1.7, rh * 1.4, 0.05, 8, [0, top, 0]);
  const hy = top + hs * 0.6;
  if (subtype === 'mace') {
    b.add(lathe([[0.001, hy - hs * 0.62], [hs * 0.3, hy - hs * 0.45], [hs * 0.36, hy - hs * 0.05], [hs * 0.28, hy + hs * 0.4], [0.001, hy + hs * 0.58]], 10, true), 'm0');
    const n = Math.max(3, Math.round(p.spikeCount));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const sh = new THREE.Shape();
      const Lf = hs * 0.52;
      sh.moveTo(0, -hs * 0.42); sh.lineTo(Lf * 0.85, -hs * 0.2); sh.lineTo(Lf, 0); sh.lineTo(Lf * 0.85, hs * 0.2); sh.lineTo(0, hs * 0.46); sh.closePath();
      const g = new THREE.ExtrudeGeometry(sh, { depth: hs * 0.07, bevelEnabled: false });
      g.translate(0, 0, -hs * 0.035);
      b.add(g, 'm0', xf([Math.cos(a) * hs * 0.24, hy, -Math.sin(a) * hs * 0.24], [0, a, 0]));
    }
    b.cone('m0', hs * 0.1, hs * 0.35, 6, [0, hy + hs * 0.58 + hs * 0.14, 0]);
    if (p.gem) b.octa('m3', hs * 0.08, [0, hy - hs * 0.55, 0], [1, 1.2, 1]);
  } else {
    spikeBall(b, V(0, hy + hs * 0.1, 0), hs * 0.5, p.spikeCount);
    b.cyl('m2', hs * 0.28, hs * 0.2, hs * 0.14, 8, [0, hy - hs * 0.42, 0]);
    if (p.gem) b.octa('m3', hs * 0.09, [0, hy + hs * 0.1, hs * 0.5], [1, 1, 0.7]);
  }
}

function buildFlail(b, p) {
  const { rh, top } = baseHaft(b, p);
  const hs = p.headSize;
  b.cyl('m2', rh * 1.7, rh * 1.3, 0.05, 8, [0, top, 0]);
  const start = V(0, top + 0.06, 0);
  b.add(new THREE.TorusGeometry(0.02, 0.006, 5, 10), 'm2', xf(start.toArray()));
  const n = Math.max(3, Math.round(p.chainLength / 0.04));
  const link = new THREE.TorusGeometry(0.013, 0.0042, 4, 8);
  let prev = start.clone(), pos = start.clone();
  for (let i = 0; i < n; i++) {
    const t = (i + 1) / n;
    pos = V(Math.sin(t * Math.PI * 0.85) * p.chainLength * 0.5, start.y + t * p.chainLength * 0.95, 0);
    const mid = prev.clone().add(pos).multiplyScalar(0.5);
    const d = pos.clone().sub(prev);
    const ang = Math.atan2(d.x, d.y);
    const m = new THREE.Matrix4().makeRotationZ(-ang).multiply(new THREE.Matrix4().makeRotationY(i % 2 ? Math.PI / 2 : 0));
    m.setPosition(mid);
    b.add(link, 'm2', m);
    prev = pos;
  }
  spikeBall(b, pos.clone().add(V(hs * 0.2, hs * 0.45, 0)), hs * 0.5, p.spikeCount);
}

function buildHalberd(b, p) {
  const { rh, top } = baseHaft(b, p);
  const hs = p.headSize;
  b.cyl('m2', rh * 1.6, rh * 1.6, 0.05, 8, [0, top - 0.04, 0]);
  const w = hs, hh = hs * 1.15, ext = Math.max(0.016, hs * 0.08);
  const g = new THREE.ExtrudeGeometry(axeShape(w, hh, p.curve), { depth: ext, bevelEnabled: true, bevelThickness: ext * 0.45, bevelSize: ext * 0.5, bevelSegments: 1, curveSegments: 6 });
  g.translate(0, 0, -ext / 2);
  const hy = top - hh * 0.55;
  b.add(g, 'm0', xf([rh * 0.5, hy, 0]));
  b.cyl('m2', rh * 1.6, rh * 1.6, hh * 0.55, 8, [0, hy, 0]);
  addBlade(b, { y0: top + 0.01, len: p.bladeLength, w: hs * 0.3, t: 0.016, taper: 0.3, bevel: 0.5, fuller: 0.3, leaf: true });
  b.add(tube([V(-rh, hy + hh * 0.1, 0), V(-hs * 0.4, hy + hh * 0.12, 0), V(-hs * 0.62, hy - hh * 0.1, 0)], (t) => lerp(0.014, 0.002, t), { sides: 4, segs: 8 }), 'm0');
  if (p.gem) b.octa('m3', 0.012, [0, hy, rh * 1.7 + 0.004], [1, 1.2, 0.6]);
}

function buildTrident(b, p) {
  const { rh, top } = baseHaft(b, p);
  b.cyl('m2', rh * 1.8, rh * 1.4, 0.07, 8, [0, top + 0.005, 0]);
  const ph = p.bladeLength, sx = Math.max(0.05, p.bladeWidth * 1.7);
  addBlade(b, { y0: top + 0.04, len: ph, w: p.bladeWidth, t: p.bladeThickness, taper: p.taper, bevel: p.bevel, fuller: p.fuller, leaf: true });
  for (const s of [-1, 1]) {
    b.add(tube([V(s * 0.015, top + 0.03, 0), V(s * sx, top + 0.08, 0), V(s * sx * 1.02, top + ph * 0.55, 0), V(s * sx * 1.0, top + ph * 0.8, 0)], (t) => lerp(0.009, 0.0035, t), { sides: 5, segs: 10 }), 'm0');
    radialCone(b, 'm0', V(s * sx, top + ph * 0.78, 0), V(0, 1, 0), 0.011, 0.07, 5);
    radialCone(b, 'm0', V(s * sx, top + ph * 0.45, 0), V(s * 0.9, -0.3, 0), 0.006, 0.035, 4);
  }
  if (p.gem) b.octa('m3', 0.011, [0, top + 0.06, rh * 1.5], [1, 1.3, 0.7]);
}

function buildClub(b, p, rng) {
  const L = p.shaftLength, y0 = -L * 0.35, top = L * 0.65, hs = p.headSize;
  b.add(lathe([[0.001, y0], [0.017, y0 + 0.012], [0.017, y0 + L * 0.3], [hs * 0.26, top - hs * 1.7], [hs * 0.42, top - hs * 0.8], [hs * 0.5, top - hs * 0.3], [hs * 0.4, top - 0.015], [0.001, top]], 10, true), 'm1');
  if (p.gripWraps > 0) addGrip(b, Math.min(p.gripLength, L * 0.5), p.gripWraps, 0.0185, 'm2');
  b.cyl('m2', hs * 0.5, hs * 0.5, 0.02, 10, [0, top - hs * 0.9, 0]);
  const n = Math.round(p.spikeCount);
  for (let i = 0; i < n; i++) {
    const a = i * 2.4;
    const yy = top - hs * (0.35 + (i % 3) * 0.38);
    const rr = hs * (0.5 - (i % 3) * 0.04);
    radialCone(b, 'm0', V(Math.cos(a) * rr, yy, Math.sin(a) * rr), V(Math.cos(a), 0.15, Math.sin(a)), hs * 0.07, hs * 0.32, 5);
  }
}

function buildStaff(b, p) {
  const { rh, top } = baseHaft(b, p, 0.017);
  const hs = p.headSize;
  const pts = [];
  for (let i = 0; i <= 56; i++) {
    const t = i / 56, a = t * 5 * Math.PI * 2;
    pts.push(V(Math.cos(a) * rh * 1.3, lerp(top - 0.55, top, t), Math.sin(a) * rh * 1.3));
  }
  b.add(tube(pts, 0.0055, { sides: 4, segs: 56 }), 'm2');
  b.cyl('m2', rh * 1.6, rh * 1.3, 0.05, 8, [0, top + 0.01, 0]);
  const cy = top + hs * 1.0;
  if (p.gem) b.add(new THREE.IcosahedronGeometry(hs * 0.5, 1), 'm3', xf([0, cy, 0]));
  else b.ico('m2', hs * 0.5, 1, [0, cy, 0]);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4, c = Math.cos(a), s = Math.sin(a);
    b.add(tube([V(c * rh * 1.2, top + 0.02, s * rh * 1.2), V(c * hs * 0.7, top + hs * 0.55, s * hs * 0.7), V(c * hs * 0.62, cy + hs * 0.5, s * hs * 0.62), V(c * hs * 0.2, cy + hs * 0.95, s * hs * 0.2)], (t) => lerp(0.01, 0.003, t), { sides: 5, segs: 12 }), 'm2');
  }
}

function buildWand(b, p) {
  const L = p.shaftLength, y0 = -L * 0.3, top = L * 0.7, hs = p.headSize;
  b.add(lathe([[0.001, y0], [0.017, y0 + 0.012], [0.013, y0 + 0.1], [0.0095, top - 0.12], [0.012, top - 0.04], [0.016, top - 0.015], [0.001, top]], 8, true), 'm1');
  if (p.gripWraps > 0) addGrip(b, Math.min(p.gripLength, L * 0.5), p.gripWraps, 0.0135, 'm2');
  b.cyl('m2', 0.02, 0.017, 0.02, 8, [0, top - 0.02, 0]);
  const sp = [];
  for (let i = 0; i <= 30; i++) { const t = i / 30, a = t * 3 * Math.PI * 2; sp.push(V(Math.cos(a) * 0.0135, lerp(y0 + 0.15, top - 0.1, t), Math.sin(a) * 0.0135)); }
  b.add(tube(sp, 0.0028, { sides: 4, segs: 30 }), 'm2');
  const g = hs * 0.3;
  if (p.gem) b.octa('m3', g, [0, top + g * 1.1, 0], [0.8, 1.5, 0.8]);
  else b.cone('m2', g * 0.7, g * 2.4, 6, [0, top + g * 1.1, 0]);
}

function buildPick(b, p) {
  const { rh, top } = baseHaft(b, p);
  const hs = p.headSize;
  const hy = top - hs * 0.2;
  b.box('m2', [hs * 0.45, hs * 0.4, hs * 0.35], [0, hy, 0]);
  b.cyl('m0', hs * 0.2, hs * 0.2, hs * 0.5, 8, [hs * 0.45, hy, 0], [0, 0, Math.PI / 2]);
  b.cyl('m2', hs * 0.23, hs * 0.23, hs * 0.08, 8, [hs * 0.72, hy, 0], [0, 0, Math.PI / 2]);
  b.add(tube([V(-hs * 0.1, hy, 0), V(-hs * 0.55, hy - hs * 0.04, 0), V(-hs * 1.1, hy - hs * 0.32, 0)], (t) => lerp(hs * 0.13, 0.002, Math.pow(t, 0.8)), { sides: 4, segs: 10 }), 'm0');
  b.cone('m0', hs * 0.1, hs * 0.5, 5, [0, hy + hs * 0.45, 0]);
  b.cyl('m2', rh * 1.7, rh * 1.7, hs * 0.5, 8, [0, hy - hs * 0.45, 0]);
  if (p.gem) b.octa('m3', hs * 0.07, [0, hy, hs * 0.2], [1, 1, 0.7]);
}

function addArrow(b, z0, len, mat = 'm1', axisY = false) {
  // arrow / bolt: shaft + head + fletching, pointing +Z (bow) or +Y (crossbow)
  const rot = axisY ? [0, 0, 0] : [Math.PI / 2, 0, 0];
  const at = (a) => (axisY ? [0, z0 + a, 0.0] : [0, 0.0, z0 + a]);
  b.cyl(mat, 0.0042, 0.0042, len, 5, at(len / 2), rot);
  const head = axisY ? [0, z0 + len + 0.02, 0] : [0, 0, z0 + len + 0.02];
  b.cone('m0', 0.009, 0.045, 5, head, rot);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const off = 0.008;
    if (axisY) b.box('m3', [0.002, 0.07, 0.016], [Math.cos(a) * off, z0 + 0.05, Math.sin(a) * off], [0, -a, 0]);
    else b.box('m3', [0.002, 0.016, 0.07], [Math.cos(a) * off, Math.sin(a) * off, z0 + 0.05], [0, 0, a]);
  }
}

function buildBow(b, p) {
  const half = p.bowLength / 2;
  const pts = [];
  const N = 16;
  for (let i = 0; i <= N; i++) {
    const t = -1 + (2 * i) / N, at = Math.abs(t);
    const back = p.bowCurve * half * 0.5 * t * t;
    const flick = p.recurve * half * 0.3 * Math.pow(smoothstep(0.55, 1, at), 1.6);
    pts.push(V(0, t * half, -back + flick));
  }
  b.add(tube(pts, (u) => lerp(0.007, 0.019, 1 - Math.abs(2 * u - 1)), { sides: 6, segs: 24 }), 'm1');
  addGrip(b, p.gripLength, p.gripWraps, 0.0205, 'm2');
  b.box('m2', [0.014, 0.05, 0.012], [0, p.gripLength / 2 + 0.03, 0.02]);
  const tipT = pts[N], tipB = pts[0];
  radialCone(b, 'm2', tipT.clone(), V(0, 1, 0.3), 0.01, 0.03, 5);
  radialCone(b, 'm2', tipB.clone(), V(0, -1, 0.3), 0.01, 0.03, 5);
  const pull = p.ammo ? 0.07 : 0;
  const nock = V(0, 0, tipT.z - pull);
  b.limb('m2', tipT.clone().add(V(0, 0.005, 0)), nock, 0.0024, 0.0024, 3);
  b.limb('m2', nock, tipB.clone().add(V(0, -0.005, 0)), 0.0024, 0.0024, 3);
  if (p.ammo) addArrow(b, tipT.z - pull - 0.01, 0.72 + pull);
  if (p.gem) b.octa('m3', 0.012, [0, p.gripLength / 2 + 0.07, -0.008], [1, 1.2, 1]);
}

function buildCrossbow(b, p) {
  // muzzle points +Y, grip at origin
  const span = p.bowLength / 2;
  const sy = 0.5;
  b.box('m1', [0.05, 0.72, 0.06], [0, 0.12, 0.0]);
  b.box('m1', [0.06, 0.16, 0.08], [0, -0.28, -0.01]); // butt
  b.add(lathe([[0.001, -p.gripLength / 2], [0.021, -p.gripLength / 2 + 0.01], [0.021, p.gripLength / 2], [0.001, p.gripLength / 2 + 0.005]], 8, true), 'm2', xf([0, 0, -0.045], [0, 0, 0]));
  b.box('m2', [0.022, 0.5, 0.014], [0, 0.17, 0.035]); // rail
  b.box('m2', [0.012, 0.04, 0.05], [0, -0.05, -0.04]); // trigger
  b.box('m2', [0.07, 0.04, 0.07], [0, sy - 0.02, 0.0]); // prod mount
  const pr = [];
  for (let i = 0; i <= 12; i++) {
    const t = -1 + (2 * i) / 12;
    pr.push(V(t * span, sy + 0.03 + p.bowCurve * span * 0.35 * t * t, 0));
  }
  b.add(tube(pr, (u) => lerp(0.008, 0.017, 1 - Math.abs(2 * u - 1)), { sides: 6, segs: 20 }), 'm0');
  const nut = V(0, sy - 0.2, 0.03);
  b.limb('m2', pr[0], nut, 0.0024, 0.0024, 3);
  b.limb('m2', nut, pr[12], 0.0024, 0.0024, 3);
  b.add(new THREE.TorusGeometry(0.035, 0.007, 5, 10), 'm2', xf([0, sy + 0.1, 0.0], [Math.PI / 2, 0, 0]));
  if (p.ammo) addArrow(b, nut.y + 0.02, 0.55, 'm1', true);
  if (p.gem) b.octa('m3', 0.011, [0, 0.0, 0.034], [1, 1.2, 0.7]);
}

const EXTRA = { mace: buildMace, flail: buildFlail, halberd: buildHalberd, trident: buildTrident, club: buildClub, staff: buildStaff, wand: buildWand, pick: buildPick, bow: buildBow, crossbow: buildCrossbow };
