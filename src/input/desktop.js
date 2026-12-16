// Keyboard and mouse: looking, aiming, clicking.
import * as THREE from 'three';
import { camera, dolly, EYE_HEIGHT, renderer } from '../core/engine.js';
import { controls, JUMP_BUFFER, keys } from '../core/state.js';
import { blip } from '../core/audio.js';
import { actionLabel, crosshair, hint, toast } from '../ui/hud.js';
import { grabbables } from '../interaction/grabbables.js';
import { trees, trunks } from '../world/forest.js';
import { BUSH_KINDS, pickBerry } from '../world/undergrowth.js';
import { riverWater } from '../world/river.js';
import {
  _n, _p, aim, AIM_TOLERANCE, CENTER, desktop, desktopLetGo, desktopPickUp, grabbableOf, grabCenter,
  holdPose, isInside, raycaster, REACH, restPose
} from '../interaction/grab.js';
import { closeMenu, menuOpen, toggleMenu } from '../ui/menu.js';
import { cat } from '../animals/cat.js';
import { axe } from '../items/axe.js';
import { ITEMS } from '../items/items.js';
import { addToInventory, closeRing, hotbar, inventory, isStack, MAX_STACK } from '../player/inventory.js';
import { CHOP_REACH, desktopChop } from '../items/chopping.js';
import { gun } from '../items/gun.js';
import { eat } from '../player/survival.js';
import { shopHover, useOffer } from '../world/market.js';
import { fishAction, fishing, rod } from '../items/fishing.js';
import { farmAnimals, scissors, shear } from '../animals/farm-animals.js';
import { mount } from '../player/riding.js';
import { shoot } from '../items/shooting.js';
import { interactTarget } from './interact.js';

// ---------- Desktop controls: pointer lock + WASD ----------

