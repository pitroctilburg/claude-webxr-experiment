// Shared materials for the house, ground and forest.
import * as THREE from 'three';

// ---------- Materials ----------
const mat = {
  grass:  new THREE.MeshLambertMaterial({ color: 0x4f7a3a }),
  path:   new THREE.MeshLambertMaterial({ color: 0x8a6e4b }),
  wall:   new THREE.MeshLambertMaterial({ color: 0xb5835a }),
  wallIn: new THREE.MeshLambertMaterial({ color: 0xe8d5b5 }),
  roof:   new THREE.MeshLambertMaterial({ color: 0x7a2e25, side: THREE.DoubleSide }),
  floor:  new THREE.MeshLambertMaterial({ color: 0x9c6b3e }),
  wood:   new THREE.MeshLambertMaterial({ color: 0x6b4428 }),
  bed:    new THREE.MeshLambertMaterial({ color: 0x3f6aa0 }),
  pillow: new THREE.MeshLambertMaterial({ color: 0xf2f2f2 }),
  rug:    new THREE.MeshLambertMaterial({ color: 0xa03b3b }),
  trunk:  new THREE.MeshLambertMaterial({ color: 0x5a3d26 }),
  leaves: new THREE.MeshLambertMaterial({ color: 0x2f5d2e }),
  lamp:   new THREE.MeshBasicMaterial({ color: 0xffd98a }),
  stone:  new THREE.MeshLambertMaterial({ color: 0x777777 }),
};

export {
  mat
};
