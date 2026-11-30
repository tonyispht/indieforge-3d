// Shared procedural-geometry toolkit: RNG, noise, solids (loft / patch / tube / lathe) and the
// Builder that merges everything by material into game-ready meshes.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const DEG = Math.PI / 180;
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/* ------------------------------------------------------------------ RNG / noise */
function hashSeed(s) {
  s = String(s);
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function makeRng(seed) {
  let a = hashSeed(seed) || 1;
  const f = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.range = (lo, hi) => lo + (hi - lo) * f();
  f.int = (lo, hi) => Math.floor(lo + (hi - lo + 1) * f());
  f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  f.chance = (p) => f() < p;
  f.sign = () => (f() < 0.5 ? -1 : 1);
  return f;
}

export function makeNoise(rng) {
  const perm = new Uint8Array(512);
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [p[i], p[j]] = [p[j], p[i]];
  }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  const vals = Float32Array.from({ length: 256 }, () => rng());
  const h = (x, y, z) => vals[perm[perm[perm[x & 255] + (y & 255)] + (z & 255)]];
  const fade = (t) => t * t * (3 - 2 * t);
  const noise = (x, y, z) => {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    const xf = fade(x - xi), yf = fade(y - yi), zf = fade(z - zi);
    const l = (a, b, t) => a + (b - a) * t;
    return l(
      l(l(h(xi, yi, zi), h(xi + 1, yi, zi), xf), l(h(xi, yi + 1, zi), h(xi + 1, yi + 1, zi), xf), yf),
      l(l(h(xi, yi, zi + 1), h(xi + 1, yi, zi + 1), xf), l(h(xi, yi + 1, zi + 1), h(xi + 1, yi + 1, zi + 1), xf), yf),
      zf
    );
  };
  const fbm = (x, y, z, oct = 3) => {
    let a = 1, f = 1, s = 0, t = 0;
    for (let i = 0; i < oct; i++) {
      s += a * noise(x * f, y * f, z * f);
      t += a;
      a *= 0.5;
      f *= 2;
    }
    return s / t;
  };
  noise.fbm = fbm;
  return noise;
}

/* ------------------------------------------------------------------ solids */
// Build a closed solid from indexed triangle lists. Orientation is auto-corrected
// (signed volume) so normals always face outward. `hard` triangles get their own
// vertices (crisp edge); `surf` triangles are smooth or flat according to `smooth`.
export function buildSolid(pos, surf, hard = [], smooth = true) {
  let vol = 0;
  const acc = (tris) => {
    for (let i = 0; i < tris.length; i += 3) {
      const a = tris[i] * 3, b = tris[i + 1] * 3, c = tris[i + 2] * 3;
      const ax = pos[a], ay = pos[a + 1], az = pos[a + 2];
      const bx = pos[b], by = pos[b + 1], bz = pos[b + 2];
      const cx = pos[c], cy = pos[c + 1], cz = pos[c + 2];
      vol += ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
    }
  };
  acc(surf);
  acc(hard);
  const flip = vol < 0;
  const orient = (tris) => {
    if (!flip) return tris;
    const out = tris.slice();
    for (let i = 0; i < out.length; i += 3) {
      const t = out[i + 1];
      out[i + 1] = out[i + 2];
      out[i + 2] = t;
    }
    return out;
  };
  const geos = [];
  if (surf.length) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(orient(surf));
    let out;
    if (smooth) {
      g.computeVertexNormals();
      out = g.toNonIndexed();
    } else {
      out = g.toNonIndexed();
      out.computeVertexNormals();
    }
    geos.push(out);
  }
  if (hard.length) {
    const h = orient(hard);
    const arr = new Float32Array(h.length * 3);
    for (let i = 0; i < h.length; i++) {
      arr[i * 3] = pos[h[i] * 3];
      arr[i * 3 + 1] = pos[h[i] * 3 + 1];
      arr[i * 3 + 2] = pos[h[i] * 3 + 2];
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    g.computeVertexNormals();
    geos.push(g);
  }
  return geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
}

