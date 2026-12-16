// Web Audio setup and the little synthesised sound effects.
import * as THREE from 'three';
import { camera, renderer } from './engine.js';

// ---------- Sound ----------
// Everything is synthesised with Web Audio, so there are no sound files to load.
const listener = new THREE.AudioListener();
camera.add(listener);
const actx = listener.context;
const resumeAudio = () => { if (actx.state !== 'running') actx.resume(); };
addEventListener('pointerdown', resumeAudio);
addEventListener('keydown', resumeAudio);
renderer.xr.addEventListener('sessionstart', resumeAudio);

const sfxBus = actx.createGain();
const sfxAudio = new THREE.Audio(listener);
sfxAudio.setNodeSource(sfxBus);

function blip(f0, f1, dur, vol, type = 'sine', bus = sfxBus) {
  const t = actx.currentTime, o = actx.createOscillator(), e = actx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  e.gain.setValueAtTime(vol, t); e.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(e).connect(bus); o.start(t); o.stop(t + dur + 0.02);
}

export {
  actx, blip, listener, resumeAudio, sfxBus
};
