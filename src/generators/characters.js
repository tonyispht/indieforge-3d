// Characters: stylised low-poly humanoids (male, female, brute, dwarf, elf) with clothing + hair options.
// Origin = feet-centre (y = 0), facing +Z, character's left = +X, ~1.8 m default height. 1 unit = 1 m.
import * as THREE from 'three';
import { Builder, tube, loft, lathe, xf, V, lerp, clamp } from '../utils.js';

const TAU = Math.PI * 2;
const HAIR = [['none', 'Bald'], ['short', 'Short'], ['crop', 'Buzz Cut'], ['long', 'Long'], ['ponytail', 'Ponytail'], ['bun', 'Bun'], ['mohawk', 'Mohawk'], ['bob', 'Bob'], ['braid', 'Long Braid']];
const BEARD = [['none', 'Clean Shaven'], ['stubble', 'Stubble'], ['goatee', 'Goatee'], ['full', 'Full Beard'], ['long', 'Long Beard']];
const OUTFIT = [['underwear', 'Underwear Base'], ['peasant', 'Peasant'], ['adventurer', 'Adventurer'], ['dress', 'Dress'], ['robe', 'Robe']];
const FEM = ['female', 'elf'];

export default {
  id: 'characters',
  label: 'Characters',
  defaultPreset: 'char-fair',
  reference: 'beside',
  facetedDefault: false,
  slotLabels: ['Skin', 'Hair & Eyes', 'Clothing', 'Boots & Accent'],
  subtypes: [['male', 'Male'], ['female', 'Female'], ['brute', 'Male Brute'], ['dwarf', 'Dwarf'], ['elf', 'Elf']],
  params: [
    { key: 'height', label: 'Height (m)', min: 1.0, max: 2.4, step: 0.01, def: 1.8 },
    { key: 'build', label: 'Build (slim - broad)', min: 0.7, max: 1.45, step: 0.01, def: 1 },
    { key: 'muscle', label: 'Muscle Definition', min: 0, max: 1, step: 0.01, def: 0.4 },
    { key: 'shoulders', label: 'Shoulder Width', min: 0.8, max: 1.3, step: 0.01, def: 1 },
    { key: 'hips', label: 'Hip Width', min: 0.8, max: 1.4, step: 0.01, def: 1 },
    { key: 'bust', label: 'Bust', min: 0, max: 1, step: 0.01, def: 0.5, for: FEM },
    { key: 'headSize', label: 'Head Size', min: 0.8, max: 1.4, step: 0.01, def: 1 },
    { key: 'earPoint', label: 'Ear Point', min: 0, max: 1, step: 0.01, def: 0 },
    { key: 'hairStyle', label: 'Hair Style', type: 'select', def: 'short', options: HAIR },
    { key: 'beard', label: 'Facial Hair', type: 'select', def: 'none', options: BEARD, for: ['male', 'brute', 'dwarf'] },
    { key: 'outfit', label: 'Outfit', type: 'select', def: 'adventurer', options: OUTFIT },
    { key: 'pose', label: 'Arm Pose (A / T / relaxed)', type: 'select', def: 'a', options: [['a', 'A-Pose'], ['t', 'T-Pose'], ['relaxed', 'Relaxed']] },
    { key: 'boots', label: 'Boots', type: 'toggle', def: 1 },
    { key: 'gloves', label: 'Gloves', type: 'toggle', def: 0, advanced: true },
    { key: 'belt', label: 'Belt', type: 'toggle', def: 1, advanced: true },
    { key: 'hairLen', label: 'Hair Length', min: 0.3, max: 1.6, step: 0.01, def: 1, advanced: true },
    { key: 'detail', label: 'Mesh Density', min: 1, max: 3, step: 1, def: 2, advanced: true },
  ],
  subtypeDefaults: {
    male: { height: 1.8, build: 1, muscle: 0.4, shoulders: 1, hips: 1, hairStyle: 'short', beard: 'stubble', outfit: 'adventurer' },
    female: { height: 1.7, build: 0.92, muscle: 0.2, shoulders: 0.9, hips: 1.1, bust: 0.5, hairStyle: 'long', outfit: 'adventurer', hairLen: 1 },
    brute: { height: 2.05, build: 1.35, muscle: 0.95, shoulders: 1.2, hips: 1, headSize: 0.9, hairStyle: 'mohawk', beard: 'goatee', outfit: 'peasant' },
    dwarf: { height: 1.3, build: 1.3, muscle: 0.7, shoulders: 1.15, hips: 1.05, headSize: 1.15, hairStyle: 'braid', beard: 'long', outfit: 'adventurer' },
    elf: { height: 1.85, build: 0.78, muscle: 0.15, shoulders: 0.88, hips: 0.95, bust: 0.3, earPoint: 0.9, hairStyle: 'long', outfit: 'robe', headSize: 0.95 },
  },

  generate({ subtype, p, rng, mats, flat }) {
    const b = new Builder();
    const body = new Builder();
    buildCharacter(body, subtype, p, rng);
    const k = p.height / 1.8;
    const bw = lerp(1, p.build, 0.9) * Math.sqrt(k);
    b.addBuilder(body, xf([0, 0, 0], [0, 0, 0], [bw * Math.max(0.85, k) / Math.max(0.85, k), k, bw * 0.92]));
    return b.finish(mats, { flat, name: `Character_${subtype}` });
  },
};

