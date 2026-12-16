// Forest animals: bears, deer, rabbits and foxes.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { camera, scene } from '../core/engine.js';
import { _hv, animalMat, coloredBox } from '../core/util.js';
import { actx, blip, listener } from '../core/audio.js';
import { BOUNDS, circleColliders, CITY, inFarm, inMarket } from '../world/layout.js';
import { back, front, H, left, right } from '../world/house.js';
import { groundAt, nearBridgePath, RIVER, riverDist } from '../world/terrain.js';
import { trees } from '../world/forest.js';
import { isInside } from '../interaction/grab.js';
import { noiseBuf } from '../items/chopping.js';
import { dead, hurtPlayer, spawnMeat } from '../player/survival.js';

// ---------- Animals: bears and deer live in the forest ----------

function buildAnimal(kind, stag) {
  const root = new THREE.Group(), parts = [];
  let legW, legH, legPos;
  if (kind === 'rabbit') {
    const fur = 0x8a7560, light = 0xd8cfc0, dark = 0x1a1a1a, pink = 0xd89a9a;
    parts.push(coloredBox(0.2, 0.18, 0.3, 0, 0.13, 0, fur), coloredBox(0.15, 0.14, 0.15, 0, 0.24, 0.17, fur),
               coloredBox(0.04, 0.16, 0.025, -0.04, 0.38, 0.14, fur), coloredBox(0.04, 0.16, 0.025, 0.04, 0.38, 0.14, fur),
               coloredBox(0.025, 0.12, 0.01, -0.04, 0.38, 0.153, pink), coloredBox(0.025, 0.12, 0.01, 0.04, 0.38, 0.153, pink),
               coloredBox(0.08, 0.08, 0.06, 0, 0.17, -0.17, light), coloredBox(0.14, 0.05, 0.24, 0, 0.04, 0.02, light),
               coloredBox(0.03, 0.03, 0.02, -0.05, 0.27, 0.245, dark), coloredBox(0.03, 0.03, 0.02, 0.05, 0.27, 0.245, dark));
    root.add(new THREE.Mesh(mergeGeometries(parts), animalMat));
    return { root, legs: [] };
  }
  if (kind === 'fox') {
    const fur = 0xc4622d, white = 0xf0e8dc, dark = 0x2a1a12;
    parts.push(coloredBox(0.22, 0.22, 0.55, 0, 0.36, 0, fur), coloredBox(0.18, 0.16, 0.12, 0, 0.3, 0.2, white),
               coloredBox(0.2, 0.17, 0.18, 0, 0.47, 0.34, fur), coloredBox(0.09, 0.08, 0.14, 0, 0.43, 0.48, white),
               coloredBox(0.04, 0.04, 0.03, 0, 0.45, 0.555, dark),
               coloredBox(0.06, 0.1, 0.03, -0.06, 0.6, 0.31, dark), coloredBox(0.06, 0.1, 0.03, 0.06, 0.6, 0.31, dark),
               coloredBox(0.03, 0.03, 0.02, -0.05, 0.5, 0.43, dark), coloredBox(0.03, 0.03, 0.02, 0.05, 0.5, 0.43, dark),
               coloredBox(0.12, 0.12, 0.42, 0, 0.32, -0.45, fur, 0.35), coloredBox(0.1, 0.1, 0.1, 0, 0.21, -0.66, white, 0.35));
    legW = 0.05; legH = 0.27; legPos = [[-0.07, 0.2], [0.07, 0.2], [-0.07, -0.2], [0.07, -0.2]];
  } else if (kind === 'bear') {
    const fur = 0x4a3222, dark = 0x111111, muzzle = 0x7a5a40;
    parts.push(coloredBox(0.8, 0.75, 1.5, 0, 0.88, 0, fur), coloredBox(0.5, 0.45, 0.5, 0, 1.08, 0.9, fur),
               coloredBox(0.26, 0.2, 0.26, 0, 1.0, 1.22, muzzle), coloredBox(0.1, 0.07, 0.05, 0, 1.05, 1.36, dark),
               coloredBox(0.12, 0.12, 0.08, -0.17, 1.34, 0.85, fur), coloredBox(0.12, 0.12, 0.08, 0.17, 1.34, 0.85, fur),
               coloredBox(0.06, 0.06, 0.03, -0.12, 1.15, 1.15, dark), coloredBox(0.06, 0.06, 0.03, 0.12, 1.15, 1.15, dark));
    legW = 0.24; legH = 0.62; legPos = [[-0.27, 0.5], [0.27, 0.5], [-0.27, -0.5], [0.27, -0.5]];
  } else {
    const fur = 0x9a6a3f, belly = 0xd9c3a0, dark = 0x1a1a1a, antler = 0xd8c8a8;
    parts.push(coloredBox(0.42, 0.45, 1.05, 0, 1.05, 0, fur), coloredBox(0.36, 0.12, 0.9, 0, 0.84, 0, belly),
               coloredBox(0.17, 0.55, 0.2, 0, 1.4, 0.52, fur, -0.5), coloredBox(0.2, 0.2, 0.38, 0, 1.66, 0.72, fur),
               coloredBox(0.08, 0.06, 0.06, 0, 1.62, 0.92, dark), coloredBox(0.05, 0.14, 0.08, -0.12, 1.8, 0.62, fur),
               coloredBox(0.05, 0.14, 0.08, 0.12, 1.8, 0.62, fur), coloredBox(0.1, 0.12, 0.05, 0, 1.15, -0.54, belly));
    if (stag) for (const sx of [-1, 1]) {
      parts.push(coloredBox(0.03, 0.32, 0.03, sx * 0.08, 1.92, 0.66, antler), coloredBox(0.03, 0.03, 0.2, sx * 0.1, 2.02, 0.7, antler),
                 coloredBox(0.15, 0.03, 0.03, sx * 0.16, 1.98, 0.6, antler));
    }
    legW = 0.08; legH = 0.85; legPos = [[-0.14, 0.38], [0.14, 0.38], [-0.14, -0.38], [0.14, -0.38]];
  }
  root.add(new THREE.Mesh(mergeGeometries(parts), animalMat));
  const legGeo = coloredBox(legW, legH, legW, 0, -legH / 2, 0, { bear: 0x3d291c, deer: 0x8a5c36, fox: 0x2a1a12 }[kind]);
  const legs = legPos.map(([x, z]) => { const l = new THREE.Mesh(legGeo, animalMat); l.position.set(x, legH, z); root.add(l); return l; });
  return { root, legs };
}

