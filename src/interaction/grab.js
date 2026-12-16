// Grabbing, releasing, throwing and falling objects (VR hands and desktop).
import * as THREE from 'three';
import { camera, dolly, renderer, scene } from '../core/engine.js';
import { boxColliders } from '../world/layout.js';
import { groundAt } from '../world/terrain.js';
import { grabbables } from './grabbables.js';
import { surfaces } from '../world/interior.js';
import { grips, handParent } from '../player/hands.js';

// ---------- Grab, release, fall ----------
const GRAB_DIST = 0.2, GRAVITY = 9.81;
const _p = new THREE.Vector3(), _q = new THREE.Vector3();
const walls = boxColliders.filter(b => b.max.y > 2);

function grabCenter(g, out) {              // middle of the object, in its own up direction
  return g.obj.localToWorld(out.set(0, g.height / 2, 0));
}
function nearest(grip) {
  grip.getWorldPosition(_p);
  let best = null, bestScore = 1;           // score = distance / that object's grab reach
  for (const g of grabbables) {
    if (g.stored) continue;
    const score = grabCenter(g, new THREE.Vector3()).distanceTo(_p) / (g.grabDist || GRAB_DIST);
    if (score < bestScore) { best = g; bestScore = score; }
  }
  return best;
}

function grab(grip) {
  const g = nearest(grip);
  if (!g) return;
  if (g.held) g.held.userData.held = null;   // take it over from the other hand
  if (g.handQuat) { handParent(grip, g).add(g.obj); g.obj.position.copy(g.handPos); g.obj.quaternion.copy(g.handQuat); } // tools snap into your hand
  else grip.attach(g.obj);                   // other things keep their world position/rotation
  g.held = grip; g.resting = false;
  g.obj.getWorldPosition(g.lastPos); g.vel.set(0, 0, 0);
  grip.userData.held = g;
}
function release(grip) {
  const g = grip.userData.held;
  if (!g) return;
  scene.attach(g.obj);                       // vel (from hand motion) makes it fly/fall
  g.held = null; grip.userData.held = null;
  g.dropped = true; g.armed = false;         // picked up again once you've walked away and back
}

// Highest surface top under (x, z) that is not above `maxY`; the ground is 0.
const insideXZ = (b, x, z) => x >= b.min.x && x <= b.max.x && z >= b.min.z && z <= b.max.z;
function surfaceBelow(x, z, maxY) {        // highest surface box under (x, z) not above maxY, or null (= ground)
  let best = null;
  for (const b of surfaces)
    if (insideXZ(b, x, z) && b.max.y <= maxY + 0.02 && (!best || b.max.y > best.max.y)) best = b;
  return best;
}
function supportHeight(x, z, maxY) {
  const b = surfaceBelow(x, z, maxY);
  return b ? b.max.y : groundAt(x, z);
}
const _e = new THREE.Euler();
function restPose(g, obj, yaw) {           // how it lies on a surface: upright, or (axe) flat on its side
  obj.rotation.set(0, yaw, g.restRotZ, 'YXZ');
}
function standUpright(g) {
  _e.setFromQuaternion(g.obj.quaternion, 'YXZ');
  restPose(g, g.obj, _e.y);
  g.obj.position.y += g.restLift;
}

function updateGrabbables(dt) {
  for (const g of grabbables) {
    if (g.held) {
      // track hand velocity so a release can throw it
      g.obj.getWorldPosition(_p);
      if (dt > 0) g.vel.subVectors(_p, g.lastPos).divideScalar(dt).multiplyScalar(0.6).addScaledVector(g.vel, 0.4);
      g.lastPos.copy(_p);
      continue;
    }
    if (g.resting) continue;
    const o = g.obj.position;
    const prevBottom = o.y;
    g.vel.y -= GRAVITY * dt;
    const nx = o.x + g.vel.x * dt, nz = o.z + g.vel.z * dt;
    // bump into walls: stop horizontal motion
    const hitWall = walls.some(b => nx > b.min.x - 0.05 && nx < b.max.x + 0.05 &&
                                     nz > b.min.z - 0.05 && nz < b.max.z + 0.05 && o.y < b.max.y);
    if (hitWall) { g.vel.x = g.vel.z = 0; } else { o.x = nx; o.z = nz; }
    o.y += g.vel.y * dt;
    const floor = supportHeight(o.x, o.z, prevBottom);
    if (o.y <= floor) {
      o.y = floor; g.vel.set(0, 0, 0); g.resting = true;
      standUpright(g);
    }
  }
}

