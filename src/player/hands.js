// VR controllers: grips, pointing rays, haptics.
import * as THREE from 'three';
import { XRControllerModelFactory } from 'three/addons/webxr/XRControllerModelFactory.js';
import { dolly, renderer } from '../core/engine.js';

// ---------- VR controllers ----------
const modelFactory = new XRControllerModelFactory();
const grips = [];
for (let i = 0; i < 2; i++) {
  const grip = renderer.xr.getControllerGrip(i);
  grip.add(modelFactory.createControllerModel(grip));
  grip.userData.held = null;
  grip.addEventListener('connected', e => (grip.userData.source = e.data));
  grip.addEventListener('disconnected', () => (grip.userData.source = null));
  dolly.add(grip);
  grips.push(grip);
}
// pointing space of each controller, with a ray that shows while the menu is open
const controllers = [], rays = [];
const rayGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -1)]);
for (let i = 0; i < 2; i++) {
  const ctrl = renderer.xr.getController(i);
  const ray = new THREE.Line(rayGeo, new THREE.LineBasicMaterial({ color: 0xffffff }));
  ray.visible = false;
  ctrl.add(ray);
  ctrl.userData.hover = -1;
  dolly.add(ctrl);
  controllers.push(ctrl); rays.push(ray);
}
// a short buzz in a controller
const buzz = (grip, strength, ms) => grip?.userData.source?.gamepad?.hapticActuators?.[0]?.pulse?.(strength, ms);

function handParent(grip, g) {             // aimed tools go in the controller's pointing space
  return g.aimTool ? controllers[grips.indexOf(grip)] : grip;
}

export {
  buzz, controllers, grips, handParent, rays
};
