// On-screen texts: help, crosshair, action label, short messages (desktop and VR).
import * as THREE from 'three';
import { camera, renderer } from '../core/engine.js';

const hint = document.getElementById('hint');
const crosshair = document.getElementById('crosshair');

const actionLabel = document.getElementById('action');

let toastTimer = 0;
const toastEl = document.getElementById('toast');
function toast(msg) {
  if (renderer.xr.isPresenting) { showVrToast(msg); return; }
  toastEl.textContent = msg; toastEl.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove('show'), 1600);
}

// VR: short messages low in your view
const vrToastCanvas = document.createElement('canvas');
vrToastCanvas.width = 512; vrToastCanvas.height = 64;
const vrToastTex = new THREE.CanvasTexture(vrToastCanvas); vrToastTex.colorSpace = THREE.SRGBColorSpace;
const vrToast = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.04), new THREE.MeshBasicMaterial({ map: vrToastTex, transparent: true, depthTest: false }));
vrToast.position.set(0, -0.1, -0.7); vrToast.renderOrder = 1002; vrToast.visible = false;
camera.add(vrToast);
let vrToastTimer = 0;
function showVrToast(msg) {
  const c = vrToastCanvas.getContext('2d');
  c.clearRect(0, 0, 512, 64);
  c.fillStyle = 'rgba(0,0,0,0.6)'; c.beginPath(); c.roundRect(0, 0, 512, 64, 16); c.fill();
  c.fillStyle = '#fff'; c.font = '30px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(msg, 256, 33, 490);
  vrToastTex.needsUpdate = true; vrToast.visible = true;
  clearTimeout(vrToastTimer); vrToastTimer = setTimeout(() => (vrToast.visible = false), 1800);
}

export {
  actionLabel, crosshair, hint, toast
};
