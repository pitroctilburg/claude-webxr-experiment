// Player state shared by movement, riding and input.
import * as THREE from 'three';

// ---------- Shared player state ----------
const keys = new Set();                          // keyboard keys held down
const controls = { jumpBuffer: 0, pitch: 0 };    // a jump press is remembered a moment; desktop look up/down
const player = { vy: 0, support: null };         // vertical speed and what you stand on
const UP = new THREE.Vector3(0, 1, 0);
const fwd = new THREE.Vector3(), side = new THREE.Vector3(), move = new THREE.Vector3();
const head = new THREE.Vector3(), fixed = new THREE.Vector3();   // head = camera position in the world

const JUMP_BUFFER = 0.15;   // a jump press is remembered this long, so timing on the trampoline is forgiving

export {
  controls, fixed, fwd, head, JUMP_BUFFER, keys, move, player, side, UP
};
