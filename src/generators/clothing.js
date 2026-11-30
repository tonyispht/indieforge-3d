// Clothing & gear: cloaks, tunics, belts with pouches, hats, boots.
// Origin = humanoid space (feet-centre, y = 0, character faces +Z, left = +X, 1.8 m tall).
import * as THREE from 'three';
import { Builder, patch, tube, loft, lathe, displace, xf, V, DEG, lerp, clamp, smoothstep } from '../utils.js';

export default {
  id: 'clothing',
  label: 'Clothing',
  defaultPreset: 'adventurer',
  reference: 'overlay',
  facetedDefault: false,
  slotLabels: ['Cloth', 'Leather', 'Hardware', 'Gem & Trim'],
  subtypes: [['cloak', 'Cloak'], ['tunic', 'Tunic'], ['belt', 'Belt & Pouches'], ['hat', 'Hat'], ['boots', 'Boots']],
  params: [
    { key: 'length', label: 'Length / Height (m)', min: 0.15, max: 1.6, step: 0.01, def: 1.1, for: ['cloak', 'tunic', 'hat', 'boots'] },
    { key: 'flare', label: 'Flare / Width', min: 0, max: 1, step: 0.01, def: 0.5, for: ['cloak', 'tunic', 'hat'] },
    { key: 'folds', label: 'Cloth Folds', min: 0, max: 14, step: 1, def: 7, for: ['cloak', 'tunic', 'hat'] },
    { key: 'foldDepth', label: 'Fold Depth', min: 0, max: 0.07, step: 0.002, def: 0.025, for: ['cloak', 'tunic', 'hat'] },
    { key: 'wind', label: 'Wind Sweep', min: 0, max: 1, step: 0.01, def: 0.15, for: ['cloak'] },
    { key: 'hood', label: 'Hood Size', min: 0, max: 1, step: 0.01, def: 0.5, for: ['cloak'] },
    { key: 'sleeve', label: 'Sleeve Length', min: 0, max: 1, step: 0.01, def: 0.7, for: ['tunic'] },
    { key: 'collar', label: 'Collar Height', min: 0, max: 1, step: 0.01, def: 0.4, for: ['tunic'] },
    { key: 'pouches', label: 'Pouches', min: 0, max: 6, step: 1, def: 3, for: ['belt'] },
    { key: 'beltWidth', label: 'Belt Width (m)', min: 0.03, max: 0.12, step: 0.002, def: 0.06, for: ['belt'] },
    { key: 'buckle', label: 'Buckle Size (m)', min: 0.03, max: 0.12, step: 0.002, def: 0.07, for: ['belt', 'boots', 'hat'] },
    { key: 'hatStyle', label: 'Hat Style', type: 'select', def: 'wizard', for: ['hat'],
      options: [['wizard', 'Wizard'], ['witch', 'Witch'], ['adventurer', 'Adventurer'], ['cap', 'Soft Cap']] },
    { key: 'brim', label: 'Brim Radius (m)', min: 0.1, max: 0.45, step: 0.005, def: 0.26, for: ['hat'] },
    { key: 'bend', label: 'Tip Bend', min: 0, max: 1, step: 0.01, def: 0.4, for: ['hat'] },
    { key: 'toe', label: 'Toe Point', min: 0, max: 1, step: 0.01, def: 0.3, for: ['boots'] },
    { key: 'cuff', label: 'Folded Cuff', min: 0, max: 1, step: 0.01, def: 0.6, for: ['boots'] },
    { key: 'heel', label: 'Heel Height (m)', min: 0.01, max: 0.08, step: 0.002, def: 0.03, for: ['boots'] },
    { key: 'pair', label: 'Mirrored Pair', type: 'toggle', def: 1, advanced: true, for: ['boots'] },
    { key: 'gem', label: 'Gem / Trim Accent', type: 'toggle', def: 1, advanced: true },
    { key: 'thickness', label: 'Cloth Thickness', min: 0.003, max: 0.02, step: 0.001, def: 0.008, advanced: true },
  ],
  subtypeDefaults: {
    cloak: { length: 1.1, flare: 0.55, folds: 7, foldDepth: 0.03, wind: 0.15, hood: 0.5 },
    tunic: { length: 0.5, flare: 0.4, folds: 6, foldDepth: 0.014, sleeve: 0.7, collar: 0.4 },
    belt: { pouches: 3, beltWidth: 0.06, buckle: 0.07 },
    hat: { length: 0.42, flare: 0.5, folds: 5, foldDepth: 0.01, hatStyle: 'wizard', brim: 0.26, bend: 0.4, buckle: 0.06 },
    boots: { length: 0.42, toe: 0.3, cuff: 0.6, heel: 0.03, buckle: 0.04 },
  },

  generate({ subtype, p, rng, noise, mats, flat }) {
    const b = new Builder();
    ({ cloak, tunic, belt, hat, boots }[subtype] || cloak)(b, p, rng, noise);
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
