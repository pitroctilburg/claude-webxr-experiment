// Riding the horse and rowing the boat.
import * as THREE from 'three';
import { camera, dolly } from '../core/engine.js';
import { controls, head, move, player, side } from '../core/state.js';
import { blip } from '../core/audio.js';
import { toast } from '../ui/hud.js';
import { BRIDGE_Z, groundAt, RIVER, riverX, WATER_Y } from '../world/terrain.js';
import { desktopLetGo } from '../interaction/grab.js';
import { splash } from '../items/fishing.js';
import { farmAnimals, horse, neigh, placeFarmAnimal } from '../animals/farm-animals.js';
import { boatObj, boatState, oars, parkBoat } from '../world/boat.js';

// ---------- Riding the horse / sitting in the boat ----------
let mount = null;                            // { kind: 'horse' | 'boat', ref, heading, row }
const SEAT_DROP = 0.6, SADDLE_UP = 0.8;
function moveHeadTo(x, z) { camera.getWorldPosition(head); dolly.position.x += x - head.x; dolly.position.z += z - head.z; }
function mountHorse() {
  if (camera.userData.held) desktopLetGo('drop');
  mount = { kind: 'horse', ref: horse, heading: horse.heading, row: 0 };
  horse.off = true;
  moveHeadTo(horse.x, horse.z);
  dolly.position.y = groundAt(horse.x, horse.z) + SADDLE_UP;
  player.vy = 0; player.support = null; controls.jumpBuffer = 0;
  neigh(); toast('Spatie / A: afstappen');
}
function board() {
  if (camera.userData.held) desktopLetGo('drop');
  mount = { kind: 'boat', ref: boatState, heading: boatState.heading, row: 0 };
  moveHeadTo(boatState.x, boatState.z);
  dolly.position.y = WATER_Y + 0.1 - SEAT_DROP;
  player.vy = 0; player.support = null; controls.jumpBuffer = 0;
  splash(0.4); toast('Spatie / A: uitstappen');
}
function dismount() {
  const m = mount; if (!m) return;
  mount = null;
  camera.getWorldPosition(head);
  if (m.kind === 'horse') {
    horse.off = false; horse.heading = m.heading; horse.wait = 3; horse.target = null;
    const sx = Math.cos(m.heading), sz = -Math.sin(m.heading);          // step off to the left side
    moveHeadTo(head.x + sx * 1.1, head.z + sz * 1.1);
  } else {
    const side = Math.sign(head.x - riverX(head.z)) || 1;
    moveHeadTo(riverX(head.z) + side * (RIVER.w + 1.1), head.z);
  }
  camera.getWorldPosition(head);
  dolly.position.y = groundAt(head.x, head.z);
  player.vy = 0;
}
function updateRide(dt, move) {
  camera.getWorldPosition(head);
  if (controls.jumpBuffer > 0) { controls.jumpBuffer = 0; dismount(); return; }
  const m = mount, moving = move.lengthSq() > 0.01;
  if (m.kind === 'horse' && m.ref.dead != null) { dismount(); return; }   // the horse was shot
  if (moving) {
    const want = Math.atan2(move.x, move.z), diff = Math.atan2(Math.sin(want - m.heading), Math.cos(want - m.heading));
    m.heading += THREE.MathUtils.clamp(diff, -2.5 * dt, 2.5 * dt);
  }
  const t = performance.now() / 1000;
  if (m.kind === 'boat') {
    let z = THREE.MathUtils.clamp(head.z, -52, 52);
    if (Math.abs(z - BRIDGE_Z) < 1.6) z = boatState.z;                   // the bridge is too low to pass under
    const lim = RIVER.w - 0.75, off = THREE.MathUtils.clamp(head.x - riverX(z), -lim, lim), x = riverX(z) + off;
    moveHeadTo(x, z);
    const dist = Math.hypot(x - boatState.x, z - boatState.z);
    boatState.x = x; boatState.z = z; boatState.heading = m.heading;
    dolly.position.y = WATER_Y + 0.1 - SEAT_DROP;
    boatObj.position.set(x, WATER_Y - 0.02 + Math.sin(t * 1.7) * 0.012, z);
    boatObj.rotation.set(Math.sin(t * 1.3) * 0.015, m.heading, Math.sin(t * 1.1) * 0.02);
    if (dist > 0.001) {
      m.row += dt * 4;
      if (Math.sin(m.row) > 0.97 && !m.splashed) { m.splashed = true; splash(0.15); } else if (Math.sin(m.row) < 0) m.splashed = false;
    }
    for (const o of oars) { o.pivot.rotation.y = o.sx * Math.sin(m.row) * 0.5; o.pivot.rotation.z = -o.sx * (0.3 + Math.cos(m.row) * 0.12); }
  } else {
    const h = m.ref, g = groundAt(head.x, head.z);
    const dist = Math.hypot(head.x - h.x, head.z - h.z);
    h.x = head.x; h.z = head.z; h.heading = m.heading; h.phase += dist * 2.2;
    dolly.position.y = g + SADDLE_UP;
    h.obj.position.set(h.x, g, h.z);
    h.obj.rotation.set(0, m.heading, 0);
    const fast = dist / dt > 5, swing = dist > 0.001 ? Math.sin(h.phase) * (fast ? 0.7 : 0.4) : 0;
    h.legs.forEach((l, i) => (l.rotation.x = (i === 0 || i === 3) ? swing : -swing));
    if (fast && Math.sin(h.phase * 0.5) > 0.98) blip(120, 60, 0.05, 0.25, 'square');   // hooves
  }
}
function resetFarm() {
  if (mount) dismount();
  farmAnimals.forEach(f => { f.meatDone = false; f.obj.rotation.z = 0; placeFarmAnimal(f); });
  parkBoat();
}

export {
  board, mount, mountHorse, resetFarm, updateRide
};
