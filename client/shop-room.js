// The shop room under Warsaw that every Rzabka's door leads into (its layout: shared/config/shop-room.js, the same the
// Sim's walls are made of: shared/world/shop-room.js). Drawn once, from one picture painted here (a cell for a floor
// tile, a wall, a light, a fridge's door, a shelf's wares, the till, the glass door with the street's light behind it);
// shown only when the camera is near it. Lit by itself (its picture is its light too: a shop's lamps), whatever the hour.
import * as THREE from 'three';
import { SHOP_ROOM as R } from '../shared/config/shop-room.js';

// near: m the camera is within for it to be drawn; glow: how much of its own picture it shines; px: the picture's
// cells, px square; cells: where each is on the picture, [column, row]
export const SHOP_LOOK = { near: 40, glow: 0.62, px: 128, green: '#2f8a3b', cells: { tile: [0, 0], wall: [1, 0], light: [2, 0], fridge: [3, 0], shelf: [4, 0], counter: [5, 0], back: [6, 0], bake: [7, 0], door: [0, 1], top: [1, 1], side: [2, 1], machine: [3, 1], roller: [4, 1], name: [5, 1], dark: [6, 1] } };

/** @param {THREE.Scene} scene @param {any} W the map, with W.shopRoom */
export function buildShopRoom(scene, W) {
  const S = W.shopRoom, P = SHOP_LOOK.px, can = document.createElement('canvas');
  can.width = P * 8;
  can.height = P * 2;
  paint(can.getContext('2d'), P);
  const pos = [], uv = [], nrm = [], idx = [];
  const cell = (/** @type {string} */ k, u0 = 0, v0 = 0, u1 = 1, v1 = 1) => {
    const [c, r] = SHOP_LOOK.cells[k], W2 = can.width, H2 = can.height, e = 1.5; // (e: px kept off a cell's edge)
    return [(c * P + e + u0 * (P - 2 * e)) / W2, 1 - (r * P + e + v1 * (P - 2 * e)) / H2, (c * P + e + u1 * (P - 2 * e)) / W2, 1 - (r * P + e + v0 * (P - 2 * e)) / H2];
  };
  // a quad: its corners anticlockwise as seen from where its normal looks (bottom left first), its normal, its cell's box
  const quad = (/** @type {number[][]} */ c, /** @type {number[]} */ n, /** @type {number[]} */ [u0, v0, u1, v1]) => {
    const k = pos.length / 3;
    for (const q of c) pos.push(q[0], q[1], q[2]);
    uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
    for (let i = 0; i < 4; i++) nrm.push(n[0], n[1], n[2]);
    idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
  };
  // the room's own frame (x east, z in, y up from the floor) → the world
  const X = (/** @type {number} */ x) => S.x + x, Z = (/** @type {number} */ z) => S.z + z, Y = (/** @type {number} */ y) => S.y + y;
  const hw = R.w / 2;
  // the floor, a tile a metre; the ceiling, a light every 1.5 m
  for (let x = -hw; x < hw - 1e-6; x += 1)
    for (let z = 0; z < R.d - 1e-6; z += 1) {
      const x1 = Math.min(hw, x + 1), z1 = Math.min(R.d, z + 1);
      quad([[X(x), Y(0), Z(z1)], [X(x1), Y(0), Z(z1)], [X(x1), Y(0), Z(z)], [X(x), Y(0), Z(z)]], [0, 1, 0], cell('tile'));
    }
  for (let x = -hw; x < hw - 1e-6; x += 1.5)
    for (let z = 0; z < R.d - 1e-6; z += 1.5) {
      const x1 = Math.min(hw, x + 1.5), z1 = Math.min(R.d, z + 1.5);
      quad([[X(x), Y(R.h), Z(z)], [X(x1), Y(R.h), Z(z)], [X(x1), Y(R.h), Z(z1)], [X(x), Y(R.h), Z(z1)]], [0, -1, 0], cell('light'));
    }
  // the walls, seen from inside, a piece a metre and a half; the front's middle is its glass door
  // (a, b: its ends, b on the left of one who looks at it from inside: the quad's corners go left to right as seen)
  const wall = (/** @type {number[]} */ a, /** @type {number[]} */ b, /** @type {number[]} */ n, /** @type {string} */ k = 'wall') => quad([[X(b[0]), Y(0), Z(b[1])], [X(a[0]), Y(0), Z(a[1])], [X(a[0]), Y(R.h), Z(a[1])], [X(b[0]), Y(R.h), Z(b[1])]], n, cell(k));
  const run = (/** @type {number[]} */ a, /** @type {number[]} */ b, /** @type {number[]} */ n) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.round(len / 1.5));
    for (let i = 0; i < k; i++) wall([a[0] + ((b[0] - a[0]) * i) / k, a[1] + ((b[1] - a[1]) * i) / k], [a[0] + ((b[0] - a[0]) * (i + 1)) / k, a[1] + ((b[1] - a[1]) * (i + 1)) / k], n);
  };
  const dh = R.door / 2;
  run([hw, 0], [dh, 0], [0, 0, 1]);
  wall([dh, 0], [-dh, 0], [0, 0, 1], 'door');
  run([-dh, 0], [-hw, 0], [0, 0, 1]);
  run([-hw, R.d], [hw, R.d], [0, 0, -1]);
  run([-hw, 0], [-hw, R.d], [1, 0, 0]);
  run([hw, R.d], [hw, 0], [-1, 0, 0]);
  // the name over the till, on the east wall
  quad([[X(hw - 0.02), Y(2.35), Z(1.6)], [X(hw - 0.02), Y(2.35), Z(4.6)], [X(hw - 0.02), Y(2.95), Z(4.6)], [X(hw - 0.02), Y(2.95), Z(1.6)]], [-1, 0, 0], cell('name', 0, 0.4, 1, 0.6)); // (a band of its cell: the board is five times as wide as it is high)
  // the things: a box each, its faces by its kind (a fridge's and a shelf's front repeat along it)
  for (const [x0, z0, x1, z1, h, kind] of R.things) thing(quad, cell, X, Y, Z, /** @type {number} */ (x0), /** @type {number} */ (z0), /** @type {number} */ (x1), /** @type {number} */ (z1), /** @type {number} */ (h), /** @type {string} */ (kind));
  // on the till: the coffee machine and the hot dogs' roller
  const counter = R.things.find(t => t[5] === 'counter');
  if (counter) {
    const [cx0, cz0, cx1, , ch] = /** @type {number[]} */ (counter);
    block(quad, cell, X, Y, Z, cx0 + 0.1, cz0 + 0.4, cx1 - 0.1, cz0 + 0.95, ch, ch + 0.6, 'machine', 'dark', -1);
    block(quad, cell, X, Y, Z, cx0 + 0.15, cz0 + 1.6, cx1 - 0.15, cz0 + 2.3, ch, ch + 0.22, 'roller', 'dark', -1);
  }
  const tex = new THREE.CanvasTexture(can);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setIndex(idx);
  // (the same kind of material as the signs': no other shader is built for it)
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: SHOP_LOOK.glow, roughness: 0.7 }));
  mesh.castShadow = mesh.receiveShadow = false; // (the land over it would shade it: it is lit by its own lamps)
  scene.add(mesh);
  const mid = { x: S.x, y: S.y + R.h / 2, z: S.z + R.d / 2 };
  return {
    /** @param {{x:number, y:number, z:number}} cam */
    update(cam) {
      mesh.visible = Math.hypot(cam.x - mid.x, cam.y - mid.y, cam.z - mid.z) < SHOP_LOOK.near;
    },
  };
}