const ANIMAL = {
  bear:   { hp: 3, walk: 0.9, run: 3.0, radius: 0.6, meat: 2, see: 14, side: 0.35, stride: 5 },
  deer:   { hp: 1, walk: 1.2, run: 4.5, radius: 0.4, meat: 1, see: 5, side: 0.2, stride: 4.5 },
  rabbit: { hp: 1, walk: 0.7, run: 5.0, radius: 0.15, meat: 1, see: 6, side: 0.08, stride: 9 },   // shy: runs away
  fox:    { hp: 1, walk: 1.0, run: 5.5, radius: 0.25, meat: 1, see: 9, side: 0.12, stride: 7 },   // shy, hunts rabbits
};
const animals = [];
let aseed = 99;
const arand = () => ((aseed = (aseed * 16807) % 2147483647) / 2147483647);
const houseNoGo = new THREE.Box3(new THREE.Vector3(left - 1.2, 0, back - 1.2), new THREE.Vector3(right + 1.2, 3, front + 1.2));
const inForest = (x, z) => x < CITY.x0 - 10 && x > BOUNDS.x0 + 3 && z > BOUNDS.z0 + 3 && z < BOUNDS.z1 - 3 &&
                           Math.hypot(x, z + 4) < 52 && Math.hypot(x - H.x, z - H.z) > 9 && !inMarket(x, z, 4) &&
                           riverDist(x, z) > RIVER.w + 0.6 && !nearBridgePath(x, z) && !inFarm(x, z, 4);
