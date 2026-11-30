import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GENERATORS, CATEGORY_ORDER } from './generators/index.js';
import { makeRng, makeNoise, snap, clamp } from './utils.js';
import { PALETTES, presetsFor, getPreset, makeMaterials, disposeMaterials } from './materials.js';
import { makeHumanoid } from './humanoid.js';
import { exportGLB, downloadBlob, zipFiles, slug } from './exporter.js';

/* ============================================================ state */
const state = {
  category: 'weapons',
  seed: 'forge-001',
  sub: {}, params: {}, palette: {}, faceted: {},
  view: { grid: true, wire: false, human: true },
  budget: 5000,
};
const gen = () => GENERATORS[state.category];
const visibleParams = (cat = state.category, sub = state.sub[cat]) => GENERATORS[cat].params.filter((d) => !d.for || d.for.includes(sub));

function defaultParams(cat, sub) {
  const g = GENERATORS[cat];
  const p = {};
  g.params.forEach((d) => (p[d.key] = d.def));
  return Object.assign(p, g.subtypeDefaults[sub] || {});
}
function defaultPalette(cat) {
  const preset = getPreset(GENERATORS[cat].defaultPreset);
  return { preset: preset.id, colors: preset.slots.map((s) => s[0]), roughBias: 0, metalBias: 0, glow: 0 };
}
for (const cat of CATEGORY_ORDER) {
  state.sub[cat] = GENERATORS[cat].subtypes[0][0];
  state.params[cat] = defaultParams(cat, state.sub[cat]);
  state.palette[cat] = defaultPalette(cat);
  state.faceted[cat] = GENERATORS[cat].facetedDefault;
}

/* ============================================================ three.js scene */
const canvas = document.getElementById('viewport');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x12151b);
// neutral studio reflections so metals read correctly (viewer only; never exported)
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;
const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 400);
camera.position.set(1.6, 1.4, 3.2);
const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 0.9, 0);
controls.enableDamping = false;
controls.maxPolarAngle = Math.PI * 0.96;
controls.screenSpacePanning = true;

// soft 3-point studio lighting
const hemi = new THREE.HemisphereLight(0xcfdcff, 0x2a2622, 0.75);
const key = new THREE.DirectionalLight(0xfff0dc, 2.4);
key.position.set(4, 7, 5);
key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
key.shadow.bias = -0.0005;
key.shadow.normalBias = 0.02;
const fill = new THREE.DirectionalLight(0x9ab8ff, 0.8);
fill.position.set(-5, 3, 2);
const rim = new THREE.DirectionalLight(0xffc89a, 1.2);
rim.position.set(-2, 4, -6);
scene.add(hemi, key, key.target, fill, rim);

const grid = new THREE.GridHelper(60, 60, 0x4a5568, 0x2a303a);
grid.material.transparent = true;
grid.material.opacity = 0.7;
grid.position.y = -0.0005;
scene.add(grid);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.ShadowMaterial({ opacity: 0.3 }));
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

const human = makeHumanoid();
scene.add(human);
const display = new THREE.Group(); // viewer-only offset (e.g. weapon held at the hand); never exported
display.name = 'DisplayRoot';
scene.add(display);
const wireRoot = new THREE.Group();
wireRoot.name = 'WireOverlay';
scene.add(wireRoot);

let current = null; // { group, mats }
let needsRender = true;
const requestRender = () => { needsRender = true; };
controls.addEventListener('change', requestRender);
function loop() {
  requestAnimationFrame(loop);
  if (!needsRender) return;
  needsRender = false;
  renderer.render(scene, camera);
}
function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  requestRender();
}
new ResizeObserver(resize).observe(canvas);

/* ============================================================ generation */
function buildAsset(cat, seed, sub, params, pal, faceted) {
  const g = GENERATORS[cat];
  const preset = getPreset(pal.preset);
  const mats = makeMaterials(preset, pal.colors, pal, g.slotLabels);
  const rng = makeRng(`${seed}:${cat}:${sub}`);
  const noise = makeNoise(makeRng(`${seed}:noise`));
  const group = g.generate({ seed, subtype: sub, p: { ...params }, rng, noise, mats, flat: faceted });
  return { group, mats };
}

function disposeAsset(a) {
  if (!a) return;
  a.group.traverse((o) => o.geometry && o.geometry.dispose());
  disposeMaterials(a.mats);
}