// a thing of the room standing on its floor: its faces by its kind
function thing(quad, cell, X, Y, Z, x0, z0, x1, z1, h, kind) {
  const front = { fridge: 'fridge', shelf: 'shelf', counter: 'counter', back: 'back', bake: 'bake' }[kind] || 'side';
  // which side it shows: a fridge and the back shelf turn to the room's middle; a shelf both its long sides; the till to the shop
  const faces = kind === 'shelf' ? ['-x', '+x'] : kind === 'counter' ? ['-x'] : kind === 'back' ? ['-x'] : kind === 'bake' ? ['-x'] : x1 - x0 > z1 - z0 ? ['-z'] : ['+x'];
  block(quad, cell, X, Y, Z, x0, z0, x1, z1, 0, h, front, kind === 'shelf' || kind === 'fridge' ? 'side' : 'top', faces);
}

// a box from y0 to y1 of the room's frame: the faces named (`face`: its picture, repeated a piece of about a metre along
// it) or every face that looks into the room (-1: all four sides with `face`), its top and its other sides `rest`
function block(quad, cell, X, Y, Z, x0, z0, x1, z1, y0, y1, face, rest, faces) {
  const all = faces === -1 ? ['-x', '+x', '-z', '+z'] : faces;
  const side = (/** @type {string} */ f, /** @type {number[]} */ a, /** @type {number[]} */ b, /** @type {number[]} */ n) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]), k = all.includes(f) && faces !== -1 ? Math.max(1, Math.round(len / 0.9)) : 1;
    for (let i = 0; i < k; i++) {
      const p = [a[0] + ((b[0] - a[0]) * i) / k, a[1] + ((b[1] - a[1]) * i) / k], q = [a[0] + ((b[0] - a[0]) * (i + 1)) / k, a[1] + ((b[1] - a[1]) * (i + 1)) / k];
      quad([[X(p[0]), Y(y0), Z(p[1])], [X(q[0]), Y(y0), Z(q[1])], [X(q[0]), Y(y1), Z(q[1])], [X(p[0]), Y(y1), Z(p[1])]], n, cell(all.includes(f) ? face : rest));
    }
  };
  side('-z', [x1, z0], [x0, z0], [0, 0, -1]);
  side('+z', [x0, z1], [x1, z1], [0, 0, 1]);
  side('-x', [x0, z0], [x0, z1], [-1, 0, 0]);
  side('+x', [x1, z1], [x1, z0], [1, 0, 0]);
  quad([[X(x0), Y(y1), Z(z1)], [X(x1), Y(y1), Z(z1)], [X(x1), Y(y1), Z(z0)], [X(x0), Y(y1), Z(z0)]], [0, 1, 0], cell(rest === 'side' ? 'top' : rest));
}