// Loft closed rings (arrays of Vector3, equal length) into a closed solid with end caps.
export function loft(rings, { caps = [true, true], smooth = false } = {}) {
  const N = rings[0].length, R = rings.length;
  const pos = [];
  for (const ring of rings) for (const p of ring) pos.push(p.x, p.y, p.z);
  const surf = [], hard = [];
  for (let r = 0; r < R - 1; r++) {
    for (let j = 0; j < N; j++) {
      const j1 = (j + 1) % N;
      const a = r * N + j, b = r * N + j1, c = (r + 1) * N + j1, d = (r + 1) * N + j;
      surf.push(a, b, c, a, c, d);
    }
  }
  const centroid = (ring) => {
    const c = new THREE.Vector3();
    ring.forEach((p) => c.add(p));
    return c.multiplyScalar(1 / ring.length);
  };
  if (caps[0]) {
    const c = centroid(rings[0]);
    const ci = pos.length / 3;
    pos.push(c.x, c.y, c.z);
    for (let j = 0; j < N; j++) hard.push(ci, (j + 1) % N, j);
  }
  if (caps[1]) {
    const c = centroid(rings[R - 1]);
    const ci = pos.length / 3;
    pos.push(c.x, c.y, c.z);
    const o = (R - 1) * N;
    for (let j = 0; j < N; j++) hard.push(ci, o + j, o + ((j + 1) % N));
  }
  return buildSolid(pos, surf, hard, smooth);
}

// Solid of revolution around Y. profile: [[radius, y], ...] from bottom to top.
export function lathe(profile, seg = 8, smooth = true) {
  const rings = profile.map(([r, y]) => {
    const ring = [];
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      ring.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
    }
    return ring;
  });
  return loft(rings, { smooth });
}

// Thick parametric shell: point(u,v)->Vector3 over [0,1]^2, offset inward by `thickness`.
// Edges are closed with crisp strips so the result is a watertight, outward-facing solid.
export function patch({ nu, nv, wrapU = false, thickness = 0.01, point, normal, hint, smooth = true }) {
  const cols = wrapU ? nu : nu + 1, rows = nv + 1;
  const outer = [], inner = [];
  const hintV = hint || new THREE.Vector3(0, 0, 0);
  const eps = 1e-3;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const u = i / nu, v = j / nv;
      const p = point(u, v);
      let n;
      if (normal) n = normal(u, v, p).clone().normalize();
      else {
        const u0 = wrapU ? u - eps : Math.max(0, u - eps), u1 = wrapU ? u + eps : Math.min(1, u + eps);
        const v0 = Math.max(0, v - eps), v1 = Math.min(1, v + eps);
        const du = point(u1, v).sub(point(u0, v)), dv = point(u, v1).sub(point(u, v0));
        n = du.cross(dv);
        if (n.lengthSq() < 1e-14) n = p.clone().sub(hintV);
        n.normalize();
        if (n.dot(p.clone().sub(hintV)) < 0) n.negate();
      }
      outer.push(p);
      inner.push(p.clone().addScaledVector(n, -thickness));
    }
  }
  const pos = [];
  for (const p of outer) pos.push(p.x, p.y, p.z);
  for (const p of inner) pos.push(p.x, p.y, p.z);
  const O = (i, j) => j * cols + i, I = (i, j) => cols * rows + j * cols + i;
  const surf = [], hard = [];
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const i1 = wrapU ? (i + 1) % cols : i + 1;
      const a = O(i, j), b = O(i1, j), c = O(i1, j + 1), d = O(i, j + 1);
      const a2 = I(i, j), b2 = I(i1, j), c2 = I(i1, j + 1), d2 = I(i, j + 1);
      surf.push(a, b, c, a, c, d, a2, c2, b2, a2, d2, c2);
    }
  }
  const strip = (po, pi, qo, qi) => hard.push(qo, po, pi, qo, pi, qi);
  for (let i = 0; i < nu; i++) {
    const i1 = wrapU ? (i + 1) % cols : i + 1;
    strip(O(i, 0), I(i, 0), O(i1, 0), I(i1, 0));
    strip(O(i1, nv), I(i1, nv), O(i, nv), I(i, nv));
  }
  if (!wrapU) {
    for (let j = 0; j < nv; j++) {
      strip(O(0, j + 1), I(0, j + 1), O(0, j), I(0, j));
      strip(O(nu, j), I(nu, j), O(nu, j + 1), I(nu, j + 1));
    }
  }
  return buildSolid(pos, surf, hard, smooth);
}

