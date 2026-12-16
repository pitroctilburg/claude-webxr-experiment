// The rowing boat.
import * as THREE from 'three';
import { scene } from '../core/engine.js';
import { at, lam } from '../core/util.js';
import { BRIDGE_Z, riverX, WATER_Y } from './terrain.js';

// ---------- A rowing boat on the river ----------
const boatObj = new THREE.Group();
const oars = [];
{
  const wood = lam(0x8a5a32), inner = lam(0x6e4626);
  const add = (w, h, d, x, y, z, m) => { const b = at(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m), x, y, z); boatObj.add(b); return b; };
  add(1.0, 0.08, 2.4, 0, 0.04, 0, inner);
  for (const sx of [-1, 1]) add(0.07, 0.36, 2.4, sx * 0.5, 0.2, 0, wood);
  add(1.0, 0.36, 0.07, 0, 0.2, -1.2, wood);
  const bow = add(0.72, 0.36, 0.07, 0, 0.2, 1.33, wood);
  for (const sx of [-1, 1]) { const s = add(0.07, 0.36, 0.42, sx * 0.43, 0.2, 1.25, wood); s.rotation.y = -sx * 0.55; }
  add(0.94, 0.05, 0.3, 0, 0.27, 0.15, wood); add(0.94, 0.05, 0.3, 0, 0.27, -0.85, wood);
  for (const sx of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.set(sx * 0.52, 0.38, 0.15);
    const shaft = at(new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.035, 0.035), lam(0xb08a5a)), sx * 0.55, 0, 0);
    const blade = at(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.012, 0.14), lam(0xb08a5a)), sx * 1.15, 0, 0);
    pivot.add(shaft, blade); pivot.rotation.z = -sx * 0.35;
    boatObj.add(pivot); oars.push({ pivot, sx });
  }
}
scene.add(boatObj);
const boatState = { x: 0, z: 0, heading: 0 };
function parkBoat() {
  boatState.z = BRIDGE_Z + 6; boatState.x = riverX(boatState.z) + 1.0; boatState.heading = 0;
  boatObj.position.set(boatState.x, WATER_Y - 0.02, boatState.z); boatObj.rotation.set(0, 0, 0);
}
parkBoat();

export {
  boatObj, boatState, oars, parkBoat
};
