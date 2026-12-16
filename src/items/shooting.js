// Shooting: the bullet, what it hits.
import * as THREE from 'three';
import { camera, dolly, scene } from '../core/engine.js';
import { _hv, V } from '../core/util.js';
import { actx, sfxBus } from '../core/audio.js';
import { groundAt, WATER_Y } from '../world/terrain.js';
import { buzz } from '../player/hands.js';
import { isInside } from '../interaction/grab.js';
import { catHitBy, shootCat } from '../animals/cat.js';
import { makeItem } from './items.js';
import { ring } from '../player/inventory.js';
import { noiseBuf } from './chopping.js';
import { gun, MUZZLE } from './gun.js';
import { dead } from '../player/survival.js';
import { animalOf, animals, hurtAnimal } from '../animals/wildlife.js';
import { fishes, fishPos } from '../animals/fish.js';
import { splash } from './fishing.js';
import { ducks, killDuck } from '../animals/ducks.js';
import { killBird, skyBirds } from '../animals/birds.js';
import { hedgehogs, killHedgehog } from '../animals/hedgehogs.js';
import { farmAnimalOf, killFarmAnimal } from '../animals/farm-animals.js';

// ---------- Shooting ----------

function bang() {
  const t = actx.currentTime;
  const src = actx.createBufferSource(); src.buffer = noiseBuf;
  const f = actx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(4000, t); f.frequency.exponentialRampToValueAtTime(300, t + 0.3);
  const env = actx.createGain(); env.gain.setValueAtTime(1.2, t); env.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
  src.connect(f).connect(env).connect(sfxBus); src.start(t); src.stop(t + 0.4);
  const o = actx.createOscillator(); o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.2);
  const e2 = actx.createGain(); e2.gain.setValueAtTime(0.9, t); e2.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
  o.connect(e2).connect(sfxBus); o.start(t); o.stop(t + 0.3);
}

const shotRay = new THREE.Raycaster();
shotRay.far = 80;
shotRay.camera = camera;                   // needed for sprites (the counts in the inventory ring)
const shownDeep = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
const tracerGeo = new THREE.BufferGeometry().setFromPoints([V(0, 0, 0), V(0, 0, 0)]);
const tracer = new THREE.Line(tracerGeo, new THREE.LineBasicMaterial({ color: 0xfff2b0 }));
tracer.frustumCulled = false; tracer.visible = false;
const flash = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffd060 }));
flash.visible = false;
scene.add(tracer, flash);
let shotCooldown = 0, tracerTime = 0;
const SHOT_COOLDOWN = 0.4;

function shootFromGun(grip) {
  const o = gun.obj.localToWorld(MUZZLE.clone());
  const d = V(0, 0, -1).transformDirection(gun.obj.matrixWorld);
  shoot(o, d, grip);
}
function shoot(origin, dir, grip) {
  if (shotCooldown > 0 || dead) return;
  shotCooldown = SHOT_COOLDOWN;
  bang();
  if (grip) buzz(grip, 1.0, 80);
  shotRay.set(origin, dir);
  const hit = shotRay.intersectObjects(scene.children, true).find(h =>
    shownDeep(h.object) && h.object !== tracer && h.object !== flash && !isInside(h.object, dolly) &&
    !isInside(h.object, gun.obj) && !isInside(h.object, ring));
  const end = hit ? hit.point : origin.clone().addScaledVector(dir, 60);
  const pos = tracerGeo.attributes.position;
  const start = gun.held && gun.held !== camera ? gun.obj.localToWorld(MUZZLE.clone()) : origin.clone().add(V(0, -0.15, 0));
  pos.setXYZ(0, start.x, start.y, start.z); pos.setXYZ(1, end.x, end.y, end.z); pos.needsUpdate = true;
  tracer.visible = true; flash.visible = true; flash.position.copy(start); tracerTime = 0.06;
  // a shot scares the deer nearby
  for (const a of animals) if (a.kind !== 'bear' && a.state !== 'dead' && a.state !== 'gone' && Math.hypot(a.x - origin.x, a.z - origin.z) < 30) {
    a.state = 'flee'; a.timer = 6; a.fleeFrom = { x: origin.x, z: origin.z };
  }
  const soft = softTarget(origin, dir, hit ? hit.distance : 80);   // small/fast animals: birds, ducks, fish, hedgehogs
  if (soft) { soft.kill(); pos.setXYZ(1, soft.p.x, soft.p.y, soft.p.z); pos.needsUpdate = true; }
  else if (hit) {
    const a = animalOf(hit.object);
    if (a) hurtAnimal(a);
    else if (catHitBy(hit.object)) shootCat();
    else { const f = farmAnimalOf(hit.object); if (f) killFarmAnimal(f); }
  }
}
function updateShots(dt) {
  shotCooldown = Math.max(0, shotCooldown - dt);
  if (tracerTime > 0) { tracerTime -= dt; if (tracerTime <= 0) { tracer.visible = false; flash.visible = false; } }
}

// ---------- Shooting small and fast animals: point targets along the bullet ----------
const _sv = new THREE.Vector3();
function softTarget(o, d, maxT) {
  let best = null, bt = maxT + 0.3;
  const consider = (p, r, kill) => {
    _sv.subVectors(p, o);
    const t = _sv.dot(d);
    if (t < 0.5 || t > bt) return;
    if (_sv.addScaledVector(d, -t).length() < r) { bt = t; best = { p: p.clone(), kill }; }
  };
  for (const b of skyBirds) if (!b.dead && b.cur && (b.kind !== 'bush' || b.state === 'fly')) consider(b.cur, b.kind === 'eagle' ? 1.4 : 0.5, () => killBird(b));
  for (const dk of ducks) if (dk.dead == null) consider(_hv.copy(dk.obj.position).setY(dk.obj.position.y + 0.12), 0.4, () => killDuck(dk));
  for (const h of hedgehogs) if (h.dead == null) consider(_hv.copy(h.obj.position).setY(h.obj.position.y + 0.1), 0.32, () => killHedgehog(h));
  for (const f of fishes) if (f.hidden <= 0) {
    const [x, z] = fishPos(f);
    consider(_hv.set(x, Math.max(WATER_Y - 0.28, groundAt(x, z) + 0.08), z), 0.35, () => { f.hidden = 40; makeItem('fish', x, z); splash(0.5); });
  }
  return best;
}

export {
  shoot, shootFromGun, updateShots
};