function stats(group) {
  let tris = 0, meshes = 0;
  group.traverse((o) => {
    if (!o.isMesh) return;
    meshes++;
    const g = o.geometry;
    tris += (g.index ? g.index.count : g.attributes.position.count) / 3;
  });
  const box = new THREE.Box3().setFromObject(group);
  return { tris, meshes, size: box.getSize(new THREE.Vector3()), box };
}

let lastStats = null;
function regenerate({ frame = false } = {}) {
  const cat = state.category;
  let a;
  try {
    a = buildAsset(cat, state.seed, state.sub[cat], state.params[cat], state.palette[cat], state.faceted[cat]);
  } catch (err) {
    console.error('Generation failed', err);
    toast('Generation failed: ' + err.message, true);
    return;
  }
  display.clear();
  disposeAsset(current);
  current = a;
  // reset viewer-only offsets first so the stats box is measured in asset space
  display.position.set(0, 0, 0);
  human.position.set(0, 0, 0);
  display.add(a.group);
  display.updateMatrixWorld(true); // refresh world matrices before measuring
  const s = stats(a.group);
  lastStats = s;
  // reference placement (viewer only)
  const ref = GENERATORS[cat].reference;
  if (ref === 'hand') display.position.set(-0.395, 0.8, 0.03);
  else if (ref === 'beside') human.position.set(-(s.size.x / 2 + 0.9), 0, 0);
  human.visible = state.view.human && ref !== 'none';
  applyEnvironment();
  rebuildWire();
  updateShadow(s);
  renderStats();
  if (frame) frameAsset();
  requestRender();
}

function rebuildWire() {
  wireRoot.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
  wireRoot.clear();
  wireRoot.position.copy(display.position);
  if (!state.view.wire || !current) return;
  current.group.children.forEach((m) => {
    const w = new THREE.LineSegments(new THREE.WireframeGeometry(m.geometry), new THREE.LineBasicMaterial({ color: 0x8fd0ff, transparent: true, opacity: 0.38, depthWrite: false }));
    wireRoot.add(w);
  });
}

// ---- viewer-only lighting environments (never exported)
const SKY = {
  day: { top: '#5fa0e8', hor: '#cfe6ff', fog: 0xcfe6ff, hemi: [0xcfe6ff, 0x6a7a55, 0.95], sun: [0xfff4e0, 3.2], elev: 52, az: 35, fill: 0.35, exp: 1.0 },
  golden: { top: '#6a86c8', hor: '#f7bf8a', fog: 0xf0b890, hemi: [0xffd9b0, 0x4a4030, 0.6], sun: [0xffb066, 3.6], elev: 17, az: 55, fill: 0.3, exp: 1.05 },
  dusk: { top: '#2a2f66', hor: '#e8825a', fog: 0x7a5a78, hemi: [0x8a8ac8, 0x2a2a3a, 0.55], sun: [0xff8a5a, 2.0], elev: 8, az: 70, fill: 0.25, exp: 1.1 },
  night: { top: '#03060f', hor: '#16203c', fog: 0x0b1226, hemi: [0x3a4a8a, 0x101018, 0.45], sun: [0xaac4ff, 1.1], elev: 38, az: 30, fill: 0.15, exp: 1.2 },
};
const sunDir = new THREE.Vector3(0.7, 1.2, 0.9).normalize();
let envMode = 'studio';
const studioBg = new THREE.Color(0x12151b);
function skyTexture(top, hor) {
  const c = document.createElement('canvas'); c.width = 4; c.height = 256;
  const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, top); gr.addColorStop(0.62, hor); gr.addColorStop(1, hor);
  g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function applyEnvironment() {
  const cat = state.category;
  const isScene = GENERATORS[cat].reference === 'none';
  if (scene.background && scene.background.isTexture) scene.background.dispose();
  if (!isScene) {
    if (envMode !== 'studio') {
      scene.background = studioBg; scene.fog = null;
      hemi.color.set(0xcfdcff); hemi.groundColor.set(0x2a2622); hemi.intensity = 0.75;
      key.color.set(0xfff0dc); key.intensity = 2.4; fill.intensity = 0.8; rim.intensity = 1.2;
      renderer.toneMappingExposure = 1.05; scene.environmentIntensity = 0.55;
      grid.visible = state.view.grid; floor.visible = true;
      key.shadow.mapSize.set(1024, 1024); if (key.shadow.map) { key.shadow.map.dispose(); key.shadow.map = null; }
      envMode = 'studio';
    }
    return;
  }
  const mode = state.params[cat].timeOfDay || 'golden';
  const e = SKY[mode] || SKY.golden;
  scene.background = skyTexture(e.top, e.hor);
  const size = state.params[cat].size || 64;
  scene.fog = new THREE.Fog(e.fog, size * 0.9, size * 4.2);
  hemi.color.set(e.hemi[0]); hemi.groundColor.set(e.hemi[1]); hemi.intensity = e.hemi[2];
  key.color.set(e.sun[0]); key.intensity = e.sun[1];
  fill.intensity = e.fill; rim.intensity = mode === 'night' ? 0.1 : 0.25;
  renderer.toneMappingExposure = e.exp; scene.environmentIntensity = mode === 'night' ? 0.1 : 0.22;
  const el = e.elev * Math.PI / 180, az = e.az * Math.PI / 180;
  sunDir.set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
  grid.visible = false; floor.visible = false;
  if (envMode !== 'scene') { key.shadow.mapSize.set(4096, 4096); if (key.shadow.map) { key.shadow.map.dispose(); key.shadow.map = null; } }
  envMode = 'scene';
}