// Rotation-minimising frames along a curve.
export function frames(curve, n) {
  const out = [];
  let prevN = null;
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    const P = curve.getPoint(t);
    const T = curve.getTangent(t).normalize();
    let N;
    if (!prevN) {
      const ref = Math.abs(T.z) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1);
      N = new THREE.Vector3().crossVectors(ref, T).normalize();
    } else {
      N = prevN.clone().addScaledVector(T, -prevN.dot(T)).normalize();
    }
    prevN = N;
    const B = new THREE.Vector3().crossVectors(T, N).normalize();
    out.push({ P, T, N, B });
  }
  return out;
}

// Tube along a Catmull-Rom path. radius(t) -> number | [rxAlongN, rzAlongB].
export function tube(points, radius, { sides = 6, segs = 8, thickness = 0, smooth = true, capped = true } = {}) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
  const fr = frames(curve, segs);
  const rad = (t) => {
    const r = typeof radius === 'function' ? radius(t) : radius;
    return Array.isArray(r) ? r : [r, r];
  };
  const at = (u, v) => {
    const k = Math.round(v * segs), f = fr[k], [rx, rz] = rad(k / segs);
    const a = u * Math.PI * 2;
    return f.P.clone().addScaledVector(f.N, Math.cos(a) * rx).addScaledVector(f.B, Math.sin(a) * rz);
  };
  if (thickness > 0) {
    return patch({
      nu: sides, nv: segs, wrapU: true, thickness, smooth,
      point: at,
      normal: (u, v) => {
        const k = Math.round(v * segs), f = fr[k], [rx, rz] = rad(k / segs);
        const a = u * Math.PI * 2;
        return f.N.clone().multiplyScalar(Math.cos(a) / Math.max(rx, 1e-4)).addScaledVector(f.B, Math.sin(a) / Math.max(rz, 1e-4));
      },
    });
  }
  const rings = [];
  for (let k = 0; k <= segs; k++) {
    const ring = [];
    for (let i = 0; i < sides; i++) ring.push(at(i / sides, k / segs));
    rings.push(ring);
  }
  return loft(rings, { smooth, caps: [capped, capped] });
}

/* ------------------------------------------------------------------ Builder */
const _tmpM = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
export function xf(pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1]) {
  _e.set(rot[0], rot[1], rot[2], 'XYZ');
  _q.setFromEuler(_e);
  const s = Array.isArray(scale) ? scale : [scale, scale, scale];
  return new THREE.Matrix4().compose(new THREE.Vector3(...pos), _q.clone(), new THREE.Vector3(...s));
}
const toMatrix = (o) => (!o ? null : o.isMatrix4 ? o : xf(o.pos, o.rot, o.scale));

function flipWinding(g) {
  for (const name of ['position', 'normal']) {
    const a = g.attributes[name];
    if (!a) continue;
    for (let i = 0; i < a.count; i += 3) {
      const x = a.getX(i + 1), y = a.getY(i + 1), z = a.getZ(i + 1);
      a.setXYZ(i + 1, a.getX(i + 2), a.getY(i + 2), a.getZ(i + 2));
      a.setXYZ(i + 2, x, y, z);
    }
  }
}

function dropDegenerate(g) {
  const p = g.attributes.position, n = g.attributes.normal;
  const keep = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i);
    b.fromBufferAttribute(p, i + 1);
    c.fromBufferAttribute(p, i + 2);
    b.sub(a);
    c.sub(a);
    if (b.cross(c).lengthSq() > 1e-14 && Number.isFinite(b.x + b.y + b.z)) keep.push(i);
  }
  if (keep.length * 3 === p.count) return g;
  const pa = new Float32Array(keep.length * 9), na = new Float32Array(keep.length * 9);
  keep.forEach((s, k) => {
    for (let v = 0; v < 3; v++) {
      pa[k * 9 + v * 3] = p.getX(s + v);
      pa[k * 9 + v * 3 + 1] = p.getY(s + v);
      pa[k * 9 + v * 3 + 2] = p.getZ(s + v);
      na[k * 9 + v * 3] = n.getX(s + v);
      na[k * 9 + v * 3 + 1] = n.getY(s + v);
      na[k * 9 + v * 3 + 2] = n.getZ(s + v);
    }
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pa, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(na, 3));
  return out;
}

export class Builder {
  constructor() {
    this.groups = new Map();
  }

