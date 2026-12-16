// The gun.
import * as THREE from 'three';
import { V } from '../core/util.js';
import { makeGrabbable } from '../interaction/grabbables.js';
import { storeItem } from '../player/inventory.js';

// ---------- Gun ----------
const gunObj = new THREE.Group();
{
  const wood = new THREE.MeshLambertMaterial({ color: 0x7a4a26 }), metal = new THREE.MeshLambertMaterial({ color: 0x3a3d42 });
  const add = (geo, m, x, y, z) => { const mesh = new THREE.Mesh(geo, m); mesh.position.set(x, y, z); gunObj.add(mesh); return mesh; };
  add(new THREE.BoxGeometry(0.045, 0.06, 0.34), metal, 0, 0.075, -0.05);              // body
  add(new THREE.BoxGeometry(0.045, 0.09, 0.26), wood, 0, 0.055, 0.23);                // stock
  add(new THREE.BoxGeometry(0.035, 0.08, 0.045), wood, 0, 0.03, 0.06);                // pistol grip
  const barrel = add(new THREE.CylinderGeometry(0.011, 0.011, 0.4, 8), metal, 0, 0.088, -0.41);
  barrel.rotation.x = Math.PI / 2;
  add(new THREE.BoxGeometry(0.01, 0.02, 0.01), metal, 0, 0.11, -0.58);                // front sight
}
const gun = makeGrabbable(gunObj, 0.12);
gun.name = 'Geweer';
gun.aimTool = true;
gun.grabDist = 0.3;
gun.handQuat = new THREE.Quaternion();     // barrel along the controller's pointing direction (-Z)
gun.handPos = V(0, -0.07, 0.04);
const MUZZLE = V(0, 0.088, -0.62);
storeItem(gun, 1);                         // the gun starts in slot 2

export {
  gun, MUZZLE
};