function randomForestSpot(awayFrom, minDist) {
  for (let i = 0; i < 200; i++) {
    const a = arand() * Math.PI * 2, r = 12 + arand() * 38, x = Math.cos(a) * r, z = Math.sin(a) * r - 4;
    if (inForest(x, z) && (!awayFrom || Math.hypot(x - awayFrom.x, z - awayFrom.z) > minDist)) return [x, z];
  }
  return [-30, -30];
}
function spawnAnimal(a, awayFrom) {
  const [x, z] = randomForestSpot(awayFrom, 25);
  Object.assign(a, { x, z, hp: ANIMAL[a.kind].hp, state: 'idle', timer: 1 + arand() * 3, heading: arand() * 6.28,
                     cooldown: 0, phase: 0, dead: 0, meatDone: false, off: false, target: null });
  a.obj.visible = true;
  a.obj.rotation.set(0, a.heading, 0);
  a.obj.position.set(x, groundAt(x, z), z);
}
for (let k = 0; k < 10; k++) {
  const kind = k < 4 ? 'bear' : 'deer';
  const { root, legs } = buildAnimal(kind, kind === 'deer' && k % 2 === 0);
  scene.add(root);
  const a = { kind, obj: root, legs, r: ANIMAL[kind].radius, x: 0, z: 0 };
  // its own positional sound (growls, snorts)
  a.bus = actx.createGain();
  const au = new THREE.PositionalAudio(listener);
  au.setNodeSource(a.bus); au.setRefDistance(4); au.position.y = 1;
  root.add(au);
  animals.push(a);
  circleColliders.push(a);                   // you can't walk through them (switched off when dead)
  spawnAnimal(a, { x: 0, z: 4 });
}
for (let k = 0; k < 16; k++) {               // 12 rabbits, 4 foxes: they don't block you
  const kind = k < 12 ? 'rabbit' : 'fox';
  const { root, legs } = buildAnimal(kind);
  scene.add(root);
  const a = { kind, obj: root, legs, r: ANIMAL[kind].radius, x: 0, z: 0, bus: actx.createGain() };
  const au = new THREE.PositionalAudio(listener);
  au.setNodeSource(a.bus); au.setRefDistance(3); au.position.y = 0.3;
  root.add(au);
  animals.push(a);
  spawnAnimal(a, { x: 0, z: 4 });
}
const animalOf = obj => animals.find(a => isInside(obj, a.obj)) || null;

const growl = a => { blip(90, 55, 0.9, 0.8, 'sawtooth', a.bus); blip(70, 45, 0.9, 0.5, 'square', a.bus); };
const snort = a => { const t = actx.currentTime, s = actx.createBufferSource(); s.buffer = noiseBuf;
  const f = actx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 700;
  const e = actx.createGain(); e.gain.setValueAtTime(0.8, t); e.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
  s.connect(f).connect(e).connect(a.bus); s.start(t); s.stop(t + 0.35); };
const YELP = { bear: [220, 120], deer: [700, 400], rabbit: [1400, 900], fox: [900, 500] };
const yelp = a => blip(YELP[a.kind][0], YELP[a.kind][1], 0.35, 0.6, 'triangle', a.bus);

function hurtAnimal(a) {
  if (a.state === 'dead') return;
  a.hp--;
  yelp(a);
  if (a.hp <= 0) {
    a.state = 'dead'; a.dead = 0; a.off = true;
    return;
  }
  if (a.kind === 'bear') { a.state = 'chase'; growl(a); }
  else { a.state = 'flee'; a.timer = 8; camera.getWorldPosition(_hv); a.fleeFrom = { x: _hv.x, z: _hv.z }; }
}

function moveAnimal(a, wantHeading, speed, dt) {
  const diff = Math.atan2(Math.sin(wantHeading - a.heading), Math.cos(wantHeading - a.heading));
  a.heading += THREE.MathUtils.clamp(diff, -3.5 * dt, 3.5 * dt);
  const step = speed * dt * Math.max(0.2, Math.cos(diff));
  let nx = a.x + Math.sin(a.heading) * step, nz = a.z + Math.cos(a.heading) * step;
  // stay in the forest, out of the cabin, and around tree trunks
  if (!inForest(nx, nz) && inForest(a.x, a.z)) { nx = a.x; nz = a.z; a.target = null; }
  if (houseNoGo.containsPoint(_hv.set(nx, 1, nz))) { nx = a.x; nz = a.z; a.target = null; }
  for (const t of trees) {
    if (t.down) continue;
    const dx = nx - t.x, dz = nz - t.z, d = Math.hypot(dx, dz), min = t.r + a.r;
    if (d < min && d > 1e-4) { nx = t.x + dx / d * min; nz = t.z + dz / d * min; }
  }
  a.phase += step * ANIMAL[a.kind].stride;
  a.x = nx; a.z = nz;
  return step;
}