function updateShadow(s) {
  if (GENERATORS[state.category].reference === 'none') {
    const r = Math.max(s.size.x, s.size.z) * 0.62;
    const cam = key.shadow.camera;
    cam.left = -r; cam.right = r; cam.top = r; cam.bottom = -r;
    cam.near = 1; cam.far = r * 6;
    cam.updateProjectionMatrix();
    const c = s.box.getCenter(new THREE.Vector3());
    key.position.copy(c).addScaledVector(sunDir, r * 2.6);
    key.target.position.copy(c);
    key.target.updateMatrixWorld();
    key.shadow.bias = -0.0004; key.shadow.normalBias = 0.05;
    return;
  }
  key.shadow.bias = -0.0005; key.shadow.normalBias = 0.02;
  const r = Math.max(s.size.x, s.size.y, s.size.z, 1.8) * 0.9 + 1;
  const cam = key.shadow.camera;
  cam.left = -r; cam.right = r; cam.top = r; cam.bottom = -r;
  cam.near = 0.5; cam.far = r * 6 + 20;
  cam.updateProjectionMatrix();
  const c = s.box.getCenter(new THREE.Vector3()).add(display.position);
  key.position.set(c.x + r * 0.7, c.y + r * 1.2, c.z + r * 0.9);
  key.target.position.copy(c);
  key.target.updateMatrixWorld();
}

function frameAsset() {
  if (!lastStats) return;
  const b = lastStats.box.clone().translate(display.position);
  if (state.view.human && GENERATORS[state.category].reference !== 'overlay') b.union(new THREE.Box3().setFromObject(human));
  const c = b.getCenter(new THREE.Vector3()), sz = b.getSize(new THREE.Vector3());
  const radius = Math.max(sz.length() * 0.5, 0.15);
  const dist = radius / Math.sin((camera.fov * Math.PI) / 360) * (GENERATORS[state.category].reference === 'none' ? 0.8 : 1.05);
  const dir = new THREE.Vector3(0.45, 0.28, 1).normalize();
  camera.position.copy(c).addScaledVector(dir, dist);
  camera.near = Math.max(0.01, dist / 200);
  camera.far = dist * 60 + 100;
  camera.updateProjectionMatrix();
  controls.target.copy(c);
  controls.update();
  requestRender();
}

let pending = false;
function scheduleRegen() {
  if (pending) return;
  pending = true;
  requestAnimationFrame(() => { pending = false; regenerate(); });
}

/* ============================================================ UI */
const $ = (id) => document.getElementById(id);
const tabsEl = $('tabs'), panelEl = $('panelScroll'), statsEl = $('stats');

function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v !== undefined && v !== false) e.setAttribute(k, v === true ? '' : v);
  }
  kids.flat().forEach((k) => e.append(k instanceof Node ? k : document.createTextNode(k)));
  return e;
}
const fmt = (v, step) => (step >= 1 ? String(Math.round(v)) : Number(v).toFixed(step < 0.01 ? 3 : 2));

function renderTabs() {
  tabsEl.replaceChildren(
    ...CATEGORY_ORDER.map((c) =>
      el('button', {
        class: 'tab' + (c === state.category ? ' active' : ''), role: 'tab', 'aria-selected': c === state.category, 'data-cat': c,
        onclick: () => switchCategory(c),
      }, GENERATORS[c].label)
    )
  );
}

