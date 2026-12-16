// Cows (milking), sheep (shearing) and the horse.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { camera, scene } from '../core/engine.js';
import { _hv, animalMat, at, coloredBox, lam, V } from '../core/util.js';
import { head } from '../core/state.js';
import { blip } from '../core/audio.js';
import { toast } from '../ui/hud.js';
import { circleColliders, FARM, inFarm } from '../world/layout.js';
import { groundAt } from '../world/terrain.js';
import { makeGrabbable } from '../interaction/grabbables.js';
import { buzz } from '../player/hands.js';
import { _p, isInside } from '../interaction/grab.js';
import { makeItem } from '../items/items.js';
import { addToInventory, giveTo } from '../player/inventory.js';
import { spawnMeat } from '../player/survival.js';
import { splash } from '../items/fishing.js';

// scissors for the sheep, on a hay bale by the barn
const scissorsObj = new THREE.Group();
{
  const steel = lam(0xc8ccd2), grip = lam(0xd03030);
  for (const sx of [-1, 1]) {
    const blade = at(new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.006, 0.11), steel), sx * 0.008, 0.006, -0.06);
    blade.rotation.y = sx * 0.12;
    const ring = at(new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.006, 6, 12), grip), sx * 0.022, 0.006, 0.03);
    ring.rotation.x = Math.PI / 2;
    scissorsObj.add(blade, ring);
  }
}
scissorsObj.position.set(13.8, 0.51, 36.6);
const scissors = makeGrabbable(scissorsObj, 0.015);
scissors.name = 'Schaar';
scissors.home = { position: scissorsObj.position.clone(), quaternion: scissorsObj.quaternion.clone() };

