// Birds in the sky (flocks, buzzards) and hiding in bushes.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { scene } from '../core/engine.js';
import { _hv, V } from '../core/util.js';
import { head } from '../core/state.js';
import { actx, blip, sfxBus } from '../core/audio.js';
import { groundAt } from '../world/terrain.js';
import { tmp } from '../world/forest.js';
import { hideSpots } from '../world/undergrowth.js';
import { noiseBuf } from '../items/chopping.js';
import { dead, spawnMeat } from '../player/survival.js';

// ---------- Birds in the sky (flocks, buzzards) and in the bushes ----------
const birdBodyGeo = mergeGeometries([new THREE.BoxGeometry(0.05, 0.045, 0.14),
  (() => { const g = new THREE.BoxGeometry(0.045, 0.045, 0.05); g.translate(0, 0.015, 0.085); return g; })(),
  (() => { const g = new THREE.BoxGeometry(0.04, 0.01, 0.07); g.translate(0, 0, -0.1); return g; })()]);
const wingLGeo = new THREE.BoxGeometry(0.15, 0.008, 0.07); wingLGeo.translate(0.095, 0, 0);
const wingRGeo = new THREE.BoxGeometry(0.15, 0.008, 0.07); wingRGeo.translate(-0.095, 0, 0);
const SKY_N = 36;
const birdMeshes = [birdBodyGeo, wingLGeo, wingRGeo].map(g => {
  const m = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ color: 0xffffff }), SKY_N);
  m.frustumCulled = false; scene.add(m); return m;
});
const skyBirds = [];
const FLOCKS = [{ cx: 10, cz: -25, r: 16, h: 11, w: 0.28 }, { cx: -28, cz: 18, r: 14, h: 15, w: -0.3 }, { cx: -6, cz: -42, r: 12, h: 9, w: 0.34 }];
const smallColors = [0x3b3430, 0x5a4a3a, 0x2c2c34, 0x6b5a48];
{
  const c = new THREE.Color();
  FLOCKS.forEach((f, fi) => { for (let k = 0; k < 8; k++) skyBirds.push({ kind: 'flock', f, s: 1, color: smallColors[(k + fi) % 4],
    off: V((Math.random() - 0.5) * 5, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 5), phase: Math.random() * 6 }); });
  skyBirds.push({ kind: 'eagle', f: { cx: -34, cz: -8, r: 15, h: 24, w: 0.11 }, s: 5, color: 0x5a3e28, phase: 0 },
                { kind: 'eagle', f: { cx: -30, cz: -28, r: 20, h: 29, w: -0.09 }, s: 5, color: 0x4e3826, phase: 2 });
  for (let k = 0; k < 10; k++) skyBirds.push({ kind: 'bush', s: 0.9, color: k % 2 ? 0x8a6a4a : 0x4a6a8a, state: 'gone', timer: Math.random() * 3,
                                               pos: new THREE.Vector3(), vel: new THREE.Vector3(), t: 0, phase: Math.random() * 6, spot: null });
  skyBirds.forEach((b, i) => { c.setHex(b.color); birdMeshes.forEach(m => m.setColorAt(i, c)); });
}
const _m = new THREE.Matrix4(), _rz = new THREE.Matrix4(), _bp = new THREE.Vector3();
let eagleCry = 8;
function rustle() {
  const t = actx.currentTime, src = actx.createBufferSource(); src.buffer = noiseBuf;
  const f = actx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2500;
  const e = actx.createGain(); e.gain.setValueAtTime(0.5, t); e.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
  src.connect(f).connect(e).connect(sfxBus); src.start(t); src.stop(t + 0.5);
  [0, 90, 200].forEach(ms => setTimeout(() => blip(3600 + Math.random() * 800, 4400, 0.05, 0.12, 'sine'), ms));
}
function hideBird(b, head) {                 // a new bush, away from you
  for (let i = 0; i < 40; i++) {
    const spot = hideSpots[Math.floor(Math.random() * hideSpots.length)];
    if (Math.hypot(spot.x - head.x, spot.z - head.z) > 12) { b.spot = spot; b.state = 'hidden'; return; }
  }
}
function updateSkyBirds(dt, head) {
  const t = performance.now() / 1000;
  skyBirds.forEach((b, i) => {
    if (b.dead) { updateDeadBird(b, i, dt); return; }
    let yaw = 0, pitch = 0, roll = 0, flap = 0, scale = b.s;
    if (b.kind === 'flock' || b.kind === 'eagle') {
      const f = b.f, ang = f.w * t + (b.kind === 'eagle' ? b.phase : 0);
      _bp.set(f.cx + f.r * Math.cos(ang), groundAt(f.cx, f.cz) + f.h + 1.5 * Math.sin(t * 0.4 + b.phase), f.cz + f.r * Math.sin(ang));
      if (b.off) _bp.add(b.off).add(_hv.set(Math.sin(t + b.phase) * 0.4, Math.sin(t * 1.3 + b.phase) * 0.3, Math.cos(t * 0.8 + b.phase) * 0.4));
      yaw = Math.atan2(-Math.sin(ang) * Math.sign(f.w), Math.cos(ang) * Math.sign(f.w));
      if (b.kind === 'eagle') {
        roll = -0.3 * Math.sign(f.w);
        flap = 0.1 + (Math.sin(t * 0.25 + b.phase) > 0.85 ? Math.sin(t * 5) * 0.5 : 0);
      } else flap = Math.sin(t * 0.7 + b.phase) > -0.4 ? Math.sin(t * 18 + b.phase * 3) * 0.75 : 0.15;
    } else {
      if (b.state === 'gone') { b.timer -= dt; if (b.timer <= 0) hideBird(b, head); scale = 0; }
      else if (b.state === 'hidden') {
        scale = 0;
        const sp = b.spot;
        if (!dead && Math.hypot(sp.x - head.x, sp.z - head.z) < 3.2) {        // startled: flies out of the bush
          b.state = 'fly'; b.t = 0;
          b.pos.set(sp.x, groundAt(sp.x, sp.z) + 0.6 * sp.s, sp.z);
          b.vel.set(sp.x - head.x, 0, sp.z - head.z).normalize().multiplyScalar(4); b.vel.y = 2.2;
          rustle();
        }
      } else {
        b.t += dt; b.vel.y += 1.2 * dt;
        b.pos.addScaledVector(b.vel, dt);
        yaw = Math.atan2(b.vel.x, b.vel.z); pitch = -0.4;
        flap = Math.sin(t * 24 + b.phase) * 0.8;
        if (b.t > 4) { b.state = 'gone'; b.timer = 25 + Math.random() * 25; }
      }
      _bp.copy(b.pos);
    }
    if (!b.dead) (b.cur ||= new THREE.Vector3()).copy(_bp);
    tmp.position.copy(_bp); tmp.rotation.set(pitch, yaw, roll, 'YXZ'); tmp.scale.setScalar(scale); tmp.updateMatrix();
    birdMeshes[0].setMatrixAt(i, tmp.matrix);
    birdMeshes[1].setMatrixAt(i, _m.multiplyMatrices(tmp.matrix, _rz.makeRotationZ(flap)));
    birdMeshes[2].setMatrixAt(i, _m.multiplyMatrices(tmp.matrix, _rz.makeRotationZ(-flap)));
  });
  birdMeshes.forEach(m => (m.instanceMatrix.needsUpdate = true));
  eagleCry -= dt;
  if (eagleCry <= 0) {                       // a buzzard calls now and then
    eagleCry = 14 + Math.random() * 16;
    if (head.x < 0) { blip(2300, 1300, 0.9, 0.12, 'sine'); setTimeout(() => blip(2100, 1200, 0.7, 0.08, 'sine'), 1000); }
  }
}
// shot: falls to the ground, leaves meat, lies still, then comes back somewhere
function killBird(b) { b.dead = { t: 0, vel: new THREE.Vector3(0, -1, 0), meat: false }; blip(3000, 1500, 0.15, 0.2, 'triangle'); }
function updateDeadBird(b, i, dt) {
  const dd = b.dead;
  dd.t += dt;
  const gy = groundAt(b.cur.x, b.cur.z) + 0.04;
  if (b.cur.y > gy) { dd.vel.y -= 9.81 * dt; b.cur.addScaledVector(dd.vel, dt); if (b.cur.y < gy) b.cur.y = gy; }
  else if (!dd.meat) { dd.meat = true; spawnMeat(b.cur.x, b.cur.z); }
  tmp.position.copy(b.cur); tmp.rotation.set(0, i, Math.PI); tmp.scale.setScalar(dd.t > 15 ? 0 : b.s); tmp.updateMatrix();
  birdMeshes[0].setMatrixAt(i, tmp.matrix); birdMeshes[1].setMatrixAt(i, tmp.matrix); birdMeshes[2].setMatrixAt(i, tmp.matrix);
  if (dd.t > 60) { b.dead = null; if (b.kind === 'bush') { b.state = 'gone'; b.timer = 1; } }
}

export {
  killBird, skyBirds, updateSkyBirds
};
