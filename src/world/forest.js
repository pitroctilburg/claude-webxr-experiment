// The trees (instanced).
import * as THREE from 'three';
import { scene } from '../core/engine.js';
import { mat } from '../core/materials.js';
import { circleColliders, CITY, inFarm, inMarket, ROAD_Z } from './layout.js';
import { H } from './house.js';
import { groundAt, nearBridgePath, RIVER, riverDist } from './terrain.js';

// ---------- Forest (instanced for Quest performance) ----------
const TREE_COUNT = 220;
const trunkGeo = new THREE.CylinderGeometry(0.15, 0.22, 2, 6);
trunkGeo.translate(0, 1, 0);
const crownGeo = new THREE.ConeGeometry(1.2, 3.2, 7);
crownGeo.translate(0, 3.4, 0);
const trunks = new THREE.InstancedMesh(trunkGeo, mat.trunk, TREE_COUNT);
const crowns = new THREE.InstancedMesh(crownGeo, mat.leaves, TREE_COUNT);
const tmp = new THREE.Object3D();
const crownColor = new THREE.Color();

// Small seeded RNG so the forest looks the same every time
let seed = 42;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

const trees = [];             // per-tree data; trees[i] is instance i (and also its circle collider)
const TREE_HP = 5;            // axe hits to fell a tree
let placed = 0, attempts = 0;
while (placed < TREE_COUNT && attempts < 5000) {
  attempts++;
  const a = rand() * Math.PI * 2;
  const dist = 6 + rand() * 50;
  const x = Math.cos(a) * dist, z = Math.sin(a) * dist - 4;
  // keep a clearing around the house and along the path to the door
  if (Math.hypot(x - H.x, z - H.z) < 7.5) continue;
  if (Math.abs(x - H.x) < 2.5 && z > H.z && z < ROAD_Z + 3) continue;
  if (x > -3 && Math.abs(z - ROAD_Z) < 4.5) continue;          // the road
  if (x > CITY.x0 - 8) continue;                               // the city
  if (inMarket(x, z, 2)) continue;                             // the market
  if (riverDist(x, z) < RIVER.w + 1.5 || nearBridgePath(x, z)) continue;   // the river and the way to the bridge
  if (inFarm(x, z, 3)) continue;                               // the farm
  if (circleColliders.some(c => Math.hypot(c.x - x, c.z - z) < 1.6)) continue;

  const s = 0.8 + rand() * 0.8;
  const rot = rand() * Math.PI;
  tmp.position.set(x, groundAt(x, z) - 0.1, z);
  tmp.rotation.set(0, rot, 0);
  tmp.scale.set(s, s, s);
  tmp.updateMatrix();
  trunks.setMatrixAt(placed, tmp.matrix);
  crowns.setMatrixAt(placed, tmp.matrix);
  crownColor.setHSL(0.30 + rand() * 0.06, 0.4, 0.2 + rand() * 0.1);
  crowns.setColorAt(placed, crownColor);
  const tree = { x, z, r: 0.22 * s, s, rot, i: placed, hp: TREE_HP, shake: 0, down: false };
  circleColliders.push(tree);
  trees.push(tree);
  placed++;
}
trunks.count = crowns.count = placed;
scene.add(trunks, crowns);

export {
  crownGeo, crowns, tmp, TREE_HP, trees, trunkGeo, trunks
};
