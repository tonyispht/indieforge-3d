// Weapons: swords, daggers, axes, hammers, spears.
// Origin = centre of the hand grip. Weapon points +Y (or +Z via the Axis option). 1 unit = 1 m.
import * as THREE from 'three';
import { Builder, loft, lathe, tube, xf, V, DEG, lerp, clamp, smoothstep } from '../utils.js';

const BLADED = ['sword', 'dagger'];
const HAFTED = ['axe', 'battleaxe', 'hammer', 'maul', 'spear'];
const HEADS = ['axe', 'battleaxe', 'hammer', 'maul'];
const KIND = { sword: 'blade', dagger: 'blade', axe: 'axe', battleaxe: 'axe', hammer: 'hammer', maul: 'hammer', spear: 'spear' };

export default {
  id: 'weapons',
  label: 'Weapons',
  defaultPreset: 'steel-leather',
  reference: 'hand',
  facetedDefault: false,
  slotLabels: ['Blade / Head', 'Grip & Haft', 'Fittings', 'Gem'],
  subtypes: [
    ['sword', 'Sword'], ['dagger', 'Dagger'], ['axe', 'Axe'], ['battleaxe', 'Battle Axe'],
    ['hammer', 'War Hammer'], ['maul', 'Maul'], ['spear', 'Spear'],
  ],
  params: [
    { key: 'bladeLength', label: 'Blade / Spearhead Length', min: 0.12, max: 1.5, step: 0.01, def: 0.85, for: [...BLADED, 'spear'] },
    { key: 'bladeWidth', label: 'Blade Width', min: 0.02, max: 0.18, step: 0.002, def: 0.065, for: [...BLADED, 'spear'] },
    { key: 'curve', label: 'Curvature (saber / crescent)', min: 0, max: 1, step: 0.01, def: 0, for: ['sword', 'dagger', 'axe', 'battleaxe'] },
    { key: 'fuller', label: 'Fuller / Midrib Groove', min: 0, max: 1, step: 0.01, def: 0.5, for: [...BLADED, 'spear'] },
    { key: 'guardStyle', label: 'Crossguard Style', type: 'select', def: 'straight', for: BLADED,
      options: [['straight', 'Straight'], ['curved', 'Curved Quillons'], ['winged', 'Winged'], ['disc', 'Disc / Tsuba'], ['knuckle', 'Knuckle Bow']] },
    { key: 'guardWidth', label: 'Crossguard Width', min: 0.06, max: 0.42, step: 0.005, def: 0.22, for: BLADED },
    { key: 'shaftLength', label: 'Haft / Shaft Length', min: 0.4, max: 2.4, step: 0.01, def: 1, for: HAFTED },
    { key: 'headSize', label: 'Head Size', min: 0.08, max: 0.5, step: 0.005, def: 0.22, for: HEADS },
    { key: 'gripLength', label: 'Grip Length', min: 0.08, max: 0.5, step: 0.005, def: 0.2 },
    { key: 'pommelStyle', label: 'Pommel Shape', type: 'select', def: 'round', for: BLADED,
      options: [['round', 'Round'], ['disc', 'Disc'], ['faceted', 'Faceted Gem'], ['spike', 'Spike'], ['fishtail', 'Fishtail']] },
    { key: 'bladeThickness', label: 'Blade Thickness', min: 0.004, max: 0.04, step: 0.001, def: 0.012, advanced: true, for: [...BLADED, 'spear'] },
    { key: 'taper', label: 'Blade Taper', min: 0, max: 1, step: 0.01, def: 0.45, advanced: true, for: [...BLADED, 'spear'] },
    { key: 'bevel', label: 'Edge Bevel Profile', min: 0.1, max: 0.9, step: 0.01, def: 0.55, advanced: true, for: [...BLADED, 'spear'] },
    { key: 'gripWraps', label: 'Grip Wrap Segments', min: 0, max: 16, step: 1, def: 8, advanced: true },
    { key: 'pommelSize', label: 'Pommel Size', min: 0.02, max: 0.09, step: 0.002, def: 0.04, advanced: true, for: BLADED },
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
    spear: { bladeLength: 0.34, bladeWidth: 0.085, bladeThickness: 0.014, taper: 0.3, fuller: 0.35, shaftLength: 1.9, gripLength: 0.28, gripWraps: 10 },
  },

  generate({ subtype, p, rng, mats, flat }) {
    const b = new Builder();
    const kind = KIND[subtype] || 'blade';
    if (kind === 'blade') buildBladed(b, subtype, p, rng);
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