  add(geo, mat, transform) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    if (!g.attributes.normal) g.computeVertexNormals();
    const m = toMatrix(transform);
    if (m) {
      g.applyMatrix4(m);
      if (m.determinant() < 0) flipWinding(g);
    }
    g = dropDegenerate(g);
    if (!g.attributes.position.count) return this;
    if (!this.groups.has(mat)) this.groups.set(mat, []);
    this.groups.get(mat).push(g);
    return this;
  }

  // Merge another builder's geometry (optionally transformed, e.g. mirrored with scale(-1,1,1)).
  addBuilder(other, transform, remap = null) {
    const m = toMatrix(transform);
    for (const [mat, list] of other.groups) {
      for (const g of list) this.add(g, remap && remap[mat] ? remap[mat] : mat, m);
    }
    return this;
  }

  box(mat, [w, h, d], pos = [0, 0, 0], rot = [0, 0, 0]) {
    return this.add(new THREE.BoxGeometry(w, h, d), mat, xf(pos, rot));
  }
  cyl(mat, rTop, rBot, h, seg = 8, pos = [0, 0, 0], rot = [0, 0, 0], open = false) {
    return this.add(new THREE.CylinderGeometry(rTop, rBot, h, seg, 1, open), mat, xf(pos, rot));
  }
  cone(mat, r, h, seg = 8, pos = [0, 0, 0], rot = [0, 0, 0]) {
    return this.add(new THREE.ConeGeometry(r, h, seg), mat, xf(pos, rot));
  }
  sphere(mat, r, ws = 8, hs = 6, pos = [0, 0, 0], scale = [1, 1, 1]) {
    return this.add(new THREE.SphereGeometry(r, ws, hs), mat, xf(pos, [0, 0, 0], scale));
  }
  ico(mat, r, detail = 0, pos = [0, 0, 0], scale = [1, 1, 1], rot = [0, 0, 0]) {
    return this.add(new THREE.IcosahedronGeometry(r, detail), mat, xf(pos, rot, scale));
  }
  octa(mat, r, pos = [0, 0, 0], scale = [1, 1, 1], rot = [0, 0, 0]) {
    return this.add(new THREE.OctahedronGeometry(r, 0), mat, xf(pos, rot, scale));
  }
  // Tapered cylinder between two points.
  limb(mat, a, b, r0, r1, seg = 6, open = true) {
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    if (len < 1e-6) return this;
    const g = new THREE.CylinderGeometry(r1, r0, len, seg, 1, open);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    const m = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1));
    return this.add(g, mat, m);
  }

  finish(mats, { flat = false, pivot = 'none', matrix = null, name = 'Asset' } = {}) {
    const group = new THREE.Group();
    group.name = name;
    const entries = [];
    for (const key of [...this.groups.keys()].sort()) {
      const list = this.groups.get(key);
      if (!list.length) continue;
      const g = list.length === 1 ? list[0].clone() : mergeGeometries(list, false);
      if (flat) {
        g.deleteAttribute('normal');
        g.computeVertexNormals();
      }
      if (matrix) g.applyMatrix4(matrix);
      entries.push([key, g]);
    }
    if (pivot !== 'none' && entries.length) {
      const box = new THREE.Box3();
      entries.forEach(([, g]) => {
        g.computeBoundingBox();
        box.union(g.boundingBox);
      });
      const c = box.getCenter(new THREE.Vector3());
      const off = pivot === 'bottom' ? new THREE.Vector3(-c.x, -box.min.y, -c.z) : c.clone().negate();
      entries.forEach(([, g]) => g.translate(off.x, off.y, off.z));
    }
    for (let [key, g0] of entries) {
      // weld identical vertices -> indexed geometry: smaller .GLB, fewer vertices, same triangles
      const g = mergeVertices(g0, 1e-4);
      g0.dispose();
      g.computeBoundingBox();
      g.computeBoundingSphere();
      const mesh = new THREE.Mesh(g, mats[key]);
      mesh.name = `${name}_${mats[key] ? mats[key].name : key}`;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    return group;
  }
}

// Displace a (non-indexed) geometry's vertices with a function of position; keeps faceted normals.
export function displace(geo, fn) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    fn(v);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

// Parameter jitter used by batch export & randomise.
export function snap(v, p) {
  const steps = Math.round((v - p.min) / p.step);
  const r = p.min + steps * p.step;
  return Number(clamp(r, p.min, p.max).toFixed(5));
}
