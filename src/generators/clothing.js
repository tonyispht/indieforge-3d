// Clothing & gear: cloaks, tunics, belts with pouches, hats, boots.
// Origin = humanoid space (feet-centre, y = 0, character faces +Z, left = +X, 1.8 m tall).
import * as THREE from 'three';
import { Builder, patch, tube, loft, lathe, displace, xf, V, DEG, lerp, clamp, smoothstep } from '../utils.js';

const BASE = { shortcloak: 'cloak', tabard: 'tunic', longcoat: 'tunic', witchhat: 'hat', adventurerhat: 'hat', cap: 'hat', shoes: 'boots', thighboots: 'boots' };
const L_ = ['cloak', 'shortcloak', 'tunic', 'tabard', 'longcoat', 'hat', 'witchhat', 'adventurerhat', 'cap', 'boots', 'shoes', 'thighboots'];
const CLOAKS = ['cloak', 'shortcloak'], TUNICS = ['tunic', 'tabard', 'longcoat'], HATS = ['hat', 'witchhat', 'adventurerhat', 'cap'], BOOTS = ['boots', 'shoes', 'thighboots'];
const NEWL = ['robe', 'trousers', 'kilt', 'apron', 'scarf'];

export default {
  id: 'clothing',
  label: 'Clothing',
  defaultPreset: 'adventurer',
  reference: 'overlay',
  facetedDefault: false,
  slotLabels: ['Cloth', 'Leather', 'Hardware', 'Gem & Trim'],
  subtypes: [
    ['cloak', 'Cloak'], ['shortcloak', 'Short Cape'], ['tunic', 'Tunic'], ['tabard', 'Tabard'], ['longcoat', 'Long Coat'], ['robe', 'Robe'],
    ['trousers', 'Trousers'], ['kilt', 'Kilt / Skirt'], ['apron', 'Apron'], ['belt', 'Belt & Pouches'],
    ['hat', 'Wizard Hat'], ['witchhat', 'Witch Hat'], ['adventurerhat', 'Adventurer Hat'], ['cap', 'Soft Cap'],
    ['boots', 'Boots'], ['shoes', 'Shoes'], ['thighboots', 'Thigh Boots'], ['gloves', 'Gloves'],
    ['backpack', 'Backpack'], ['satchel', 'Satchel'], ['quiver', 'Quiver'], ['scarf', 'Scarf'],
  ],
  params: [
    { key: 'length', label: 'Length / Height (m)', min: 0.1, max: 1.6, step: 0.01, def: 1.1, for: [...CLOAKS, ...TUNICS, ...HATS, ...BOOTS, ...NEWL] },
    { key: 'flare', label: 'Flare / Width', min: 0, max: 1, step: 0.01, def: 0.5, for: [...CLOAKS, ...TUNICS, ...HATS, 'robe', 'kilt', 'trousers', 'apron'] },
    { key: 'folds', label: 'Cloth Folds', min: 0, max: 14, step: 1, def: 7, for: [...CLOAKS, ...TUNICS, ...HATS, 'robe', 'kilt', 'trousers', 'apron'] },
    { key: 'foldDepth', label: 'Fold Depth', min: 0, max: 0.07, step: 0.002, def: 0.025, for: [...CLOAKS, ...TUNICS, ...HATS, 'robe', 'kilt', 'trousers', 'apron'] },
    { key: 'wind', label: 'Wind Sweep', min: 0, max: 1, step: 0.01, def: 0.15, for: CLOAKS },
    { key: 'hood', label: 'Hood Size', min: 0, max: 1, step: 0.01, def: 0.5, for: CLOAKS },
    { key: 'sleeve', label: 'Sleeve Length', min: 0, max: 1, step: 0.01, def: 0.7, for: [...TUNICS, 'robe'] },
    { key: 'collar', label: 'Collar Height', min: 0, max: 1, step: 0.01, def: 0.4, for: [...TUNICS, 'robe'] },
    { key: 'pouches', label: 'Pouches', min: 0, max: 6, step: 1, def: 3, for: ['belt'] },
    { key: 'beltWidth', label: 'Belt Width (m)', min: 0.03, max: 0.12, step: 0.002, def: 0.06, for: ['belt'] },
    { key: 'buckle', label: 'Buckle Size (m)', min: 0.03, max: 0.12, step: 0.002, def: 0.07, for: ['belt', ...BOOTS, ...HATS, 'backpack', 'satchel'] },
    { key: 'hatStyle', label: 'Hat Style', type: 'select', def: 'wizard', for: HATS,
      options: [['wizard', 'Wizard'], ['witch', 'Witch'], ['adventurer', 'Adventurer'], ['cap', 'Soft Cap']] },
    { key: 'brim', label: 'Brim Radius (m)', min: 0.1, max: 0.45, step: 0.005, def: 0.26, for: HATS },
    { key: 'bend', label: 'Tip Bend', min: 0, max: 1, step: 0.01, def: 0.4, for: HATS },
    { key: 'toe', label: 'Toe Point', min: 0, max: 1, step: 0.01, def: 0.3, for: BOOTS },
    { key: 'cuff', label: 'Folded Cuff', min: 0, max: 1, step: 0.01, def: 0.6, for: BOOTS },
    { key: 'heel', label: 'Heel Height (m)', min: 0.01, max: 0.08, step: 0.002, def: 0.03, for: BOOTS },
    { key: 'pair', label: 'Mirrored Pair', type: 'toggle', def: 1, advanced: true, for: [...BOOTS, 'gloves'] },
    { key: 'gem', label: 'Gem / Trim Accent', type: 'toggle', def: 1, advanced: true },
    { key: 'thickness', label: 'Cloth Thickness', min: 0.003, max: 0.02, step: 0.001, def: 0.008, advanced: true },
  ],
  subtypeDefaults: {
    cloak: { length: 1.1, flare: 0.55, folds: 7, foldDepth: 0.03, wind: 0.15, hood: 0.5 },
    tunic: { length: 0.5, flare: 0.4, folds: 6, foldDepth: 0.014, sleeve: 0.7, collar: 0.4 },
    shortcloak: { length: 0.55, flare: 0.5, folds: 6, foldDepth: 0.02, wind: 0.1, hood: 0 },
    tabard: { length: 0.75, flare: 0.25, folds: 0, foldDepth: 0.004, sleeve: 0, collar: 0 },
    longcoat: { length: 0.95, flare: 0.5, folds: 8, foldDepth: 0.018, sleeve: 1, collar: 0.8 },
    robe: { length: 1.25, flare: 0.5, folds: 9, foldDepth: 0.02, sleeve: 0.9, collar: 0.5 },
    trousers: { length: 0.9, flare: 0.3 },
    kilt: { length: 0.45, flare: 0.5, folds: 12, foldDepth: 0.02 },
    apron: { length: 0.8, flare: 0.4 },
    scarf: { length: 0.8, flare: 0.5 },
    witchhat: { length: 0.5, flare: 0.5, folds: 4, foldDepth: 0.008, hatStyle: 'witch', brim: 0.3, bend: 0.7, buckle: 0.06 },
    adventurerhat: { length: 0.18, flare: 0.5, folds: 0, foldDepth: 0, hatStyle: 'adventurer', brim: 0.24, bend: 0.2, buckle: 0.05 },
    cap: { length: 0.16, flare: 0.5, folds: 0, foldDepth: 0, hatStyle: 'cap', brim: 0.14, bend: 0.3, buckle: 0.04 },
    shoes: { length: 0.12, toe: 0.2, cuff: 0, heel: 0.02, buckle: 0.03 },
    thighboots: { length: 0.68, toe: 0.2, cuff: 0.8, heel: 0.04, buckle: 0.04 },
    gloves: { thickness: 0.008 },
    backpack: { buckle: 0.05 },
    satchel: { buckle: 0.05 },
    quiver: {},
    belt: { pouches: 3, beltWidth: 0.06, buckle: 0.07 },
    hat: { length: 0.42, flare: 0.5, folds: 5, foldDepth: 0.01, hatStyle: 'wizard', brim: 0.26, bend: 0.4, buckle: 0.06 },
    boots: { length: 0.42, toe: 0.3, cuff: 0.6, heel: 0.03, buckle: 0.04 },
  },

  generate({ subtype, p, rng, noise, mats, flat }) {
    const b = new Builder();
    const base = BASE[subtype] || subtype;
    ({ cloak, tunic, belt, hat, boots, ...EXTRA }[base] || cloak)(b, p, rng, noise);
    return b.finish(mats, { flat, name: `Clothing_${subtype}` });
  },
};

