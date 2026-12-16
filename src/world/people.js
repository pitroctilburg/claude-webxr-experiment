// People walking around the city.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { scene } from '../core/engine.js';
import { circleColliders, ROAD_Z } from './layout.js';
import { crand, lineXs, lineZs } from './city.js';

// ---------- People ----------
// Instanced body parts (6 draw calls for everyone); each person walks a graph of streets and the road.
const PNODES = [];
const pnode = (x, z) => (PNODES.push({ x, z, n: [] }), PNODES.length - 1);
const plink = (a, b) => { PNODES[a].n.push(b); PNODES[b].n.push(a); };
const grid = lineXs.map(x => lineZs.map(z => pnode(x, z)));
for (let i = 0; i < lineXs.length; i++) for (let j = 0; j < lineZs.length; j++) {
  if (i + 1 < lineXs.length) plink(grid[i][j], grid[i + 1][j]);
  if (j + 1 < lineZs.length) plink(grid[i][j], grid[i][j + 1]);
}
const roadA = pnode(3, ROAD_Z), roadB = pnode(26, ROAD_Z);
plink(roadA, roadB);
plink(roadB, grid[0][lineZs.indexOf(ROAD_Z)]);
const cityNodes = grid.flat();

const PEOPLE = 32;
const skinTones = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xffdbac, 0xa66a3f];
const shirtColors = [0xc0392b, 0x2e86c1, 0x27ae60, 0xf1c40f, 0x8e44ad, 0xe67e22, 0xecf0f1, 0x34495e, 0xd35400, 0x16a085];
const pantsColors = [0x2c3e50, 0x34495e, 0x5d4037, 0x1b1b1b, 0x3e5f8a, 0x7f8c8d];
const bodyMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
const torsoGeo = new THREE.BoxGeometry(0.42, 0.6, 0.24); torsoGeo.translate(0, 1.2, 0);
const headGeoP = new THREE.SphereGeometry(0.12, 10, 8); headGeoP.translate(0, 1.66, 0);
const legGeo = new THREE.BoxGeometry(0.15, 0.88, 0.17); legGeo.translate(0, -0.44, 0);
const armGeo = new THREE.BoxGeometry(0.1, 0.6, 0.12); armGeo.translate(0, -0.3, 0);
// hair (a cap, a bit to the back) and two eyes, so you can see which way someone faces
const hairGeo = new THREE.SphereGeometry(0.128, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55);
hairGeo.translate(0, 1.67, -0.012);
const eyeL = new THREE.BoxGeometry(0.03, 0.03, 0.02); eyeL.translate(-0.045, 1.68, 0.112);
const eyeR = new THREE.BoxGeometry(0.03, 0.03, 0.02); eyeR.translate(0.045, 1.68, 0.112);
const eyesGeo = mergeGeometries([eyeL, eyeR]);
const hairColors = [0x2b1a10, 0x5a3a1e, 0x1a1a1a, 0xb08850, 0x8a4b2a, 0x9a9a9a];
const hairIM = new THREE.InstancedMesh(hairGeo, bodyMat, PEOPLE);
const eyesIM = new THREE.InstancedMesh(eyesGeo, new THREE.MeshBasicMaterial({ color: 0x1a1a1a }), PEOPLE);
const torsoIM = new THREE.InstancedMesh(torsoGeo, bodyMat, PEOPLE);
const headIM = new THREE.InstancedMesh(headGeoP, bodyMat, PEOPLE);
const legIM = new THREE.InstancedMesh(legGeo, bodyMat, PEOPLE * 2);
const armIM = new THREE.InstancedMesh(armGeo, bodyMat, PEOPLE * 2);
const PEOPLE_MESHES = [torsoIM, headIM, hairIM, eyesIM, legIM, armIM];
for (const im of PEOPLE_MESHES) { im.frustumCulled = false; scene.add(im); }

const people = [];
const pick = arr => arr[Math.floor(crand() * arr.length)];
for (let k = 0; k < PEOPLE; k++) {
  const onRoad = k < 4;                     // a few walkers on the road through the forest
  const from = onRoad ? (k % 2 ? roadA : roadB) : pick(cityNodes);
  const to = pick(PNODES[from].n);
  const f = PNODES[from], t = PNODES[to], u = crand();
  const person = {
    x: f.x + (t.x - f.x) * u, z: f.z + (t.z - f.z) * u, r: 0.25,
    from, to, off: (crand() * 2 - 1) * (onRoad ? 1.2 : 2.2), speed: 1.0 + crand() * 0.5, s: 0.9 + crand() * 0.2,
    heading: 0, phase: crand() * 10, swing: 0, state: 'walk', timer: 0, wave: 0, greeted: false,
  };
  const sc = new THREE.Color(pick(shirtColors)), pc = new THREE.Color(pick(pantsColors)), kc = new THREE.Color(pick(skinTones));
  torsoIM.setColorAt(k, sc); headIM.setColorAt(k, kc); hairIM.setColorAt(k, new THREE.Color(pick(hairColors)));
  armIM.setColorAt(2 * k, sc); armIM.setColorAt(2 * k + 1, sc);
  legIM.setColorAt(2 * k, pc); legIM.setColorAt(2 * k + 1, pc);
  people.push(person);
  circleColliders.push(person);             // you bump into people (their position updates every frame)
}

