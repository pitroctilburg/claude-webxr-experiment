// Inside the cabin: table, bed, cupboard, lamp, plant and candle.
import * as THREE from 'three';
import { scene } from '../core/engine.js';
import { mat } from '../core/materials.js';
import { box } from './layout.js';
import { back, H, left, right } from './house.js';
import { makeGrabbable } from '../interaction/grabbables.js';

// ---------- Interior ----------
// Surfaces you can put things on (their top face is used by the drop physics)
const surfaces = [];
const surface = m => { surfaces.push(new THREE.Box3().setFromObject(m)); return m; };
surface(scene.children.find(m => m.isMesh && m.material === mat.floor));

// Table + legs
const tbl = { x: H.x + 1.3, z: H.z + 0.3 };
surface(box(1.2, 0.06, 0.8, tbl.x, 0.75, tbl.z, mat.wood));
for (const dx of [-0.52, 0.52]) for (const dz of [-0.33, 0.33])
  box(0.06, 0.72, 0.06, tbl.x + dx, 0.36, tbl.z + dz, mat.wood, false);
// Stool
surface(box(0.4, 0.05, 0.4, tbl.x - 0.9, 0.45, tbl.z, mat.wood));
box(0.06, 0.43, 0.06, tbl.x - 0.9, 0.215, tbl.z, mat.wood, false);

// Bed against the back-left corner
const bed = { x: left + 1.1, z: back + 1.2 };
box(2.0, 0.35, 2.1, bed.x, 0.2, bed.z, mat.wood);
const mattress = surface(box(1.9, 0.15, 2.0, bed.x, 0.45, bed.z + 0.02, mat.bed, false));
const mattressBox = surfaces[surfaces.length - 1];
const pillow = box(0.6, 0.1, 0.35, bed.x, 0.57, bed.z - 0.75, mat.pillow, false);

// Small stone fireplace on the right wall
surface(box(0.5, 1.0, 1.2, right - 0.33, 0.5, H.z - 1.2, mat.stone));

// Cabinet (kastje) against the left wall, near the door
const kast = { x: left + 0.33, z: H.z + 1.2, w: 0.5, h: 0.85, d: 0.9 };
box(kast.w, kast.h, kast.d, kast.x, kast.h / 2, kast.z, mat.wood);
surface(box(kast.w + 0.04, 0.03, kast.d + 0.04, kast.x, kast.h + 0.015, kast.z, mat.floor, false));
for (const dz of [-0.22, 0.22]) // door knobs
  box(0.03, 0.05, 0.03, kast.x + kast.w / 2 + 0.01, kast.h * 0.6, kast.z + dz * 0.3, mat.stone, false);
box(0.01, kast.h - 0.1, 0.01, kast.x + kast.w / 2 + 0.002, kast.h / 2, kast.z, mat.trunk, false); // door seam

// Warm interior light (dimmer: the candle adds its own)
const lamp = new THREE.PointLight(0xffb866, 4, 8, 1.5);
lamp.position.set(H.x + 0.3, 2.1, H.z);
scene.add(lamp);

// Plant in a pot
const plant = new THREE.Group();
const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.18, 12),
                           new THREE.MeshLambertMaterial({ color: 0xb5553a }));
pot.position.y = 0.09;
const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.01, 12),
                            new THREE.MeshLambertMaterial({ color: 0x3b2a1a }));
soil.position.y = 0.175;
plant.add(pot, soil);
const leafMat = new THREE.MeshLambertMaterial({ color: 0x3f8f3a });
for (let i = 0; i < 7; i++) {
  const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), leafMat);
  const a = (i / 7) * Math.PI * 2;
  leaf.scale.set(0.6, 1.6, 0.35);
  leaf.position.set(Math.cos(a) * 0.05, 0.27 + (i % 3) * 0.04, Math.sin(a) * 0.05);
  leaf.rotation.set(Math.sin(a) * 0.6, -a, -Math.cos(a) * 0.6);
  plant.add(leaf);
}
plant.position.set(kast.x, kast.h + 0.03, kast.z);
Object.assign(makeGrabbable(plant, 0.4), { name: 'Plant' }).home = { position: plant.position.clone(), quaternion: plant.quaternion.clone() };

// Candle with its own flickering light
const candle = new THREE.Group();
const holder = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.02, 14),
                              new THREE.MeshLambertMaterial({ color: 0x8a8a8a }));
holder.position.y = 0.01;
const wax = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.14, 12),
                           new THREE.MeshLambertMaterial({ color: 0xf3ead2 }));
wax.position.y = 0.09;
const flame = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.04, 8), mat.lamp);
flame.position.y = 0.185;
const candleLight = new THREE.PointLight(0xffa040, 1.2, 4, 1.5);
candleLight.position.y = 0.22;
candle.add(holder, wax, flame, candleLight);
candle.position.set(tbl.x, 0.78, tbl.z);
Object.assign(makeGrabbable(candle, 0.2), { name: 'Kaars' }).home = { position: candle.position.clone(), quaternion: candle.quaternion.clone() };

export {
  candleLight, mattress, mattressBox, pillow, surface, surfaces
};