const buckle = (b, [x, y, z], s, rot = [0, 0, 0]) => {
  const part = new Builder();
  const t = s * 0.14;
  part.box('m2', [s, t, t * 1.2], [0, s / 2 - t / 2, 0]);
  part.box('m2', [s, t, t * 1.2], [0, -s / 2 + t / 2, 0]);
  part.box('m2', [t, s, t * 1.2], [-s / 2 + t / 2, 0, 0]);
  part.box('m2', [t, s, t * 1.2], [s / 2 - t / 2, 0, 0]);
  part.box('m2', [t * 0.8, s * 0.82, t], [0, 0, 0]);
  b.addBuilder(part, xf([x, y, z], rot));
};

/* ------------------------------------------------------------ cloak */
function cloak(b, p, rng, noise) {
  const th = p.thickness, len = p.length;
  const yTop = 1.5;
  const open = lerp(100, 150, p.flare) * DEG; // half-angle of coverage around the back
  const ph = rng.range(0, 6);
  const surf = (u, v, off = 0) => {
    const phi = lerp(-open, open, u); // 0 = straight back
    const rTop = 0.125, rHem = 0.2 + p.flare * 0.5 * (len / 1.1) * 0.9 + len * 0.1;
    const vv = Math.pow(v, 0.9);
    let r = lerp(rTop, rHem, vv);
    r += p.foldDepth * Math.sin(phi * p.folds * 1.3 + ph) * Math.pow(v, 1.3) * (p.folds > 0 ? 1 : 0);
    r += off;
    const shoulder = 0.07 * Math.pow(Math.abs(phi) / open, 1.5) * (1 - v * 0.6);
    const y = yTop - v * len - shoulder + 0.0;
    const rzK = lerp(0.82, 1.0, v);
    const sweep = p.wind * 0.55 * Math.pow(v, 2.2);
    return V(Math.sin(phi) * r * lerp(1.0, 1.1, v), y, -Math.cos(phi) * r * rzK - sweep - 0.015);
  };
  const nrm = (u, v) => {
    const p0 = surf(u, v), c = V(0, p0.y + 0.3 * (1 - v), 0.0 - 0.02);
    const n = p0.clone().sub(V(0, p0.y, 0.0));
    n.y = (0.2 + p.wind * 0.3) * 0.5 + 0.12;
    return n;
  };
  b.add(patch({ nu: 22, nv: 12, thickness: th, point: (u, v) => surf(u, v), normal: nrm }), 'm0');
  // hem trim + collar band
  b.add(patch({ nu: 22, nv: 1, thickness: th * 1.5, point: (u, v) => surf(u, 0.95 + 0.05 * v, 0.003), normal: nrm }), 'm3');
  b.add(patch({ nu: 22, nv: 1, thickness: th * 1.5, point: (u, v) => surf(u, 0.035 * v, 0.004), normal: nrm }), 'm1');
  // hood
  if (p.hood > 0.03) {
    const hs = p.hood;
    const hr = 0.14 + 0.05 * hs;
    const cy = 1.7;
    const hp = (u, v) => {
      const phi = lerp(-130, 130, u) * DEG, a = lerp(18, 128, v) * DEG;
      const k = 0.85 + 0.35 * hs;
      return V(Math.sin(a) * Math.sin(phi) * hr * 1.05 * k, cy + Math.cos(a) * hr * 1.25 * k - 0.02, -Math.sin(a) * Math.cos(phi) * hr * 1.2 * k - 0.025 * hs);
    };
    b.add(patch({ nu: 14, nv: 8, thickness: th, point: hp, hint: V(0, cy, -0.02) }), 'm0');
  }
  // clasp, chain, gem
  b.sphere('m2', 0.018, 8, 6, [-0.07, 1.495, 0.075]);
  b.sphere('m2', 0.018, 8, 6, [0.07, 1.495, 0.075]);
  b.add(tube([V(-0.07, 1.495, 0.075), V(0, 1.455, 0.1), V(0.07, 1.495, 0.075)], 0.004, { sides: 4, segs: 6 }), 'm2');
  if (p.gem) b.octa('m3', 0.02, [0, 1.452, 0.105], [1, 1.2, 0.7]);
}