const ring = (y, rx, rz, zo = 0, n = 14, xo = 0) => {
  const r = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU; r.push(V(xo + Math.sin(a) * rx, y, zo + Math.cos(a) * rz)); }
  return r;
};

function buildCharacter(b, sub, p, rng) {
  const female = FEM.includes(sub);
  const n = [10, 14, 20][p.detail - 1];
  const sw = p.shoulders, hw = p.hips, mu = p.muscle;
  const bust = female ? p.bust : 0;
  const sh = female ? 0.185 : 0.215;

  /* ---------------- torso */
  const T = [];
  const rows = female
    ? [[0.9, 0.158 * hw, 0.1 * hw, 0], [0.98, 0.172 * hw, 0.108 * hw, 0], [1.06, 0.14, 0.095, 0], [1.13, 0.125, 0.085, 0], [1.22, 0.14, 0.095, 0.0], [1.3, 0.155, 0.1 + bust * 0.03, 0.012 * bust], [1.39, 0.165 * sw, 0.1, 0], [1.46, 0.185 * sw, 0.085, -0.004], [1.52, 0.075, 0.062, 0]]
    : [[0.9, 0.155 * hw, 0.1, 0], [0.99, 0.165 * hw, 0.105, 0], [1.08, 0.15, 0.095, 0], [1.16, 0.155 + mu * 0.01, 0.095, 0], [1.26, 0.185 + mu * 0.02, 0.105 + mu * 0.01, 0.004], [1.37, 0.2 * sw + mu * 0.015, 0.108 + mu * 0.012, 0.0], [1.45, 0.215 * sw, 0.09, -0.004], [1.52, 0.078, 0.065, 0]];
  const torsoRings = rows.map(([y, rx, rz, zo]) => ring(y, rx, rz, zo, n));
  const inflate = (rs, d) => rows.map(([y, rx, rz, zo]) => ring(y, rx + d, rz + d * 0.9, zo, n));
  b.add(loft(torsoRings, { caps: [true, true], smooth: true }), 'm0');

  /* ---------------- neck + head */
  b.cyl('m0', 0.045, 0.055, 0.11, 8, [0, 1.56, 0.0]);
  const hs = p.headSize, hy = 1.69;
  const headR = 0.1 * hs;
  b.sphere('m0', headR, n, Math.max(6, n - 4), [0, hy, 0.005], [0.9, 1.1, 1.0]);
  b.sphere('m0', headR * 0.78, n, 6, [0, hy - 0.04 * hs, 0.022 * hs], [0.9, 0.95, 0.95]); // jaw / chin
  b.cone('m0', 0.016 * hs, 0.045 * hs, 4, [0, hy - 0.015 * hs, 0.098 * hs], [Math.PI / 2 - 0.25, 0, 0]); // nose
  for (const s of [-1, 1]) {
    b.sphere('m1', 0.0105 * hs, 6, 5, [s * 0.036 * hs, hy + 0.012 * hs, 0.088 * hs], [1, 1, 0.5]); // eyes
    b.box('m1', [0.036 * hs, 0.006 * hs, 0.008], [s * 0.036 * hs, hy + 0.036 * hs, 0.092 * hs], [0, 0, s * (female ? -0.12 : 0.1)]); // brows
    const eL = 0.03 + 0.045 * p.earPoint;
    b.cone('m0', 0.016 * hs, eL * hs * 1.5, 4, [s * 0.09 * hs, hy + 0.005 * hs + eL * p.earPoint * 0.5, 0.0], [0, 0, -s * (Math.PI / 2 + p.earPoint * 0.6)]);
  }
  b.box('m3', [0.03 * hs, 0.004, 0.006], [0, hy - 0.052 * hs, 0.092 * hs]); // mouth line (accent)

  /* ---------------- hair */
  hair(b, p, hy, headR, female);
  if (!female) beard(b, p, hy, headR);

  /* ---------------- legs */
  const thick = lerp(0.9, 1.2, (p.build - 0.7) / 0.75) * (1 + mu * 0.1) * (female ? 1.05 : 1);
  const legR = (t, w = 1) => lerp(0.082, 0.052, Math.min(1, t * 1.3)) * thick * w * (t > 0.6 ? lerp(1, 0.75, (t - 0.6) / 0.4) : 1);
  for (const s of [-1, 1]) {
    const x = s * 0.09 * hw;
    b.add(tube([V(x, 0.93, 0), V(x, 0.72, 0.012), V(x, 0.5, 0.012), V(x, 0.28, -0.005), V(x, 0.085, 0)], (t) => legR(t) * (t > 0.45 ? lerp(1, 0.78, (t - 0.45) / 0.55) : 1), { sides: Math.max(6, n - 4), segs: 10 }), 'm0');
    b.box('m0', [0.085, 0.05, 0.2], [x, 0.04, 0.05]); // foot
    b.cone('m0', 0.04, 0.07, 6, [x, 0.04, 0.17], [Math.PI / 2, 0, 0], );
  }

  /* ---------------- arms */
  const ang = (p.pose === 't' ? 88 : p.pose === 'relaxed' ? 7 : 15) * Math.PI / 180;
  const armR = lerp(0.052, 0.036, 0.5) * lerp(0.9, 1.2, (p.build - 0.7) / 0.75) * (1 + mu * 0.18) * (female ? 0.9 : 1);
  const lenU = 0.29, lenF = 0.26;
  const o = p.outfit;
  const arm = (s) => {
    const shoulder = V(s * (sh * sw + 0.012), 1.455, 0);
    const dirU = V(s * Math.sin(ang), -Math.cos(ang), 0);
    const elbow = shoulder.clone().addScaledVector(dirU, lenU);
    const bendAng = ang + (p.pose === 't' ? 0 : 0.18);
    const dirF = V(s * Math.sin(bendAng), -Math.cos(bendAng), p.pose === 't' ? 0 : 0.07).normalize();
    const wrist = elbow.clone().addScaledVector(dirF, lenF);
    b.sphere(o !== 'underwear' ? 'm2' : 'm0', armR * 1.3, 8, 6, shoulder.toArray());
    b.add(tube([shoulder, shoulder.clone().addScaledVector(dirU, lenU * 0.5), elbow, elbow.clone().addScaledVector(dirF, lenF * 0.45), wrist], (t) => lerp(armR * 1.15, armR * 0.62, t) * (t > 0.45 && t < 0.6 ? 0.9 : 1), { sides: Math.max(6, n - 4), segs: 10 }), 'm0');
    // hand
    const hd = dirF.clone().normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, -1, 0), hd);
    const base = wrist.clone().addScaledVector(hd, 0.005);
    const hm = (px, py, pz) => V(px, py, pz).applyQuaternion(q).add(base);
    b.add(new THREE.BoxGeometry(0.075, 0.09, 0.03), 'm0', new THREE.Matrix4().compose(hm(0, -0.045, 0), q, V(1, 1, 1)));
    b.add(new THREE.BoxGeometry(0.07, 0.07, 0.024), 'm0', new THREE.Matrix4().compose(hm(0, -0.115, 0), q, V(1, 1, 1)));
    b.add(new THREE.BoxGeometry(0.02, 0.055, 0.022), 'm0', new THREE.Matrix4().compose(hm(s * -0.05, -0.05, 0.012), q.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, s * 0.5))), V(1, 1, 1)));
    return { shoulder, elbow, wrist, dirU, dirF, hd, q, hm };
  };
  const A = [arm(1), arm(-1)];

  /* ---------------- clothing */
  const trouserOutfit = o === 'peasant' || o === 'adventurer';
  const shirtOutfit = o === 'peasant' || o === 'adventurer';
  // underwear base
  if (o === 'underwear' || o === 'dress' || o === 'robe') {
    const ub = [[0.99, 0.172 * hw, 0.112], [0.9, 0.162 * hw, 0.104], [0.84, 0.15 * hw, 0.1]];
    b.add(loft(ub.map(([y, rx, rz]) => ring(y, rx + 0.008, rz + 0.008, 0, n)), { caps: [true, true], smooth: true }), 'm2');
    if (female) b.add(loft([ring(1.36, 0.17, 0.112 + bust * 0.03, 0.012 * bust, n), ring(1.27, 0.162, 0.108 + bust * 0.03, 0.012 * bust, n)].map((r) => r), { caps: [true, true], smooth: true }), 'm2');
  }
  if (shirtOutfit) {
    b.add(loft(inflate(torsoRings, 0.012), { caps: [false, false], smooth: true }), 'm2');
    b.add(lathe([[0.058, 1.52], [0.068, 1.55], [0.062, 1.575]], 10, true), 'm2');
    for (const a of A) {
      const e = a.elbow.clone().addScaledVector(a.dirF, 0.14);
      b.add(tube([a.shoulder.clone().addScaledVector(a.dirU, -0.01), a.shoulder.clone().addScaledVector(a.dirU, lenU * 0.5), a.elbow, e], (t) => lerp(armR * 1.3, armR * 0.95, t), { sides: Math.max(6, n - 4), segs: 8 }), 'm2');
    }
  }
  if (trouserOutfit) {
    for (const s of [-1, 1]) {
      const x = s * 0.09 * hw;
      b.add(tube([V(x, 0.98, 0), V(x, 0.72, 0.012), V(x, 0.5, 0.012), V(x, 0.28, -0.005), V(x, p.boots ? 0.2 : 0.12, 0)], (t) => (legR(t) * (t > 0.45 ? lerp(1, 0.78, (t - 0.45) / 0.55) : 1)) + 0.012, { sides: Math.max(6, n - 4), segs: 10, capped: true }), 'm2');
    }
    b.add(loft([ring(1.0, 0.172 * hw, 0.112, 0, n), ring(0.93, 0.168 * hw, 0.108, 0, n)], { caps: [true, true], smooth: true }), 'm2');
  }
  if (o === 'dress' || o === 'robe') {
    const bot = o === 'robe' ? 0.08 : 0.3, fl = o === 'robe' ? 0.12 : 0.2;
    b.add(loft([ring(1.1, 0.135, 0.095, 0, n + 4), ring(0.95, 0.172 * hw + 0.01, 0.112, 0, n + 4), ring(0.7, 0.2 * hw + fl * 0.4, 0.14 + fl * 0.3, 0, n + 4), ring(bot, 0.2 * hw + fl, 0.14 + fl * 0.8, 0, n + 4)], { caps: [false, true], smooth: true }), 'm2');
    b.add(new THREE.TorusGeometry(1, 0.007, 4, n + 4), 'm3', xf([0, bot + 0.004, 0], [Math.PI / 2, 0, 0], [0.2 * hw + fl, 0.14 + fl * 0.8, 1]));
    b.add(loft(inflate(torsoRings, 0.012).slice(3), { caps: [false, false], smooth: true }), 'm2');
    for (const a of A) {
      const e = a.elbow.clone().addScaledVector(a.dirF, o === 'robe' ? 0.2 : 0.0);
      b.add(tube([a.shoulder.clone().addScaledVector(a.dirU, -0.01), a.shoulder.clone().addScaledVector(a.dirU, lenU * 0.5), a.elbow, e], (t) => lerp(armR * 1.3, armR * (o === 'robe' ? 1.6 : 1.0), t), { sides: Math.max(6, n - 4), segs: 8 }), 'm2');
    }
  }
  if (o === 'adventurer' || o === 'robe') {
    // tunic skirt + trim / shoulder strap
    b.add(loft([ring(1.14, 0.165, 0.108, 0, n), ring(0.98, 0.19 * hw + 0.01, 0.125, 0, n), ring(0.74, 0.215 * hw, 0.145, 0, n)], { caps: [false, true], smooth: true }), o === 'adventurer' ? 'm3' : 'm2');
  }
  if (p.belt && o !== 'underwear') {
    b.add(loft([ring(1.1, 0.145 + 0.014, 0.105, 0, n), ring(1.05, 0.15 + 0.014, 0.108, 0, n)], { caps: [true, true], smooth: false }), 'm3');
    b.box('m1', [0.05, 0.05, 0.02], [0, 1.075, 0.125]);
  }
  if (p.boots) for (const s of [-1, 1]) {
    const x = s * 0.09 * hw;
    b.add(tube([V(x, 0.3, -0.004), V(x, 0.2, 0), V(x, 0.07, 0)], (t) => 0.066 + t * 0.015, { sides: Math.max(6, n - 4), segs: 5 }), 'm3');
    b.box('m3', [0.1, 0.07, 0.24], [x, 0.035, 0.05]);
    b.cone('m3', 0.048, 0.07, 6, [x, 0.035, 0.18], [Math.PI / 2, 0, 0]);
    b.add(new THREE.TorusGeometry(0.075, 0.01, 4, 10), 'm1', xf([x, 0.3, -0.004], [Math.PI / 2, 0, 0]));
  }
  if (p.gloves) for (const a of A) {
    b.add(new THREE.BoxGeometry(0.082, 0.1, 0.036), 'm3', new THREE.Matrix4().compose(a.hm(0, -0.05, 0), a.q, V(1, 1, 1)));
    b.add(new THREE.BoxGeometry(0.076, 0.075, 0.03), 'm3', new THREE.Matrix4().compose(a.hm(0, -0.12, 0), a.q, V(1, 1, 1)));
  }
}

