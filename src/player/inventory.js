// Inventory: hotbar (desktop) and ring (VR), stacks, putting things in your hand.
import * as THREE from 'three';
import { camera, scene } from '../core/engine.js';
import { V } from '../core/util.js';
import { toast } from '../ui/hud.js';
import { grabbables } from '../interaction/grabbables.js';
import { buzz, grips, handParent } from './hands.js';
import { _p, desktopPickUp, dropGhost } from '../interaction/grab.js';
import { menuOpen } from '../ui/menu.js';
import { axe } from '../items/axe.js';
import { ITEMS, makeItem } from '../items/items.js';

const ITEM_HAND_QUAT = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(1, 0, 0), V(0, 0, -1), V(0, 1, 0)));
const ITEM_HAND_POS = V(0, 0, -0.03);       // plant/candle stand on top of your fist

// ---------- Inventory: 3 slots (+ whatever is in your hand) ----------
const SLOTS = 5;
const inventory = new Array(SLOTS).fill(null);
const hotbar = document.getElementById('hotbar');

function detach(g) {
  if (!g.held) return;
  if (g.held === camera) dropGhost();
  g.held.userData.held = null;
  g.held = null;
}
function storeItem(g, slot) {
  detach(g);
  g.obj.removeFromParent();
  g.stored = true; g.resting = true; g.vel.set(0, 0, 0);
  inventory[slot] = g;
  updateHotbar();
}

function putInHand(g, grip) {
  handParent(grip, g).add(g.obj);
  g.obj.position.copy(g.handPos || ITEM_HAND_POS);
  g.obj.quaternion.copy(g.handQuat || ITEM_HAND_QUAT);
  g.held = grip; g.resting = false; grip.userData.held = g;
  g.obj.updateMatrixWorld(true);
  g.obj.getWorldPosition(g.lastPos); g.vel.set(0, 0, 0);
}
function giveTo(g, holder) {
  g.stored = false;
  if (holder === camera) desktopPickUp(g); else putInHand(g, holder);
  updateHotbar();
}
// Choose a slot: take what is in it, and put what you were holding in its place
function swapAt(slot, holder) {
  const item = inventory[slot], hand = holder.userData.held;
  if (!item && !hand) return;
  if (isStack(item)) {
    if (hand && hand.type === item.type) {             // same kind: put it back on the stack
      if (item.count < MAX_STACK) { item.count++; removeGrabbable(hand); }
      updateHotbar(); return;
    }
    item.count--;                                       // take one off the stack
    if (item.count === 0) inventory[slot] = null;
    if (hand && !stash(hand, slot)) {                   // no room for what you hold: undo
      item.count++; inventory[slot] = item; updateHotbar(); toast('Je inventory zit vol'); return;
    }
    giveTo(makeItem(item.type, 0, 0), holder);
    updateHotbar(); return;
  }
  inventory[slot] = null;
  if (hand) stash(hand, slot);
  if (item) giveTo(item, holder);
  updateHotbar();
}
// Stackable things (wood, food) are kept as { type, count } — up to MAX_STACK per slot
const MAX_STACK = 100;
const isStack = e => !!e && e.count !== undefined;
function addToInventory(type, n = 1) {      // returns how many fitted
  let left = n;
  for (const e of inventory) if (isStack(e) && e.type === type && left > 0) {
    const k = Math.min(left, MAX_STACK - e.count); e.count += k; left -= k;
  }
  for (let i = 0; i < SLOTS && left > 0; i++) if (!inventory[i]) {
    const k = Math.min(left, MAX_STACK); inventory[i] = { type, count: k }; left -= k;
  }
  updateHotbar();
  return n - left;
}
const heldItems = () => [camera, ...grips].map(h => h.userData.held).filter(Boolean);
function countOf(type) {                    // in your inventory and in your hands
  let n = 0;
  for (const e of inventory) if (isStack(e) && e.type === type) n += e.count;
  for (const g of heldItems()) if (g.type === type) n++;
  return n;
}
function takeItems(type, n) {               // inventory first, then your hands; returns how many
  let left = n;
  for (let i = SLOTS - 1; i >= 0 && left > 0; i--) {
    const e = inventory[i];
    if (!isStack(e) || e.type !== type) continue;
    const k = Math.min(left, e.count); e.count -= k; left -= k;
    if (e.count === 0) inventory[i] = null;
  }
  for (const g of heldItems()) if (left > 0 && g.type === type) { removeGrabbable(g); left--; }
  updateHotbar();
  return n - left;
}
// Put a loose/held thing into the inventory (stack, preferred slot, or first free). false = full
function stash(g, prefer = -1) {
  if (g.stack) {
    const e = inventory.find(e => isStack(e) && e.type === g.type && e.count < MAX_STACK);
    if (e) { e.count++; removeGrabbable(g); return true; }
  }
  const slot = prefer >= 0 && !inventory[prefer] ? prefer : inventory.indexOf(null);
  if (slot < 0) return false;
  if (g.stack) { inventory[slot] = { type: g.type, count: 1 }; removeGrabbable(g); }
  else storeItem(g, slot);
  return true;
}
function storeFirstFree(holder) {           // returns 'stored', 'full' or 'empty-hand'
  const g = holder.userData.held;
  if (!g) return 'empty-hand';
  if (!stash(g)) { toast('Je inventory zit vol'); return 'full'; }
  return 'stored';
}
const entryName = e => isStack(e) ? `${ITEMS[e.type].name} ×${e.count}` : e.name;
function updateHotbar() {
  hotbar.innerHTML = inventory.map((e, i) => `<span>${i + 1} ${e ? entryName(e) : '—'}</span>`).join('') +
    '<span class="key">R: opbergen</span>';
}
storeItem(axe, 0);                          // you start with the axe in your inventory