/* ------------------------------------------------------------ tunic */
function tunic(b, p, rng, noise) {
  const th = p.thickness, len = p.length;
  const yT = 1.5, yB = 1.05 - len * 0.42;
  const ph = rng.range(0, 6);
  const prof = (y) => {
    // body radius profile (x, z) following the torso
    const t = clamp((y - 0.95) / (1.5 - 0.95), 0, 1);
    const rx = lerp(0.185, 0.2, smoothstep(0, 0.6, t)) * (t > 0.85 ? lerp(1, 0.7, (t - 0.85) / 0.15) : 1) + 0.014;
    const rz = lerp(0.125, 0.14, smoothstep(0, 0.6, t)) * (t > 0.85 ? lerp(1, 0.6, (t - 0.85) / 0.15) : 1) + 0.014;
    return [rx, rz];
  };
  const body = (u, v, off = 0) => {
    const ang = u * Math.PI * 2;
    const y = lerp(yT, yB, v);
    let [rx, rz] = prof(Math.max(y, 0.95));
    const below = Math.max(0, 0.95 - y);
    const sk = 1 + p.flare * 1.6 * Math.pow(below / Math.max(0.05, 0.95 - yB), 1.2) * (below > 0 ? 1 : 0) * (len * 0.8 + 0.2);
    const fold = (below > 0 ? p.foldDepth : p.foldDepth * 0.15) * Math.sin(ang * p.folds + ph) * (1 + below * 3);
    rx = rx * sk + fold + off;
    rz = rz * sk + fold + off;
    return V(Math.sin(ang) * rx, y, Math.cos(ang) * rz);
  };
  const nrm = (u, v) => {
    const q = body(u, v);
    return V(q.x / 0.04, 0.05, q.z / 0.06);
  };
  b.add(patch({ nu: 24, nv: 10, wrapU: true, thickness: th, point: (u, v) => body(u, v), normal: nrm }), 'm0');
  // neckline / collar
  const ch = 0.015 + p.collar * 0.06;
  b.add(patch({ nu: 20, nv: 1, wrapU: true, thickness: th * 1.2, point: (u, v) => V(Math.sin(u * 6.2832) * 0.098, 1.5 + v * ch, Math.cos(u * 6.2832) * 0.092 - 0.0), hint: V(0, 1.4, 0) }), 'm3');
  // hem trim
  b.add(patch({ nu: 24, nv: 1, wrapU: true, thickness: th * 1.4, point: (u, v) => body(u, 0.955 + 0.045 * v, 0.003), normal: nrm }), 'm3');
  // sleeves along the A-pose arms
  if (p.sleeve > 0.03) {
    for (const sg of [-1, 1]) {
      const full = [V(sg * 0.225, 1.46, 0), V(sg * 0.285, 1.32, 0.005), V(sg * 0.335, 1.12, 0.02), V(sg * 0.375, 0.9, 0.03)];
      const stop = lerp(0.22, 1, p.sleeve);
      const pts = [0, 0.33, 0.66, 1].map((t) => {
        const q = t * stop * 3;
        const i = Math.min(2, Math.floor(q)), f = q - i;
        return full[i].clone().lerp(full[i + 1], f);
      });
      b.add(tube(pts, (t) => lerp(0.082, lerp(0.062, 0.075, p.flare * 0.5), t), { sides: 10, segs: 6, thickness: th, smooth: true }), 'm0');
      const e = pts[3];
      b.add(tube([pts[2].clone().lerp(pts[3], 0.82), e], 0.0725, { sides: 10, segs: 3, thickness: th * 1.4 }), 'm3');
    }
  }
  // lacing at the neck
  if (p.gem) {
    for (let i = 0; i < 3; i++) b.box('m1', [0.05 - i * 0.005, 0.006, 0.006], [0, 1.455 - i * 0.032, 0.126 + 0.004]);
    b.sphere('m3', 0.012, 6, 4, [0, 1.358, 0.13]);
  }
}

