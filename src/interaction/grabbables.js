// Things you can pick up: the registry and makeGrabbable().
import * as THREE from 'three';
import { scene } from '../core/engine.js';

// ---------- Grabbable objects ----------
// Each object's origin is at its bottom centre, so "standing on a surface" is just y = surface top.
const grabbables = [];
function makeGrabbable(group, height) {
  group.traverse(m => { if (m.isMesh && m.material.emissive) m.material = m.material.clone(); });
  const g = { obj: group, height, held: null, resting: true, stored: false, name: '',
              restRotZ: 0, restLift: 0, grabDist: 0, handPos: null, handQuat: null,
              vel: new THREE.Vector3(), lastPos: new THREE.Vector3(), highlighted: false, home: null };
  grabbables.push(g);
  scene.add(group);
  return g;
}

export {
  grabbables, makeGrabbable
};
