// The fishing rod: casting, bites, catching.
import * as THREE from 'three';
import { camera, scene } from '../core/engine.js';
import { at, lam, V } from '../core/util.js';
import { actx, blip, resumeAudio, sfxBus } from '../core/audio.js';
import { toast } from '../ui/hud.js';
import { BRIDGE_Z, ground, groundAt, RIVER, riverDist, riverX, WATER_Y } from '../world/terrain.js';
import { makeGrabbable } from '../interaction/grabbables.js';
import { riverWater } from '../world/river.js';
import { buzz, controllers, grips } from '../player/hands.js';
import { CENTER } from '../interaction/grab.js';
import { _rot } from '../ui/menu.js';
import { makeItem } from './items.js';
import { addToInventory } from '../player/inventory.js';
import { noiseBuf } from './chopping.js';
import { dead } from '../player/survival.js';
import { fishes, fishPos } from '../animals/fish.js';

// The fishing rod lies on the bridge
const rodObj = new THREE.Group();
{
  const handle = at(new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.32, 8), lam(0xc8a070)), 0, 0, -0.04);
  handle.rotation.x = Math.PI / 2;
  const pole = at(new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.009, 1.4, 6), lam(0x262626)), 0, 0, -0.9);
  pole.rotation.x = -Math.PI / 2;                               // thin end at the tip (-z)
  const reel = at(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.025, 12), lam(0x9aa0a6)), 0, -0.035, 0);
  reel.rotation.z = Math.PI / 2;
  rodObj.add(handle, pole, reel);
}
rodObj.position.set(riverX(BRIDGE_Z) + 1.6, 0.12, BRIDGE_Z + 0.45);
rodObj.rotation.y = Math.PI / 2;
const rod = makeGrabbable(rodObj, 0.04);
Object.assign(rod, { name: 'Hengel', aimTool: true, holdTilt: 0.55, grabDist: 0.3, restLift: 0.02,
                     handQuat: new THREE.Quaternion(), handPos: V(0, -0.02, 0.06) });
rod.home = { position: rodObj.position.clone(), quaternion: rodObj.quaternion.clone() };
const TIP = V(0, 0, -1.6);

const bobber = new THREE.Group();
bobber.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), lam(0xd62828)), 0, 0.02, 0),
           at(new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), lam(0xf4f4f4)), 0, -0.015, 0));
bobber.visible = false;
scene.add(bobber);
const LINE_PTS = 12;
const lineGeo = new THREE.BufferGeometry();
lineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(LINE_PTS * 3), 3));
const fishLine = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: 0xf0f0f0 }));
fishLine.frustumCulled = false; fishLine.visible = false;
scene.add(fishLine);
const fishing = { state: 'none', holder: null, from: new THREE.Vector3(), to: new THREE.Vector3(), t: 0, timer: 0, inWater: false, buzzT: 0 };
const castRay = new THREE.Raycaster();
castRay.far = 20;
const _tip = new THREE.Vector3(), _bv = new THREE.Vector3();

