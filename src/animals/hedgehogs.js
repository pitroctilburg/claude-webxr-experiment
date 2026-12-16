// Hedgehogs around the bushes.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { scene } from '../core/engine.js';
import { animalMat, V } from '../core/util.js';
import { head } from '../core/state.js';
import { blip } from '../core/audio.js';
import { groundAt, RIVER, riverDist } from '../world/terrain.js';
import { hideSpots } from '../world/undergrowth.js';
import { spawnMeat } from '../player/survival.js';

// ---------- Hedgehogs: shuffle around the bushes, roll up when you come close ----------
function tinted(g, color) {
  const c = new THREE.Color(color), col = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < col.length; i += 3) { col[i] = c.r; col[i + 1] = c.g; col[i + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
const hedgehogGeo = (() => {
  const parts = [], up = V(0, 1, 0), q = new THREE.Quaternion();
  const body = new THREE.SphereGeometry(0.14, 10, 8); body.scale(1, 0.7, 1.25); body.translate(0, 0.09, 0);
  parts.push(tinted(body, 0x4a3a2a));
  for (let i = 0; i < 26; i++) {
    const th = (i * 2.4) % (Math.PI * 2), ph = 0.25 + (i % 5) * 0.22;
    const p = V(Math.sin(ph) * Math.cos(th) * 0.14, 0.09 + Math.cos(ph) * 0.098, Math.sin(ph) * Math.sin(th) * 0.175);
    if (p.z > 0.1) continue;
    const n = V(p.x / 0.0196, (p.y - 0.09) / 0.0096, p.z / 0.0306).normalize();
    const spike = new THREE.ConeGeometry(0.022, 0.08, 4);
    spike.applyQuaternion(q.setFromUnitVectors(up, n)); spike.translate(p.x, p.y, p.z);
    parts.push(tinted(spike, 0x3a2c20));
  }
  const snout = new THREE.ConeGeometry(0.045, 0.11, 6); snout.rotateX(Math.PI / 2); snout.translate(0, 0.07, 0.2);
  const nose = new THREE.SphereGeometry(0.016, 6, 4); nose.translate(0, 0.07, 0.255);
  parts.push(tinted(snout, 0xc9a37a), tinted(nose, 0x111111));
  return mergeGeometries(parts);
})();
const hedgehogs = [];
for (let k = 0; k < 7; k++) {
  const spot = hideSpots[Math.floor((k + 0.5) / 7 * hideSpots.length)];
  const obj = new THREE.Mesh(hedgehogGeo, animalMat);
  scene.add(obj);
  hedgehogs.push({ obj, home: spot, x: spot.x + 0.8, z: spot.z, heading: Math.random() * 6, target: null, wait: 2, curled: 0 });
}
function updateHedgehogs(dt, head) {
  const t = performance.now() / 1000;
  for (const h of hedgehogs) {
    const dp = Math.hypot(head.x - h.x, head.z - h.z);
    if (dp > 60) continue;
    if (dp < 2) h.curled = 5;
    let moving = false;
    if (h.curled > 0) h.curled -= dt;
    else if (h.wait > 0) h.wait -= dt;
    else {
      if (!h.target) { const a = Math.random() * Math.PI * 2, r = 1 + Math.random() * 4; h.target = [h.home.x + Math.cos(a) * r, h.home.z + Math.sin(a) * r]; }
      const tx = h.target[0] - h.x, tz = h.target[1] - h.z, d = Math.hypot(tx, tz);
      if (d < 0.2 || riverDist(h.target[0], h.target[1]) < RIVER.w + 0.5) { h.target = null; h.wait = 1 + Math.random() * 4; }
      else {
        const want = Math.atan2(tx, tz), diff = Math.atan2(Math.sin(want - h.heading), Math.cos(want - h.heading));
        h.heading += THREE.MathUtils.clamp(diff, -2 * dt, 2 * dt);
        h.x += Math.sin(h.heading) * 0.3 * dt; h.z += Math.cos(h.heading) * 0.3 * dt; moving = true;
      }
    }
    const curl = h.curled > 0;
    h.obj.position.set(h.x, groundAt(h.x, h.z) + (moving ? Math.abs(Math.sin(t * 14)) * 0.01 : 0), h.z);
    h.obj.rotation.set(curl ? 0.5 : 0, h.heading, 0);
    h.obj.scale.set(curl ? 1.05 : 1, curl ? 0.85 : 1, curl ? 0.8 : 1);
  }
}

function killHedgehog(h) { h.dead = 0; spawnMeat(h.x + 0.3, h.z); blip(900, 500, 0.2, 0.2, 'triangle'); }

export {
  hedgehogs, killHedgehog, updateHedgehogs
};
