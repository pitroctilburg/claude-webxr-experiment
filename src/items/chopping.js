// Chopping and felling trees.
import * as THREE from 'three';
import { camera, renderer, scene } from '../core/engine.js';
import { mat } from '../core/materials.js';
import { side } from '../core/state.js';
import { actx, listener } from '../core/audio.js';
import { groundAt } from '../world/terrain.js';
import { crownGeo, crowns, tmp, TREE_HP, trees, trunkGeo, trunks } from '../world/forest.js';
import { buzz, grips } from '../player/hands.js';
import { _p, desktop } from '../interaction/grab.js';
import { menuOpen } from '../ui/menu.js';
import { axe, AXE_HEAD } from './axe.js';
import { makeItem } from './items.js';
import { storeFirstFree, swapAt } from '../player/inventory.js';

// ---------- Chopping trees ----------
const noiseBuf = actx.createBuffer(1, actx.sampleRate, actx.sampleRate);
{ const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
const woodAnchor = new THREE.Object3D();
scene.add(woodAnchor);
const woodBus = actx.createGain();
const woodAudio = new THREE.PositionalAudio(listener);
woodAudio.setNodeSource(woodBus);
woodAudio.setRefDistance(3);
woodAnchor.add(woodAudio);

function noiseHit(t, freq, type, vol, dur) {
  const src = actx.createBufferSource(); src.buffer = noiseBuf;
  const f = actx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = 1.2;
  const env = actx.createGain();
  env.gain.setValueAtTime(vol, t); env.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(f).connect(env).connect(woodBus);
  src.start(t); src.stop(t + dur + 0.02);
}
function tone(t, type, f0, f1, vol, dur, attack = 0.005) {
  const o = actx.createOscillator(); o.type = type;
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const env = actx.createGain();
  env.gain.setValueAtTime(0.0001, t); env.gain.exponentialRampToValueAtTime(vol, t + attack);
  env.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(env).connect(woodBus);
  o.start(t); o.stop(t + dur + 0.02);
}
const chopSound = () => { const t = actx.currentTime; noiseHit(t, 900 + Math.random() * 400, 'bandpass', 0.9, 0.12); tone(t, 'sine', 170, 90, 0.6, 0.14); };
const creakSound = () => { const t = actx.currentTime; tone(t, 'sawtooth', 130, 55, 0.12, 1.3, 0.3); };
const thudSound = () => { const t = actx.currentTime; noiseHit(t, 260, 'lowpass', 1.2, 0.5); tone(t, 'sine', 70, 40, 0.9, 0.5); };

const stumpGeo = new THREE.CylinderGeometry(0.205, 0.22, 0.25, 8);
stumpGeo.translate(0, 0.125, 0);
const stumpMats = [mat.trunk, new THREE.MeshLambertMaterial({ color: 0xd9b27c }), mat.trunk];
const felled = [];                          // { tree, group, stump, axis, angle, speed, landed, age }

function setTreeMatrix(tree, tiltX = 0, tiltZ = 0, hidden = false) {
  tmp.position.set(tree.x, groundAt(tree.x, tree.z) - 0.1, tree.z);
  tmp.rotation.set(tiltX, tree.rot, tiltZ);
  tmp.scale.setScalar(hidden ? 0 : tree.s);
  tmp.updateMatrix();
  trunks.setMatrixAt(tree.i, tmp.matrix);
  crowns.setMatrixAt(tree.i, tmp.matrix);
  trunks.instanceMatrix.needsUpdate = crowns.instanceMatrix.needsUpdate = true;
}

function hitTree(tree, from) {
  if (tree.down) return;
  tree.hp--;
  tree.shake = 0.35;
  woodAnchor.position.set(tree.x, 1, tree.z);
  chopSound();
  if (tree.hp <= 0) fellTree(tree, from);
}

function fellTree(tree, from) {
  tree.down = true;
  tree.r = 0.2 * tree.s;                    // the stump still blocks you
  setTreeMatrix(tree, 0, 0, true);
  const stump = new THREE.Mesh(stumpGeo, stumpMats);
  stump.position.set(tree.x, groundAt(tree.x, tree.z) - 0.05, tree.z);
  stump.scale.set(tree.s, 1, tree.s);
  scene.add(stump);
  // a normal (non-instanced) copy of the tree that tips over, away from you
  const group = new THREE.Group();
  group.position.set(tree.x, groundAt(tree.x, tree.z) + 0.25, tree.z);
  const color = new THREE.Color(); crowns.getColorAt(tree.i, color); color.multiply(mat.leaves.color); // same tint as the instanced crown
  const t = new THREE.Mesh(trunkGeo, mat.trunk), c = new THREE.Mesh(crownGeo, new THREE.MeshLambertMaterial({ color }));
  for (const m of [t, c]) { m.scale.setScalar(tree.s); m.position.y = -0.2; m.rotation.y = tree.rot; group.add(m); }
  scene.add(group);
  const dir = new THREE.Vector3(tree.x - from.x, 0, tree.z - from.z);
  if (dir.lengthSq() < 1e-4) dir.set(1, 0, 0);
  dir.normalize();
  const side = new THREE.Vector3(-dir.z, 0, dir.x);
  for (let k = 0; k < 3; k++) {              // a few logs next to where it falls
    const d = 1.6 + k * 1.5 * tree.s, o = (k % 2 ? 0.7 : -0.7);
    const log = makeItem('wood', tree.x + dir.x * d + side.x * o, tree.z + dir.z * d + side.z * o);
    log.obj.rotation.y = Math.random() * Math.PI;
  }
  felled.push({ tree, group, stump, axis: new THREE.Vector3(0, 1, 0).cross(dir).normalize(),
                angle: 0, speed: 0.15, landed: false, age: 0 });
  woodAnchor.position.set(tree.x, 1, tree.z);
  creakSound();
}

const FALL_MAX = Math.PI / 2 - 0.12;
function updateTrees(dt) {
  for (const tree of trees) {
    if (tree.shake <= 0 || tree.down) continue;
    tree.shake = Math.max(0, tree.shake - dt);
    const k = tree.shake / 0.35, w = Math.sin(performance.now() * 0.05) * 0.03 * k;
    setTreeMatrix(tree, w, w * 0.6);
  }
  for (let i = felled.length - 1; i >= 0; i--) {
    const f = felled[i];
    if (!f.landed || Math.abs(f.speed) > 0.02) {
      f.speed += (2.6 * Math.sin(f.angle) + 0.25) * dt;
      f.angle += f.speed * dt;
      if (f.angle >= FALL_MAX) {
        f.angle = FALL_MAX;
        if (!f.landed) {
          f.landed = true;
          woodAnchor.position.copy(f.group.position).addScaledVector(f.axis.clone().cross(new THREE.Vector3(0, 1, 0)), -2);
          thudSound();
          for (const grip of grips) buzz(grip, 0.4, 120);
        }
        f.speed = -f.speed * 0.18;          // small bounce
      }
      f.group.quaternion.setFromAxisAngle(f.axis, f.angle);
    } else {
      f.age += dt;
      if (f.age > 25) f.group.position.y -= dt * 0.35;       // after a while it sinks away
      if (f.age > 30) { f.group.removeFromParent(); felled.splice(i, 1); }
    }
  }
}

// VR: a fast swing that brings the axe head into a trunk is a hit
const CHOP_SPEED = 2.0, CHOP_COOLDOWN = 0.35;
const axeHead = new THREE.Vector3(), axeHeadLast = new THREE.Vector3(), axeVel = new THREE.Vector3();
let chopCooldown = 0, axeTracked = false;
function updateAxe(dt) {
  chopCooldown = Math.max(0, chopCooldown - dt);
  // desktop swing animation
  if (axe.held === camera) {
    if (desktop.swing > 0) {
      desktop.swing = Math.max(0, desktop.swing - dt);
      axe.obj.rotation.x = -Math.sin((1 - desktop.swing / 0.3) * Math.PI) * 1.1;
    } else axe.obj.rotation.x = 0;
  }
  if (!axe.held || axe.held === camera) { axeTracked = false; return; }
  axe.obj.localToWorld(axeHead.copy(AXE_HEAD));
  if (!axeTracked || dt <= 0) { axeHeadLast.copy(axeHead); axeTracked = true; return; }
  axeVel.subVectors(axeHead, axeHeadLast).divideScalar(dt);
  axeHeadLast.copy(axeHead);
  if (chopCooldown > 0 || axeVel.length() < CHOP_SPEED) return;
  for (const tree of trees) {
    if (tree.down) continue;
    const dx = tree.x - axeHead.x, dz = tree.z - axeHead.z;
    if (Math.hypot(dx, dz) > tree.r + 0.08) continue;
    if (axeHead.y < 0.15 || axeHead.y > 2 * tree.s - 0.1) continue;
    if (axeVel.x * dx + axeVel.z * dz <= 0) continue;          // must be swinging into the trunk
    hitTree(tree, camera.getWorldPosition(_p));
    chopCooldown = CHOP_COOLDOWN;
    buzz(axe.held, 0.9, 90);
    break;
  }
}

// Desktop: number keys take/swap a slot, R puts away, click with the axe chops
const CHOP_REACH = 2.2;
function desktopChop() {
  if (desktop.swing > 0) return;
  desktop.swing = 0.3;
  const target = desktop.chopTarget;          // the hit lands mid-swing
  if (target) setTimeout(() => hitTree(target, camera.getWorldPosition(new THREE.Vector3())), 120);
}
addEventListener('keydown', e => {
  if (renderer.xr.isPresenting || menuOpen || e.repeat) return;
  const n = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'].indexOf(e.code);
  if (n >= 0) swapAt(n, camera);
  if (e.code === 'KeyR') storeFirstFree(camera);
});

function resetTrees() {
  for (const f of felled) { f.group.removeFromParent(); }
  felled.length = 0;
  scene.children.filter(o => o.geometry === stumpGeo).forEach(o => o.removeFromParent());
  for (const tree of trees) {
    tree.hp = TREE_HP; tree.shake = 0; tree.down = false; tree.r = 0.22 * tree.s;
    setTreeMatrix(tree);
  }
}

export {
  CHOP_REACH, desktopChop, noiseBuf, resetTrees, updateAxe, updateTrees
};