// Haptics helper for a grip (controller)
const gripFor = hand => grips.find(g => g.userData.source?.handedness === hand);

// Right stick click: put what's in your hand away (right hand first, otherwise the left)
function storeFromHands() {
  const right = gripFor('right'), left = gripFor('left');
  const holder = right?.userData.held ? right : left?.userData.held ? left : null;
  if (!holder) return;
  const r = storeFirstFree(holder);
  if (r === 'full') { buzz(holder, 0.6, 60); setTimeout(() => buzz(holder, 0.6, 60), 140); }
  else buzz(holder, 0.3, 40);
}

// VR: hold B to show a ring of 3 slices at your right hand; point (hand or stick) and let go to choose
const inv = { ringOpen: false, hover: -1, stick: [0, 0] };
const ring = new THREE.Group();
ring.visible = false;
scene.add(ring);
const SLICE = (Math.PI * 2) / SLOTS;
const sliceCenter = i => Math.PI / 2 + i * SLICE;           // 0 = top, then counter-clockwise
const slices = [], iconHolders = [];
for (let i = 0; i < SLOTS; i++) {
  const m = new THREE.Mesh(
    new THREE.RingGeometry(0.035, 0.15, 20, 1, sliceCenter(i) - SLICE / 2 + 0.04, SLICE - 0.08),
    new THREE.MeshBasicMaterial({ color: 0x1e2a1e, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }));
  ring.add(m); slices.push(m);
  const holder = new THREE.Group();
  holder.position.set(Math.cos(sliceCenter(i)) * 0.1, Math.sin(sliceCenter(i)) * 0.1, 0.02);
  ring.add(holder); iconHolders.push(holder);
}
function countSprite(n) {
  const c = document.createElement('canvas'); c.width = 64; c.height = 32;
  const x = c.getContext('2d');
  x.font = 'bold 26px system-ui'; x.textAlign = 'center'; x.fillStyle = '#fff';
  x.strokeStyle = '#000'; x.lineWidth = 4; x.strokeText('×' + n, 32, 25); x.fillText('×' + n, 32, 25);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false }));
  sp.scale.set(0.04, 0.02, 1); sp.position.set(0, -0.035, 0.01); sp.renderOrder = 1001;
  return sp;
}
function makeIcon(g) {                      // small spinning copy of the item
  const clone = g.obj.clone(true);
  const lights = [];
  clone.traverse(o => { if (o.isLight) lights.push(o); });
  lights.forEach(l => l.removeFromParent());
  clone.position.set(0, 0, 0); clone.rotation.set(0, 0, 0); clone.scale.set(1, 1, 1);
  clone.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(clone), size = box.getSize(new THREE.Vector3());
  const k = 0.06 / Math.max(size.x, size.y, size.z);
  clone.scale.setScalar(k);
  clone.position.copy(box.getCenter(new THREE.Vector3())).multiplyScalar(-k);
  const pivot = new THREE.Group();
  pivot.add(clone);
  return pivot;
}
function openRing() {
  const right = gripFor('right');
  if (!right || menuOpen) return;
  inv.ringOpen = true; inv.hover = -1;
  right.getWorldPosition(ring.position);
  ring.lookAt(camera.getWorldPosition(_p));
  iconHolders.forEach((h, i) => {
    h.clear();
    const e = inventory[i];
    if (!e) return;
    h.add(makeIcon(isStack(e) ? { obj: ITEMS[e.type].build() } : e));
    if (isStack(e)) h.add(countSprite(e.count));
  });
  slices.forEach(m => m.material.color.setHex(0x1e2a1e));
  ring.visible = true;
}
function closeRing(apply) {
  if (!inv.ringOpen) return;
  inv.ringOpen = false; ring.visible = false;
  const right = gripFor('right');
  if (apply && inv.hover >= 0 && right) swapAt(inv.hover, right);
}
const _rl = new THREE.Vector3();
function ringSelection() {
  let angle = null;
  const [sx, sy] = inv.stick;
  if (Math.hypot(sx, sy) > 0.5) angle = Math.atan2(-sy, sx);     // stick up = top slice
  else {
    const right = gripFor('right');
    if (right) {
      ring.worldToLocal(right.getWorldPosition(_rl));
      if (Math.hypot(_rl.x, _rl.y) > 0.035) angle = Math.atan2(_rl.y, _rl.x);
    }
  }
  if (angle === null) return -1;
  const a = ((angle - Math.PI / 2) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
  return Math.round(a / SLICE) % SLOTS;
}
function updateRing(dt) {
  if (!inv.ringOpen) return;
  const sel = ringSelection();
  if (sel !== inv.hover) {
    inv.hover = sel;
    slices.forEach((m, i) => m.material.color.setHex(i === sel ? 0x4f8a48 : 0x1e2a1e));
    if (sel >= 0) buzz(gripFor('right'), 0.15, 20);
  }
  iconHolders.forEach(h => h.children[0] && !h.children[0].isSprite && (h.children[0].rotation.y += dt * 1.2));
}

function removeGrabbable(g) {
  detach(g);
  g.obj.removeFromParent();
  const s = inventory.indexOf(g); if (s >= 0) inventory[s] = null;
  grabbables.splice(grabbables.indexOf(g), 1);
  updateHotbar();
}

export {
  addToInventory, closeRing, countOf, detach, giveTo, hotbar, inv, inventory, isStack, MAX_STACK,
  openRing, removeGrabbable, ring, stash, storeFirstFree, storeFromHands, storeItem, swapAt,
  takeItems, updateRing
};