const pM = new THREE.Matrix4(), pP = new THREE.Matrix4(), pQ = new THREE.Quaternion(), pE = new THREE.Euler();
const pT = new THREE.Vector3(), pS = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);
function setPart(im, idx, x, y, z, rx, rz = 0) {
  pP.compose(pT.set(x, y, z), pQ.setFromEuler(pE.set(rx, 0, rz)), ONE).premultiply(pM);
  im.setMatrixAt(idx, pP);
}
function personTarget(p) {                  // the far end of the current street, on this person's own "lane"
  const a = PNODES[p.from], b = PNODES[p.to];
  const len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  return [b.x - (b.z - a.z) / len * p.off, b.z + (b.x - a.x) / len * p.off];
}
function turnTowards(p, want, dt, rate) {
  const diff = Math.atan2(Math.sin(want - p.heading), Math.cos(want - p.heading));
  p.heading += THREE.MathUtils.clamp(diff, -rate * dt, rate * dt);
  return diff;
}
function updatePeople(dt, px, pz) {
  const t = performance.now() / 1000;
  for (let a = 0; a < people.length; a++) for (let b = a + 1; b < people.length; b++) {
    const A = people[a], B = people[b], dx = B.x - A.x, dz = B.z - A.z, d = Math.hypot(dx, dz);
    if (d > 0.001 && d < 0.6) {             // step aside instead of walking through each other
      const push = (0.6 - d) / 2 / d;
      A.x -= dx * push; A.z -= dz * push; B.x += dx * push; B.z += dz * push;
    }
  }
  people.forEach((p, k) => {
    const dpx = px - p.x, dpz = pz - p.z, dp = Math.hypot(dpx, dpz);
    let moved = false;
    if (dp < 2.2) {                         // you're close: stop, look at you, wave once
      turnTowards(p, Math.atan2(dpx, dpz), dt, 4);
      if (!p.greeted) { p.greeted = true; p.wave = 2.2; }
    } else {
      if (dp > 5) p.greeted = false;
      if (p.state === 'idle') {
        p.timer -= dt;
        if (p.timer <= 0) p.state = 'walk';
      } else {
        const [tx, tz] = personTarget(p);
        const dx = tx - p.x, dz = tz - p.z, dist = Math.hypot(dx, dz);
        if (dist < 0.3) {
          const options = PNODES[p.to].n.filter(n => n !== p.from);
          const next = options.length ? options[Math.floor(Math.random() * options.length)] : p.from;
          p.from = p.to; p.to = next;
          if (Math.random() < 0.2) { p.state = 'idle'; p.timer = 1 + Math.random() * 3; }
        } else {
          const diff = turnTowards(p, Math.atan2(dx, dz), dt, 3);
          const step = Math.min(dist, p.speed * dt) * Math.max(0, Math.cos(diff));
          p.x += Math.sin(p.heading) * step; p.z += Math.cos(p.heading) * step;
          moved = step > 0;
        }
      }
    }
    p.wave = Math.max(0, p.wave - dt);
    if (moved) p.phase += p.speed * dt * 5.5;
    p.swing += ((moved ? Math.sin(p.phase) * 0.55 : 0) - p.swing) * Math.min(1, dt * 10);
    pM.compose(pT.set(p.x, 0, p.z), pQ.setFromEuler(pE.set(0, p.heading, 0)), pS.setScalar(p.s));
    torsoIM.setMatrixAt(k, pM);
    headIM.setMatrixAt(k, pM);
    hairIM.setMatrixAt(k, pM);
    eyesIM.setMatrixAt(k, pM);
    setPart(legIM, 2 * k, -0.1, 0.9, 0, p.swing);
    setPart(legIM, 2 * k + 1, 0.1, 0.9, 0, -p.swing);
    setPart(armIM, 2 * k, -0.28, 1.48, 0, -p.swing * 0.8);
    if (p.wave > 0) setPart(armIM, 2 * k + 1, 0.28, 1.48, 0, -2.6, Math.sin(t * 9) * 0.35 - 0.2);   // waving
    else setPart(armIM, 2 * k + 1, 0.28, 1.48, 0, p.swing * 0.8);
  });
  for (const im of PEOPLE_MESHES) im.instanceMatrix.needsUpdate = true;
}

export {
  updatePeople
};
