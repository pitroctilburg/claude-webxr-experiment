// The market: stalls, prices, buying and selling.
import * as THREE from 'three';
import { camera, renderer, scene } from '../core/engine.js';
import { _hv, at, lam } from '../core/util.js';
import { mat } from '../core/materials.js';
import { head } from '../core/state.js';
import { blip, resumeAudio } from '../core/audio.js';
import { actionLabel, toast } from '../ui/hud.js';
import { box, circleColliders, MARKET, ROAD_Z } from './layout.js';
import { surface } from './interior.js';
import { controllers, rays } from '../player/hands.js';
import { CENTER, desktop } from '../interaction/grab.js';
import { _rot, menuOpen } from '../ui/menu.js';
import { ITEMS, makeItem } from '../items/items.js';
import { addToInventory, countOf, takeItems } from '../player/inventory.js';
import { coins, drawStatus, earnCoins, spendCoins } from '../player/survival.js';

// ---------- Market: food stalls and other shops ----------
const shops = [], shopPanels = [];
const shopHover = { desktop: null };
const PANEL_W = 512, PANEL_H = 384, ROW0 = 90, ROW_STEP = 76, ROW_HT = 68;
const marketFloor = new THREE.Mesh(new THREE.PlaneGeometry(MARKET.x1 - MARKET.x0, MARKET.z1 - MARKET.z0), lam(0xb3a07e));
marketFloor.rotation.x = -Math.PI / 2;
marketFloor.position.set((MARKET.x0 + MARKET.x1) / 2, 0.004, (MARKET.z0 + MARKET.z1) / 2);
scene.add(marketFloor);

function makeShop(name, color, cx, cz, offers) {
  const face = Math.sign(ROAD_Z - cz);              // the stall faces the road
  const colorMat = lam(color);
  surface(box(2.4, 1.0, 0.7, cx, 0.5, cz, mat.wood));
  box(2.5, 0.05, 0.8, cx, 1.025, cz, colorMat, false);
  for (const sx of [-1.2, 1.2]) for (const dz of [0.35, -1.4])
    box(0.09, 2.6, 0.09, cx + sx, 1.3, cz + face * dz, mat.wood, false);
  const awning = box(2.9, 0.06, 2.3, cx, 2.62, cz - face * 0.5, colorMat, false);
  awning.rotation.x = face * 0.12;
  // the vendor behind the counter
  const skin = lam(0xe0b08a), body = at(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.9, 10), lam(0xf2f2f2)), cx - 0.3, 0.95, cz - face * 0.75);
  const head = at(new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), skin), cx - 0.3, 1.55, cz - face * 0.75);
  const apron = at(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.5, 0.02), colorMat), cx - 0.3, 0.95, cz - face * (0.75 - 0.23));
  scene.add(body, head, apron);
  circleColliders.push({ x: cx - 0.3, z: cz - face * 0.75, r: 0.3 });
  // the sign board you point at to buy/sell
  const sx = cx + 1.95, sz = cz + face * 0.2;
  box(0.08, 1.1, 0.08, sx, 0.55, sz, mat.wood, false);
  circleColliders.push({ x: sx, z: sz, r: 0.1 });
  const canvas = document.createElement('canvas'); canvas.width = PANEL_W; canvas.height = PANEL_H;
  const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace;
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.9), new THREE.MeshBasicMaterial({ map: tex }));
  panel.position.set(sx, 1.55, sz + face * 0.03);
  panel.rotation.y = face > 0 ? 0 : Math.PI;
  const back = box(1.26, 0.96, 0.03, sx, 1.55, sz - face * 0.0, mat.wood, false);
  scene.add(panel);
  const shop = { name, color, cx, cz, face, offers, panel, canvas, tex, hover: -1, msg: '', msgUntil: 0, key: '' };
  panel.userData.shop = shop;
  shops.push(shop); shopPanels.push(panel);
  drawShop(shop);
  return shop;
}
function drawShop(s) {
  const c = s.canvas.getContext('2d');
  c.fillStyle = '#2b2118'; c.fillRect(0, 0, PANEL_W, PANEL_H);
  c.fillStyle = '#' + new THREE.Color(s.color).getHexString(); c.fillRect(0, 0, PANEL_W, 76);
  c.fillStyle = '#fff'; c.font = 'bold 40px system-ui'; c.textBaseline = 'middle';
  c.fillText(s.name, 20, 40);
  c.font = 'bold 26px system-ui'; c.fillStyle = '#ffe58a'; c.textAlign = 'right';
  c.fillText(coins + ' munten', PANEL_W - 18, 42); c.textAlign = 'left';
  s.offers.forEach((o, r) => {
    const y = ROW0 + r * ROW_STEP;
    c.fillStyle = r === s.hover ? '#5f8a3a' : '#43362a';
    c.beginPath(); c.roundRect(14, y, PANEL_W - 28, ROW_HT, 10); c.fill();
    c.fillStyle = '#fff'; c.font = '27px system-ui';
    c.fillText(o.label(), 30, y + ROW_HT / 2 + 1);
  });
  if (s.msg && performance.now() < s.msgUntil) {
    c.fillStyle = '#ffd34d'; c.font = 'bold 26px system-ui'; c.textAlign = 'center';
    c.fillText(s.msg, PANEL_W / 2, PANEL_H - 30); c.textAlign = 'left';
  }
  s.tex.needsUpdate = true;
}
const nm = t => ITEMS[t].name.toLowerCase();
const buy = (type, price) => ({
  label: () => `Koop ${nm(type)} — ${price} munt${price > 1 ? 'en' : ''}`,
  run(s) {
    if (coins < price) return 'Te weinig munten';
    spendCoins(price);
    if (!addToInventory(type, 1)) { makeItem(type, s.cx + (Math.random() - 0.5) * 1.6, s.cz, 1.2); return 'Inventory vol: ligt op de toonbank'; }
    return `Gekocht: ${nm(type)}`;
  } });
