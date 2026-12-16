// Lives, hunger, coins, dying; the HUD that shows them.
import * as THREE from 'three';
import { camera, dolly, renderer } from '../core/engine.js';
import { _hv } from '../core/util.js';
import { resetWorld } from '../core/reset.js';
import { blip } from '../core/audio.js';
import { toast } from '../ui/hud.js';
import { buzz, grips } from './hands.js';
import { desktopLetGo, release } from '../interaction/grab.js';
import { menuOpen } from '../ui/menu.js';
import { makeItem } from '../items/items.js';
import { closeRing, removeGrabbable } from './inventory.js';

// ---------- Meat, hunger, lives ----------
const spawnMeat = (x, z) => makeItem('meat', x, z);

const MAX_LIVES = 3, HUNGER_RATE = 100 / 300;   // full to empty in 5 minutes
const STARVE_EVERY = 20;                         // at 0 hunger you lose a life every 20 s
const START_COINS = 10;
let coins = START_COINS;
let lives = MAX_LIVES, hunger = 100, starveTimer = 0, invuln = 0, dead = false, hurtFlash = 0;
const coinsEl = document.getElementById('coins');
const heartsEl = document.getElementById('hearts'), hungerEl = document.getElementById('hunger');
const deadEl = document.getElementById('dead'), statusEl = document.getElementById('status');

// VR status: a small panel low in your view, plus a red flash when you're hurt
const hudCanvas = document.createElement('canvas');
hudCanvas.width = 256; hudCanvas.height = 72;
const hudTex = new THREE.CanvasTexture(hudCanvas); hudTex.colorSpace = THREE.SRGBColorSpace;
const hud = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.045),
                           new THREE.MeshBasicMaterial({ map: hudTex, transparent: true, depthTest: false }));
hud.position.set(0, -0.3, -0.75); hud.rotation.x = -0.35; hud.renderOrder = 998; hud.visible = false;
camera.add(hud);
const deathCanvas = document.createElement('canvas');
deathCanvas.width = 512; deathCanvas.height = 160;
{ const c = deathCanvas.getContext('2d'); c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = 'bold 64px system-ui';
  c.fillText('Je bent dood…', 256, 80); c.font = '28px system-ui'; c.fillText('De wereld begint opnieuw', 256, 130); }
const deathTex = new THREE.CanvasTexture(deathCanvas); deathTex.colorSpace = THREE.SRGBColorSpace;
const deathPanel = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.25),
                                  new THREE.MeshBasicMaterial({ map: deathTex, transparent: true, depthTest: false }));
deathPanel.position.set(0, 0, -1.2); deathPanel.renderOrder = 1000; deathPanel.visible = false;
const redSphere = new THREE.Mesh(new THREE.SphereGeometry(0.25, 16, 12),
                                 new THREE.MeshBasicMaterial({ color: 0x990000, transparent: true, opacity: 0, side: THREE.BackSide, depthTest: false }));
redSphere.renderOrder = 999; redSphere.visible = false;
camera.add(deathPanel, redSphere);

let hudKey = '';
function drawStatus() {
  const key = lives + ':' + Math.ceil(hunger / 5) + ':' + coins;
  if (key === hudKey) return;
  hudKey = key;
  heartsEl.textContent = '♥'.repeat(lives) + '♡'.repeat(MAX_LIVES - lives);
  coinsEl.textContent = coins + ' munten';
  hungerEl.style.width = hunger + '%';
  hungerEl.style.background = hunger < 25 ? '#e04030' : '#e0a030';
  const c = hudCanvas.getContext('2d');
  c.clearRect(0, 0, 256, 72);
  c.fillStyle = 'rgba(0,0,0,0.55)'; c.beginPath(); c.roundRect(0, 0, 256, 72, 14); c.fill();
  c.font = '30px system-ui'; c.fillStyle = '#e23b3b';
  c.fillText('♥'.repeat(lives) + '♡'.repeat(MAX_LIVES - lives), 12, 34);
  c.font = 'bold 24px system-ui'; c.fillStyle = '#ffd34d'; c.textAlign = 'right';
  c.fillText(coins + ' munten', 244, 32); c.textAlign = 'left';
  c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(12, 46, 232, 14);
  c.fillStyle = hunger < 25 ? '#e04030' : '#e0a030'; c.fillRect(12, 46, 232 * hunger / 100, 14);
  hudTex.needsUpdate = true;
}

function spendCoins(n) { coins -= n; }
function earnCoins(n) { coins += n; }
function hurtPlayer(from) {
  if (invuln > 0 || dead) return;
  lives--; invuln = 2; hurtFlash = 1;
  blip(240, 110, 0.25, 0.7, 'triangle');
  for (const grip of grips) buzz(grip, 1.0, 250);
  if (from) {                                // knocked back
    camera.getWorldPosition(_hv);
    const dx = _hv.x - from.x, dz = _hv.z - from.z, d = Math.hypot(dx, dz) || 1;
    dolly.position.x += dx / d * 1.2; dolly.position.z += dz / d * 1.2;
  }
  if (lives <= 0) die();
  drawStatus();
}
function die() {
  dead = true;
  deadEl.hidden = false;
  deathPanel.visible = renderer.xr.isPresenting;
  closeRing(false);
  grips.forEach(release);
  desktopLetGo('drop');
  setTimeout(() => { resetWorld(); }, 3000);
}
function resetSurvival() {
  lives = MAX_LIVES; hunger = 100; starveTimer = 0; invuln = 0; hurtFlash = 0; coins = START_COINS;
  dead = false; deadEl.hidden = true; deathPanel.visible = false;
  drawStatus();
}
function eat(g) {
  hunger = Math.min(100, hunger + g.food);
  if (g.heal && lives < MAX_LIVES) { lives = Math.min(MAX_LIVES, lives + g.heal); toast('+1 leven'); }
  for (let i = 0; i < 3; i++) setTimeout(() => blip(300 + Math.random() * 200, 150, 0.08, 0.4, 'square'), i * 150);
  if (g.held && g.held !== camera) buzz(g.held, 0.3, 60);
  removeGrabbable(g);
  drawStatus();
}

const mouth = new THREE.Vector3();
function updateSurvival(dt) {
  invuln = Math.max(0, invuln - dt);
  if (!dead && !menuOpen) {
    hunger = Math.max(0, hunger - HUNGER_RATE * dt);
    if (hunger <= 0) {
      starveTimer += dt;
      if (starveTimer >= STARVE_EVERY) { starveTimer = 0; hurtPlayer(null); }
    } else starveTimer = 0;
  }
  // VR: bring meat to your mouth to eat it
  if (renderer.xr.isPresenting && !dead) {
    camera.getWorldPosition(mouth); mouth.y -= 0.1;
    for (const grip of grips) {
      const g = grip.userData.held;
      if (g && g.food && g.obj.getWorldPosition(_hv).distanceTo(mouth) < 0.18) eat(g);
    }
  }
  hurtFlash = Math.max(0, hurtFlash - dt * 1.5);
  const red = dead ? 0.8 : hurtFlash * 0.55;
  redSphere.material.opacity = red; redSphere.visible = red > 0.01;
  hud.visible = renderer.xr.isPresenting;
  statusEl.hidden = renderer.xr.isPresenting;
  drawStatus();
}
drawStatus();

export {
  coins, dead, drawStatus, earnCoins, eat, hurtPlayer, resetSurvival, spawnMeat, spendCoins,
  updateSurvival
};
