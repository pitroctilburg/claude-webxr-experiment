// Stackable items (wood, food, ...): what they are and how they look.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { at, lam } from '../core/util.js';
import { makeGrabbable } from '../interaction/grabbables.js';
import { supportHeight } from '../interaction/grab.js';

// ---------- Items: stackable things (wood, food) ----------

function steak(meat, fat) {
  const g = new THREE.Group();
  g.add(at(new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.05, 0.12), lam(meat)), 0, 0.025, 0),
        at(new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.051, 0.025), lam(fat)), 0, 0.025, 0.06));
  const bone = at(new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 6), lam(0xf4f0e6)), 0.11, 0.03, 0);
  bone.rotation.z = Math.PI / 2; g.add(bone);
  return g;
}
function berryBunch(color, r) {
  const g = new THREE.Group(), m = lam(color);
  for (const [x, y, z] of [[0, 1, 0], [1.6, 1, 0.4], [-1.4, 1, 0.8], [0.3, 1, -1.6], [0.2, 2.5, 0.1]])
    g.add(at(new THREE.Mesh(new THREE.SphereGeometry(r, 7, 5), m), x * r, y * r, z * r));
  return g;
}
function fishItem(color) {
  const g = new THREE.Group(), m = new THREE.Mesh(fishGeo, lam(color));
  m.rotation.z = Math.PI / 2; m.position.y = 0.045; g.add(m);
  return g;
}
const ITEMS = {
  wood:    { name: 'Hout', height: 0.14, build() {
               const g = new THREE.Group(), cut = lam(0xd9b27a);
               const m = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.075, 0.45, 9), [lam(0x6b4526), cut, cut]);
               m.rotation.z = Math.PI / 2; m.position.y = 0.07; g.add(m); return g; } },
  meat:    { name: 'Vlees', food: 40, height: 0.06, build: () => steak(0x9b2f2f, 0xf0d8c8) },
  cooked:  { name: 'Gebakken vlees', food: 70, height: 0.06, build: () => steak(0x6b3a1e, 0xd9b48a) },
  bread:   { name: 'Brood', food: 30, height: 0.08, build() {
               const g = new THREE.Group(), m = at(new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 8), lam(0xc98a3e)), 0, 0.04, 0);
               m.scale.set(1.2, 0.45, 0.6); g.add(m); return g; } },
  pie:     { name: 'Taart', food: 60, height: 0.06, build() {
               const g = new THREE.Group();
               g.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.05, 16), lam(0xd9a05b)), 0, 0.025, 0),
                     at(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.012, 16), lam(0x8b1e3f)), 0, 0.052, 0));
               return g; } },
  apple:   { name: 'Appel', food: 12, height: 0.1, build() {
               const g = new THREE.Group();
               g.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), lam(0xc0281e)), 0, 0.045, 0),
                     at(new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.03, 4), lam(0x4a3020)), 0, 0.1, 0));
               return g; } },
  cheese:  { name: 'Kaas', food: 25, height: 0.07, build() {
               const g = new THREE.Group(), m = at(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.07, 3), lam(0xf2c94c)), 0, 0.035, 0);
               g.add(m); return g; } },
  blackberry: { name: 'Bramen', food: 8, height: 0.05, build: () => berryBunch(0x2a0d2e, 0.018) },
  blueberry:  { name: 'Bosbessen', food: 6, height: 0.04, build: () => berryBunch(0x34418f, 0.014) },
  fish:       { name: 'Vis', food: 25, height: 0.09, build: () => fishItem(0x8f9c8a) },
  cookedfish: { name: 'Gebakken vis', food: 55, height: 0.09, build: () => fishItem(0xb07a3e) },
  milk:     { name: 'Melk', food: 15, height: 0.2, build() {
                const g = new THREE.Group();
                g.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.16, 10), lam(0xf6f6f0)), 0, 0.08, 0),
                      at(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.035, 0.03, 10), lam(0xf6f6f0)), 0, 0.175, 0),
                      at(new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.02, 10), lam(0x2a6fd0)), 0, 0.2, 0));
                return g; } },
  wool:     { name: 'Wol', height: 0.16, build() {
                const g = new THREE.Group(), m = lam(0xf0ece2);
                for (const [x, y, z, r] of [[0, 0.07, 0, 0.08], [0.06, 0.06, 0.03, 0.06], [-0.05, 0.07, -0.03, 0.06], [0, 0.12, 0, 0.05]])
                  g.add(at(new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), m), x, y, z));
                return g; } },
  medicine: { name: 'Medicijn', food: 1, heal: 1, height: 0.06, build() {
                const g = new THREE.Group();
                g.add(at(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.08), lam(0xf4f4f4)), 0, 0.03, 0),
                      at(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.004, 0.018), lam(0xd02020)), 0, 0.062, 0),
                      at(new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.004, 0.06), lam(0xd02020)), 0, 0.062, 0));
                return g; } },
  icecream: { name: 'IJsje', food: 10, height: 0.17, build() {
                const g = new THREE.Group(), cone = at(new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.11, 10), lam(0xd9a45a)), 0, 0.055, 0);
                cone.rotation.x = Math.PI;
                g.add(cone, at(new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), lam(0xf2b8c8)), 0, 0.125, 0));
                return g; } },
  waffle:   { name: 'Wafel', food: 15, height: 0.03, build() {
                const g = new THREE.Group(); g.add(at(new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.025, 0.1), lam(0xe0a845)), 0, 0.0125, 0)); return g; } },
  sausage: { name: 'Worst', food: 35, height: 0.05, build() {
               const g = new THREE.Group(), m = at(new THREE.Mesh(new THREE.CapsuleGeometry(0.025, 0.14, 4, 8), lam(0x8b3a2a)), 0, 0.025, 0);
               m.rotation.z = Math.PI / 2; g.add(m); return g; } },
};
function makeItem(type, x, z, maxY = 10) {
  const spec = ITEMS[type], obj = spec.build();
  obj.position.set(x, supportHeight(x, z, maxY), z);
  const g = makeGrabbable(obj, spec.height);
  Object.assign(g, { name: spec.name, type, stack: true, food: spec.food || 0, heal: spec.heal || 0, armed: true });
  return g;
}

const fishGeo = mergeGeometries([
  (() => { const g = new THREE.SphereGeometry(0.06, 8, 6); g.scale(0.7, 0.9, 2.6); return g; })(),
  (() => { const g = new THREE.ConeGeometry(0.06, 0.1, 4); g.rotateX(Math.PI / 2); g.scale(0.3, 1, 1); g.translate(0, 0, -0.2); return g; })(),
]);

export {
  fishGeo, ITEMS, makeItem
};
