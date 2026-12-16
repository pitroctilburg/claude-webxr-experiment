// Fish swimming in the river.
import * as THREE from 'three';
import { scene } from '../core/engine.js';
import { groundAt, RIVER, riverX, WATER_Y } from '../world/terrain.js';
import { tmp } from '../world/forest.js';
import { fishGeo } from '../items/items.js';

// ---------- River life: fish and fishing ----------

const FISH_N = 18;
const fishMesh = new THREE.InstancedMesh(fishGeo, new THREE.MeshLambertMaterial({ color: 0x7f8f7c }), FISH_N);
fishMesh.frustumCulled = false;
scene.add(fishMesh);
function newFish(f) {
  return Object.assign(f, { z: -50 + Math.random() * 100, u: (Math.random() - 0.5) * RIVER.w, dir: Math.random() < 0.5 ? -1 : 1,
                            speed: 0.3 + Math.random() * 0.5, scare: 0, hidden: 0, phase: Math.random() * 6 });
}
const fishes = Array.from({ length: FISH_N }, () => newFish({}));
const fishPos = f => [riverX(f.z) + f.u, f.z];
function updateFish(dt, hx, hz, feet) {
  const t = performance.now() / 1000;
  fishes.forEach((f, i) => {
    if (f.hidden > 0) {
      f.hidden -= dt;
      if (f.hidden <= 0) newFish(f);
      tmp.scale.setScalar(0); tmp.updateMatrix(); fishMesh.setMatrixAt(i, tmp.matrix);
      return;
    }
    const [fx] = fishPos(f);
    if (feet < -0.05 && Math.hypot(hx - fx, hz - f.z) < 3) { f.scare = 1.2; f.dir = Math.sign(f.z - hz) || 1; }   // you wade close
    f.scare = Math.max(0, f.scare - dt);
    f.z += f.dir * (f.scare > 0 ? 2.5 : f.speed) * dt;
    if (f.z > 50) f.dir = -1; else if (f.z < -50) f.dir = 1; else if (Math.random() < dt * 0.04) f.dir *= -1;
    f.u = THREE.MathUtils.clamp(f.u + Math.sin(t * 0.4 + f.phase) * 0.3 * dt, -0.55 * RIVER.w, 0.55 * RIVER.w);
    const x = riverX(f.z) + f.u, slope = (riverX(f.z + 0.5) - riverX(f.z - 0.5)) * f.dir;
    tmp.position.set(x, Math.max(WATER_Y - 0.28, groundAt(x, f.z) + 0.08), f.z);
    tmp.rotation.set(0, Math.atan2(slope, f.dir) + Math.sin(t * (f.scare ? 20 : 6) + f.phase) * 0.15, 0);
    tmp.scale.setScalar(1); tmp.updateMatrix();
    fishMesh.setMatrixAt(i, tmp.matrix);
  });
  fishMesh.instanceMatrix.needsUpdate = true;
}

export {
  fishes, fishPos, updateFish
};
