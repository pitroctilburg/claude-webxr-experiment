// The cat: walks around the cabin, purrs when you pet it.
import * as THREE from 'three';
import { renderer, scene } from '../core/engine.js';
import { head } from '../core/state.js';
import { actx, blip, listener } from '../core/audio.js';
import { front } from '../world/house.js';
import { grips } from '../player/hands.js';
import { _p, _q, desktop, isInside, supportHeight } from '../interaction/grab.js';

// ---------- The cat ----------
function buildCat() {
  const fur = new THREE.MeshLambertMaterial({ color: 0xd98a3d });
  const light = new THREE.MeshLambertMaterial({ color: 0xf3d9b8 });
  const dark = new THREE.MeshBasicMaterial({ color: 0x1d3a1d });
  const pink = new THREE.MeshBasicMaterial({ color: 0xe89a9a });
  const root = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 8), fur);
  body.scale.set(0.95, 0.85, 1.9);
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 6), light);
  chest.position.set(0, -0.02, 0.1);
  body.add(chest);
  const head = new THREE.Group();
  head.add(new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 8), fur));
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), light);
  muzzle.position.set(0, -0.025, 0.055); muzzle.scale.set(1.3, 0.8, 0.8);
  head.add(muzzle);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 4), pink);
  nose.position.set(0, -0.012, 0.085);
  head.add(nose);
  const eyes = [];
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.06, 4), fur);
    ear.position.set(sx * 0.042, 0.065, -0.005); ear.rotation.z = -sx * 0.25;
    head.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), dark);
    eye.position.set(sx * 0.03, 0.015, 0.064);
    head.add(eye); eyes.push(eye);
  }
  const legGeo = new THREE.CylinderGeometry(0.022, 0.018, 0.17, 6);
  legGeo.translate(0, -0.085, 0);
  const legs = [];
  for (const [x, z] of [[-0.05, 0.12], [0.05, 0.12], [-0.05, -0.12], [0.05, -0.12]]) {
    const leg = new THREE.Mesh(legGeo, fur);
    leg.position.set(x, 0.17, z);
    root.add(leg); legs.push(leg);
  }
  const tail = new THREE.Group();
  const tailGeo = new THREE.CylinderGeometry(0.012, 0.018, 0.26, 6);
  tailGeo.translate(0, 0.13, 0);
  tail.add(new THREE.Mesh(tailGeo, fur));
  root.add(body, head, tail);
  return { root, body, head, eyes, legs, tail };
}

// The cat walks between waypoints; the edges never cross a wall or the furniture
const WP = {
  front: [0, 1.2], frontL: [-3.2, -1], frontR: [3.2, -1], sideL: [-4.6, -6], sideR: [4.6, -6],
  backL: [-3, -10.2], backR: [3, -10.2], doorOut: [0, -2.7], doorIn: [0, -4.3],
  inKast: [-1.3, -5.1], inBack: [0.2, -7.4], inRight: [1.7, -4.3],
};
const WP_EDGES = [
  ['front', 'frontL'], ['front', 'frontR'], ['front', 'doorOut'], ['frontL', 'doorOut'], ['frontR', 'doorOut'],
  ['frontL', 'sideL'], ['frontR', 'sideR'], ['sideL', 'backL'], ['sideR', 'backR'], ['backL', 'backR'],
  ['doorOut', 'doorIn'], ['doorIn', 'inKast'], ['doorIn', 'inBack'], ['doorIn', 'inRight'], ['inKast', 'inBack'],
];
const neighbours = name => WP_EDGES.flatMap(([a, b]) => a === name ? [b] : b === name ? [a] : []);

const catParts = buildCat();
const cat = {
  obj: catParts.root, ...catParts,
  at: 'frontR', target: 'frontR', state: 'idle', timer: 2, sit: 1, walkPhase: 0, petTimer: 0, heading: 0,
};
function placeCatHome() {
  cat.at = cat.target = 'frontR'; cat.state = 'idle'; cat.timer = 2; cat.sit = 1; cat.petTimer = 0;
  cat.deadT = 0; cat.obj.rotation.z = 0; cat.obj.visible = true;
  cat.obj.position.set(WP.frontR[0], 0, WP.frontR[1]);
  cat.heading = Math.PI; cat.obj.rotation.y = cat.heading;
}
placeCatHome();
scene.add(cat.obj);

// Purr: low-passed noise, pulsing ~25 times a second, swelling with each breath
const purrBuf = actx.createBuffer(1, actx.sampleRate * 2, actx.sampleRate);
{ const d = purrBuf.getChannelData(0); let last = 0;
  for (let i = 0; i < d.length; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; } }
const purrNoise = actx.createBufferSource();
purrNoise.buffer = purrBuf; purrNoise.loop = true;
const purrLP = actx.createBiquadFilter(); purrLP.type = 'lowpass'; purrLP.frequency.value = 350;
const purrAM = actx.createGain(); purrAM.gain.value = 0.5;
const purrLfo = actx.createOscillator(); purrLfo.frequency.value = 25;
const purrLfoDepth = actx.createGain(); purrLfoDepth.gain.value = 0.5;
purrLfo.connect(purrLfoDepth).connect(purrAM.gain);
const purrBreath = actx.createGain(); purrBreath.gain.value = 0.6;
const breathLfo = actx.createOscillator(); breathLfo.frequency.value = 0.45;
const breathDepth = actx.createGain(); breathDepth.gain.value = 0.4;
breathLfo.connect(breathDepth).connect(purrBreath.gain);
const purrVol = actx.createGain(); purrVol.gain.value = 0;
purrNoise.connect(purrLP).connect(purrAM).connect(purrBreath).connect(purrVol);
purrNoise.start(); purrLfo.start(); breathLfo.start();
const purrAudio = new THREE.PositionalAudio(listener);
purrAudio.setNodeSource(purrVol);
purrAudio.setRefDistance(0.6);
purrAudio.position.set(0, 0.25, 0.1);
cat.obj.add(purrAudio);

