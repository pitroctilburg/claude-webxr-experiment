// The menu (desktop: M, VR: Y).
import * as THREE from 'three';
import { camera, renderer, scene } from '../core/engine.js';
import { resetWorld } from '../core/reset.js';
import { actionLabel, hint } from './hud.js';
import { controllers, rays } from '../player/hands.js';
import { _p, _q } from '../interaction/grab.js';

// ---------- Menu (desktop: M, VR: A) ----------
// The Quest menu (≡) button is reserved by the system and never reaches WebXR pages, so A opens this menu.
let menuOpen = false;
const menuEl = document.getElementById('menu');
const VR_ITEMS = [
  { label: 'Scene resetten',  action: 'reset' },
  { label: 'Pagina herladen', action: 'reload' },
  { label: 'VR verlaten',     action: 'exitvr' },
  { label: 'Sluiten',         action: 'resume' },
];

function runMenuAction(action) {
  if (action === 'reset') { resetWorld(); closeMenu(); }
  else if (action === 'reload') location.reload();
  else if (action === 'exitvr') { closeMenu(); renderer.xr.getSession()?.end(); }
  else closeMenu();
}
function toggleMenu() { menuOpen ? closeMenu() : openMenu(); }
function openMenu() {
  menuOpen = true;
  if (renderer.xr.isPresenting) {
    placeVrMenu();
    vrMenu.visible = true;
    rays.forEach(r => (r.visible = true));
  } else {
    menuEl.hidden = false;
    hint.style.display = 'none';
    actionLabel.textContent = '';
    document.exitPointerLock?.();
  }
}
function closeMenu() {
  menuOpen = false;
  menuEl.hidden = true;
  vrMenu.visible = false;
  rays.forEach(r => (r.visible = false));
  if (!renderer.xr.isPresenting && document.pointerLockElement !== renderer.domElement) hint.style.display = '';
}
menuEl.addEventListener('click', e => {
  const action = e.target.dataset?.action;
  if (!action) return;
  if (action === 'resume') { closeMenu(); renderer.domElement.requestPointerLock()?.catch?.(() => {}); }
  else runMenuAction(action);
});

// VR menu: a panel drawn on a canvas, pointed at with controller rays, chosen with the trigger
const MENU_W = 512, ROW_H = 84, TITLE_H = 90, MENU_H = TITLE_H + ROW_H * VR_ITEMS.length + 20;
const menuCanvas = document.createElement('canvas');
menuCanvas.width = MENU_W; menuCanvas.height = MENU_H;
const menuTex = new THREE.CanvasTexture(menuCanvas);
menuTex.colorSpace = THREE.SRGBColorSpace;
const vrMenu = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.6 * MENU_H / MENU_W),
                              new THREE.MeshBasicMaterial({ map: menuTex, transparent: true }));
vrMenu.visible = false;
scene.add(vrMenu);
let menuHover = -1;

function drawVrMenu() {
  const c = menuCanvas.getContext('2d');
  c.clearRect(0, 0, MENU_W, MENU_H);
  c.fillStyle = 'rgba(20, 28, 20, 0.9)';
  c.beginPath(); c.roundRect(0, 0, MENU_W, MENU_H, 28); c.fill();
  c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = 'bold 40px system-ui, sans-serif';
  c.fillText('Menu', MENU_W / 2, TITLE_H / 2 + 6);
  c.font = '32px system-ui, sans-serif';
  VR_ITEMS.forEach((item, i) => {
    const y = TITLE_H + i * ROW_H;
    c.fillStyle = i === menuHover ? '#6aa962' : '#3f6a3a';
    c.beginPath(); c.roundRect(28, y + 8, MENU_W - 56, ROW_H - 16, 14); c.fill();
    c.fillStyle = '#fff';
    c.fillText(item.label, MENU_W / 2, y + ROW_H / 2);
  });
  menuTex.needsUpdate = true;
}
drawVrMenu();

function placeVrMenu() {
  camera.getWorldPosition(_p);
  camera.getWorldDirection(_q); _q.y = 0; _q.normalize();
  vrMenu.position.copy(_p).addScaledVector(_q, 0.8).add(new THREE.Vector3(0, -0.1, 0));
  vrMenu.lookAt(_p.x, vrMenu.position.y, _p.z);
}

for (const ctrl of controllers) ctrl.addEventListener('select', () => {
  if (menuOpen && ctrl.userData.hover >= 0) runMenuAction(VR_ITEMS[ctrl.userData.hover].action);
});
const menuRay = new THREE.Raycaster();
const _rot = new THREE.Matrix4();
function updateVrMenu() {
  if (!menuOpen || !renderer.xr.isPresenting) return;
  let hover = -1;
  controllers.forEach((ctrl, i) => {
    _rot.extractRotation(ctrl.matrixWorld);
    menuRay.ray.origin.setFromMatrixPosition(ctrl.matrixWorld);
    menuRay.ray.direction.set(0, 0, -1).applyMatrix4(_rot);
    const hit = menuRay.intersectObject(vrMenu)[0];
    ctrl.userData.hover = -1;
    rays[i].scale.z = hit ? hit.distance : 1.5;
    if (hit) {
      const row = Math.floor(((1 - hit.uv.y) * MENU_H - TITLE_H) / ROW_H);
      if (row >= 0 && row < VR_ITEMS.length) { ctrl.userData.hover = row; hover = row; }
    }
  });
  if (hover !== menuHover) { menuHover = hover; drawVrMenu(); }
}

export {
  _rot, closeMenu, menuOpen, toggleMenu, updateVrMenu
};
