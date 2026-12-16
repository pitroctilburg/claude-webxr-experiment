// Birdsong around the cabin.
import * as THREE from 'three';
import { camera, scene } from '../core/engine.js';
import { actx, listener } from '../core/audio.js';
import { back, front, H, left, right } from './house.js';
import { groundAt } from './terrain.js';
import { trees } from './forest.js';
import { _p } from '../interaction/grab.js';

// Birds: a few positional sources up in the trees, each singing its own little pattern
const birds = [];
const birdTrees = trees
  .filter(c => { const d = Math.hypot(c.x - H.x, c.z - H.z); return d > 8 && d < 16; })
  .sort((a, b) => Math.atan2(a.z - H.z, a.x - H.x) - Math.atan2(b.z - H.z, b.x - H.x));
const BIRD_COUNT = 5;
for (let i = 0; i < BIRD_COUNT && birdTrees.length; i++) {
  const tree = birdTrees[Math.floor(i * birdTrees.length / BIRD_COUNT)];
  const anchor = new THREE.Object3D();
  anchor.position.set(tree.x, groundAt(tree.x, tree.z) + 4 + Math.random() * 1.5, tree.z);
  scene.add(anchor);
  const out = actx.createGain();
  const audio = new THREE.PositionalAudio(listener);
  audio.setNodeSource(out);
  audio.setRefDistance(4);
  audio.setRolloffFactor(1);
  const lowpass = actx.createBiquadFilter();
  lowpass.type = 'lowpass'; lowpass.frequency.value = 20000;
  audio.setFilter(lowpass);
  anchor.add(audio);
  birds.push({ out, lowpass, audio, kind: i % 3, pitch: 0.85 + Math.random() * 0.35, next: 1 + Math.random() * 4 });
}

function chirp(bird) {
  const t0 = actx.currentTime + 0.02, p = bird.pitch;
  const note = (start, dur, f0, f1, vol = 0.18) => {
    const osc = actx.createOscillator(), env = actx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f0 * p, start);
    osc.frequency.exponentialRampToValueAtTime(f1 * p, start + dur);
    env.gain.setValueAtTime(0, start);
    env.gain.linearRampToValueAtTime(vol, start + 0.01);
    env.gain.exponentialRampToValueAtTime(0.001, start + dur);
    osc.connect(env).connect(bird.out);
    osc.start(start); osc.stop(start + dur + 0.02);
  };
  if (bird.kind === 0) {                      // quick descending chips
    const n = 3 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++) note(t0 + i * 0.11, 0.07, 4200, 2600);
  } else if (bird.kind === 1) {               // two-note whistle, "tjie-wiet"
    note(t0, 0.16, 2300, 2500, 0.14);
    note(t0 + 0.22, 0.22, 2600, 3400, 0.14);
  } else {                                    // fast trill
    const n = 8 + Math.floor(Math.random() * 6);
    for (let i = 0; i < n; i++) note(t0 + i * 0.045, 0.035, 3600 + (i % 2) * 300, 3300, 0.12);
  }
}

// Indoors the birds sound duller and softer
let wasInside = null;
function updateBirds(dt) {
  if (actx.state !== 'running') return;
  for (const b of birds) {
    b.next -= dt;
    if (b.next <= 0) { chirp(b); b.next = 2 + Math.random() * 7; }
  }
  camera.getWorldPosition(_p);
  const inside = _p.x > left && _p.x < right && _p.z > back && _p.z < front;
  if (inside !== wasInside) {
    wasInside = inside;
    for (const b of birds) {
      b.lowpass.frequency.setTargetAtTime(inside ? 900 : 20000, actx.currentTime, 0.25);
      b.audio.gain.gain.setTargetAtTime(inside ? 0.45 : 1, actx.currentTime, 0.25);
    }
  }
}

export {
  updateBirds
};
