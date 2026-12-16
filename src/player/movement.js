// Walking, turning, jumping, standing on furniture, the bouncy bed.
import * as THREE from 'three';
import { camera, dolly, renderer } from '../core/engine.js';
import { controls, fixed, fwd, head, JUMP_BUFFER, keys, move, player, side, UP } from '../core/state.js';
import { toast } from '../ui/hud.js';
import { STEP_UP } from '../world/layout.js';
import { back, front, H, left, right } from '../world/house.js';
import { groundAt, rise, RIVER, riverDist } from '../world/terrain.js';
import { resolve } from '../world/collision.js';
import { mattress, mattressBox, pillow } from '../world/interior.js';
import { inBramble } from '../world/undergrowth.js';
import { buzz, grips } from './hands.js';
import { insideXZ, surfaceBelow } from '../interaction/grab.js';
import { menuOpen, toggleMenu } from '../ui/menu.js';
import { closeRing, inv, openRing, storeFromHands } from './inventory.js';
import { dead } from './survival.js';
import { mount, updateRide } from './riding.js';

// ---------- Movement loop ----------

let snapReady = true;
const DEADZONE = 0.15;

function headForward() {
  camera.getWorldDirection(fwd);
  fwd.y = 0;
  if (fwd.lengthSq() < 1e-6) fwd.set(0, 0, -1);
  fwd.normalize();
  side.crossVectors(fwd, UP).normalize(); // points to the right
}

let thornTimer = 0;
function update(dt) {
  move.set(0, 0, 0);
  headForward();
  let speed = 2.0;

  if (renderer.xr.isPresenting) {
    const session = renderer.xr.getSession();
    for (const src of session.inputSources) {
      const gp = src.gamepad;
      if (!gp || gp.axes.length < 4) continue;
      // A = jump, B = put away, hold X = inventory ring, Y = menu
      const isRight = src.handedness === 'right';
      const lowerNow = pressedNow(src, gp, 4), upperNow = pressedNow(src, gp, 5);   // A/X and B/Y
      if (isRight) {
        if (lowerNow) controls.jumpBuffer = JUMP_BUFFER;
        if (upperNow && !menuOpen) storeFromHands();
        inv.stick = [gp.axes[2], gp.axes[3]];
      } else {
        if (upperNow) { closeRing(false); toggleMenu(); }
        const xHeld = !!gp.buttons[4]?.pressed;
        if (!menuOpen && xHeld && !inv.ringOpen) openRing();
        if (!xHeld && inv.ringOpen) closeRing(true);
      }
      if (menuOpen || dead) continue;
      const ax = gp.axes[2], ay = gp.axes[3];
      if (src.handedness === 'left') {
        if (Math.abs(ax) > DEADZONE) move.addScaledVector(side, ax);
        if (Math.abs(ay) > DEADZONE) move.addScaledVector(fwd, -ay);
        if (gp.buttons[0]?.pressed) speed = 3.5; // trigger = run
      } else if (src.handedness === 'right') {
        // snap turn 30° around the head position
        if (!inv.ringOpen && Math.abs(ax) > 0.7 && snapReady) {
          const a = -Math.sign(ax) * Math.PI / 6;
          camera.getWorldPosition(head);
          dolly.position.sub(head).applyAxisAngle(UP, a).add(head);
          dolly.rotation.y += a;
          snapReady = false;
        } else if (Math.abs(ax) < 0.3) snapReady = true;
      }
    }
  } else if (!menuOpen && !dead) {
    if (keys.has('KeyW') || keys.has('ArrowUp')) move.add(fwd);
    if (keys.has('KeyS') || keys.has('ArrowDown')) move.sub(fwd);
    if (keys.has('KeyD') || keys.has('ArrowRight')) move.add(side);
    if (keys.has('KeyA') || keys.has('ArrowLeft')) move.sub(side);
    if (keys.has('KeyQ')) dolly.rotation.y += 1.8 * dt;
    if (keys.has('KeyE')) dolly.rotation.y -= 1.8 * dt;
    if (keys.has('ShiftLeft') || keys.has('ShiftRight')) speed = 4.0;
  }

  if (move.lengthSq() > 1) move.normalize();
  const thorns = inBramble(head.x, head.z);
  if (thorns) {
    speed *= 0.4;
    thornTimer -= dt;
    if (thornTimer <= 0 && move.lengthSq() > 0.01) {
      thornTimer = 1.5;
      for (const grip of grips) buzz(grip, 0.25, 40);
      toast('Au, doornen!');
    }
  }
  if (dolly.position.y < -0.05 && riverDist(head.x, head.z) < RIVER.w && !mount) speed *= 0.5;   // wading through the river
  if (mount) speed = mount.kind === 'horse' ? (speed > 2 ? 8 : 4) : (speed > 2 ? 3 : 2);
  dolly.position.addScaledVector(move, speed * dt);

  // Collide using the head position (also handles physically walking in room-scale VR)
  camera.getWorldPosition(head);
  fixed.copy(head);
  resolve(fixed, dolly.position.y);
  dolly.position.x += fixed.x - head.x;
  dolly.position.z += fixed.z - head.z;

  if (mount) { updateRide(dt, move); return; }   // on the horse / in the boat: no jumping, A/Space gets off
  updateJump(dt, fixed.x, fixed.z);
}

