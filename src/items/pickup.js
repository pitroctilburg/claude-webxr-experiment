// Walk over things to pick them up.
import { dolly } from '../core/engine.js';
import { head } from '../core/state.js';
import { blip } from '../core/audio.js';
import { toast } from '../ui/hud.js';
import { grabbables } from '../interaction/grabbables.js';
import { buzz, grips } from '../player/hands.js';
import { stash } from '../player/inventory.js';
import { dead } from '../player/survival.js';

// ---------- Walk over things to pick them up ----------

let fullWarned = 0;
function updatePickup(head) {
  if (dead) return;
  const feet = dolly.position.y;
  fullWarned = Math.max(0, fullWarned - 1 / 60);
  for (let i = grabbables.length - 1; i >= 0; i--) {
    const g = grabbables[i];
    if (g.held || g.stored || !g.resting || !(g.stack || g.dropped)) continue;
    const p = g.obj.position, d = Math.hypot(p.x - head.x, p.z - head.z);
    if (!g.armed) { if (d > 1.3) g.armed = true; continue; }
    if (d > 0.65 || p.y - feet > 0.5 || p.y - feet < -0.4) continue;
    const name = g.name;
    if (stash(g)) {
      blip(700, 1100, 0.09, 0.35, 'sine');
      for (const grip of grips) buzz(grip, 0.2, 30);
      toast('+1 ' + name);
    } else if (!fullWarned) {
      fullWarned = 2;
      toast('Je inventory zit vol');
      blip(200, 150, 0.15, 0.3, 'square');
    }
  }
}

export {
  updatePickup
};