function slider(d, params, onChange) {
  const val = el('output', {}, fmt(params[d.key], d.step));
  const input = el('input', { type: 'range', min: d.min, max: d.max, step: d.step, value: params[d.key], 'aria-label': d.label });
  input.addEventListener('input', () => {
    params[d.key] = Number(input.value);
    val.textContent = fmt(params[d.key], d.step);
    onChange();
  });
  return el('div', { class: 'row slider' }, el('label', {}, el('span', {}, d.label), val), input);
}
function select(d, params, onChange) {
  const s = el('select', { 'aria-label': d.label }, ...d.options.map(([v, l]) => el('option', { value: v, selected: params[d.key] === v }, l)));
  s.addEventListener('change', () => { params[d.key] = s.value; onChange(); });
  return el('div', { class: 'row' }, el('label', {}, el('span', {}, d.label)), s);
}
function toggle(d, params, onChange) {
  const c = el('input', { type: 'checkbox', checked: !!params[d.key] });
  c.addEventListener('change', () => { params[d.key] = c.checked ? 1 : 0; onChange(); });
  return el('label', { class: 'row toggle' }, c, el('span', {}, d.label));
}
const control = (d, params, onChange) => (d.type === 'select' ? select(d, params, onChange) : d.type === 'toggle' ? toggle(d, params, onChange) : slider(d, params, onChange));

function section(title, ...kids) {
  return el('section', { class: 'sec' }, el('h3', {}, title), ...kids);
}

function renderPanel() {
  const cat = state.category, g = gen(), params = state.params[cat], pal = state.palette[cat];
  const sub = state.sub[cat];

  // --- seed & presets
  const seedIn = el('input', { type: 'text', id: 'seed', value: state.seed, spellcheck: 'false', 'aria-label': 'Seed' });
  seedIn.addEventListener('input', () => { state.seed = seedIn.value || '0'; scheduleRegen(); });
  const dice = el('button', { class: 'icon', title: 'New random seed', onclick: () => { state.seed = randomSeed(); seedIn.value = state.seed; regenerate(); } }, '⚄');
  const subSel = el('select', { id: 'subtype', 'aria-label': 'Sub-type' }, ...g.subtypes.map(([v, l]) => el('option', { value: v, selected: v === sub }, l)));
  subSel.addEventListener('change', () => setSubtype(subSel.value));
  const secSeed = section('Seed & Presets',
    el('div', { class: 'row inline' }, el('label', { for: 'seed' }, 'Seed'), seedIn, dice),
    el('div', { class: 'row' }, el('label', { for: 'subtype' }, el('span', {}, 'Sub-type')), subSel),
    el('div', { class: 'btnrow' },
      el('button', { id: 'btnRandom', class: 'secondary', onclick: randomizeCategory }, 'Randomize Category'),
      el('button', { id: 'btnReset', class: 'ghost', onclick: resetDefaults }, 'Reset Defaults'))
  );

  // --- structural params
  const vis = visibleParams();
  const onP = () => scheduleRegen();
  const main = vis.filter((d) => !d.advanced), adv = vis.filter((d) => d.advanced);
  const secParams = section(`${g.label} Parameters`, ...main.map((d) => control(d, params, onP)));
  if (adv.length) secParams.append(el('details', { class: 'adv' }, el('summary', {}, 'Advanced'), ...adv.map((d) => control(d, params, onP))));
  const originNote = { hand: 'Origin: hand-grip centre', overlay: 'Origin: humanoid space (feet, y=0)', beside: 'Origin: bottom-centre (y=0)', none: 'Origin: scene centre at ground level (y=0)' }[g.reference];
  secParams.append(el('p', { class: 'note' }, originNote));

  // --- palette & material
  const presetSel = el('select', { id: 'preset', 'aria-label': 'Material preset' }, ...presetsFor(cat).map((p) => el('option', { value: p.id, selected: p.id === pal.preset }, p.name)));
  presetSel.addEventListener('change', () => applyPreset(presetSel.value));
  const pickers = g.slotLabels.map((label, i) => {
    const inp = el('input', { type: 'color', value: pal.colors[i], 'aria-label': label });
    inp.addEventListener('input', () => { pal.colors[i] = inp.value; scheduleRegen(); });
    return el('label', { class: 'swatch' }, inp, el('span', {}, label));
  });
  const mini = (label, key, min, max) => {
    const o = el('output', {}, Number(pal[key]).toFixed(2));
    const i = el('input', { type: 'range', min, max, step: 0.01, value: pal[key], 'aria-label': label });
    i.addEventListener('input', () => { pal[key] = Number(i.value); o.textContent = pal[key].toFixed(2); scheduleRegen(); });
    return el('div', { class: 'row slider' }, el('label', {}, el('span', {}, label), o), i);
  };
  const faceted = el('input', { type: 'checkbox', checked: state.faceted[cat], id: 'faceted' });
  faceted.addEventListener('change', () => { state.faceted[cat] = faceted.checked; scheduleRegen(); });
  const secPal = section('Palette & Material',
    el('div', { class: 'row' }, el('label', { for: 'preset' }, el('span', {}, 'Material preset')), presetSel),
    el('div', { class: 'swatches' }, ...pickers),
    mini('Roughness bias', 'roughBias', -0.4, 0.4),
    mini('Metalness bias', 'metalBias', -0.6, 0.6),
    mini('Detail glow (emissive)', 'glow', 0, 1),
    el('label', { class: 'row toggle' }, faceted, el('span', {}, 'Faceted (flat) shading'))
  );
  panelEl.replaceChildren(secSeed, secParams, secPal);
}

