// VR buttons: grip and trigger.
import { blip } from '../core/audio.js';
import { BUSH_KINDS, bushes, pickBerry } from '../world/undergrowth.js';
import { buzz, controllers, grips } from '../player/hands.js';
import { _p, grab, release } from '../interaction/grab.js';
import { menuOpen } from '../ui/menu.js';
import { makeItem } from '../items/items.js';
import { giveTo } from '../player/inventory.js';
import { gun } from '../items/gun.js';
import { useOffer } from '../world/market.js';
import { fishAction, rod } from '../items/fishing.js';
import { scissors, tryShear } from '../animals/farm-animals.js';
import { shootFromGun } from '../items/shooting.js';
import { handInteract } from './interact.js';

function pickWithHand(grip) {
  grip.getWorldPosition(_p);
  let best = null, bd = 0.3;                 // a ripe berry within 30 cm of your hand
  for (const b of bushes) {
    if (Math.abs(b.x - _p.x) > 1.5 || Math.abs(b.z - _p.z) > 1.5) continue;
    for (const berry of b.berries) {
      const d = berry.ripe ? berry.pos.distanceTo(_p) : Infinity;
      if (d < bd) { bd = d; best = b; }
    }
  }
  if (!best || !pickBerry(best, _p)) { handInteract(grip); return; }
  giveTo(makeItem(BUSH_KINDS[best.kind].item, 0, 0), grip);
  buzz(grip, 0.3, 30);
  blip(500, 800, 0.06, 0.25, 'sine');
}

// ---------- VR hands: grip grabs / picks / uses, trigger uses the held tool ----------
for (const grip of grips) {
  grip.addEventListener('squeezestart', () => { grab(grip); if (!grip.userData.held) pickWithHand(grip); });
  grip.addEventListener('squeezeend', () => release(grip));
}
controllers.forEach((ctrl, i) => {
  ctrl.addEventListener('selectstart', () => {
    if (menuOpen) return;
    if (ctrl.userData.shop) { useOffer(ctrl.userData.shop); buzz(grips[i], 0.4, 40); return; }
    if (grips[i].userData.held === rod) { fishAction(grips[i]); return; }
    if (grips[i].userData.held === scissors) { tryShear(grips[i]); return; }
    if (grips[i].userData.held === gun) shootFromGun(grips[i]);
  });
});