// ---------- Jumping, standing on furniture, bouncy mattress ----------
const GRAVITY_P = 9.81;
const JUMP_V = 3.6;          // ≈ 0.66 m: floor → bed/stool yes, floor → table no, stool → table yes
const MAX_VY = 6.5;          // cap for pumping up on the trampoline
const BED_K = 380, BED_C = 2.2; // mattress spring stiffness and damping
const pressed = new Map();
function pressedNow(src, gp, i) {          // true only on the frame a button goes down
  const key = src.handedness + i, now = !!gp.buttons[i]?.pressed, was = pressed.get(key);
  pressed.set(key, now);
  return now && !was;
}
// Underside of the roof above (x, z), or Infinity outside the house
function ceilingAt(x, z) {
  if (x < left || x > right || z < back || z > front) return Infinity;
  return H.h + rise * (1 - Math.abs(z - H.z) / (H.d / 2));
}

function updateJump(dt, x, z) {
  let feet = dolly.position.y;
  controls.jumpBuffer = Math.max(0, controls.jumpBuffer - dt);
  const wantJump = controls.jumpBuffer > 0 && !menuOpen;

  // stay on the mattress while it is pressed in, even if your feet are below its top
  let sup = (player.support === mattressBox && insideXZ(mattressBox, x, z))
    ? mattressBox : surfaceBelow(x, z, feet + STEP_UP);
  const groundY = sup ? sup.max.y : groundAt(x, z);
  player.support = sup;

  if (sup === mattressBox) {
    // Trampoline: below the mattress top a spring pushes you back up
    const touching = feet <= groundY + 0.02;
    if (feet < groundY) player.vy += (BED_K * (groundY - feet) - BED_C * player.vy) * dt;
    if (wantJump && touching) {
      // like a trampoline: the speed you came down with helps you go up higher
      player.vy = Math.min(Math.max(JUMP_V, Math.abs(player.vy) * 0.85 + JUMP_V * 0.6), MAX_VY);
      controls.jumpBuffer = 0;
    }
    player.vy -= GRAVITY_P * dt;
    feet += player.vy * dt;
    // settle when it has almost stopped bouncing
    const rest = groundY - GRAVITY_P / BED_K;
    if (Math.abs(player.vy) < 0.15 && Math.abs(feet - rest) < 0.01) { player.vy = 0; feet = rest; }
  } else {
    // walking downhill: stay on the ground instead of "falling" a little every frame
    if (!sup && !wantJump && player.vy <= 0 && feet > groundY && feet - groundY < 0.3) feet = groundY;
    const grounded = feet <= groundY + 0.001 && player.vy <= 0;
    if (grounded) {
      player.vy = 0;
      if (wantJump) { player.vy = JUMP_V; controls.jumpBuffer = 0; }
    }
    player.vy -= GRAVITY_P * dt;
    feet += player.vy * dt;
    if (feet <= groundY) { feet = groundY; player.vy = 0; }
  }

  // don't put your head through the roof
  const headY = camera.getWorldPosition(head).y - dolly.position.y + feet;
  const ceil = ceilingAt(x, z) - 0.15;
  if (headY > ceil) { feet -= headY - ceil; player.vy = Math.min(player.vy, 0); }

  dolly.position.y = feet;

  // squash the mattress (and pillow) under you
  const top = mattressBox.max.y, base = mattressBox.min.y, thick = top - base;
  const press = (sup === mattressBox) ? THREE.MathUtils.clamp(top - feet, 0, thick * 0.8) : 0;
  mattress.scale.y = (thick - press) / thick;
  mattress.position.y = base + (thick - press) / 2;
  pillow.position.y = top - press + 0.045;
}

export {
  update
};
