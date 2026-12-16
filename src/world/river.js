// River water surface, bridge and the path to it.
import * as THREE from 'three';
import { scene } from '../core/engine.js';
import { mat } from '../core/materials.js';
import { box } from './layout.js';
import { BRIDGE_HALF, BRIDGE_Z, RIVER, riverX, WATER_Y } from './terrain.js';
import { surface } from './interior.js';

// ---------- The river: water surface, bridge, path ----------
const rippleCanvas = document.createElement('canvas');
rippleCanvas.width = rippleCanvas.height = 64;
{ const c = rippleCanvas.getContext('2d');
  c.fillStyle = '#c8d2d8'; c.fillRect(0, 0, 64, 64);
  c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 1.5;
  for (let i = 0; i < 9; i++) { const x = (i * 23) % 64, y = (i * 37) % 64; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 3, y + 10); c.stroke(); } }
const rippleTex = new THREE.CanvasTexture(rippleCanvas);
rippleTex.wrapS = rippleTex.wrapT = THREE.RepeatWrapping; rippleTex.colorSpace = THREE.SRGBColorSpace;
const riverWater = (() => {
  const pos = [], uv = [], idx = [];
  let n = 0;
  for (let z = -130; z <= 130; z += 1.5, n++) {
    const x = riverX(z), hw = RIVER.w + 0.4;
    pos.push(x - hw, WATER_Y, z, x + hw, WATER_Y, z);
    uv.push(0, z / 5, 2, z / 5);
    if (n > 0) { const a = (n - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshPhongMaterial({ color: 0x4a86ad, map: rippleTex, specular: 0x88aacc, shininess: 60,
                                                            transparent: true, opacity: 0.8, depthWrite: false }));
  m.renderOrder = 1;
  scene.add(m);
  return m;
})();
{
  const bx = riverX(BRIDGE_Z);
  surface(box(BRIDGE_HALF * 2, 0.1, 1.8, bx, 0.05, BRIDGE_Z, mat.wood, false));   // deck, top at 0.1
  for (const sz of [-0.88, 0.88]) {
    box(BRIDGE_HALF * 2, 0.07, 0.07, bx, 0.9, BRIDGE_Z + sz, mat.wood);          // rails (you can't fall off)
    for (let k = -2; k <= 2; k++) box(0.08, 0.9, 0.08, bx + k * BRIDGE_HALF / 2.05, 0.45, BRIDGE_Z + sz, mat.wood, false);
  }
  for (let k = -4; k <= 4; k++) box(0.04, 0.012, 1.8, bx + k * BRIDGE_HALF / 4.4, 0.104, BRIDGE_Z, mat.trunk, false);   // plank seams
  const east = bx + BRIDGE_HALF, west = bx - BRIDGE_HALF;
  for (const [x0, x1] of [[east, -3], [west - 6, west]]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, 1.3), mat.path);
    p.rotation.x = -Math.PI / 2; p.position.set((x0 + x1) / 2, 0.006, BRIDGE_Z);
    scene.add(p);
  }
}

export {
  riverWater
};
