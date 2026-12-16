// The cabin.

// ---------- House ----------
const H = { x: 0, z: -6, w: 6, d: 5, h: 2.6, t: 0.15 };
const front = H.z + H.d / 2, back = H.z - H.d / 2;
const left = H.x - H.w / 2, right = H.x + H.w / 2;
const door = { w: 1.2, h: 2.15 };
const win = { w: 1.6, y0: 1.0, y1: 1.9 };

export {
  back, door, front, H, left, right, win
};