/* ------------------------------------------------------------ belt */
function belt(b, p, rng) {
  const th = 0.012, w = p.beltWidth, y0 = 0.98;
  const rx = 0.178, rz = 0.122;
  const at = (u, v, off = 0) => {
    const a = u * Math.PI * 2;
    return V(Math.sin(a) * (rx + off), y0 + v * w, Math.cos(a) * (rz + off));
  };
  const nm = (u) => V(Math.sin(u * 6.2832) / rx, 0, Math.cos(u * 6.2832) / rz);
  b.add(patch({ nu: 28, nv: 1, wrapU: true, thickness: th, point: (u, v) => at(u, v), normal: nm }), 'm1');
  // stitch trim edges
  for (const v of [0.12, 0.88]) b.add(patch({ nu: 28, nv: 1, wrapU: true, thickness: 0.004, point: (u, vv) => at(u, v + vv * 0.03, 0.002), normal: nm }), 'm3');
  buckle(b, [0, y0 + w / 2, rz + 0.012], p.buckle);
  if (p.gem) b.octa('m3', p.buckle * 0.2, [0, y0 + w / 2, rz + 0.026], [1, 1.2, 0.6]);
  // hanging strap tail
  b.box('m1', [0.036, 0.16, 0.008], [0.035, y0 + w / 2 - 0.08 - w * 0.2, rz + 0.016]);
  b.cone('m1', 0.018, 0.05, 3, [0.035, y0 + w / 2 - 0.18 - w * 0.2, rz + 0.016], [Math.PI, 0, Math.PI / 6]);
  // pouches (distributed around sides/back, never over the buckle)
  const n = p.pouches;
  for (let i = 0; i < n; i++) {
    const slot = (i + 0.5) / n;
    const ang = lerp(38, 322, slot) * DEG;
    const a = ang;
    const sw = rng.range(0.07, 0.11), sh = rng.range(0.08, 0.13), sd = rng.range(0.04, 0.06);
    const cx = Math.sin(a) * (rx + sd / 2 + 0.008), cz = Math.cos(a) * (rz + sd / 2 + 0.008);
    const part = new Builder();
    part.box('m1', [sw, sh, sd], [0, -sh / 2 - w * 0.2, 0]);
    part.box('m1', [sw * 1.04, sh * 0.42, sd * 1.12], [0, -sh * 0.1 - w * 0.2, 0.0]);
    part.box('m3', [sw * 0.9, 0.006, sd * 1.14], [0, -sh * 0.32 - w * 0.2, 0]);
    part.sphere('m2', 0.012, 6, 4, [0, -sh * 0.32 - w * 0.2, sd * 0.62]);
    part.box('m1', [0.03, w * 1.3, 0.01], [-sw * 0.3, w * 0.3, -sd * 0.5]);
    part.box('m1', [0.03, w * 1.3, 0.01], [sw * 0.3, w * 0.3, -sd * 0.5]);
    b.addBuilder(part, xf([cx, y0 + w * 0.6, cz], [0, a, 0]));
  }
  // dagger loop on the left hip
  b.box('m1', [0.02, 0.08, 0.04], [0.183, y0 - 0.02, 0.03]);
}

/* ------------------------------------------------------------ hat */
function hat(b, p, rng, noise) {
  const style = p.hatStyle;
  const baseY = 1.74, rc = 0.112;
  const H = style === 'cap' ? p.length * 0.45 : style === 'adventurer' ? p.length * 0.55 : p.length;
  const ph = rng.range(0, 6);
  const rB = style === 'wizard' || style === 'witch' ? rc * 1.05 : rc * 1.08;
  const profile = [];
  const n = 12;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    let r;
    if (style === 'cap') r = rB * Math.sqrt(Math.max(0, 1 - Math.pow(t, 2.2))) * (1 + 0.1 * Math.sin(t * 3));
    else if (style === 'adventurer') r = rB * (t < 0.7 ? 1 - 0.1 * t : Math.sqrt(Math.max(0, 1 - Math.pow((t - 0.7) / 0.3, 2))) * 0.93);
    else r = rB * Math.pow(1 - t, lerp(0.9, 1.25, p.flare)) * (1 + 0.05 * Math.sin(t * 9 + ph)) + (t < 0.02 ? 0.002 : 0);
    profile.push([Math.max(0, r), t * H]);
  }
  const crown = lathe(profile, 14, true);
  const g = displace(crown, (v) => {
    const t = clamp(v.y / H, 0, 1);
    const ang = Math.atan2(v.z, v.x);
    const k = 1 + p.foldDepth * 3 * Math.sin(ang * p.folds + ph + t * 3) * (1 - t * 0.5) * (p.folds > 0 ? 1 : 0);
    v.x *= k; v.z *= k;
    if (style === 'wizard' || style === 'witch') {
      const tt = t * t;
      v.x += p.bend * 0.55 * H * tt * 0.5;
      v.y -= p.bend * 0.22 * H * tt * tt;
    } else if (style === 'cap') v.x += p.bend * 0.04 * t;
  });
  b.add(g, 'm0', xf([0, baseY, 0]));
  // brim
  if (style !== 'cap') {
    const R = style === 'adventurer' ? p.brim * 0.95 : p.brim;
    const up = style === 'adventurer' ? 0.05 : 0.03;
    const prof = [
      [0, 0.0], [rc * 0.95, -0.006], [lerp(rc, R, 0.5), -0.004 + up * 0.15], [R * 0.9, up * 0.5], [R, up + 0.01],
      [R, up + 0.02], [R * 0.9, up * 0.5 + 0.014], [lerp(rc, R, 0.5), 0.006 + up * 0.15], [rc * 0.95, 0.008], [0, 0.009],
    ];
    const brim = displace(lathe(prof, 18, true), (v) => {
      const ang = Math.atan2(v.z, v.x);
      const k = 1 + 0.06 * Math.sin(ang * 3 + ph) * (Math.hypot(v.x, v.z) / R);
      v.y += Math.sin(ang * 2 + ph) * 0.012 * (Math.hypot(v.x, v.z) / R) * (style === 'adventurer' ? 1.4 : 1);
      v.x *= k; v.z *= k;
    });
    b.add(g.index ? brim : brim, style === 'adventurer' ? 'm1' : 'm0', xf([0, baseY, 0]));
  }
  // hat band + buckle
  const bandH = style === 'cap' ? 0.0 : 0.035;
  if (bandH > 0) {
    b.add(lathe([[rB * 1.0, 0.004], [rB * 1.045, 0.006], [rB * 1.045, 0.004 + bandH], [rB * 0.99, 0.006 + bandH]], 14, true), 'm1', xf([0, baseY, 0]));
    buckle(b, [0, baseY + bandH / 2 + 0.004, rB * 1.05], Math.min(p.buckle, bandH * 1.5 + 0.02));
  }
  if (style === 'adventurer') {
    const pts = [V(0.07, baseY + 0.05, rB * 0.9), V(0.14, baseY + 0.12, rB * 0.7), V(0.2, baseY + 0.2, rB * 0.2), V(0.19, baseY + 0.22, -rB * 0.5)];
    b.add(tube(pts, (t) => [0.004 + 0.022 * Math.sin(Math.PI * Math.min(1, t * 1.1)), 0.004], { sides: 6, segs: 10 }), 'm3');
    b.limb('m2', pts[0], V(0.07, baseY + 0.03, rB * 0.95), 0.006, 0.006, 5);
  }
  if (p.gem && (style === 'wizard' || style === 'witch')) {
    // little stars on the cone
    for (let i = 0; i < 3; i++) {
      const t = 0.22 + i * 0.2;
      const ang = 0.5 + i * 2.1;
      const rr = rB * Math.pow(1 - t, 1.0) * 1.0 + 0.004;
      const q = new THREE.Vector3(Math.cos(ang) * rr, t * H, Math.sin(ang) * rr);
      q.x += p.bend * 0.55 * H * t * t * 0.5; q.y -= p.bend * 0.22 * H * Math.pow(t, 4);
      b.octa('m3', 0.014 - i * 0.002, [q.x, baseY + q.y, q.z], [1, 1, 0.5], [0, -ang, 0]);
    }
  }
}

