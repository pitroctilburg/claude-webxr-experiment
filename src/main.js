// Entry point: loads all modules in order, resets the world, runs the frame loop.
import * as THREE from 'three';
import { camera, dolly, renderer, scene } from './core/engine.js';
import './core/util.js';
import './core/materials.js';
import { controls, head, player } from './core/state.js';
import { onReset } from './core/reset.js';
import './core/audio.js';
import './ui/hud.js';
import './world/layout.js';
import './world/house.js';
import './world/terrain.js';
import './world/collision.js';
import { grabbables } from './interaction/grabbables.js';
import { candleLight } from './world/interior.js';
import './world/forest.js';
import { resetBushes, updateBushes } from './world/undergrowth.js';
import './world/river.js';
import './world/city.js';
import { updatePeople } from './world/people.js';
import { grips } from './player/hands.js';
import { desktopLetGo, release, updateGrabbables, updateHighlights } from './interaction/grab.js';
import { updateVrMenu } from './ui/menu.js';
import { updateBirds } from './world/ambience.js';
import { placeCatHome, updateCat } from './animals/cat.js';
import { axe } from './items/axe.js';
import './items/items.js';
import { closeRing, detach, inventory, removeGrabbable, storeItem, updateRing } from './player/inventory.js';
import { resetTrees, updateAxe, updateTrees } from './items/chopping.js';
import { gun } from './items/gun.js';
import { resetSurvival, updateSurvival } from './player/survival.js';
import { resetAnimals, updateAnimals } from './animals/wildlife.js';
import { updatePickup } from './items/pickup.js';
import { updateShops } from './world/market.js';
import { updateFish } from './animals/fish.js';
import { stopFishing, updateFishing } from './items/fishing.js';
import { updateDucks } from './animals/ducks.js';
import { updateSkyBirds } from './animals/birds.js';
import { updateHedgehogs } from './animals/hedgehogs.js';
import './world/farm.js';
import { updateFarm } from './animals/farm-animals.js';
import './world/boat.js';
import { resetFarm } from './player/riding.js';
import { updateShots } from './items/shooting.js';
import { update } from './player/movement.js';
import './input/interact.js';
import { updateDesktopAim } from './input/desktop.js';
import './input/vr.js';

// ---------- Reset: everything back where it started ----------
function resetScene() {
  grips.forEach(release);
  desktopLetGo('drop');
  closeRing(false);
  inventory.fill(null);
  for (const g of grabbables.filter(g => g.stack)) removeGrabbable(g);  // loose wood/food disappears
  for (const g of grabbables) {
    detach(g);
    g.stored = false;
    g.dropped = false;
    if (g === axe || g === gun) continue;
    if (g.obj.parent !== scene) scene.attach(g.obj);
    g.obj.position.copy(g.home.position);
    g.obj.quaternion.copy(g.home.quaternion);
    g.vel.set(0, 0, 0); g.resting = true;
  }
  storeItem(axe, 0);
  storeItem(gun, 1);
  resetTrees();
  resetSurvival();
  resetAnimals();
  resetBushes();
  stopFishing();
  resetFarm();
  dolly.position.set(0, 0, 4);
  dolly.rotation.set(0, 0, 0);
  player.vy = 0; player.support = null;
  placeCatHome();
  if (!renderer.xr.isPresenting) { controls.pitch = 0; camera.rotation.set(0, 0, 0); }
}
onReset(resetScene);

const clock = new THREE.Clock();

renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  update(dt);
  updateGrabbables(dt);
  updateDesktopAim();
  updateHighlights();
  updateVrMenu();
  updateCat(dt);
  updateBirds(dt);
  updateRing(dt);
  updateAxe(dt);
  updateTrees(dt);
  camera.getWorldPosition(head);
  updatePeople(dt, head.x, head.z);
  updateAnimals(dt, head.x, head.z);
  updateSurvival(dt);
  updateShots(dt);
  updatePickup(head);
  updateBushes(dt);
  updateFishing(dt);
  updateFish(dt, head.x, head.z, dolly.position.y);
  updateDucks(dt, head);
  updateSkyBirds(dt, head);
  updateHedgehogs(dt, head);
  updateFarm(dt, head);
  updateShops();
  candleLight.intensity = 1.1 + Math.sin(performance.now() * 0.013) * 0.1 + Math.random() * 0.15;
  renderer.render(scene, camera);
});

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
  