// Glow on the object your hand would grab
function updateHighlights() {
  const targets = new Set();
  if (renderer.xr.isPresenting)
    for (const grip of grips) if (!grip.userData.held) { const g = nearest(grip); if (g) targets.add(g); }
  if (desktop.hover) targets.add(desktop.hover);
  for (const g of grabbables) {
    const on = targets.has(g);
    if (on === g.highlighted) continue;
    g.highlighted = on;
    g.obj.traverse(m => { if (m.isMesh && m.material.emissive) m.material.emissive.setHex(on ? 0x333322 : 0x000000); });
  }
}

// ---------- Desktop grabbing: aim with the screen centre ----------
const AIM_TOLERANCE = 0.15;                 // metres between aim ray and object centre
const REACH = 2.5, PLACE_REACH = 3.5;       // pick up within 2.5 m, put down within 3.5 m (floor in front of you)
const desktop = { hover: null, ghost: null, holdDist: 0.6, placeAt: null, catHover: false, petting: false,
                  swing: 0, chopTarget: null };

const raycaster = new THREE.Raycaster();
raycaster.camera = camera;
raycaster.far = PLACE_REACH;
const CENTER = new THREE.Vector2(0, 0);
const ghostMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false });
const _n = new THREE.Vector3();

const grabbableOf = obj => {
  for (let o = obj; o; o = o.parent) { const g = grabbables.find(g => g.obj === o); if (g) return g; }
  return null;
};
const isInside = (obj, root) => { for (let o = obj; o; o = o.parent) if (o === root) return true; return false; };

function aim() {
  raycaster.setFromCamera(CENTER, camera);
  const held = camera.userData.held;
  return raycaster.intersectObjects(scene.children, true).find(h =>
    h.object.isMesh && h.object.visible &&
    !(held && isInside(h.object, held.obj)) && !(desktop.ghost && isInside(h.object, desktop.ghost)));
}

function makeGhost(g) {
  const ghost = g.obj.clone(true);
  const lights = [];
  ghost.traverse(o => { if (o.isLight) lights.push(o); if (o.isMesh) o.material = ghostMat; });
  lights.forEach(l => l.removeFromParent());
  ghost.visible = false;
  scene.add(ghost);
  return ghost;
}
function dropGhost() { if (desktop.ghost) { desktop.ghost.removeFromParent(); desktop.ghost = null; } }

function holdPose(g) {
  g.obj.position.set(0.22, -0.28 - g.height / 2, -desktop.holdDist);
  g.obj.rotation.set(g.holdTilt || 0, 0, 0);
}
function desktopPickUp(g) {
  if (g.held) g.held.userData.held = null;
  camera.add(g.obj);
  holdPose(g);
  g.held = camera; g.resting = false;
  g.obj.getWorldPosition(g.lastPos); g.vel.set(0, 0, 0);
  camera.userData.held = g;
  desktop.ghost = makeGhost(g);
}
function desktopLetGo(mode) {               // 'place' | 'drop' | 'throw'
  const g = camera.userData.held;
  if (!g) return;
  release(camera);
  if (mode === 'place' && desktop.placeAt) {
    g.obj.position.copy(desktop.placeAt);
    g.obj.position.y += g.restLift;
    restPose(g, g.obj, dolly.rotation.y);
    g.vel.set(0, 0, 0); g.resting = true;
  } else if (mode === 'throw') {
    camera.getWorldDirection(g.vel).multiplyScalar(5).add(_n.set(0, 1.5, 0));
  } else {
    g.vel.set(0, 0, 0);                     // just fall straight down
  }
  dropGhost();
}

export {
  _n, _p, _q, aim, AIM_TOLERANCE, CENTER, desktop, desktopLetGo, desktopPickUp, dropGhost, grab,
  grabbableOf, grabCenter, holdPose, insideXZ, isInside, raycaster, REACH, release, restPose,
  supportHeight, surfaceBelow, updateGrabbables, updateHighlights
};
