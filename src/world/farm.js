// The farm: fence, barn and the farm shop.
import * as THREE from 'three';
import { scene } from '../core/engine.js';
import { lam } from '../core/util.js';
import { mat } from '../core/materials.js';
import { box, FARM, ROAD_Z } from './layout.js';
import { surface } from './interior.js';
import { buy, makeShop, sell } from './market.js';

// ---------- The farm: fence, barn, cows (milk), sheep (wool), a horse to ride ----------
{
  const fenceWood = lam(0xa98a64);
  const rail = (x0, z0, x1, z1) => {
    const len = Math.hypot(x1 - x0, z1 - z0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    for (const y of [0.5, 1.0]) box(alongX ? len : 0.07, 0.07, alongX ? 0.07 : len, cx, y, cz, fenceWood, y === 1.0);
    for (let k = 0; k <= Math.round(len / 2); k++) {
      const t = k / Math.max(1, Math.round(len / 2));
      box(0.1, 1.15, 0.1, x0 + (x1 - x0) * t, 0.575, z0 + (z1 - z0) * t, fenceWood, false);
    }
  };
  rail(FARM.x0, FARM.z0, FARM.gate - 1.1, FARM.z0); rail(FARM.gate + 1.1, FARM.z0, FARM.x1, FARM.z0);   // gate in the middle
  rail(FARM.x0, FARM.z1, FARM.x1, FARM.z1); rail(FARM.x0, FARM.z0, FARM.x0, FARM.z1); rail(FARM.x1, FARM.z0, FARM.x1, FARM.z1);
  const path = new THREE.Mesh(new THREE.PlaneGeometry(1.4, FARM.z0 - ROAD_Z), mat.path);
  path.rotation.x = -Math.PI / 2; path.position.set(FARM.gate, 0.006, (FARM.z0 + ROAD_Z) / 2 + 1);
  scene.add(path);
  // barn
  const red = lam(0x9b2d20), white = lam(0xeeeeea);
  box(5, 3.2, 5, 17.8, 1.6, 34.5, red);
  box(0.06, 2.4, 2.6, 15.27, 1.2, 34.5, lam(0x6e2016), false);
  for (const [w, h, d, x, y, z] of [[0.07, 2.5, 0.12, 15.25, 1.25, 33.2], [0.07, 2.5, 0.12, 15.25, 1.25, 35.8], [0.07, 0.12, 2.7, 15.25, 2.45, 34.5]])
    box(w, h, d, x, y, z, white, false);
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(2.9, 2.9, 5.4, 3, 1, false), lam(0x4a4a4e));
  roof.rotation.z = Math.PI / 2; roof.rotation.x = Math.PI / 2; roof.scale.set(1, 1, 0.55); roof.position.set(17.8, 3.6, 34.5);
  scene.add(roof);
  const hay = lam(0xd8b850);
  surface(box(1.1, 0.5, 0.6, 13.8, 0.25, 36.6, hay));
  box(1.1, 0.5, 0.6, 13.8, 0.25, 35.8, hay);
  box(1.6, 0.4, 0.5, 6.5, 0.2, 22, lam(0x7a7f86));                // water trough
}

// farm shop at the gate
makeShop('Boerderijwinkel', 0x6a8a2a, 7.5, 17.6, [sell('milk', 3), sell('wool', 5, true), buy('milk', 4)]);