function splash(vol = 0.5) {
  const t = actx.currentTime, src = actx.createBufferSource(); src.buffer = noiseBuf;
  const f = actx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1400;
  const e = actx.createGain(); e.gain.setValueAtTime(vol, t); e.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
  src.connect(f).connect(e).connect(sfxBus); src.start(t); src.stop(t + 0.35);
}
function biteDelay() {
  const near = fishes.filter(f => f.hidden <= 0 && Math.hypot(fishPos(f)[0] - bobber.position.x, f.z - bobber.position.z) < 6).length;
  return (3 + Math.random() * 6) * (near ? 0.65 : 1.4);
}
function castLine(holder) {
  if (holder === camera) castRay.setFromCamera(CENTER, camera);
  else {
    const ctrl = controllers[grips.indexOf(holder)];
    _rot.extractRotation(ctrl.matrixWorld);
    castRay.ray.origin.setFromMatrixPosition(ctrl.matrixWorld);
    castRay.ray.direction.set(0, 0, -1).applyMatrix4(_rot);
  }
  const hit = castRay.intersectObjects([riverWater, ground], false)[0];
  if (hit && hit.distance > 1) {
    fishing.to.copy(hit.point);
    fishing.inWater = hit.object === riverWater || riverDist(hit.point.x, hit.point.z) < RIVER.w * 0.85;
    if (fishing.inWater) fishing.to.y = WATER_Y;
  } else {                                   // pointing at the sky: it lands some way ahead
    const d = castRay.ray.direction;
    _bv.set(d.x, 0, d.z).normalize();
    fishing.to.copy(castRay.ray.origin).addScaledVector(_bv, 8);
    const rd = riverDist(fishing.to.x, fishing.to.z);
    fishing.inWater = rd < RIVER.w * 0.85;
    fishing.to.y = fishing.inWater ? WATER_Y : groundAt(fishing.to.x, fishing.to.z);
  }
  fishing.state = 'fly'; fishing.holder = holder; fishing.t = 0;
  rodTip(fishing.from);
  blip(300, 900, 0.25, 0.15, 'sine');        // whoosh
}
const rodTip = out => rod.obj.localToWorld(out.copy(TIP));
function stopFishing() {
  fishing.state = 'none'; fishing.holder = null;
  bobber.visible = false; fishLine.visible = false;
}
function fishAction(holder) {
  resumeAudio();
  if (fishing.state === 'none') { castLine(holder); return; }
  if (fishing.state === 'bite') {
    let best = null, bd = Infinity;          // that fish is now yours
    for (const f of fishes) {
      const d = f.hidden > 0 ? Infinity : Math.hypot(fishPos(f)[0] - bobber.position.x, f.z - bobber.position.z);
      if (d < bd) { bd = d; best = f; }
    }
    if (best) best.hidden = 40;
    splash(0.8);
    [0, 120, 240].forEach((ms, i) => setTimeout(() => blip(600 + i * 200, 900 + i * 200, 0.1, 0.3, 'triangle'), ms));
    if (holder !== camera) buzz(holder, 1, 150);
    if (addToInventory('fish', 1)) toast('Vis gevangen! (in je inventory)');
    else { camera.getWorldPosition(_bv); makeItem('fish', _bv.x + 0.4, _bv.z); toast('Vis gevangen! Je inventory is vol: hij ligt naast je'); }
  }
  stopFishing();
}
function updateFishing(dt) {
  if (fishing.state === 'none') return;
  if (rod.held !== fishing.holder || dead) { stopFishing(); return; }
  camera.getWorldPosition(_bv);
  if (Math.hypot(_bv.x - bobber.position.x, _bv.z - bobber.position.z) > 25 && fishing.state !== 'fly') { stopFishing(); return; }
  const now = performance.now() / 1000;
  rodTip(_tip);
  if (fishing.state === 'fly') {
    fishing.t = Math.min(1, fishing.t + dt / 0.7);
    bobber.position.lerpVectors(fishing.from, fishing.to, fishing.t);
    bobber.position.y += Math.sin(Math.PI * fishing.t) * 1.2;
    if (fishing.t >= 1) {
      if (fishing.inWater) { fishing.state = 'wait'; fishing.timer = biteDelay(); splash(0.35); }
      else { fishing.state = 'land'; fishing.timer = 1.2; }
    }
  } else if (fishing.state === 'land') {
    fishing.timer -= dt;
    if (fishing.timer <= 0) { stopFishing(); toast('Gooi je lijn in het water'); return; }
  } else if (fishing.state === 'wait') {
    bobber.position.y = WATER_Y + 0.01 + Math.sin(now * 2.5) * 0.008;
    fishing.timer -= dt;
    if (fishing.timer <= 0) { fishing.state = 'bite'; fishing.timer = 1.4; fishing.buzzT = 0; blip(320, 110, 0.15, 0.5, 'sine'); }
  } else if (fishing.state === 'bite') {
    bobber.position.y = WATER_Y - 0.05 + Math.sin(now * 30) * 0.015;   // the float goes under
    fishing.timer -= dt; fishing.buzzT -= dt;
    if (fishing.buzzT <= 0) { fishing.buzzT = 0.2; if (fishing.holder !== camera) buzz(fishing.holder, 0.8, 70); }
    if (fishing.timer <= 0) { fishing.state = 'wait'; fishing.timer = biteDelay() + 2; toast('De vis is weg…'); }
  }
  bobber.visible = true; fishLine.visible = true;
  const pos = lineGeo.attributes.position;
  const dist = _tip.distanceTo(bobber.position);
  const sag = fishing.state === 'fly' || fishing.state === 'bite' ? 0.02 : Math.min(0.6, dist * 0.06);
  for (let i = 0; i < LINE_PTS; i++) {
    const s = i / (LINE_PTS - 1);
    _bv.lerpVectors(_tip, bobber.position, s);
    pos.setXYZ(i, _bv.x, _bv.y - sag * 4 * s * (1 - s), _bv.z);
  }
  pos.needsUpdate = true;
}

export {
  fishAction, fishing, rod, splash, stopFishing, updateFishing
};