/* ------------------------------------------------------------ boots */
function bootPiece(p, rng) {
  const b = new Builder();
  const len = p.length;
  const footL = 0.27, toeExt = p.toe * 0.07;
  const zHeel = -0.075, zToe = zHeel + footL + toeExt;
  const ankleY = 0.095;
  // foot last: rings along z
  const rings = [];
  const N = 12;
  const stations = 9;
  for (let k = 0; k <= stations; k++) {
    const t = k / stations;
    const z = lerp(zHeel, zToe, t);
    // cross-section (half-width, height) along the foot
    const heelR = Math.sqrt(Math.max(0, 1 - Math.pow(1 - Math.min(1, t / 0.12), 2)));
    const toeR = t > 0.82 ? Math.sqrt(Math.max(0, 1 - Math.pow((t - 0.82) / 0.18, 2))) : 1;
    const wHalf = lerp(0.036, 0.048, smoothstep(0.1, 0.6, t)) * (0.55 + 0.45 * heelR) * toeR * (t > 0.82 ? lerp(1, 0.6 + 0.2 * (1 - p.toe), (t - 0.82) / 0.18) : 1) + 0.002;
    const hTop = lerp(ankleY, 0.052, smoothstep(0.15, 0.7, t)) * (0.7 + 0.3 * toeR) + p.heel;
    const curl = p.toe * 0.045 * smoothstep(0.75, 1, t);
    const yb = p.heel * (1 - smoothstep(0, 0.45, t)) * 0.9 + 0.012 + curl * 0.5;
    const ring = [];
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      const cx = Math.cos(a), cy = Math.sin(a);
      const y = cy > 0 ? lerp((yb + hTop) / 2, hTop + curl, cy) : lerp((yb + hTop) / 2, yb, -cy);
      ring.push(V(cx * wHalf, y, z));
    }
    rings.push(ring);
  }
  b.add(loft(rings, { smooth: true }), 'm1');
  // sole + heel block
  const sole = new THREE.Shape();
  const sh = [[-0.04, zHeel], [0.04, zHeel], [0.05, zHeel + 0.06], [0.052, zHeel + 0.18], [0.04, zToe - 0.04], [0.0, zToe + 0.012], [-0.04, zToe - 0.04], [-0.052, zHeel + 0.18], [-0.05, zHeel + 0.06]];
  sole.moveTo(sh[0][0], sh[0][1]);
  sh.slice(1).forEach(([x, z]) => sole.lineTo(x, z));
  sole.closePath();
  const sg = new THREE.ExtrudeGeometry(sole, { depth: 0.022, bevelEnabled: false });
  sg.rotateX(Math.PI / 2); // shape (x,z) -> world (x, -?, z)
  sg.translate(0, 0.022, 0);
  b.add(sg, 'm2');
  b.box('m2', [0.074, p.heel + 0.02, 0.05], [0, (p.heel + 0.02) / 2 + 0.02, zHeel + 0.028]);
  // toe cap
  b.add(loft(rings.slice(Math.floor(stations * 0.74)).map((r) => r.map((q) => q.clone().multiplyScalar(1))), { smooth: true }), 'm2', xf([0, 0.002, 0.002], [0, 0, 0], [1.045, 1.06, 1.0]));
  // shaft
  const shaftH = Math.max(0.05, len - ankleY * 0.5);
  const z0 = zHeel + 0.07;
  const top = ankleY + shaftH;
  const pts = [V(0, 0.07, z0 + 0.015), V(0, ankleY + shaftH * 0.4, z0 + 0.0), V(0, top, z0 - 0.005)];
  const rr = (t) => [lerp(0.049, lerp(0.056, 0.064, p.cuff * 0.5), t) , lerp(0.056, lerp(0.056, 0.062, p.cuff * 0.5), t)];
  b.add(tube(pts, rr, { sides: 12, segs: 6, thickness: 0.006, smooth: true }), 'm1');
  // cuff
  if (p.cuff > 0.05) {
    const ch = 0.03 + p.cuff * 0.06;
    b.add(tube([V(0, top - ch, z0 - 0.003), V(0, top + 0.004, z0 - 0.005)], [0.07 + p.cuff * 0.01, 0.072 + p.cuff * 0.01], { sides: 12, segs: 3, thickness: 0.008, smooth: true }), 'm3');
  }
  // straps + buckles
  const sy = [ankleY + shaftH * 0.25, ankleY + shaftH * 0.6];
  sy.forEach((y) => {
    b.add(tube([V(-0.058, y, z0 + 0.0), V(0, y, z0 + 0.062), V(0.058, y, z0 + 0.0)], [0.006, 0.016], { sides: 4, segs: 8 }), 'm2');
  });
  buckle(b, [0.0, sy[1], z0 + 0.066], Math.min(p.buckle, 0.05), [0, 0, 0]);
  if (p.gem) b.octa('m3', 0.01, [0, ankleY * 0.62 + p.heel, zToe * 0.78 + 0.01], [1, 0.8, 0.6]);
  return b;
}

