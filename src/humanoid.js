// 1.8 m humanoid scale-reference silhouette (display only, never exported).
// Faces +Z, feet on y = 0, 1 unit = 1 metre. Character's left is +X.
import * as THREE from 'three';

export function makeHumanoid() {
  const g = new THREE.Group();
  g.name = 'HumanoidReference';
  const mat = new THREE.MeshStandardMaterial({
    color: 0x6fa8ff, roughness: 0.9, metalness: 0, transparent: true, opacity: 0.32, depthWrite: false,
  });
  const add = (geo, x, y, z, sx = 1, sy = 1, sz = 1, rz = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    m.rotation.z = rz;
    m.renderOrder = 2;
    g.add(m);
    return m;
  };
  add(new THREE.SphereGeometry(0.11, 20, 14), 0, 1.69, 0.005, 0.92, 1.12, 1.0); // head (top = 1.80)
  add(new THREE.CylinderGeometry(0.05, 0.06, 0.1, 12), 0, 1.57, 0); // neck
  add(new THREE.CapsuleGeometry(0.17, 0.34, 4, 16), 0, 1.22, 0, 1.15, 1, 0.68); // torso
  add(new THREE.SphereGeometry(1, 20, 14), 0, 0.96, 0, 0.165, 0.14, 0.105); // pelvis
  for (const s of [-1, 1]) {
    add(new THREE.CapsuleGeometry(0.075, 0.38, 4, 10), s * 0.095, 0.62, 0, 1, 1, 1); // thigh
    add(new THREE.CapsuleGeometry(0.06, 0.34, 4, 10), s * 0.095, 0.24, 0, 1, 1, 1); // shin
    add(new THREE.BoxGeometry(0.1, 0.07, 0.26), s * 0.095, 0.035, 0.05); // foot
    add(new THREE.CapsuleGeometry(0.055, 0.26, 4, 10), s * 0.275, 1.28, 0, 1, 1, 1, s * 0.22); // upper arm
    add(new THREE.CapsuleGeometry(0.045, 0.26, 4, 10), s * 0.355, 1.0, 0.02, 1, 1, 1, s * 0.16); // forearm
    add(new THREE.SphereGeometry(0.045, 10, 8), s * 0.395, 0.8, 0.03); // hand
  }
  g.userData.dispose = () => {
    mat.dispose();
    g.traverse((o) => o.geometry && o.geometry.dispose());
  };
  return g;
}
