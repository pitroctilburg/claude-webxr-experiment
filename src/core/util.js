// Small helpers used everywhere: vectors, materials, coloured boxes.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

function coloredBox(w, h, d, x, y, z, color, rx = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rx) g.rotateX(rx);
  g.translate(x, y, z);
  const c = new THREE.Color(color), col = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < col.length; i += 3) { col[i] = c.r; col[i + 1] = c.g; col[i + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
const animalMat = new THREE.MeshLambertMaterial({ vertexColors: true });

const _hv = new THREE.Vector3();

const lam = c => new THREE.MeshLambertMaterial({ color: c });
const at = (m, x, y, z) => (m.position.set(x, y, z), m);

export {
  _hv, animalMat, at, coloredBox, lam, V
};