function boots(b, p, rng) {
  const piece = bootPiece(p, rng);
  b.addBuilder(piece, xf([0.095, 0, 0]));
  if (p.pair) b.addBuilder(piece, xf([-0.095, 0, 0], [0, 0, 0], [-1, 1, 1]));
}

/* ================================================================ extra clothing builders */
const TAU = Math.PI * 2;
function drape(b, rings, mat, caps = [false, true]) { b.add(loft(rings, { caps, smooth: true }), mat); }
const oval = (y, rx, rz, n = 20, cx = 0, cz = 0, wob = 0, fold = 0) => {
  const r = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU, k = 1 + (fold ? Math.sin(a * fold) * wob : 0); r.push(V(cx + Math.sin(a) * rx * k, y, cz + Math.cos(a) * rz * k)); }
  return r;
};

function robe(b, p) {
  const top = 1.5, bot = Math.max(0.02, top - p.length), fl = 0.2 + p.flare * 0.2;
  const rings = [];
  const ys = [top, 1.38, 1.22, 1.05, 0.95];
  const rx = [0.1, 0.205, 0.175, 0.18, 0.2], rz = [0.09, 0.12, 0.11, 0.12, 0.13];
  const prof = (y) => { for (let i = 0; i < ys.length - 1; i++) if (y <= ys[i] && y >= ys[i + 1]) { const t = (ys[i] - y) / (ys[i] - ys[i + 1]); return [lerp(rx[i], rx[i + 1], t), lerp(rz[i], rz[i + 1], t)]; } const t = (0.95 - y) / 0.95; return [lerp(0.2, 0.2 + fl, t), lerp(0.13, 0.13 + fl * 0.8, t)]; };
  const ysAll = [top, 1.38, 1.22, 1.05, 0.95, ...[0.8, 0.6, 0.4, 0.2].filter((y) => y > bot + 0.03), bot];
  for (const y of ysAll) { const [x, z] = prof(y); rings.push(oval(y, x + 0.012, z + 0.012, 24, 0, 0, p.foldDepth * 1.3, Math.max(2, Math.round(p.folds)))); }
  drape(b, rings, 'm0');
  b.add(new THREE.TorusGeometry(1, 0.008, 4, 24), 'm2', xf([0, bot + 0.004, 0], [Math.PI / 2, 0, 0], [prof(bot)[0] + 0.015, prof(bot)[1] + 0.015, 1]));
  b.box('m1', [0.4, 0.07, 0.3], [0, 1.05, 0]);
  b.box('m2', [0.06, 0.075, 0.02], [0, 1.05, 0.155]);
  b.add(lathe([[0.08, 1.46], [0.1, 1.5], [0.1, 1.55 + p.collar * 0.04], [0.085, 1.56 + p.collar * 0.04]], 16, true), 'm0');
  const slv = (sx) => {
    const sl = 0.15 + 0.3 * p.sleeve, a = V(sx * 0.255, 1.4, 0), d = V(sx * 0.1, -1, 0.05).normalize().multiplyScalar(0.6 * (0.4 + p.sleeve * 0.6));
    const e = a.clone().add(d);
    b.limb('m0', a, e, 0.062, 0.05 + p.flare * 0.07, 10, false);
    b.add(new THREE.TorusGeometry(1, 0.007, 4, 12), 'm2', xf(e.toArray(), [Math.PI / 2, 0, 0], [0.05 + p.flare * 0.07, 0.05 + p.flare * 0.07, 1]));
  };
  slv(1); slv(-1);
  if (p.gem) b.octa('m3', 0.016, [0, 1.38, 0.12], [1, 1.2, 0.6]);
}

function trousers(b, p) {
  const top = 1.0, bot = Math.max(0.03, top - p.length), f = p.flare;
  for (const s of [-1, 1]) {
    const rings = [];
    const n = 5;
    for (let i = 0; i <= n; i++) { const t = i / n, y = lerp(top, bot, t), r = lerp(0.095, 0.058 + f * 0.03, Math.pow(t, 0.8)); rings.push(oval(y, r + 0.014, r + 0.012, 14, s * 0.095, 0, 0.0)); }
    drape(b, rings, 'm0');
    b.add(new THREE.TorusGeometry(1, 0.007, 4, 14), 'm2', xf([s * 0.095, bot + 0.004, 0], [Math.PI / 2, 0, 0], [0.066 + f * 0.03, 0.064 + f * 0.03, 1]));
  }
  drape(b, [oval(1.03, 0.19, 0.12, 20), oval(0.97, 0.185, 0.115, 20), oval(0.9, 0.19, 0.115, 20)], 'm0', [true, true]);
  b.box('m1', [0.4, 0.06, 0.26], [0, 1.02, 0]); b.box('m2', [0.06, 0.06, 0.02], [0, 1.02, 0.135]);
}