function buildFarmAnimal(kind) {
  const root = new THREE.Group(), parts = [];
  let legW, legH, legPos, legColor, wool = null;
  if (kind === 'cow') {
    const w = 0xf2f0ea, b = 0x1e1e1e, pink = 0xe8a8a0;
    parts.push(coloredBox(0.62, 0.62, 1.4, 0, 0.95, 0, w), coloredBox(0.63, 0.35, 0.4, 0, 1.05, 0.25, b), coloredBox(0.63, 0.3, 0.3, 0, 0.9, -0.4, b),
               coloredBox(0.32, 0.34, 0.42, 0, 1.15, 0.85, w), coloredBox(0.27, 0.18, 0.12, 0, 1.06, 1.08, pink),
               coloredBox(0.04, 0.12, 0.04, -0.12, 1.36, 0.8, 0xe6dcc0), coloredBox(0.04, 0.12, 0.04, 0.12, 1.36, 0.8, 0xe6dcc0),
               coloredBox(0.12, 0.06, 0.08, -0.2, 1.25, 0.78, b), coloredBox(0.12, 0.06, 0.08, 0.2, 1.25, 0.78, b),
               coloredBox(0.05, 0.05, 0.02, -0.1, 1.2, 1.065, b), coloredBox(0.05, 0.05, 0.02, 0.1, 1.2, 1.065, b),
               coloredBox(0.26, 0.14, 0.26, 0, 0.58, -0.25, pink), coloredBox(0.04, 0.5, 0.04, 0, 0.8, -0.72, w));
    legW = 0.13; legH = 0.65; legPos = [[-0.2, 0.5], [0.2, 0.5], [-0.2, -0.5], [0.2, -0.5]]; legColor = 0xe8e4dc;
  } else if (kind === 'sheep') {
    const dark = 0x1e1a18;
    parts.push(coloredBox(0.34, 0.34, 0.66, 0, 0.62, 0, 0xd9c7b0), coloredBox(0.2, 0.22, 0.28, 0, 0.78, 0.44, dark),
               coloredBox(0.1, 0.04, 0.06, -0.13, 0.84, 0.4, dark), coloredBox(0.1, 0.04, 0.06, 0.13, 0.84, 0.4, dark));
    wool = new THREE.Mesh(mergeGeometries([[0, 0.66, 0.05, 0.3], [0, 0.68, -0.2, 0.28], [0.12, 0.62, 0.2, 0.22], [-0.12, 0.62, 0.2, 0.22], [0, 0.82, 0, 0.22]]
      .map(([x, y, z, r]) => { const g = new THREE.SphereGeometry(r, 9, 7); g.translate(x, y, z); return g; })), lam(0xf0ece2));
    root.add(wool);
    legW = 0.07; legH = 0.45; legPos = [[-0.11, 0.22], [0.11, 0.22], [-0.11, -0.22], [0.11, -0.22]]; legColor = 0x1e1a18;
  } else {
    const fur = 0x7a4a2a, dark = 0x2a1a10;
    parts.push(coloredBox(0.5, 0.58, 1.5, 0, 1.3, 0, fur), coloredBox(0.26, 0.7, 0.32, 0, 1.75, 0.72, fur, -0.5),
               coloredBox(0.24, 0.26, 0.55, 0, 2.05, 1.0, fur), coloredBox(0.06, 0.5, 0.36, 0, 1.92, 0.66, dark, -0.5),
               coloredBox(0.05, 0.12, 0.05, -0.08, 2.24, 0.82, fur), coloredBox(0.05, 0.12, 0.05, 0.08, 2.24, 0.82, fur),
               coloredBox(0.1, 0.55, 0.1, 0, 1.15, -0.8, dark, 0.35),
               coloredBox(0.54, 0.08, 0.55, 0, 1.62, 0.05, 0x6a1f1f), coloredBox(0.56, 0.3, 0.06, 0, 1.45, 0.05, 0x6a1f1f));
    legW = 0.12; legH = 0.98; legPos = [[-0.17, 0.55], [0.17, 0.55], [-0.17, -0.55], [0.17, -0.55]]; legColor = dark;
  }
  root.add(new THREE.Mesh(mergeGeometries(parts), animalMat));
  const legGeo = coloredBox(legW, legH, legW, 0, -legH / 2, 0, legColor);
  const legs = legPos.map(([x, z]) => { const l = new THREE.Mesh(legGeo, animalMat); l.position.set(x, legH, z); root.add(l); return l; });
  return { root, legs, wool };
}
const UDDER = V(0, 0.55, -0.25), SADDLE = V(0, 1.66, 0.05);
const FARM_SPEC = { cow: { r: 0.6, walk: 0.35, meat: 3, side: 0.4 }, sheep: { r: 0.35, walk: 0.45, meat: 2, side: 0.25 }, horse: { r: 0.6, walk: 0.7, meat: 2, side: 0.4 } };
const farmAnimals = [];
for (const [kind, x, z] of [['cow', 8, 26], ['cow', 11, 31], ['sheep', 15, 24], ['sheep', 17, 27], ['sheep', 13.5, 28.5], ['horse', 7.5, 34]]) {
  const { root, legs, wool } = buildFarmAnimal(kind);
  scene.add(root);
  const f = { kind, obj: root, legs, wool, home: [x, z], r: FARM_SPEC[kind].r, x, z, off: false };
  farmAnimals.push(f); circleColliders.push(f);
}
const horse = farmAnimals.find(f => f.kind === 'horse');
function placeFarmAnimal(f) {
  Object.assign(f, { x: f.home[0], z: f.home[1], heading: Math.random() * 6.28, target: null, wait: 1 + Math.random() * 4, phase: 0,
                     dead: null, off: false, milkAt: 0, shornUntil: 0, sound: 5 + Math.random() * 20 });
  f.obj.visible = true; f.obj.rotation.set(0, f.heading, 0);
  if (f.wool) f.wool.visible = true;
}
farmAnimals.forEach(placeFarmAnimal);
const farmAnimalOf = obj => farmAnimals.find(f => f.dead == null && isInside(obj, f.obj));
function killFarmAnimal(f) {
  f.dead = 0; f.off = true;
  blip(f.kind === 'sheep' ? 500 : 200, f.kind === 'sheep' ? 300 : 100, 0.4, 0.5, 'sawtooth');
}
const moo = () => { blip(150, 115, 1.1, 0.35, 'sawtooth'); };
const baa = () => { blip(430, 380, 0.5, 0.2, 'square'); setTimeout(() => blip(420, 370, 0.3, 0.15, 'square'), 80); };
const neigh = () => { blip(900, 500, 0.7, 0.2, 'sawtooth'); };
const farmSound = f => (f.kind === 'cow' ? moo : f.kind === 'sheep' ? baa : neigh)();

