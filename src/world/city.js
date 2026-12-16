// The city east of the forest.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { scene } from '../core/engine.js';
import { mat } from '../core/materials.js';
import { box, boxColliders, circleColliders, CITY } from './layout.js';
import { surface } from './interior.js';
import { tmp } from './forest.js';

// ---------- City ----------
// One merged mesh for all buildings (1 draw call on the Quest); windows come from a tiling texture.
let cseed = 7;
const crand = () => ((cseed = (cseed * 16807) % 2147483647) / 2147483647);
const lineXs = [], lineZs = [];
for (let x = CITY.x0; x <= CITY.x1; x += CITY.step) lineXs.push(x);
for (let z = CITY.z0; z <= CITY.z1; z += CITY.step) lineZs.push(z);
const half = CITY.street / 2;

const pave = new THREE.Mesh(new THREE.PlaneGeometry(CITY.x1 - CITY.x0 + CITY.street, CITY.z1 - CITY.z0 + CITY.street),
                            new THREE.MeshLambertMaterial({ color: 0xa3a199 }));
pave.rotation.x = -Math.PI / 2;
pave.position.set((CITY.x0 + CITY.x1) / 2, 0.01, (CITY.z0 + CITY.z1) / 2);
scene.add(pave);
const asphalt = new THREE.MeshLambertMaterial({ color: 0x4b4b50 });
for (const x of lineXs) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(5, CITY.z1 - CITY.z0 + CITY.street), asphalt);
  m.rotation.x = -Math.PI / 2; m.position.set(x, 0.02, (CITY.z0 + CITY.z1) / 2); scene.add(m);
}
for (const z of lineZs) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(CITY.x1 - CITY.x0 + CITY.street, 5), asphalt);
  m.rotation.x = -Math.PI / 2; m.position.set((CITY.x0 + CITY.x1) / 2, 0.021, z); scene.add(m);
}

const winCanvas = document.createElement('canvas');
winCanvas.width = winCanvas.height = 64;
{ const c = winCanvas.getContext('2d');
  c.fillStyle = '#ffffff'; c.fillRect(0, 0, 64, 64);
  c.fillStyle = '#4d5f73'; c.fillRect(18, 18, 28, 30);
  c.fillStyle = '#d0d0d0'; c.fillRect(16, 46, 32, 4); }
const winTex = new THREE.CanvasTexture(winCanvas);
winTex.wrapS = winTex.wrapT = THREE.RepeatWrapping;
winTex.colorSpace = THREE.SRGBColorSpace;

const housePalette = [0xe8d8c4, 0xd9b38c, 0xc9d6df, 0xf0e2b6, 0xd8c3d6, 0xbfd3b8, 0xe5c1a8, 0xd2d2d2, 0xc7b29a];
const buildingGeos = [];
const roofColor = new THREE.Color(0x5e5e62);
function building(cx, cz, w, d, h) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv, col = new Float32Array(uv.count * 3);
  const wall = new THREE.Color(housePalette[Math.floor(crand() * housePalette.length)]);
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) {   // faces: +x, -x, +y, -y, +z, -z
    const i = f * 4 + k;
    let c = wall;
    if (f === 2 || f === 3) { uv.setXY(i, 0.05, 0.05); c = roofColor; }  // flat roof: no windows
    else uv.setXY(i, uv.getX(i) * (f < 2 ? d : w) / 3, uv.getY(i) * h / 3); // one window per 3 m
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.translate(cx, h / 2, cz);
  buildingGeos.push(g);
  boxColliders.push(new THREE.Box3(new THREE.Vector3(cx - w / 2, 0, cz - d / 2), new THREE.Vector3(cx + w / 2, h, cz + d / 2)));
}
const squareBlock = { i: 1, j: 1 };
for (let i = 0; i < lineXs.length - 1; i++) for (let j = 0; j < lineZs.length - 1; j++) {
  if (i === squareBlock.i && j === squareBlock.j) continue;
  const bx0 = lineXs[i] + half, bx1 = lineXs[i + 1] - half, bz0 = lineZs[j] + half, bz1 = lineZs[j + 1] - half;
  const cx = (bx0 + bx1) / 2, cz = (bz0 + bz1) / 2, bw = bx1 - bx0;
  if (crand() < 0.35) building(cx, cz, bw - 1, bw - 1, 3 * (3 + Math.floor(crand() * 5)));   // one tall block
  else for (const dx of [-1, 1]) for (const dz of [-1, 1])
    building(cx + dx * bw / 4, cz + dz * bw / 4, bw / 2 - 0.4, bw / 2 - 0.4, 3 * (2 + Math.floor(crand() * 3)));
}
const cityMesh = new THREE.Mesh(mergeGeometries(buildingGeos), new THREE.MeshLambertMaterial({ map: winTex, vertexColors: true }));
scene.add(cityMesh);

