// Node smoke test: every generator x subtype x several seeds -> no NaN, non-empty, sane bounds.
import * as THREE from 'three';
import { GENERATORS, CATEGORY_ORDER } from '../src/generators/index.js';
import { makeRng, makeNoise } from '../src/utils.js';
import { PALETTES, makeMaterials, presetsFor } from '../src/materials.js';

let bad = 0;
for (const cat of CATEGORY_ORDER) {
  const gen = GENERATORS[cat];
  for (const [sub] of gen.subtypes) {
    for (const seed of ['a', 'b', 'forge-9']) {
      const p = {};
      gen.params.forEach((d) => (p[d.key] = d.def));
      Object.assign(p, gen.subtypeDefaults[sub]);
      if (seed !== 'a') gen.params.forEach((d) => { if (d.type !== 'select' && d.type !== 'toggle') { const r = makeRng(seed + d.key); p[d.key] = d.min + Math.round(r() * (d.max - d.min) / d.step) * d.step; } });
      const preset = presetsFor(cat)[0];
      const mats = makeMaterials(preset, preset.slots.map((s) => s[0]));
      const rng = makeRng(seed), noise = makeNoise(makeRng(seed + 'n'));
      let g;
      try { g = gen.generate({ seed, subtype: sub, p, rng, noise, mats, flat: false }); }
      catch (e) { console.log('THROW', cat, sub, seed, e.stack.split('\n').slice(0, 4).join('\n')); bad++; continue; }
      let tris = 0, nan = 0, flipped = 0, negVol = [];
      g.traverse((o) => {
        if (!o.isMesh) return;
        const g0 = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry;
        const pos = g0.attributes.position;
        tris += pos.count / 3;
        for (let i = 0; i < pos.array.length; i++) if (!Number.isFinite(pos.array[i])) nan++;
        const nrm = g0.attributes.normal;
        for (let i = 0; i < nrm.array.length; i++) if (!Number.isFinite(nrm.array[i])) nan++;
        { let vol = 0; const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
          for (let i = 0; i < pos.count; i += 3) { A.fromBufferAttribute(pos, i); B.fromBufferAttribute(pos, i + 1); C.fromBufferAttribute(pos, i + 2); vol += A.dot(B.clone().cross(C)); }
          if (vol / 6 < -1e-3) negVol.push(o.name + ':' + (vol / 6).toFixed(4)); }
        // winding vs. vertex-normal agreement (catches inside-out / mirrored faces)
        const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
        for (let i = 0; i < pos.count; i += 3) {
          a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); c.fromBufferAttribute(pos, i + 2);
          const fn = b.clone().sub(a).cross(c.clone().sub(a));
          n.set(0, 0, 0);
          for (let k = 0; k < 3; k++) n.add(new THREE.Vector3().fromBufferAttribute(nrm, i + k));
          if (fn.dot(n) < -1e-12) flipped++;
        }
      });
      const box = new THREE.Box3().setFromObject(g), s = box.getSize(new THREE.Vector3());
      const msg = `${cat}/${sub}/${seed}: meshes=${g.children.length} tris=${tris} size=${s.x.toFixed(2)}x${s.y.toFixed(2)}x${s.z.toFixed(2)} min.y=${box.min.y.toFixed(2)}`;
      if (negVol.length) { console.log('NEG-VOLUME (inside-out?)', cat, sub, seed, negVol.join(' ')); bad++; }
      if (flipped) { console.log('FLIPPED', msg, 'tris=', flipped); bad++; }
      if (nan || !tris || !Number.isFinite(s.x)) { console.log('BAD', msg, 'nan=', nan); bad++; }
      else if (seed === 'a') console.log(msg);
    }
  }
}
console.log(bad ? `FAILED: ${bad}` : 'ALL OK');
process.exit(bad ? 1 : 0);