function milk(cow, holder) {
  const now = performance.now() / 1000;
  if (now < cow.milkAt) { toast('Deze koe is net gemolken'); return; }
  cow.milkAt = now + 60;
  moo();
  for (let i = 0; i < 3; i++) setTimeout(() => splash(0.15), i * 160);
  if (holder && holder !== camera) { giveTo(makeItem('milk', 0, 0), holder); buzz(holder, 0.4, 60); }
  else if (addToInventory('milk', 1)) toast('+1 Melk');
  else { makeItem('milk', cow.x + 0.8, cow.z); toast('Inventory vol: de melk staat naast de koe'); }
}
function shear(sheep) {
  const now = performance.now() / 1000;
  if (now < sheep.shornUntil) { toast('Dit schaap is al geknipt'); return; }
  sheep.shornUntil = now + 120; sheep.wool.visible = false;
  baa();
  for (let i = 0; i < 4; i++) setTimeout(() => blip(4000, 2500, 0.05, 0.15, 'square'), i * 110);   // snip snip
  const n = addToInventory('wool', 2);
  if (n < 2) makeItem('wool', sheep.x + 0.6, sheep.z);
  toast('+2 Wol');
}
function tryShear(grip) {
  scissors.obj.getWorldPosition(_p);
  const sheep = farmAnimals.find(f => f.kind === 'sheep' && !f.dead && _p.distanceTo(_hv.set(f.x, groundAt(f.x, f.z) + 0.65, f.z)) < 0.7);
  if (sheep) { shear(sheep); buzz(grip, 0.5, 80); }
}

function updateFarm(dt, head) {
  for (const f of farmAnimals) {
    const spec = FARM_SPEC[f.kind];
    const g = groundAt(f.x, f.z);
    if (f.dead != null) {
      f.dead += dt;
      f.obj.rotation.z = Math.min(Math.PI / 2, f.dead * 3);
      f.obj.position.y = g + Math.sin(f.obj.rotation.z) * spec.side;
      if (f.dead > 1 && !f.meatDone) { f.meatDone = true; for (let m = 0; m < spec.meat; m++) spawnMeat(f.x + (m - 1) * 0.5, f.z + 0.6); }
      if (f.dead > 16) f.obj.visible = false;
      if (f.dead > 90) { f.meatDone = false; f.obj.rotation.z = 0; placeFarmAnimal(f); }
      continue;
    }
    if (f.wool && !f.wool.visible && performance.now() / 1000 > f.shornUntil) f.wool.visible = true;   // the wool grew back
    if (f.off) continue;                               // the horse you ride is moved by updateRide
    const dp = Math.hypot(head.x - f.x, head.z - f.z);
    f.sound -= dt;
    if (f.sound <= 0) { f.sound = 12 + Math.random() * 25; if (dp < 25) farmSound(f); }
    let moving = false;
    if (f.wait > 0) f.wait -= dt;
    else {
      if (!f.target) {
        const a = Math.random() * Math.PI * 2, r = 1 + Math.random() * 4;
        f.target = [f.x + Math.cos(a) * r, f.z + Math.sin(a) * r];
      }
      let [tx, tz] = f.target;
      if (inFarm(f.x, f.z)) { tx = THREE.MathUtils.clamp(tx, FARM.x0 + 0.9, FARM.x1 - 0.9); tz = THREE.MathUtils.clamp(tz, FARM.z0 + 0.9, FARM.z1 - 0.9); }
      if (tx > 14.6 && tz > 31.3) tx = 14;                // not into the barn
      const dx = tx - f.x, dz = tz - f.z, d = Math.hypot(dx, dz);
      if (d < 0.2 || dp < 1.3) { f.target = null; f.wait = 2 + Math.random() * 6; }
      else {
        const want = Math.atan2(dx, dz), diff = Math.atan2(Math.sin(want - f.heading), Math.cos(want - f.heading));
        f.heading += THREE.MathUtils.clamp(diff, -1.5 * dt, 1.5 * dt);
        const step = spec.walk * dt * Math.max(0, Math.cos(diff));
        f.x += Math.sin(f.heading) * step; f.z += Math.cos(f.heading) * step; f.phase += step * 5; moving = step > 0;
      }
    }
    f.obj.position.set(f.x, groundAt(f.x, f.z), f.z);
    f.obj.rotation.set(0, f.heading, 0);
    const swing = moving ? Math.sin(f.phase) * 0.35 : 0;
    f.legs.forEach((l, i) => (l.rotation.x = (i === 0 || i === 3) ? swing : -swing));
  }
}

export {
  farmAnimalOf, farmAnimals, horse, killFarmAnimal, milk, neigh, placeFarmAnimal, SADDLE, scissors,
  shear, tryShear, UDDER, updateFarm
};