// the picture: a cell each
function paint(x, P) {
  const at = (/** @type {string} */ k) => SHOP_LOOK.cells[k].map((/** @type {number} */ v) => v * P);
  const G = SHOP_LOOK.green;
  const fill = (/** @type {string} */ k, /** @type {string} */ c) => {
    const [cx, cy] = at(k);
    x.fillStyle = c;
    x.fillRect(cx, cy, P, P);
    return [cx, cy];
  };
  let [cx, cy] = fill('tile', '#e9e6df');
  x.strokeStyle = '#c9c4ba';
  x.lineWidth = 3;
  x.strokeRect(cx + 1.5, cy + 1.5, P - 3, P - 3);
  [cx, cy] = fill('wall', '#f3f1ec');
  x.fillStyle = G;
  x.fillRect(cx, cy + P * 0.18, P, P * 0.06); // (a green band high along the walls)
  x.fillStyle = '#d8d4cc';
  x.fillRect(cx, cy + P - 6, P, 6);
  [cx, cy] = fill('light', '#f6f6f4');
  x.fillStyle = '#ffffff';
  x.shadowColor = '#fffbe8';
  x.shadowBlur = 18;
  x.fillRect(cx + P * 0.2, cy + P * 0.38, P * 0.6, P * 0.24);
  x.shadowBlur = 0;
  // a fridge's glass door: its shelves of bottles, lit from inside
  [cx, cy] = fill('fridge', '#2b3138');
  x.fillStyle = '#dfe9ee';
  x.fillRect(cx + 6, cy + 8, P - 12, P - 16);
  const r = rnd(7);
  for (let s = 0; s < 5; s++) {
    const y = cy + 14 + s * ((P - 28) / 5);
    x.fillStyle = '#9aa4aa';
    x.fillRect(cx + 6, y + (P - 28) / 5 - 3, P - 12, 2);
    for (let b = cx + 10; b < cx + P - 14; b += 7) {
      x.fillStyle = ['#d9302c', '#2e7d32', '#f2b705', '#1565c0', '#8d4a2a', '#e0e0e0'][Math.floor(r() * 6)];
      x.fillRect(b, y + 5, 5, (P - 28) / 5 - 9);
    }
  }
  x.fillStyle = 'rgba(255,255,255,0.18)';
  x.fillRect(cx + P * 0.15, cy + 8, P * 0.08, P - 16);
  x.fillStyle = '#c0c6cc';
  x.fillRect(cx + P - 12, cy + P * 0.45, 4, 18); // (its handle)
  // a shelf's side: four rows of wares
  [cx, cy] = fill('shelf', '#d6d2c8');
  for (let s = 0; s < 4; s++) {
    const y = cy + 6 + s * ((P - 12) / 4);
    x.fillStyle = '#7d7a72';
    x.fillRect(cx, y + (P - 12) / 4 - 4, P, 4);
    for (let b = cx + 3; b < cx + P - 6; b += 6 + Math.floor(r() * 5)) {
      x.fillStyle = `hsl(${Math.floor(r() * 360)},${50 + Math.floor(r() * 30)}%,${40 + Math.floor(r() * 25)}%)`;
      const hgt = 10 + Math.floor(r() * 12);
      x.fillRect(b, y + (P - 12) / 4 - 4 - hgt, 5, hgt);
    }
  }
  [cx, cy] = fill('counter', '#f0eee8');
  x.fillStyle = G;
  x.fillRect(cx, cy + P * 0.15, P, P * 0.12);
  x.fillStyle = '#c9c4ba';
  x.fillRect(cx, cy + P - 10, P, 10);
  // the shelf behind the till: small boxes in rows, a screen of the day's offers
  [cx, cy] = fill('back', '#3a3f45');
  for (let s = 0; s < 6; s++)
    for (let b = 0; b < 12; b++) {
      x.fillStyle = `hsl(${Math.floor(r() * 360)},45%,${45 + Math.floor(r() * 20)}%)`;
      x.fillRect(cx + 5 + b * 10, cy + 40 + s * 14, 8, 11);
    }
  x.fillStyle = G;
  x.fillRect(cx + 10, cy + 8, P - 20, 26);
  x.fillStyle = '#fff';
  x.font = '700 15px system-ui, Arial, sans-serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText('Kawa 6,99', cx + P / 2, cy + 21);
  // the oven's case: warm light, rolls
  [cx, cy] = fill('bake', '#5c4632');
  x.fillStyle = '#ffd89a';
  x.fillRect(cx + 6, cy + 10, P - 12, P * 0.55);
  for (let s = 0; s < 3; s++)
    for (let b = 0; b < 6; b++) {
      x.fillStyle = s === 1 ? '#c98b3e' : '#b8742f';
      x.beginPath();
      x.ellipse(cx + 16 + b * 19, cy + 24 + s * 22, 8, 5, 0, 0, Math.PI * 2);
      x.fill();
    }
  // the glass door: the street's light behind it, its frame, the name over it
  [cx, cy] = fill('door', '#d4dde3');
  const sky = x.createLinearGradient(0, cy, 0, cy + P);
  sky.addColorStop(0, '#fdfefe');
  sky.addColorStop(1, '#c9d6de');
  x.fillStyle = sky;
  x.fillRect(cx + 8, cy + 22, P - 16, P - 24);
  x.fillStyle = '#4a4f55';
  x.fillRect(cx, cy, P, 20);
  x.fillRect(cx + P / 2 - 2, cy + 20, 4, P - 20);
  x.fillRect(cx, cy, 8, P);
  x.fillRect(cx + P - 8, cy, 8, P);
  x.fillStyle = '#fff';
  x.font = '700 12px system-ui, Arial, sans-serif';
  x.fillText('WYJŚCIE', cx + P / 2, cy + 11);
  fill('top', '#cfcac0');
  fill('side', '#bdb8ae');
  // the coffee machine's front; the roller's
  [cx, cy] = fill('machine', '#26292d');
  x.fillStyle = '#9aa1a8';
  x.fillRect(cx + 20, cy + 16, P - 40, 26);
  x.fillStyle = '#5fd1ff';
  x.fillRect(cx + 28, cy + 22, P - 56, 14);
  x.fillStyle = '#111';
  x.fillRect(cx + 40, cy + 64, P - 80, 40);
  [cx, cy] = fill('roller', '#8d949b');
  for (let b = 0; b < 7; b++) {
    x.fillStyle = '#b5532c';
    x.fillRect(cx + 6, cy + 10 + b * 16, P - 12, 9);
  }
  [cx, cy] = fill('name', G);
  x.fillStyle = '#fff';
  x.font = `800 ${Math.round(P * 0.17)}px system-ui, Arial, sans-serif`;
  x.fillText(R.chain, cx + P / 2, cy + P / 2 + 1, P - 10);
  fill('dark', '#2a2d31');
}

// a stream of numbers 0…1 from a seed (the wares' colours: the same picture every time)
function rnd(s) {
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