const CAT_SPEED = 0.45, PET_RADIUS = 0.35;
const catBack = new THREE.Vector3();
let purring = false;

function handsOnCat() {                     // grips (VR) close to the cat's back/head
  const near = [];
  catBack.copy(cat.obj.position).add(_q.set(0, 0.22, 0));
  if (renderer.xr.isPresenting)
    for (const grip of grips) if (grip.getWorldPosition(_p).distanceTo(catBack) < PET_RADIUS) near.push(grip);
  return near;
}

function catHitBy(obj) { return !(cat.deadT > 0) && isInside(obj, cat.obj); }
function shootCat() {                        // lies still, comes back home after a while
  cat.deadT = 30; purring = false;
  purrVol.gain.setTargetAtTime(0, actx.currentTime, 0.05);
  blip(1200, 600, 0.3, 0.3, 'triangle');
}
function updateCat(dt) {
  if (cat.deadT > 0) {                       // shot: lies still, comes back home after a while
    cat.deadT -= dt;
    cat.obj.rotation.z = Math.PI / 2; cat.obj.position.y = 0.1;
    cat.obj.visible = cat.deadT > 10;
    if (cat.deadT <= 0) placeCatHome();
    return;
  }
  const hands = handsOnCat();
  const pettedNow = hands.length > 0 || (desktop.petting && desktop.catHover);
  if (pettedNow) cat.petTimer = 1.5; else cat.petTimer = Math.max(0, cat.petTimer - dt);
  const petted = cat.petTimer > 0;

  // purr while being stroked (and a moment after)
  const wantPurr = pettedNow || cat.petTimer > 0.6;
  if (wantPurr !== purring) {
    purring = wantPurr;
    purrVol.gain.setTargetAtTime(purring ? 0.9 : 0, actx.currentTime, purring ? 0.15 : 0.4);
  }
  // a soft buzz in the hand that strokes the cat
  if (pettedNow) for (const grip of hands)
    grip.userData.source?.gamepad?.hapticActuators?.[0]?.pulse?.(0.08 + 0.06 * Math.sin(performance.now() * 0.003), 60);

  const o = cat.obj.position;
  let walking = false;
  if (petted) {
    cat.state = 'idle'; cat.timer = Math.max(cat.timer, 1.5);
  } else if (cat.state === 'idle') {
    cat.timer -= dt;
    if (cat.timer <= 0) {
      const options = neighbours(cat.at);
      cat.target = options[Math.floor(Math.random() * options.length)];
      cat.state = 'walk';
    }
  } else {
    const [tx, tz] = WP[cat.target];
    const dx = tx - o.x, dz = tz - o.z, dist = Math.hypot(dx, dz);
    if (dist < 0.05) {
      cat.at = cat.target; cat.state = 'idle';
      cat.timer = Math.random() < 0.3 ? 0.3 : 2 + Math.random() * 6;   // sometimes walks straight on
    } else if (cat.sit < 0.05) {            // stand up first, then walk
      const want = Math.atan2(dx, dz);
      let diff = Math.atan2(Math.sin(want - cat.heading), Math.cos(want - cat.heading));
      cat.heading += THREE.MathUtils.clamp(diff, -3 * dt, 3 * dt);
      const step = Math.min(dist, CAT_SPEED * dt) * Math.max(0, Math.cos(diff));
      o.x += Math.sin(cat.heading) * step; o.z += Math.cos(cat.heading) * step;
      walking = step > 0;
    }
  }
  o.y = supportHeight(o.x, o.z, 0.1);
  cat.obj.rotation.y = cat.heading;

  // pose: 0 = standing/walking, 1 = sitting
  const sitTarget = cat.state === 'walk' ? 0 : 1;
  cat.sit += THREE.MathUtils.clamp(sitTarget - cat.sit, -2.5 * dt, 2.5 * dt);
  const s = cat.sit;
  if (walking) cat.walkPhase += dt * 9;
  const swing = walking ? Math.sin(cat.walkPhase) * 0.5 : 0;
  cat.body.position.set(0, 0.2 + s * 0.02 + (walking ? Math.abs(Math.sin(cat.walkPhase)) * 0.008 : 0), -s * 0.05);
  cat.body.rotation.x = -s * 0.55;
  cat.head.position.set(0, 0.3 + s * 0.12, 0.2 - s * 0.06);
  const t = performance.now() / 1000;
  cat.head.rotation.x = petted ? -0.25 : 0;                      // leans into your hand
  cat.head.rotation.z = petted ? Math.sin(t * 1.5) * 0.12 : 0;
  cat.eyes.forEach(e => (e.scale.y = petted ? 0.15 : 1));       // eyes closed in bliss
  cat.legs.forEach((leg, i) => {
    const front = i < 2;
    leg.rotation.x = (i === 0 || i === 3 ? swing : -swing);
    leg.scale.y = front ? 1 : 1 - s * 0.6;                         // hind legs tucked when sitting
    leg.position.z = front ? 0.12 : -0.12 - s * 0.02;
  });
  cat.tail.position.set(0, 0.2 - s * 0.16, -0.18 - s * 0.03);
  cat.tail.rotation.x = -0.6 - s * 1.0;
  cat.tail.rotation.z = Math.sin(t * (petted ? 1.2 : walking ? 3 : 2)) * (petted ? 0.15 : 0.35);
}

export {
  cat, catHitBy, placeCatHome, shootCat, updateCat
};