// The square: fountain, benches, a few round trees
const sq = { x: (lineXs[1] + lineXs[2]) / 2, z: (lineZs[1] + lineZs[2]) / 2 };
{
  const stone = new THREE.MeshLambertMaterial({ color: 0x9a948a });
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.6, 0.5, 20), stone);
  basin.position.set(sq.x, 0.25, sq.z);
  const water = new THREE.Mesh(new THREE.CircleGeometry(2.3, 20), new THREE.MeshLambertMaterial({ color: 0x5b8fb5 }));
  water.rotation.x = -Math.PI / 2; water.position.set(sq.x, 0.42, sq.z);
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 1.6, 10), stone);
  column.position.set(sq.x, 0.8, sq.z);
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.4, 0.2, 14), stone);
  bowl.position.set(sq.x, 1.6, sq.z);
  scene.add(basin, water, column, bowl);
  circleColliders.push({ x: sq.x, z: sq.z, r: 2.6 });
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2, bx = sq.x + Math.cos(a) * 4.3, bz = sq.z + Math.sin(a) * 4.3;
    const bench = box(Math.abs(Math.cos(a)) > 0.5 ? 0.5 : 1.8, 0.45, Math.abs(Math.cos(a)) > 0.5 ? 1.8 : 0.5, bx, 0.225, bz, mat.wood);
    surface(bench);
  }
  for (const [dx, dz] of [[-4.5, -4.5], [4.5, -4.5], [-4.5, 4.5], [4.5, 4.5]]) {
    box(0.25, 2, 0.25, sq.x + dx, 1, sq.z + dz, mat.trunk);
    const crown = new THREE.Mesh(new THREE.SphereGeometry(1.1, 10, 8), mat.leaves);
    crown.position.set(sq.x + dx, 2.6, sq.z + dz);
    scene.add(crown);
  }
}

// Street lamps (instanced), one at a corner of every crossing
{
  const poleGeo = new THREE.CylinderGeometry(0.06, 0.08, 4, 6); poleGeo.translate(0, 2, 0);
  const headGeo = new THREE.BoxGeometry(0.35, 0.18, 0.35); headGeo.translate(0, 4.05, 0);
  const n = lineXs.length * lineZs.length;
  const poles = new THREE.InstancedMesh(poleGeo, new THREE.MeshLambertMaterial({ color: 0x2f3236 }), n);
  const heads = new THREE.InstancedMesh(headGeo, new THREE.MeshBasicMaterial({ color: 0xfff0c0 }), n);
  let k = 0;
  for (const x of lineXs) for (const z of lineZs) {
    tmp.position.set(x + half - 0.6, 0, z + half - 0.6); tmp.rotation.set(0, 0, 0); tmp.scale.setScalar(1);
    tmp.updateMatrix();
    poles.setMatrixAt(k, tmp.matrix); heads.setMatrixAt(k, tmp.matrix); k++;
    circleColliders.push({ x: tmp.position.x, z: tmp.position.z, r: 0.1 });
  }
  scene.add(poles, heads);
}

export {
  crand, lineXs, lineZs
};