addEventListener('keydown', e => {
  keys.add(e.code);
  if (e.repeat) return;
  if (e.code === 'Space') { controls.jumpBuffer = JUMP_BUFFER; e.preventDefault(); }
  if (e.code === 'KeyM') toggleMenu();
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => keys.clear());

renderer.domElement.addEventListener('click', () => {
  if (!renderer.xr.isPresenting) renderer.domElement.requestPointerLock()?.catch?.(() => {});
});
document.addEventListener('pointerlockchange', () => {
  const locked = document.pointerLockElement === renderer.domElement;
  hint.style.display = (locked || menuOpen) ? 'none' : '';
  crosshair.style.display = locked ? 'block' : 'none';
});
document.addEventListener('mousemove', e => {
  if (document.pointerLockElement !== renderer.domElement) return;
  dolly.rotation.y -= e.movementX * 0.0022;
  controls.pitch = THREE.MathUtils.clamp(controls.pitch - e.movementY * 0.0022, -1.4, 1.4);
  camera.rotation.x = controls.pitch;
});

const PET_REACH = 1.8;
function aimNearCat(hit) {                  // forgiving: aim ray passes close to the cat's back
  _p.copy(cat.obj.position).add(_n.set(0, 0.2, 0));
  const along = _p.distanceTo(raycaster.ray.origin);
  if (along > PET_REACH || (hit && along > hit.distance + 0.3)) return false;
  return raycaster.ray.distanceToPoint(_p) < 0.2;
}

// Runs every frame on desktop: what are we looking at, and where would the held thing go?
function updateDesktopAim() {
  desktop.hover = null; desktop.placeAt = null; desktop.catHover = false; desktop.chopTarget = null; desktop.bush = null;
  desktop.farm = null; desktop.shearTarget = null;
  let text = '';
  if (renderer.xr.isPresenting || document.pointerLockElement !== renderer.domElement) {
    actionLabel.textContent = '';
    if (desktop.ghost) desktop.ghost.visible = false;
    return;
  }
  const hit = aim();
  const held = camera.userData.held;
  if (!held) {
    let g = hit && hit.distance <= REACH && grabbableOf(hit.object);
    if (!g) {
      // forgiving aim: accept an object whose centre is close to the aim ray (and not behind a wall)
      let best = AIM_TOLERANCE;
      for (const cand of grabbables) {
        if (cand.held || cand.stored) continue;
        grabCenter(cand, _p);
        const along = _p.distanceTo(raycaster.ray.origin);
        if (along > REACH || (hit && along > hit.distance + 0.3)) continue;
        const d = raycaster.ray.distanceToPoint(_p);
        if (d < best) { best = d; g = cand; }
      }
    }
    const bushHit = hit && hit.distance <= REACH && hit.object.userData.berryKind ? hit.object.userData.bushes[hit.instanceId] : null;
    const farmHit = !g && hit && hit.distance <= 3.2 ? interactTarget(hit.object) : null;
    if (g) { desktop.hover = g; text = 'Klik: oppakken'; }
    else if (farmHit) { desktop.farm = farmHit; text = farmHit.label(); }
    else if (bushHit) {
      desktop.bush = bushHit;
      text = bushHit.berries.some(b => b.ripe) ? `Klik: ${ITEMS[BUSH_KINDS[bushHit.kind].item].name.toLowerCase()} plukken` : 'Nog geen rijpe bessen';
    }
    else if (!(cat.deadT > 0) && (hit && hit.distance <= PET_REACH && isInside(hit.object, cat.obj) || aimNearCat(hit))) {
      desktop.catHover = true;
      text = desktop.petting ? 'Prrrr…' : 'Muisknop vasthouden: aaien';
    }
  } else if (held === gun) {
    desktop.ghost.visible = false;
    text = 'Klik: schieten · R: opbergen · Rechtsklik: gooien';
  } else if (held === scissors) {
    desktop.ghost.visible = false;
    desktop.shearTarget = hit && hit.distance <= 3 ? farmAnimals.find(f => f.kind === 'sheep' && !f.dead && isInside(hit.object, f.obj)) : null;
    text = (desktop.shearTarget ? 'Klik: schaap knippen' : 'Mik op een schaap') + ' · R: opbergen';
  } else if (held === rod) {
    desktop.ghost.visible = false;
    text = (fishing.state === 'none' ? 'Klik: hengel uitwerpen (mik op het water)'
          : fishing.state === 'bite' ? 'Klik: NU ophalen!' : 'Klik: lijn binnenhalen') + ' · R: opbergen';
  } else if (held.food) {
    desktop.ghost.visible = false;
    text = 'Klik: eten · R: opbergen · Rechtsklik: gooien';
  } else if (held === axe) {
    // the axe is a tool: click swings it; a trunk within reach gets chopped
    desktop.chopTarget = (hit && hit.object === trunks && hit.distance <= CHOP_REACH) ? trees[hit.instanceId] : null;
    desktop.ghost.visible = false;
    text = (desktop.chopTarget ? 'Klik: hakken' : 'Klik: zwaaien') + ' · R: opbergen · Rechtsklik: gooien';
  } else {
    // can be put down on any upward-facing surface within reach
    if (hit && hit.face && hit.object !== riverWater) {
      _n.copy(hit.face.normal).transformDirection(hit.object.matrixWorld);
      if (_n.y > 0.7) desktop.placeAt = hit.point.clone();
    }
    desktop.ghost.visible = !!desktop.placeAt;
    if (desktop.placeAt) {
      desktop.ghost.position.copy(desktop.placeAt);
      desktop.ghost.position.y += held.restLift;
      restPose(held, desktop.ghost, dolly.rotation.y);
    }
    text = (desktop.placeAt ? 'Klik: neerzetten' : 'Klik: laten vallen') + ' · Rechtsklik: gooien';
  }
  if (mount && !text) text = mount.kind === 'boat' ? 'WASD: varen · Spatie: uitstappen' : 'WASD: rijden · Shift: galopperen · Spatie: afstappen';
  actionLabel.textContent = text;
}

renderer.domElement.addEventListener('mousedown', e => {
  if (renderer.xr.isPresenting || document.pointerLockElement !== renderer.domElement) return;
  const held = camera.userData.held;
  if (e.button === 0) {
    if (shopHover.desktop) { useOffer(shopHover.desktop); return; }
    if (held === axe) desktopChop();
    else if (held === gun) { raycaster.setFromCamera(CENTER, camera); shoot(raycaster.ray.origin, raycaster.ray.direction, null); }
    else if (held === rod) fishAction(camera);
    else if (held === scissors) { if (desktop.shearTarget) shear(desktop.shearTarget); }
    else if (held && held.food) eat(held);
    else if (held) desktopLetGo(desktop.placeAt ? 'place' : 'drop');
    else if (desktop.hover) desktopPickUp(desktop.hover);
    else if (desktop.bush) {
      const item = BUSH_KINDS[desktop.bush.kind].item;
      if (!inventory.includes(null) && !inventory.some(e => isStack(e) && e.type === item && e.count < MAX_STACK)) toast('Je inventory zit vol');
      else if (pickBerry(desktop.bush, raycaster.ray.origin)) { addToInventory(item, 1); toast('+1 ' + ITEMS[item].name); blip(500, 800, 0.06, 0.25, 'sine'); }
    }
    else if (desktop.farm) desktop.farm.run(camera);
    else if (desktop.catHover) desktop.petting = true;
  } else if (e.button === 2 && held) {
    desktopLetGo('throw');
  }
});
addEventListener('mouseup', e => { if (e.button === 0) desktop.petting = false; });
renderer.domElement.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('wheel', e => {
  const g = camera.userData.held;
  if (!g || document.pointerLockElement !== renderer.domElement) return;
  desktop.holdDist = THREE.MathUtils.clamp(desktop.holdDist + Math.sign(e.deltaY) * 0.1, 0.4, 1.4);
  holdPose(g);
}, { passive: true });

renderer.xr.addEventListener('sessionstart', () => {
  hint.style.display = 'none';
  desktopLetGo('drop');               // don't carry a desktop-held object into VR
  hotbar.hidden = true;
  actionLabel.textContent = '';
});
renderer.xr.addEventListener('sessionend', () => {
  if (menuOpen) closeMenu();
  closeRing(false);
  hotbar.hidden = false;
  camera.position.set(0, EYE_HEIGHT, 0);
  camera.rotation.set(controls.pitch, 0, 0);
  hint.style.display = '';
});

export {
  updateDesktopAim
};