const sell = (type, price, all) => ({
  label: () => all ? `Verkoop al je ${nm(type)} (${countOf(type)}) — ${countOf(type) * price}`
                   : `Verkoop 1 ${nm(type)} — ${price} munt${price > 1 ? 'en' : ''}`,
  run() {
    const n = takeItems(type, all ? countOf(type) : 1);
    if (!n) return `Je hebt geen ${nm(type)}`;
    earnCoins(n * price);
    return `Verkocht: ${n} ${nm(type)} (+${n * price})`;
  } });
const cookOf = (raw, cooked) => ({
  label: () => `Bak je ${nm(raw)} — 1 munt (je hebt ${countOf(raw)})`,
  run(s) {
    if (!countOf(raw)) return `Je hebt geen ${nm(raw)}`;
    if (coins < 1) return 'Te weinig munten';
    spendCoins(1); takeItems(raw, 1);
    if (!addToInventory(cooked, 1)) makeItem(cooked, s.cx, s.cz, 1.2);
    return 'Lekker gebakken!';
  } });
// three food stalls on one side of the road, two other shops on the other
makeShop('Bakker', 0xc77d2e, 30, 5.2, [buy('bread', 3), buy('pie', 8)]);
makeShop('Fruit & kaas', 0x4f9a3c, 36.5, 5.2, [buy('apple', 1), buy('cheese', 4), sell('blackberry', 1, true)]);
makeShop('Grill', 0xb8382c, 43, 5.2, [buy('sausage', 4), cookOf('meat', 'cooked'), cookOf('fish', 'cookedfish')]);
makeShop('IJssalon', 0xe07aa8, 17.5, 5.2, [buy('icecream', 2), buy('waffle', 3)]);
makeShop('Apotheek', 0x2f9a6a, 23.5, 5.2, [buy('medicine', 15)]);
makeShop('Visboer', 0x2e6f9e, 26, 14.8, [sell('fish', 3), sell('fish', 3, true), buy('fish', 4)]);
makeShop('Houthandel', 0x7a5530, 32, 14.8, [sell('wood', 2), sell('wood', 2, true)]);
makeShop('Slager', 0x9c2a3a, 40, 14.8, [sell('meat', 3), sell('meat', 3, true), buy('meat', 5)]);

function useOffer({ shop, row }) {
  resumeAudio?.();
  const msg = shop.offers[row].run(shop);
  shop.msg = msg; shop.msgUntil = performance.now() + 2200;
  const ok = !/^(Te weinig|Je hebt geen)/.test(msg);
  ok ? blip(900, 1300, 0.12, 0.3, 'triangle') : blip(220, 160, 0.18, 0.3, 'square');
  if (!renderer.xr.isPresenting) toast(msg);       // in VR the sign shows it
  drawStatus();
}
const shopRay = new THREE.Raycaster();
shopRay.far = 4;
function panelRow(hit) {
  const py = (1 - hit.uv.y) * PANEL_H, r = Math.floor((py - ROW0) / ROW_STEP);
  const s = hit.object.userData.shop;
  return r >= 0 && r < s.offers.length && py - ROW0 - r * ROW_STEP < ROW_HT ? { shop: s, row: r } : null;
}
function updateShops() {
  for (const s of shops) s.hover = -1;
  shopHover.desktop = null;
  camera.getWorldPosition(_hv);
  const near = shops.some(s => Math.hypot(s.cx - _hv.x, s.cz - _hv.z) < 8);
  if (renderer.xr.isPresenting) {
    controllers.forEach((ctrl, i) => {
      ctrl.userData.shop = null;
      if (menuOpen) return;
      let hit = null;
      if (near) {
        _rot.extractRotation(ctrl.matrixWorld);
        shopRay.ray.origin.setFromMatrixPosition(ctrl.matrixWorld);
        shopRay.ray.direction.set(0, 0, -1).applyMatrix4(_rot);
        hit = shopRay.intersectObjects(shopPanels)[0];
      }
      const sel = hit && panelRow(hit);
      rays[i].visible = !!hit;
      if (hit) rays[i].scale.z = hit.distance;
      if (sel) { ctrl.userData.shop = sel; sel.shop.hover = sel.row; }
    });
  } else if (near && document.pointerLockElement === renderer.domElement && !menuOpen) {
    shopRay.setFromCamera(CENTER, camera);
    const hit = shopRay.intersectObjects(shopPanels)[0];
    const sel = hit && panelRow(hit);
    if (sel) {
      shopHover.desktop = sel; sel.shop.hover = sel.row;
      actionLabel.textContent = 'Klik: ' + sel.shop.offers[sel.row].label();
      if (desktop.ghost) desktop.ghost.visible = false;
    }
  }
  if (!near) return;
  const now = performance.now();
  for (const s of shops) {
    const key = s.hover + '|' + coins + '|' + s.offers.map(o => o.label()).join() + '|' + (now < s.msgUntil ? s.msg : '');
    if (key !== s.key) { s.key = key; drawShop(s); }
  }
}

export {
  buy, makeShop, sell, shopHover, updateShops, useOffer
};