function hair(b, p, hy, R, female) {
  const st = p.hairStyle;
  if (st === 'none') return;
  const hs = p.headSize, L = p.hairLen;
  const rr = R * 1.08;
  const cap = (sc = 1, tl = 0.62) => {
    const g = new THREE.SphereGeometry(rr * sc, 14, 10, 0, TAU, 0, Math.PI * tl);
    return g;
  };
  const place = (g, y = hy + 0.005, rotX = -0.32) => b.add(g, 'm1', xf([0, y, -0.005], [rotX, 0, 0], [0.92, 1.1, 1.03]));
  if (st === 'crop') place(cap(1.02, 0.5));
  else if (st === 'short') place(cap(1.05, 0.62));
  else if (st === 'mohawk') {
    place(cap(1.0, 0.4));
    for (let i = 0; i < 7; i++) { const t = i / 6, a = lerp(-0.3, 2.9, t); b.cone('m1', 0.017 * hs, 0.09 * hs * L, 4, [0, hy + Math.cos(a) * rr * 1.1 + 0.03, Math.sin(a) * -rr * 1.05 + 0.02], [-(a - 1.57) * 0.9 * -1 * 0, 0, 0]); }
  } else {
    place(cap(1.06, 0.66));
    if (st === 'long' || st === 'bob') {
      const len = st === 'bob' ? 0.14 : 0.42 * L, y1 = hy - 0.02 - len;
      const rings = [];
      for (const [y, k] of [[hy + 0.02, 1.0], [hy - 0.05, 1.04], [hy - 0.12, 1.06], [y1 + 0.05, 1.08], [y1, 0.95]]) {
        const r = []; for (let i = 0; i < 14; i++) { const a = lerp(Math.PI * 0.35, Math.PI * 1.65, i / 13); r.push(V(Math.sin(a) * rr * 0.95 * k * 0.92 * (y < hy - 0.15 ? 1.08 : 1), y, Math.cos(a) * rr * 1.0 * k - 0.005 + (y < hy - 0.1 ? -0.015 : 0))); }
        rings.push(r);
      }
      b.add(loft(rings, { caps: [false, false], smooth: true }), 'm1');
      for (const s of [-1, 1]) b.add(new THREE.BoxGeometry(0.02, len * 0.7, 0.07 * hs), 'm1', xf([s * rr * 0.9, hy - 0.06 - len * 0.3, 0.0]));
      if (st === 'long') b.add(new THREE.BoxGeometry(rr * 1.7, len * 0.75, 0.025), 'm1', xf([0, hy - 0.05 - len * 0.35, -rr * 1.08]));
    } else if (st === 'ponytail') {
      b.add(tube([V(0, hy + 0.04, -rr * 0.95), V(0, hy + 0.03, -rr * 1.4), V(0, hy - 0.08, -rr * 1.6), V(0, hy - 0.22 * L, -rr * 1.5)], (t) => lerp(0.032, 0.01, t), { sides: 6, segs: 8 }), 'm1');
      b.ico('m3', 0.018, 0, [0, hy + 0.04, -rr * 1.0]);
    } else if (st === 'bun') {
      b.sphere('m1', 0.055 * hs, 10, 7, [0, hy + rr * 0.95, -rr * 0.35]);
      b.add(new THREE.TorusGeometry(0.056 * hs, 0.008, 4, 10), 'm3', xf([0, hy + rr * 0.85, -rr * 0.3], [Math.PI / 2, 0, 0]));
    } else if (st === 'braid') {
      const pts = []; for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push(V(Math.sin(t * 9) * 0.014, hy - 0.02 - t * 0.5 * L, -rr * 1.2 - 0.01 * t + (t < 0.2 ? 0 : 0))); }
      b.add(tube(pts, (t) => lerp(0.034, 0.018, t), { sides: 6, segs: 24 }), 'm1');
      for (let i = 2; i < 12; i += 2) b.ico('m3', 0.02, 0, [Math.sin((i / 12) * 9) * 0.014, hy - 0.02 - (i / 12) * 0.5 * L, -rr * 1.2], [1, 0.4, 1]);
    }
  }
}

