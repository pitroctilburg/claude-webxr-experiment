// Brambles, blueberries, shrubs and ferns; picking berries.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { scene } from '../core/engine.js';
import { BOUNDS, CITY, inFarm, inMarket, ROAD_Z } from './layout.js';
import { H } from './house.js';
import { groundAt, nearBridgePath, RIVER, riverDist } from './terrain.js';
import { tmp, trees } from './forest.js';

// ---------- Undergrowth: brambles, blueberries, bushes, ferns (instanced) ----------
let bseed = 1234;
const brand = () => ((bseed = (bseed * 16807) % 2147483647) / 2147483647);
function forestFloorSpot(x, z, clearTrees) {
  if (Math.hypot(x - H.x, z - H.z) < 6.5) return false;
  if (Math.abs(x - H.x) < 2 && z > H.z && z < ROAD_Z + 3) return false;
  if (x > -3 && Math.abs(z - ROAD_Z) < 3.5) return false;
  if (x > CITY.x0 - 8 || inMarket(x, z, 1.5)) return false;
  if (riverDist(x, z) < RIVER.w + 1 || nearBridgePath(x, z) || inFarm(x, z, 2)) return false;
  if (x < BOUNDS.x0 + 1 || z < BOUNDS.z0 + 1 || z > BOUNDS.z1 - 1) return false;
  return !trees.some(t => Math.hypot(t.x - x, t.z - z) < clearTrees);
}
function blobGeo(blobs) {                    // a few squashed spheres merged into one bush
  return mergeGeometries(blobs.map(([x, y, z, r, sy]) => {
    const g = new THREE.SphereGeometry(r, 9, 7); g.scale(1, sy, 1); g.translate(x, y, z); return g;
  }));
}
const BUSH_KINDS = {
  bramble:   { count: 45, clear: 1.3, color: [0.09, 0.17, 0.06], berry: 0x1a0620, berries: 12, berryR: 0.045, item: 'blackberry',
               geo: blobGeo([[0, 0.45, 0, 0.55, 0.8], [0.4, 0.35, 0.15, 0.4, 0.8], [-0.35, 0.3, -0.2, 0.42, 0.75], [0.05, 0.3, -0.4, 0.38, 0.8]]),
               radius: 0.75, height: 0.9 },
  blueberry: { count: 30, clear: 1.0, color: [0.12, 0.17, 0.08], berry: 0x2c3fa8, berries: 12, berryR: 0.03, item: 'blueberry',
               geo: blobGeo([[0, 0.18, 0, 0.35, 0.55], [0.25, 0.14, 0.12, 0.25, 0.55], [-0.22, 0.13, -0.1, 0.26, 0.55]]),
               radius: 0.45, height: 0.38 },
  shrub:     { count: 80, clear: 1.2, color: [0.10, 0.24, 0.08],
               geo: blobGeo([[0, 0.55, 0, 0.6, 0.9], [0.35, 0.4, 0.2, 0.42, 0.9], [-0.3, 0.42, 0.25, 0.4, 0.9]]) },
  fern:      { count: 130, clear: 0.6, color: [0.13, 0.30, 0.08],
               geo: mergeGeometries(Array.from({ length: 7 }, (_, i) => {
                 const g = new THREE.BoxGeometry(0.07, 0.015, 0.55); g.translate(0, 0, 0.27);
                 g.rotateX(-0.65 - (i % 2) * 0.2); g.rotateY(i / 7 * Math.PI * 2); g.translate(0, 0.05, 0); return g; })) },
};
const bushes = [];                           // berry bushes only (they can be picked)
const hideSpots = [];                        // bushes where birds and hedgehogs live
const berryMeshes = {};
{
  const col = new THREE.Color();
  for (const [kind, k] of Object.entries(BUSH_KINDS)) {
    const mesh = new THREE.InstancedMesh(k.geo, new THREE.MeshLambertMaterial({ color: 0xffffff }), k.count);
    const list = [];
    for (let tries = 0; list.length < k.count && tries < 4000; tries++) {
      const a = brand() * Math.PI * 2, dist = 7 + brand() * 48;
      const x = Math.cos(a) * dist, z = Math.sin(a) * dist - 4;
      if (!forestFloorSpot(x, z, k.clear)) continue;
      if (bushes.some(b => Math.hypot(b.x - x, b.z - z) < 1.4) && k.berries) continue;
      const s = 0.8 + brand() * 0.5, rot = brand() * Math.PI * 2;
      tmp.position.set(x, groundAt(x, z) - 0.05, z); tmp.rotation.set(0, rot, 0); tmp.scale.setScalar(s); tmp.updateMatrix();
      mesh.setMatrixAt(list.length, tmp.matrix);
      col.setRGB(k.color[0] * (0.85 + brand() * 0.3), k.color[1] * (0.85 + brand() * 0.3), k.color[2] * (0.85 + brand() * 0.3));
      mesh.setColorAt(list.length, col);
      list.push({ x, z, s, rot, kind, i: list.length });
    }
    mesh.count = list.length;
    mesh.userData.bushes = list;
    if (kind === 'shrub' || kind === 'bramble') hideSpots.push(...list);
    scene.add(mesh);
    if (!k.berries) continue;
    // berries on the outside of each bush; picked ones are hidden until they grow back
    const bm = new THREE.InstancedMesh(new THREE.SphereGeometry(k.berryR, 6, 5), new THREE.MeshLambertMaterial({ color: k.berry }), list.length * k.berries);
    bm.frustumCulled = false;
    berryMeshes[kind] = bm;
    mesh.userData.berryKind = kind;
    bm.userData.berryKind = kind;            // aiming at a berry counts as aiming at its bush
    bm.userData.bushes = [];
    let n = 0;
    for (const b of list) {
      b.berries = [];
      b.mesh = mesh;
      for (let j = 0; j < k.berries; j++) {
        const th = brand() * Math.PI * 2, ph = 0.25 + brand() * 0.9;      // upper and outer side
        const r = k.radius * b.s;
        const p = new THREE.Vector3(Math.cos(th) * Math.sin(ph) * r, k.height * b.s * (0.35 + 0.6 * Math.cos(ph)), Math.sin(th) * Math.sin(ph) * r);
        p.x += b.x; p.z += b.z; p.y += groundAt(b.x, b.z) - 0.05;
        b.berries.push({ pos: p, i: n, ripe: true, regrowAt: 0 });
        bm.userData.bushes[n] = b;
        tmp.position.copy(p); tmp.rotation.set(0, 0, 0); tmp.scale.setScalar(1); tmp.updateMatrix();
        bm.setMatrixAt(n++, tmp.matrix);
      }
      bushes.push(b);
    }
    bm.count = n;
    scene.add(bm);
  }
}
const brambles = bushes.filter(b => b.kind === 'bramble');
function setBerry(b, berry, ripe) {
  berry.ripe = ripe;
  tmp.position.copy(berry.pos); tmp.rotation.set(0, 0, 0); tmp.scale.setScalar(ripe ? 1 : 0); tmp.updateMatrix();
  const bm = berryMeshes[b.kind];
  bm.setMatrixAt(berry.i, tmp.matrix); bm.instanceMatrix.needsUpdate = true;
}
const BERRY_REGROW = 90;                     // seconds
function pickBerry(b, near) {                // the ripe berry closest to `near` (or any); null if none
  let best = null, bd = Infinity;
  for (const berry of b.berries) {
    if (!berry.ripe) continue;
    const d = near ? berry.pos.distanceTo(near) : 0;
    if (d < bd) { bd = d; best = berry; }
  }
  if (!best) return null;
  setBerry(b, best, false);
  best.regrowAt = performance.now() / 1000 + BERRY_REGROW * (0.8 + Math.random() * 0.4);
  return best;
}
let regrowCheck = 0;
function updateBushes(dt) {
  regrowCheck -= dt;
  if (regrowCheck > 0) return;
  regrowCheck = 1;
  const now = performance.now() / 1000;
  for (const b of bushes) for (const berry of b.berries) if (!berry.ripe && now >= berry.regrowAt) setBerry(b, berry, true);
}
function resetBushes() { for (const b of bushes) for (const berry of b.berries) if (!berry.ripe) setBerry(b, berry, true); }
// brambles have thorns: walking through one slows you down
function inBramble(x, z) { return brambles.find(b => Math.hypot(b.x - x, b.z - z) < 0.7 * b.s) || null; }

export {
  BUSH_KINDS, bushes, hideSpots, inBramble, pickBerry, resetBushes, updateBushes
};
