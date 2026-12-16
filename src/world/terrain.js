// Ground height: flat where you live, rolling forest, hills, the river bed; ground mesh and paths.
import * as THREE from 'three';
import { scene } from '../core/engine.js';
import { mat } from '../core/materials.js';
import { box, CITY, FARM, MARKET, ROAD_Z } from './layout.js';
import { back, door, front, H, left, right, win } from './house.js';

// ---------- Ground & path ----------
const ground = new THREE.Mesh(new THREE.PlaneGeometry(340, 260), mat.grass);
ground.rotation.x = -Math.PI / 2;
ground.position.x = 40;
scene.add(ground);

// ---------- Terrain: flat where you live and walk, rolling forest, real hills in the west ----------
const smooth = (a, b, x) => { const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const boxDist = (x, z, x0, x1, z0, z1) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1));
// A river runs north–south through the forest, west of the cabin; a bridge crosses it at BRIDGE_Z
const RIVER = { w: 2.6 };                     // half width
const WATER_Y = -0.15;
const riverX = z => -15 + 3 * Math.sin(z * 0.07 + 0.6) + 1.5 * Math.sin(z * 0.17);
const riverDist = (x, z) => Math.abs(x - riverX(z));
const BRIDGE_Z = -2, BRIDGE_HALF = 4.6;
const nearBridgePath = (x, z) => Math.abs(z - BRIDGE_Z) < 2.5 && x < -2 && x > riverX(BRIDGE_Z) - BRIDGE_HALF - 7;
function groundAt(x, z) {
  const rd = riverDist(x, z), land = landAt(x, z);
  if (rd > RIVER.w + 7) return land;
  const bank = smooth(RIVER.w, RIVER.w + 7, rd);                       // the land flattens towards the water
  const depth = rd < RIVER.w ? 0.75 * (1 - (rd / RIVER.w) ** 2) : 0;
  return land * bank - depth;
}
function landAt(x, z) {
  const d = Math.min(
    boxDist(x, z, riverX(BRIDGE_Z) - BRIDGE_HALF - 7, -3, BRIDGE_Z - 1.5, BRIDGE_Z + 1.5),   // path to the bridge
    boxDist(x, z, FARM.x0 - 3, FARM.x1 + 3, ROAD_Z, FARM.z1 + 3),         // the farm
    Math.hypot(x - H.x, z - H.z) - 9,                                   // clearing around the cabin
    boxDist(x, z, H.x - 2.5, H.x + 2.5, H.z, ROAD_Z + 2),                // path to the road
    boxDist(x, z, -3, CITY.x1 + 20, ROAD_Z - 4, ROAD_Z + 4),             // the road
    MARKET.x0 - 3 - x);                                                  // market and city
  const flat = smooth(0, 10, d);
  if (flat === 0) return 0;
  const rolling = 0.35 * (Math.sin(x * 0.13 + 0.5) * Math.sin(z * 0.11 + 1.7) + 1) +
                  0.25 * (Math.sin(x * 0.29 + 2) * Math.cos(z * 0.23) + 1);
  const hills = smooth(-12, -30, x) * (3.2 * (Math.sin(x * 0.08 + 1) * Math.cos(z * 0.07 + 0.4) + 1) +
                                       1.3 * (Math.sin(z * 0.19 + x * 0.05) + 1));
  return flat * (rolling + hills);
}
{
  const geo = new THREE.PlaneGeometry(340, 260, 272, 208);
  geo.rotateX(-Math.PI / 2); geo.translate(40, 0, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, groundAt(pos.getX(i), pos.getZ(i)));
  geo.computeVertexNormals();
  ground.geometry.dispose();
  ground.geometry = geo;
  ground.rotation.x = 0; ground.position.x = 0;
}

const pathMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 8), mat.path);
pathMesh.rotation.x = -Math.PI / 2;
pathMesh.position.set(H.x, 0.005, front + 4);
scene.add(pathMesh);
// ...and on to the dirt road that leads east to the city
const pathLink = new THREE.Mesh(new THREE.PlaneGeometry(1.4, ROAD_Z - (front + 8) + 1), mat.path);
pathLink.rotation.x = -Math.PI / 2;
pathLink.position.set(H.x, 0.005, (front + 8 + ROAD_Z) / 2);
const road = new THREE.Mesh(new THREE.PlaneGeometry(CITY.x0 + 1, 4), mat.path);
road.rotation.x = -Math.PI / 2;
road.position.set((CITY.x0 - 1) / 2, 0.006, ROAD_Z);
scene.add(pathLink, road);

// Wooden floor (slightly above grass) + rug
box(H.w, 0.04, H.d, H.x, 0.02, H.z, mat.floor, false);
box(2.2, 0.01, 1.5, H.x, 0.045, H.z + 0.6, mat.rug, false);

// Front wall with doorway (door is centred)
const sideW = (H.w - door.w) / 2;
box(sideW, H.h, H.t, left + sideW / 2, H.h / 2, front, mat.wall);
box(sideW, H.h, H.t, right - sideW / 2, H.h / 2, front, mat.wall);
box(door.w, H.h - door.h, H.t, H.x, door.h + (H.h - door.h) / 2, front, mat.wall, false);

// Back wall with a window
const bSide = (H.w - win.w) / 2;
box(bSide, H.h, H.t, left + bSide / 2, H.h / 2, back, mat.wall);
box(bSide, H.h, H.t, right - bSide / 2, H.h / 2, back, mat.wall);
box(win.w, win.y0, H.t, H.x, win.y0 / 2, back, mat.wall);
box(win.w, H.h - win.y1, H.t, H.x, win.y1 + (H.h - win.y1) / 2, back, mat.wall, false);
// window frame cross
box(0.06, win.y1 - win.y0, 0.06, H.x, (win.y0 + win.y1) / 2, back, mat.wood, false);
box(win.w, 0.06, 0.06, H.x, (win.y0 + win.y1) / 2, back, mat.wood, false);

// Side walls
box(H.t, H.h, H.d + H.t, left, H.h / 2, H.z, mat.wall);
box(H.t, H.h, H.d + H.t, right, H.h / 2, H.z, mat.wall);

// Gable roof (ridge runs along x)
const rise = 1.5, overhang = 0.45;
const halfRun = H.d / 2 + overhang;
const angle = Math.atan2(rise, H.d / 2);
const slopeLen = halfRun / Math.cos(angle);
for (const s of [1, -1]) {
  const r = new THREE.Mesh(new THREE.BoxGeometry(H.w + 2 * overhang, 0.12, slopeLen), mat.roof);
  r.position.set(H.x, H.h + rise - (halfRun / 2) * Math.tan(angle) + 0.06, H.z + s * (halfRun / 2));
  r.rotation.x = s * angle;
  scene.add(r);
}
// Gable triangles on the left and right walls (under the sloping roof ends)
const tri = new THREE.Shape();
const hd = (H.d + H.t) / 2;
tri.moveTo(-hd, 0); tri.lineTo(hd, 0); tri.lineTo(0, rise + 0.06); tri.closePath();
const triGeo = new THREE.ExtrudeGeometry(tri, { depth: H.t, bevelEnabled: false });
for (const x of [left, right]) {
  const g = new THREE.Mesh(triGeo, mat.wall);
  g.rotation.y = Math.PI / 2;            // shape lies in the z/y plane, extruded along x
  g.position.set(x - H.t / 2, H.h, H.z);
  scene.add(g);
}

export {
  BRIDGE_HALF, BRIDGE_Z, ground, groundAt, nearBridgePath, rise, RIVER, riverDist, riverX, WATER_Y
};