function kilt(b, p) {
  const top = 1.0, bot = top - p.length, n = Math.max(6, Math.round(p.folds * 2));
  const rings = [];
  for (let i = 0; i <= 4; i++) { const t = i / 4, y = lerp(top, bot, t), r = lerp(0.2, 0.2 + 0.1 + p.flare * 0.12, t); rings.push(oval(y, r, r * 0.72, 28, 0, 0, p.foldDepth * (0.3 + t), Math.round(p.folds))); }
  drape(b, rings, 'm0');
  b.box('m1', [0.42, 0.06, 0.3], [0, top + 0.01, 0]); b.box('m2', [0.06, 0.06, 0.02], [0, top + 0.01, 0.155]);
  b.add(new THREE.TorusGeometry(1, 0.007, 4, 28), 'm2', xf([0, bot, 0], [Math.PI / 2, 0, 0], [0.3 + p.flare * 0.12, (0.3 + p.flare * 0.12) * 0.72, 1]));
  b.box('m3', [0.13, p.length * 0.5, 0.012], [0.1, top - p.length * 0.45, 0.155 + p.flare * 0.04], [0, 0, 0]);
  b.box('m3', [0.1, 0.1, 0.05], [-0.12, top - 0.06, 0.2], [0, 0, 0]);
}

function apron(b, p) {
  const top = 1.35, bot = top - p.length;
  const geo = (w, h, y) => b.box('m0', [w, h, 0.012], [0, y, 0.1 + 0.0]);
  b.add(new THREE.ExtrudeGeometry((() => { const sh = new THREE.Shape(); sh.moveTo(-0.11, 0); sh.lineTo(0.11, 0); sh.lineTo(0.12, -0.2); sh.lineTo(0.27 + p.flare * 0.08, -p.length + 0.0); sh.lineTo(-0.27 - p.flare * 0.08, -p.length); sh.lineTo(-0.12, -0.2); sh.closePath(); return sh; })(), { depth: 0.012, bevelEnabled: false }), 'm0', xf([0, top, 0.115]));
  b.box('m1', [0.4, 0.04, 0.012], [0, top - 0.3, 0.13]);
  for (const s of [-1, 1]) { b.limb('m1', V(s * 0.1, top, 0.115), V(s * 0.06, 1.5, 0.06), 0.008, 0.008, 4); b.limb('m1', V(s * 0.06, 1.5, 0.06), V(s * 0.06, 1.5, -0.08), 0.008, 0.008, 4); }
  b.box('m0', [0.16, 0.12, 0.014], [0, top - 0.5, 0.13]); b.box('m2', [0.17, 0.012, 0.016], [0, top - 0.44, 0.131]);
}

function scarf(b, p) {
  const y = 1.53;
  b.add(new THREE.TorusGeometry(0.085, 0.032, 6, 16), 'm0', xf([0, y, 0], [Math.PI / 2, 0, 0], [1, 0.9, 1]));
  b.add(new THREE.TorusGeometry(0.1, 0.028, 6, 16), 'm3', xf([0, y - 0.045, 0.005], [Math.PI / 2, 0, 0], [1, 0.9, 1]));
  const len = p.length;
  const tail = (x, z, bend) => {
    const pts = []; for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(V(x + Math.sin(t * 3) * bend, y - 0.04 - t * len * 0.6, 0.1 + z + t * 0.01)); }
    for (let k = 0; k < 2; k++) {
      const geo = new THREE.BoxGeometry(0.085, len * 0.6 / 8 * 1.02, 0.014);
      for (let i = 0; i < 8; i++) { const a = pts[i], c = pts[i + 1]; const m = new THREE.Matrix4().compose(a.clone().add(c).multiplyScalar(0.5), new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.atan2(c.x - a.x, c.y - a.y) * -1), V(1, 1, 1)); if (k === 0) b.add(geo, i % 3 === 2 ? 'm3' : 'm0', m); }
    }
  };
  tail(0.05, 0.0, 0.02); tail(-0.02, 0.012, -0.03);
  b.box('m3', [0.09, 0.012, 0.016], [0.05, y - 0.04 - len * 0.6, 0.12]); b.box('m3', [0.09, 0.012, 0.016], [-0.02, y - 0.04 - len * 0.6 * 0.98, 0.13]);
}

function backpack(b, p) {
  const z = -0.2;
  b.box('m1', [0.3, 0.42, 0.18], [0, 1.2, z]);
  b.box('m0', [0.3, 0.14, 0.2], [0, 1.4, z + 0.0]);
  b.add(new THREE.CylinderGeometry(0.15, 0.15, 0.2, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), 'm0', xf([0, 1.46, z], [0, 0, 0], [1, 1, 1]));
  b.box('m1', [0.26, 0.14, 0.04], [0, 1.0, z + 0.115]);
  b.box('m2', [0.05, 0.05, 0.02], [0, 1.0, z + 0.14]);
  b.cyl('m0', 0.07, 0.07, 0.34, 10, [0, 0.92, z - 0.0], [0, 0, Math.PI / 2]); // bedroll
  b.cyl('m3', 0.072, 0.072, 0.02, 10, [-0.1, 0.92, z], [0, 0, Math.PI / 2]); b.cyl('m3', 0.072, 0.072, 0.02, 10, [0.1, 0.92, z], [0, 0, Math.PI / 2]);
  for (const s of [-1, 1]) {
    b.limb('m1', V(s * 0.1, 1.45, z + 0.09), V(s * 0.13, 1.45, 0.02), 0.012, 0.012, 4);
    b.limb('m1', V(s * 0.13, 1.45, 0.02), V(s * 0.1, 1.15, 0.1), 0.012, 0.012, 4);
    b.limb('m1', V(s * 0.1, 1.15, 0.1), V(s * 0.1, 1.0, z + 0.09), 0.012, 0.012, 4);
    b.box('m1', [0.045, 0.03, 0.01], [s * 0.1, 1.15, 0.11]);
  }
  b.box('m2', [0.12, 0.1, 0.03], [0, 1.2, z - 0.1]);
  b.box('m2', [0.03, 0.1, 0.03], [0, 1.2, z - 0.115]);
}

