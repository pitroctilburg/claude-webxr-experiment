// Keeping the player out of walls, trees and animals.
import * as THREE from 'three';
import { BOUNDS, boxColliders, circleColliders, PLAYER_RADIUS, STEP_UP } from './layout.js';

// ---------- Collision resolution (xz plane, circle vs boxes/circles) ----------
function resolve(p, feet = 0) {
  for (let iter = 0; iter < 2; iter++) {
    for (const b of boxColliders) {
      if (feet >= b.max.y - STEP_UP) continue;   // standing on/above it
      const cx = THREE.MathUtils.clamp(p.x, b.min.x, b.max.x);
      const cz = THREE.MathUtils.clamp(p.z, b.min.z, b.max.z);
      let dx = p.x - cx, dz = p.z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 >= PLAYER_RADIUS * PLAYER_RADIUS) continue;
      if (d2 > 1e-8) {
        const d = Math.sqrt(d2), push = PLAYER_RADIUS - d;
        p.x += (dx / d) * push; p.z += (dz / d) * push;
      } else {
        // centre is inside the box: push out along the shortest axis
        const opts = [
          [b.min.x - PLAYER_RADIUS - p.x, 0], [b.max.x + PLAYER_RADIUS - p.x, 0],
          [0, b.min.z - PLAYER_RADIUS - p.z], [0, b.max.z + PLAYER_RADIUS - p.z],
        ].sort((u, v) => Math.abs(u[0] + u[1]) - Math.abs(v[0] + v[1]));
        p.x += opts[0][0]; p.z += opts[0][1];
      }
    }
    for (const c of circleColliders) {
      if (c.off) continue;
      const dx = p.x - c.x, dz = p.z - c.z, min = PLAYER_RADIUS + c.r;
      const d2 = dx * dx + dz * dz;
      if (d2 < min * min && d2 > 1e-8) {
        const d = Math.sqrt(d2);
        p.x = c.x + (dx / d) * min; p.z = c.z + (dz / d) * min;
      }
    }
  }
  p.x = THREE.MathUtils.clamp(p.x, BOUNDS.x0, BOUNDS.x1);
  p.z = THREE.MathUtils.clamp(p.z, BOUNDS.z0, BOUNDS.z1);
  return p;
}

export {
  resolve
};
