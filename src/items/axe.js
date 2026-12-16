// The axe.
import * as THREE from 'three';
import { V } from '../core/util.js';
import { head } from '../core/state.js';
import { makeGrabbable } from '../interaction/grabbables.js';

// ---------- The axe ----------
const axeObj = new THREE.Group();
{
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.019, 0.62, 8),
                                new THREE.MeshLambertMaterial({ color: 0x9b6a3c }));
  handle.position.y = 0.31;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.07, 0.022),
                              new THREE.MeshLambertMaterial({ color: 0x5c6066 }));
  head.position.set(0.035, 0.57, 0);
  const edge = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.1, 0.024),
                              new THREE.MeshLambertMaterial({ color: 0xc9ced4 }));
  edge.position.set(0.115, 0.57, 0);
  axeObj.add(handle, head, edge);
}
const axe = makeGrabbable(axeObj, 0.62);
axe.name = 'Bijl';
axe.grabDist = 0.3;                         // long handle: easier to grab
axe.restRotZ = Math.PI / 2;                 // lies flat, blade up
axe.restLift = 0.045;
const AXE_HEAD = new THREE.Vector3(0.1, 0.57, 0);
// In the hand: handle along the grip's -Z (out of the thumb side of your fist), blade facing the knuckles (-Y).

axe.handQuat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, -1, 0), V(0, 0, -1), V(1, 0, 0)));
axe.handPos = V(0, 0, 0.15);                 // hold it 15 cm from the end

export {
  axe, AXE_HEAD
};