function updateAnimals(dt, px, pz) {
  const playerSafe = houseNoGo.containsPoint(_hv.set(px, 1, pz)) || !inForestish(px, pz);
  for (const a of animals) {
    const spec = ANIMAL[a.kind];
    a.cooldown = Math.max(0, a.cooldown - dt);
    if (a.state === 'dead') {
      a.dead += dt;
      a.obj.rotation.z = Math.min(Math.PI / 2, a.dead * 3);          // falls on its side
      a.obj.position.y = groundAt(a.x, a.z) + Math.sin(a.obj.rotation.z) * spec.side;
      if (a.dead > 1 && !a.meatDone) {
        a.meatDone = true;
        for (let m = 0; m < spec.meat; m++) spawnMeat(a.x + (m - 0.5) * 0.5, a.z + 0.3);
      }
      if (a.dead > 12) a.obj.position.y -= (a.dead - 12) * 0.02;    // sinks away
      if (a.dead > 16) a.obj.visible = false;
      if (a.dead > 60) spawnAnimal(a, { x: px, z: pz });             // a new one, far from you
      continue;
    }
    if (a.state === 'gone') {                                        // caught by a fox
      a.dead += dt;
      if (a.dead > 40) spawnAnimal(a, { x: px, z: pz });
      continue;
    }
    if (a.kind === 'rabbit' || a.kind === 'fox') { updateShyAnimal(a, spec, dt, px, pz); continue; }
    const dx = px - a.x, dz = pz - a.z, d = Math.hypot(dx, dz), toPlayer = Math.atan2(dx, dz);
    let speed = 0;
    if (a.state === 'idle' || a.state === 'wander') {
      if (!playerSafe && !dead && d < spec.see) {
        a.state = a.kind === 'bear' ? 'chase' : 'charge';
        a.timer = 3;
        a.kind === 'bear' ? growl(a) : snort(a);
      } else if (a.state === 'idle') {
        a.timer -= dt;
        if (a.timer <= 0) {
          const ang = arand() * Math.PI * 2, r = 4 + arand() * 10;
          a.target = [a.x + Math.cos(ang) * r, a.z + Math.sin(ang) * r];
          a.state = 'wander';
        }
      } else {
        if (!a.target) { a.state = 'idle'; a.timer = 1; }
        else {
          const tx = a.target[0] - a.x, tz = a.target[1] - a.z;
          if (Math.hypot(tx, tz) < 0.5) { a.state = 'idle'; a.timer = 2 + arand() * 5; a.target = null; }
          else speed = moveAnimal(a, Math.atan2(tx, tz), spec.walk, dt);
        }
      }
    } else if (a.state === 'chase' || a.state === 'charge') {
      a.timer -= dt;
      const giveUp = playerSafe || dead || d > (a.kind === 'bear' ? 24 : 12) || (a.kind === 'deer' && a.timer <= 0);
      if (giveUp) { a.state = a.kind === 'deer' ? 'flee' : 'idle'; a.timer = 4; }
      else if (d < (a.kind === 'bear' ? 1.6 : 1.4) && a.cooldown <= 0) {
        hurtPlayer(a);
        a.cooldown = 4;                     // gives you time to run or shoot
        a.state = a.kind === 'bear' ? 'retreat' : 'flee';
        a.timer = a.kind === 'bear' ? 2.5 : 8;
        if (a.kind === 'bear') growl(a);
      } else speed = moveAnimal(a, toPlayer, spec.run, dt);
    } else if (a.state === 'retreat' || a.state === 'flee') {
      a.timer -= dt;
      speed = moveAnimal(a, toPlayer + Math.PI, a.state === 'flee' ? spec.run : 2, dt);
      if (a.timer <= 0) a.state = a.state === 'retreat' && !playerSafe ? 'chase' : 'idle';
    }
    a.obj.position.set(a.x, groundAt(a.x, a.z), a.z);
    a.obj.rotation.set(0, a.heading, 0);
    const swing = speed > 0 ? Math.sin(a.phase) * (speed / dt > 2 ? 0.7 : 0.4) : 0;
    a.legs.forEach((l, i) => (l.rotation.x = (i === 0 || i === 3) ? swing : -swing));
  }
}
// Rabbits and foxes: wander, run from you (rabbits also from foxes); foxes hunt rabbits
function wanderStep(a, spec, dt) {
  if (a.state !== 'wander') {
    a.state = 'idle';
    a.timer -= dt;
    if (a.timer <= 0) {
      const ang = arand() * Math.PI * 2, r = 3 + arand() * 8;
      a.target = [a.x + Math.cos(ang) * r, a.z + Math.sin(ang) * r]; a.state = 'wander';
    }
    return 0;
  }
  if (!a.target) { a.state = 'idle'; a.timer = 1; return 0; }
  const tx = a.target[0] - a.x, tz = a.target[1] - a.z;
  if (Math.hypot(tx, tz) < 0.4) { a.state = 'idle'; a.timer = 1.5 + arand() * 4; a.target = null; return 0; }
  return moveAnimal(a, Math.atan2(tx, tz), spec.walk, dt);
}
function updateShyAnimal(a, spec, dt, px, pz) {
  let speed = 0;
  // what scares it: you, and (for a rabbit) a fox nearby
  let threat = null, td = Infinity;
  const dp = Math.hypot(px - a.x, pz - a.z);
  if (!dead && dp < spec.see) { threat = { x: px, z: pz }; td = dp; }
  if (a.kind === 'rabbit') for (const f of animals) {
    if (f.kind !== 'fox' || f.state === 'dead' || f.state === 'gone') continue;
    const fd = Math.hypot(f.x - a.x, f.z - a.z);
    if (fd < 5 && fd < td) { threat = f; td = fd; }
  }
  if (threat) { a.state = 'flee'; a.timer = Math.max(a.timer, 2); a.fleeFrom = { x: threat.x, z: threat.z }; }
  if (a.state === 'flee') {
    a.timer -= dt;
    if (a.timer <= 0) { a.state = 'idle'; a.timer = 1 + arand() * 3; }
    else speed = moveAnimal(a, Math.atan2(a.x - a.fleeFrom.x, a.z - a.fleeFrom.z), spec.run, dt);
  } else if (a.kind === 'fox' && a.state === 'eat') {
    a.timer -= dt;
    if (a.timer <= 0) { a.state = 'idle'; a.timer = 2; }
  } else if (a.kind === 'fox' && a.cooldown <= 0 && (a.prey = huntTarget(a))) {
    a.state = 'hunt';
    const r = a.prey, rd = Math.hypot(r.x - a.x, r.z - a.z);
    if (rd < 0.45) {                                                 // caught it
      r.state = 'gone'; r.dead = 0; r.obj.visible = false; yelp(r);
      a.state = 'eat'; a.timer = 6; a.cooldown = 25; a.prey = null;
    } else speed = moveAnimal(a, Math.atan2(r.x - a.x, r.z - a.z), spec.run * 0.85, dt);
  } else {
    if (a.state === 'hunt') a.state = 'idle';
    speed = wanderStep(a, spec, dt);
  }
  const g = groundAt(a.x, a.z);
  a.obj.rotation.set(a.state === 'eat' ? 0.3 : 0, a.heading, 0);
  if (a.kind === 'rabbit') a.obj.position.set(a.x, g + (speed > 0 ? Math.abs(Math.sin(a.phase)) * (speed / dt > 2 ? 0.22 : 0.1) : 0), a.z);
  else {
    a.obj.position.set(a.x, g, a.z);
    const swing = speed > 0 ? Math.sin(a.phase) * (speed / dt > 2 ? 0.8 : 0.45) : 0;
    a.legs.forEach((l, i) => (l.rotation.x = (i === 0 || i === 3) ? swing : -swing));
  }
}
function huntTarget(fox) {
  let best = null, bd = 14;
  for (const r of animals) {
    if (r.kind !== 'rabbit' || r.state === 'dead' || r.state === 'gone') continue;
    const d = Math.hypot(r.x - fox.x, r.z - fox.z);
    if (d < bd) { bd = d; best = r; }
  }
  return best;
}
// the forest-ish area where animals notice you (not in the city)
const inForestish = (x, z) => x < CITY.x0 - 6 && !inMarket(x, z, 1);
function resetAnimals() { for (const a of animals) spawnAnimal(a, { x: 0, z: 4 }); }

export {
  animalOf, animals, hurtAnimal, resetAnimals, updateAnimals
};