function renderStats() {
  if (!lastStats) return;
  const s = lastStats;
  const over = s.tris > state.budget;
  statsEl.replaceChildren(
    el('div', { class: 'stat' }, el('span', {}, 'Triangles'), el('b', { id: 'sTris', class: over ? 'over' : '' }, s.tris.toLocaleString())),
    el('div', { class: 'stat' }, el('span', {}, 'Meshes'), el('b', { id: 'sMeshes' }, String(s.meshes))),
    el('div', { class: 'stat' }, el('span', {}, 'Bounds (m)'), el('b', { id: 'sBounds' }, `${s.size.x.toFixed(2)} × ${s.size.y.toFixed(2)} × ${s.size.z.toFixed(2)}`)),
    (() => {
      const i = el('input', { type: 'number', id: 'budget', min: 100, step: 100, value: state.budget, 'aria-label': 'Triangle budget' });
      i.addEventListener('input', () => { state.budget = Math.max(1, Number(i.value) || 1); const t = $('sTris'); if (t) t.className = lastStats.tris > state.budget ? 'over' : ''; });
      return el('div', { class: 'stat budget' }, el('span', {}, 'Tri budget'), i);
    })()
  );
}

/* ============================================================ actions */
const randomSeed = () => Math.random().toString(36).slice(2, 8);

function switchCategory(cat) {
  state.category = cat;
  renderTabs();
  renderPanel();
  regenerate({ frame: true });
}
function setSubtype(sub) {
  state.sub[state.category] = sub;
  state.params[state.category] = defaultParams(state.category, sub);
  renderPanel();
  regenerate({ frame: true });
}
function applyPreset(id, rerender = true) {
  const pal = state.palette[state.category];
  const preset = getPreset(id);
  pal.preset = id;
  pal.colors = preset.slots.map((s) => s[0]);
  if (rerender) { renderPanel(); regenerate(); }
}
function resetDefaults() {
  const cat = state.category;
  state.params[cat] = defaultParams(cat, state.sub[cat]);
  state.palette[cat] = defaultPalette(cat);
  state.faceted[cat] = gen().facetedDefault;
  renderPanel();
  regenerate({ frame: true });
}
function randomizeParams(cat, sub, rng, amount = 0.7) {
  const p = defaultParams(cat, sub);
  visibleParams(cat, sub).forEach((d) => {
    if (d.type === 'select') p[d.key] = rng.pick(d.options)[0];
    else if (d.type === 'toggle') return;
    else p[d.key] = snap(clamp(p[d.key] + (rng() - 0.5) * (d.max - d.min) * amount, d.min, d.max), d);
  });
  return p;
}
function randomizeCategory() {
  const cat = state.category, g = gen();
  state.seed = randomSeed();
  const rng = makeRng(state.seed + ':rand');
  const sub = rng.pick(g.subtypes)[0];
  state.sub[cat] = sub;
  state.params[cat] = randomizeParams(cat, sub, rng);
  applyPreset(rng.pick(presetsFor(cat)).id, false);
  renderPanel();
  regenerate({ frame: true });
}

