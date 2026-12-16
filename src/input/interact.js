// What an empty hand or a click does with farm animals and the boat.
import * as THREE from 'three';
import { _hv } from '../core/util.js';
import { toast } from '../ui/hud.js';
import { groundAt, WATER_Y } from '../world/terrain.js';
import { _p, isInside } from '../interaction/grab.js';
import { farmAnimals, milk, SADDLE, UDDER } from '../animals/farm-animals.js';
import { boatObj, boatState } from '../world/boat.js';
import { board, mount, mountHorse } from '../player/riding.js';

// what an empty hand (VR grip) or a click (desktop) does with farm animals and the boat
function interactTarget(o) {
  for (const f of farmAnimals) {
    if (f.dead || !isInside(o, f.obj)) continue;
    if (f.kind === 'cow') return { label: () => 'Klik: melken', run: h => milk(f, h) };
    if (f.kind === 'sheep') return { label: () => 'Pak de schaar (bij de schuur) om te knippen', run: () => toast('Je hebt de schaar nodig: die ligt op de hooibaal bij de schuur') };
    if (f.kind === 'horse' && !mount) return { label: () => 'Klik: op het paard stappen', run: () => mountHorse() };
  }
  if (!mount && isInside(o, boatObj)) return { label: () => 'Klik: in de boot stappen', run: () => board() };
  return null;
}
const _hp = new THREE.Vector3();
function handInteract(grip) {
  grip.getWorldPosition(_hp);
  for (const f of farmAnimals) {
    if (f.dead) continue;
    if (f.kind === 'cow' && f.obj.localToWorld(_p.copy(UDDER)).distanceTo(_hp) < 0.35) { milk(f, grip); return; }
    if (f.kind === 'sheep' && _hp.distanceTo(_hv.set(f.x, groundAt(f.x, f.z) + 0.65, f.z)) < 0.55) { toast('Pak de schaar om te knippen'); return; }
    if (f.kind === 'horse' && !mount && f.obj.localToWorld(_p.copy(SADDLE)).distanceTo(_hp) < 0.7) { mountHorse(); return; }
  }
  if (!mount && Math.hypot(_hp.x - boatState.x, _hp.z - boatState.z) < 1.4 && _hp.y < WATER_Y + 1.4) board();
}

export {
  handInteract, interactTarget
};