function satchel(b, p) {
  // bag at the right hip, strap crossing the torso
  const cx = -0.27, cy = 0.92, cz = 0.04;
  b.box('m1', [0.24, 0.2, 0.09], [cx, cy, cz]);
  b.box('m0', [0.245, 0.09, 0.1], [cx, cy + 0.07, cz], [0.0, 0, 0]);
  b.box('m2', [0.045, 0.045, 0.012], [cx, cy + 0.04, cz + 0.058]);
  b.cyl('m0', 0.016, 0.016, 0.2, 6, [cx, cy - 0.12, cz], [0, 0, Math.PI / 2]);
  const pts = [V(0.12, 1.5, 0.0), V(0.1, 1.35, 0.1), V(0.0, 1.2, 0.14), V(-0.12, 1.08, 0.13), V(-0.27, cy + 0.1, cz + 0.045)];
  b.add(tube(pts, 0.014, { sides: 4, segs: 12 }), 'm0');
  b.add(tube([V(0.12, 1.5, 0.0), V(0.12, 1.4, -0.12), V(-0.05, 1.2, -0.14), V(-0.2, 1.05, -0.08), V(-0.27, cy + 0.1, cz - 0.045)], 0.014, { sides: 4, segs: 12 }), 'm0');
  b.add(new THREE.TorusGeometry(0.018, 0.004, 4, 8), 'm2', xf([-0.27, cy + 0.12, cz + 0.05]));
}

function quiver(b, p, rng) {
  const base = V(-0.12, 1.0, -0.16), tilt = 0.4;
  const q = new Builder();
  q.add(lathe([[0.001, 0], [0.055, 0.0], [0.06, 0.1], [0.07, 0.45], [0.075, 0.5]], 10, true), 'm1');
  q.add(new THREE.TorusGeometry(0.075, 0.01, 4, 10), 'm2', xf([0, 0.5, 0], [Math.PI / 2, 0, 0]));
  q.add(new THREE.TorusGeometry(0.06, 0.01, 4, 10), 'm2', xf([0, 0.12, 0], [Math.PI / 2, 0, 0]));
  for (let i = 0; i < 6; i++) { const a = i * 1.1, r = 0.03 * (i % 3) / 2, h = 0.52 + (i % 3) * 0.04; q.cyl('m0', 0.004, 0.004, 0.2, 4, [Math.cos(a) * r, h + 0.0, Math.sin(a) * r]); for (let k = 0; k < 3; k++) { const aa = k * 2.1; q.box('m3', [0.002, 0.01, 0.045], [Math.cos(a) * r + Math.cos(aa) * 0.006, h + 0.1 + Math.sin(aa) * 0.006, Math.sin(a) * r], [0, 0, 0]); } }
  b.addBuilder(q, xf(base.toArray(), [0.0, 0, tilt]));
  const pts = [V(-0.12, 1.35, -0.12), V(0.0, 1.3, 0.12), V(0.14, 1.2, 0.14), V(0.14, 1.0, 0.1), V(0.0, 0.95, -0.12), V(-0.1, 1.1, -0.15)];
  b.add(tube([V(0.14, 1.48, 0.0), V(0.1, 1.35, 0.12), V(0.0, 1.2, 0.14), V(-0.12, 1.1, 0.12), V(-0.18, 1.05, -0.1), V(-0.12, 1.1, -0.17)], 0.013, { sides: 4, segs: 12 }), 'm0');
  b.add(tube([V(0.14, 1.48, 0.0), V(0.12, 1.4, -0.14), V(0.0, 1.3, -0.18), V(-0.1, 1.15, -0.17)], 0.013, { sides: 4, segs: 8 }), 'm0');
}

function gloves(b, p) {
  const part = new Builder();
  part.add(lathe([[0.043, 0.05], [0.05, 0.12], [0.075, 0.15]], 10, true), 'm0');
  part.add(new THREE.TorusGeometry(0.052, 0.006, 4, 10), 'm2', xf([0, 0.045, 0], [Math.PI / 2, 0, 0]));
  part.box('m1', [0.075, 0.095, 0.03], [0, -0.005, 0.0]);
  for (let f = 0; f < 4; f++) { const x = (f - 1.5) * 0.019, l = f === 1 || f === 2 ? 0.075 : 0.065; part.box('m1', [0.017, l, 0.022], [x, -0.05 - l / 2 + 0.01, 0.0]); }
  part.box('m1', [0.018, 0.05, 0.02], [0.05, -0.03, 0.01], [0, 0, 0.6]);
  const m = xf([0.395, 0.81, 0.03], [0.05, 0, 0.16]);
  b.addBuilder(part, m);
  b.addBuilder(part, new THREE.Matrix4().makeScale(-1, 1, 1).multiply(m));
}

const EXTRA = { robe, trousers, kilt, apron, scarf, backpack, satchel, quiver, gloves };
