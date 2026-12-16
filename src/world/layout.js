// Where things are (city, road, market, farm), colliders and world bounds.
import * as THREE from 'three';
import { scene } from '../core/engine.js';

// ---------- Collision data ----------
const boxColliders = [];   // THREE.Box3 (axis-aligned, only xz used)
const circleColliders = []; // {x, z, r}
const PLAYER_RADIUS = 0.3;
const STEP_UP = 0.1;        // you can walk onto things lower than this; higher things block unless you jump on them
// The world: forest around the cabin, a dirt road east to a small city
const CITY = { x0: 50, x1: 110, z0: -30, z1: 30, step: 20, street: 8 };
const ROAD_Z = 10;
const MARKET = { x0: 15, x1: 47, z0: 1, z1: 19 };   // market at the edge of the city, along the road
const FARM = { x0: 4, x1: 21, z0: 20, z1: 38, gate: 12.5 };   // fenced farm south of the road
const inFarm = (x, z, m = 0) => x > FARM.x0 - m && x < FARM.x1 + m && z > FARM.z0 - m && z < FARM.z1 + m;
const inMarket = (x, z, m = 0) => x > MARKET.x0 - m && x < MARKET.x1 + m && z > MARKET.z0 - m && z < MARKET.z1 + m;
const BOUNDS = { x0: -55, x1: CITY.x1 + 8, z0: -55, z1: 55 };

function box(w, h, d, x, y, z, material, collide = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  scene.add(m);
  if (collide) boxColliders.push(new THREE.Box3().setFromObject(m));
  return m;
}

export {
  BOUNDS, box, boxColliders, circleColliders, CITY, FARM, inFarm, inMarket, MARKET, PLAYER_RADIUS,
  ROAD_Z, STEP_UP
};