let toastTimer;
function toast(msg, isErr = false) {
  const t = $('toast');
  t.textContent = msg;
  t.className = 'show' + (isErr ? ' err' : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.className = ''), 3600);
}

async function downloadGLB() {
  if (!current) return;
  const btn = $('btnGLB');
  btn.disabled = true;
  try {
    const buf = await exportGLB(current.group);
    const name = `${state.category}_${state.sub[state.category]}_${slug(state.seed)}.glb`;
    downloadBlob(buf, name, 'model/gltf-binary');
    toast(`Exported ${name} — ${(buf.byteLength / 1024).toFixed(1)} KB, ${lastStats.tris.toLocaleString()} tris`);
  } catch (e) {
    console.error(e);
    toast('Export failed: ' + e.message, true);
  } finally {
    btn.disabled = false;
  }
}

async function batchExport() {
  const cat = state.category, sub = state.sub[cat];
  const btn = $('btnZip');
  btn.disabled = true;
  const label = btn.textContent;
  try {
    const files = [];
    const manifest = [];
    for (let i = 0; i < 5; i++) {
      btn.textContent = `Exporting ${i + 1}/5…`;
      await new Promise((r) => setTimeout(r, 0));
      const seed = i === 0 ? state.seed : `${state.seed}-v${i + 1}`;
      const rng = makeRng(`${seed}:variation`);
      const params = { ...state.params[cat] };
      if (i > 0) {
        visibleParams(cat, sub).forEach((d) => {
          if (d.type === 'select') { if (rng() < 0.2) params[d.key] = rng.pick(d.options)[0]; }
          else if (d.type !== 'toggle') params[d.key] = snap(clamp(params[d.key] + (rng() - 0.5) * 2 * 0.14 * (d.max - d.min), d.min, d.max), d);
        });
      }
      const a = buildAsset(cat, seed, sub, params, state.palette[cat], state.faceted[cat]);
      const st = stats(a.group);
      const buf = await exportGLB(a.group);
      const name = `${cat}_${sub}_${String(i + 1).padStart(2, '0')}_${slug(seed)}.glb`;
      files.push({ name, data: buf });
      manifest.push({ file: name, seed, subtype: sub, triangles: st.tris, meshes: st.meshes, size_m: st.size.toArray().map((v) => +v.toFixed(3)), params });
      disposeAsset(a);
    }
    files.push({ name: 'manifest.json', data: JSON.stringify({ generator: 'IndieForge 3D', category: cat, units: 'meters', up: 'Y', assets: manifest }, null, 2) });
    const zip = await zipFiles(files);
    downloadBlob(zip, `indieforge_${cat}_${sub}_${slug(state.seed)}_x5.zip`, 'application/zip');
    toast(`Exported 5 variations (${(zip.size / 1024).toFixed(0)} KB zip)`);
  } catch (e) {
    console.error(e);
    toast('Batch export failed: ' + e.message, true);
  } finally {
    btn.textContent = label;
    btn.disabled = false;
  }
}

/* ============================================================ wiring */
$('btnGLB').addEventListener('click', downloadGLB);
$('btnZip').addEventListener('click', batchExport);
$('btnFrame').addEventListener('click', frameAsset);
$('tGrid').addEventListener('change', (e) => { state.view.grid = e.target.checked; grid.visible = e.target.checked; requestRender(); });
$('tWire').addEventListener('change', (e) => { state.view.wire = e.target.checked; rebuildWire(); requestRender(); });
$('tHuman').addEventListener('change', (e) => { state.view.human = e.target.checked; human.visible = e.target.checked && GENERATORS[state.category].reference !== 'none'; requestRender(); });
$('panelToggle').addEventListener('click', () => document.getElementById('app').classList.toggle('panel-hidden'));
window.addEventListener('keydown', (e) => {
  if (e.target.matches('input[type=text],input[type=number],select')) return;
  if (e.key === 'f' || e.key === 'F') frameAsset();
});

renderTabs();
renderPanel();
resize();
regenerate({ frame: true });
loop();

// Test/debug hook (harmless in production): lets automated checks inspect the live state.
window.__indieforge = { camera, controls, requestRender, state, regenerate, switchCategory, randomizeCategory, getStats: () => lastStats, getAsset: () => current && current.group, exportGLB: () => exportGLB(current.group) };