function beard(b, p, hy, R) {
  const st = p.beard;
  if (st === 'none') return;
  const hs = p.headSize;
  const jawY = hy - 0.055 * hs;
  if (st === 'stubble') { b.add(new THREE.SphereGeometry(R * 0.86, 12, 8, 0, TAU, Math.PI * 0.55, Math.PI * 0.4), 'm1', xf([0, hy - 0.03 * hs, 0.026 * hs], [0, 0, 0], [0.9, 1, 0.97])); return; }
  if (st === 'goatee') { b.cone('m1', 0.022 * hs, 0.07 * hs, 5, [0, jawY - 0.045 * hs, 0.082 * hs], [Math.PI, 0, 0]); b.box('m1', [0.05 * hs, 0.012, 0.012], [0, hy - 0.044 * hs, 0.1 * hs]); return; }
  const len = st === 'long' ? 0.3 : 0.07;
  b.add(tube([V(0, hy - 0.035 * hs, 0.085 * hs), V(0, jawY - 0.01, 0.098 * hs), V(0, jawY - len * 0.5, 0.105 * hs), V(0, jawY - len, 0.1 * hs)], (t) => lerp(0.055 * hs, 0.012, t * t), { sides: 6, segs: 8 }), 'm1');
  for (const sd of [-1, 1]) b.add(tube([V(sd * 0.085 * hs, hy - 0.01 * hs, 0.02 * hs), V(sd * 0.082 * hs, jawY + 0.005, 0.05 * hs), V(sd * 0.04 * hs, jawY - 0.015, 0.1 * hs)], 0.026 * hs, { sides: 6, segs: 6 }), 'm1');
  b.box('m1', [0.07 * hs, 0.016, 0.02], [0, hy - 0.04 * hs, 0.096 * hs]); // moustache
}
