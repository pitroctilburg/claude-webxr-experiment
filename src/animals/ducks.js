// Ducks on the river.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { scene } from '../core/engine.js';
import { animalMat, coloredBox } from '../core/util.js';
import { head, side } from '../core/state.js';
import { blip } from '../core/audio.js';
import { RIVER, riverX, WATER_Y } from '../world/terrain.js';
import { spawnMeat } from '../player/survival.js';

// ---------- Ducks on the river ----------
const ducks = [];
for (let k = 0; k < 4; k++) {
  const male = k % 2 === 0;
  const geo = mergeGeometries([
    coloredBox(0.2, 0.13, 0.32, 0, 0.065, 0, male ? 0x9a978c : 0x7a5a3c), coloredBox(0.16, 0.09, 0.08, 0, 0.1, 0.15, male ? 0x6a3a28 : 0x7a5a3c),
    coloredBox(0.11, 0.11, 0.12, 0, 0.19, 0.17, male ? 0x1f6b3a : 0x6e5034), coloredBox(0.06, 0.025, 0.07, 0, 0.17, 0.26, 0xe8b020),
    coloredBox(0.1, 0.05, 0.08, 0, 0.1, -0.19, 0x2a2a2a), coloredBox(0.022, 0.022, 0.01, -0.05, 0.21, 0.21, 0x111111),
    coloredBox(0.022, 0.022, 0.01, 0.05, 0.21, 0.21, 0x111111)]);
  const obj = new THREE.Mesh(geo, animalMat);
  scene.add(obj);
  ducks.push({ obj, z: -30 + k * 17 + Math.random() * 6, u: (Math.random() - 0.5) * RIVER.w, dir: k % 2 ? 1 : -1,
               scare: 0, quack: 5 + Math.random() * 15, phase: Math.random() * 6 });
}
const quack = () => { blip(520, 380, 0.16, 0.3, 'square'); setTimeout(() => blip(500, 360, 0.16, 0.25, 'square'), 200); };
function updateDucks(dt, head) {
  const t = performance.now() / 1000;
  for (const d of ducks) {
    const x = riverX(d.z) + d.u, dist = Math.hypot(head.x - x, head.z - d.z);
    if (dist < 4 && d.scare <= 0) { d.scare = 2.5; d.dir = Math.sign(d.z - head.z) || 1; if (dist < 25) quack(); }
    d.scare = Math.max(0, d.scare - dt);
    d.z += d.dir * (d.scare > 0 ? 1.3 : 0.12) * dt;
    if (d.z > 48) d.dir = -1; else if (d.z < -48) d.dir = 1; else if (Math.random() < dt * 0.03) d.dir *= -1;
    d.u = THREE.MathUtils.clamp(d.u + Math.sin(t * 0.3 + d.phase) * 0.2 * dt, -0.6 * RIVER.w, 0.6 * RIVER.w);
    d.quack -= dt;
    if (d.quack <= 0) { d.quack = 10 + Math.random() * 20; if (dist < 20) quack(); }
    const slope = (riverX(d.z + 0.5) - riverX(d.z - 0.5)) * d.dir;
    d.obj.position.set(riverX(d.z) + d.u, WATER_Y - 0.03 + Math.sin(t * 2 + d.phase) * 0.008, d.z);
    d.obj.rotation.set(0, Math.atan2(slope, d.dir), 0);
  }
}

function killDuck(d) {
  d.dead = 0; blip(600, 300, 0.25, 0.3, 'square');
  const x = riverX(d.z), side = x < -14 ? -1 : 1;          // the meat washes up on the bank
  spawnMeat(x + side * (RIVER.w + 0.8), d.z);
}

export {
  ducks, killDuck, updateDucks
};
