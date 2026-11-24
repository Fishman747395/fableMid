// The metro's stations drawn beyond their walls and floors (client/under-view.js draws those): the trains standing at the
// platforms on their rails in the pit, the island platforms' columns, the benches, the boards with the station's name
// and its lines. Where they stand: m.underTrains, m.underPlatforms (shared/world/under-build.js; the trains and the
// columns are bodies of the map's, the Sim's walls; the benches and the boards are only pictures). The ride in a train:
// shared/metro-ride.js, its dark: client/hud.js. A city's stations are one mesh (and one more for its boards' names),
// drawn only while the camera is under the land. The pictures are drawn here: trains of the city's kind, silver with
// yellow doors; the lines' colours (M1 blue, M2 red) are the city's own.
import * as THREE from 'three';
import { TRAIN, UNDER_CITY as K } from '../shared/config/core.js';

// cars: a train's cars; gap: between two cars (m); lift: its body over the rails (m); bevel: its roof's slant (m, in
// and down); glow: how much of its pictures it shines (it is lit from within); px: the picture's cell; rail: the rails'
// gauge, their head's width and height, the sleepers' spacing and size, how far past the train they are laid (m);
// bench: its length, depth, seat's height (m); board: its width, height, its bottom over the platform, every how many m
// along a side platform; lines: the lines' colours
export const TRAIN_LOOK = {
  cars: 6, gap: 0.6, lift: 0.15, bevel: 0.35, glow: 0.45, px: 128,
  rail: { gauge: 1.435, head: 0.07, high: 0.16, every: 0.6, sleeper: [2.4, 0.24], past: 3 },
  bench: [1.8, 0.45, 0.45], board: [2.6, 0.5, 2.5, 24],
  // a platform's edge along a train, straight (the map's is cut in metres: a platform at a slant is a stair of them):
  // from `from` m off the train's middle line to `to` m, its yellow band `band` m wide at the train's side
  lip: { from: 1.5, to: 3, band: 0.45 },
  lines: { M1: '#1d5fbf', M2: '#d3262f' },
};

/** @param {THREE.Scene} scene @param {any} m the real city, its trains in m.underTrains, its platforms in m.underPlatforms */
export function buildTrains(scene, m) {
  const trains = m.underTrains, plats = m.underPlatforms || [];
  if (!trains || !trains.length) return null;
  const L = TRAIN_LOOK, P = L.px, can = document.createElement('canvas');
  can.width = P * 8;
  can.height = P * 2;
  paint(/** @type {CanvasRenderingContext2D} */ (can.getContext('2d')), P);
  const tex = new THREE.CanvasTexture(can);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  // (the same kind of material as the underground's own: no other shader is built for it)
  const mat = new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: L.glow, roughness: 0.45, metalness: 0.1 });
  // the picture's cells [u0, v0, u1, v1]: a car's side (the top row, all of it); the bottom row's eighths
  const e = 1 / (P * 16), low = (/** @type {number} */ k) => [k / 8 + e, e, (k + 1) / 8 - e, 0.5 - e];
  const CELL = { side: [e, 0.5 + e, 1 - e, 1 - e], front: low(0), roof: low(1), end: low(2), rail: low(3), sleeper: low(4), post: low(5), bench: low(6), lip: low(7) };
  const boards = plats.length ? boardsMaterial(plats) : null; // (it tells each platform its row of the picture)
  const A = shapes(), B = shapes();
  for (const t of trains) train(A, t, CELL);
  for (const p of plats) platform(A, B, p, CELL);
  const meshes = [mesh(scene, A, mat)];
  if (boards && B.idx.length) meshes.push(mesh(scene, B, boards));
  return {
    /** @param {{x:number, y:number, z:number}} cam @param {any} W the map: is the camera under the land */
    update(cam, W) {
      const under = !!W.underAt(cam.x, cam.z, cam.y);
      for (const ms of meshes) ms.visible = under;
    },
  };
}

/** @typedef {{pos: number[], uv: number[], nrm: number[], idx: number[]}} Shapes */
const shapes = () => /** @type {Shapes} */ ({ pos: [], uv: [], nrm: [], idx: [] });

// a quad: four corners (any way round: it is turned to look along n), its normal, its cell [u0, v0, u1, v1]
function quad(/** @type {Shapes} */ S, /** @type {number[][]} */ c, /** @type {number[]} */ n, /** @type {number[]} */ [u0, v0, u1, v1]) {
  const k = S.pos.length / 3;
  for (const p of c) S.pos.push(p[0], p[1], p[2]);
  S.uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
  for (let q = 0; q < 4; q++) S.nrm.push(n[0], n[1], n[2]);
  const e1 = [c[1][0] - c[0][0], c[1][1] - c[0][1], c[1][2] - c[0][2]], e2 = [c[2][0] - c[0][0], c[2][1] - c[0][1], c[2][2] - c[0][2]];
  const out = (e1[1] * e2[2] - e1[2] * e2[1]) * n[0] + (e1[2] * e2[0] - e1[0] * e2[2]) * n[1] + (e1[0] * e2[1] - e1[1] * e2[0]) * n[2];
  S.idx.push(...(out >= 0 ? [k, k + 1, k + 2, k, k + 2, k + 3] : [k, k + 2, k + 1, k, k + 3, k + 2]));
}

// a box along a line (its middle from s0 to s1 of the line a + d·s, half w across, from y0 to y1): its sides and top
function box(/** @type {Shapes} */ S, /** @type {number[]} */ a, /** @type {number[]} */ d, /** @type {number} */ s0, /** @type {number} */ s1, /** @type {number} */ w, /** @type {number} */ y0, /** @type {number} */ y1, /** @type {number[]} */ cell) {
  const n = [d[1], -d[0]], at = (/** @type {number} */ s, /** @type {number} */ side, /** @type {number} */ y) => [a[0] + d[0] * s + n[0] * w * side, y, a[1] + d[1] * s + n[1] * w * side];
  quad(S, [at(s0, 1, y0), at(s1, 1, y0), at(s1, 1, y1), at(s0, 1, y1)], [n[0], 0, n[1]], cell);
  quad(S, [at(s1, -1, y0), at(s0, -1, y0), at(s0, -1, y1), at(s1, -1, y1)], [-n[0], 0, -n[1]], cell);
  quad(S, [at(s0, -1, y0), at(s0, 1, y0), at(s0, 1, y1), at(s0, -1, y1)], [-d[0], 0, -d[1]], cell);
  quad(S, [at(s1, 1, y0), at(s1, -1, y0), at(s1, -1, y1), at(s1, 1, y1)], [d[0], 0, d[1]], cell);
  quad(S, [at(s0, -1, y1), at(s1, -1, y1), at(s1, 1, y1), at(s0, 1, y1)], [0, 1, 0], cell);
}

// a train on its rails: its cars, each with a slanted roof's edges; the rails and sleepers under it and past its ends
function train(/** @type {Shapes} */ S, /** @type {any} */ t, /** @type {Record<string, number[]>} */ C) {
  const L = TRAIN_LOOK, R = L.rail, len = Math.hypot(t.bx - t.ax, t.bz - t.az), d = [(t.bx - t.ax) / len, (t.bz - t.az) / len], n = [d[1], -d[0]], a = [t.ax, t.az];
  const car = (len - L.gap * (L.cars - 1)) / L.cars, h = TRAIN.half, y0 = t.bed + L.lift, y1 = t.bed + TRAIN.high, yb = y1 - L.bevel, hb = h - L.bevel;
  const at = (/** @type {number} */ s, /** @type {number} */ side, /** @type {number} */ y, w = h) => [a[0] + d[0] * s + n[0] * w * side, y, a[1] + d[1] * s + n[1] * w * side];
  const sl = Math.SQRT1_2;
  for (let k = 0; k < L.cars; k++) {
    const s0 = k * (car + L.gap), s1 = s0 + car;
    quad(S, [at(s0, 1, y0), at(s1, 1, y0), at(s1, 1, yb), at(s0, 1, yb)], [n[0], 0, n[1]], C.side);
    quad(S, [at(s1, -1, y0), at(s0, -1, y0), at(s0, -1, yb), at(s1, -1, yb)], [-n[0], 0, -n[1]], C.side);
    // (the roof's edges, slanting in, and its top)
    quad(S, [at(s0, 1, yb), at(s1, 1, yb), at(s1, 1, y1, hb), at(s0, 1, y1, hb)], [n[0] * sl, sl, n[1] * sl], C.roof);
    quad(S, [at(s1, -1, yb), at(s0, -1, yb), at(s0, -1, y1, hb), at(s1, -1, y1, hb)], [-n[0] * sl, sl, -n[1] * sl], C.roof);
    quad(S, [at(s0, -1, y1, hb), at(s1, -1, y1, hb), at(s1, 1, y1, hb), at(s0, 1, y1, hb)], [0, 1, 0], C.roof);
    for (const [s, way, last] of /** @type {[number, number, boolean][]} */ ([[s0, -1, k === 0], [s1, 1, k === L.cars - 1]])) {
      quad(S, [at(s, -way, y0), at(s, way, y0), at(s, way, yb), at(s, -way, yb)], [d[0] * way, 0, d[1] * way], last ? C.front : C.end);
      quad(S, [at(s, -way, yb), at(s, way, yb), at(s, way, y1, hb), at(s, -way, y1, hb)], [d[0] * way, 0, d[1] * way], C.roof);
    }
  }
  // its platform's edge, straight along it: the stone with its yellow band, and its face down to the rails (on its
  // platform's side: where she stands by it)
  const side = Math.sign((t.spot.x - t.ax) * n[0] + (t.spot.z - t.az) * n[1]) || 1, { from, to } = L.lip, ye = t.y + 0.012;
  const lp = (/** @type {number} */ s, /** @type {number} */ r, /** @type {number} */ y) => [a[0] + d[0] * s + n[0] * r * side, y, a[1] + d[1] * s + n[1] * r * side];
  quad(S, [lp(0, from, ye), lp(len, from, ye), lp(len, to, ye), lp(0, to, ye)], [0, 1, 0], C.lip);
  quad(S, [lp(0, from, t.bed), lp(len, from, t.bed), lp(len, from, ye), lp(0, from, ye)], [n[0] * -side, 0, n[1] * -side], C.end);
  // the rails, from R.past m before its one end to as far past the other; the sleepers under them
  for (const side of [-1, 1]) {
    const off = (R.gauge / 2 + R.head / 2) * side;
    box(S, [a[0] + n[0] * off, a[1] + n[1] * off], d, -R.past, len + R.past, R.head / 2, t.bed, t.bed + R.high, C.rail);
  }
  for (let s = -R.past; s <= len + R.past; s += R.every) {
    const c = [a[0] + d[0] * s, a[1] + d[1] * s], y = t.bed + 0.02, w = R.sleeper[0] / 2, l = R.sleeper[1] / 2;
    const p = (/** @type {number} */ u, /** @type {number} */ v) => [c[0] + d[0] * u + n[0] * v, y, c[1] + d[1] * u + n[1] * v];
    quad(S, [p(-l, -w), p(l, -w), p(l, w), p(-l, w)], [0, 1, 0], C.sleeper);
  }
}

// a platform's columns (an island's), its benches between them, its boards with its name (B: both faces of a board,
// its row of the boards' picture)
function platform(/** @type {Shapes} */ S, /** @type {Shapes} */ B, /** @type {any} */ p, /** @type {Record<string, number[]>} */ C) {
  const L = TRAIN_LOOK, len = Math.hypot(p.bx - p.ax, p.bz - p.az), d = [(p.bx - p.ax) / len, (p.bz - p.az) / len], a = [p.ax, p.az], n = [d[1], -d[0]];
  for (const [x, z] of p.posts) box(S, [x - d[0] * TRAIN.post, z - d[1] * TRAIN.post], d, 0, TRAIN.post * 2, TRAIN.post, p.y, p.y + K.high, C.post);
  // where the benches and the boards are, in turn: between two columns (an island's), else every board's spacing along it
  const s = (/** @type {number[]} */ q) => (q[0] - a[0]) * d[0] + (q[1] - a[1]) * d[1], spots = [];
  if (p.posts.length > 1) for (let k = 1; k < p.posts.length; k++) spots.push((s(p.posts[k - 1]) + s(p.posts[k])) / 2);
  else for (let x = L.board[3] / 2; x < len; x += L.board[3] / 2) spots.push(x);
  const [bl, bd, bh] = L.bench, [ww, wh, wy] = L.board;
  spots.forEach((at, k) => {
    if (k % 2 === 0) {
      if (p.posts.length > 1) box(S, a, d, at - bl / 2, at + bl / 2, bd / 2, p.y, p.y + bh, C.bench); // (a side platform's middle is no place for a bench)
      return;
    }
    const y0 = p.y + wy, y1 = y0 + wh, cell = [0, p.row[0], 1, p.row[1]];
    const c = (/** @type {number} */ u, /** @type {number} */ y, /** @type {number} */ off) => [a[0] + d[0] * (at + u) + n[0] * off, y, a[1] + d[1] * (at + u) + n[1] * off];
    // (both its faces, each read from its own side: its corners the other way round on the back)
    quad(B, [c(-ww / 2, y0, 0.03), c(ww / 2, y0, 0.03), c(ww / 2, y1, 0.03), c(-ww / 2, y1, 0.03)], [n[0], 0, n[1]], cell);
    quad(B, [c(ww / 2, y0, -0.03), c(-ww / 2, y0, -0.03), c(-ww / 2, y1, -0.03), c(ww / 2, y1, -0.03)], [-n[0], 0, -n[1]], cell);
  });
}

function mesh(/** @type {THREE.Scene} */ scene, /** @type {Shapes} */ S, /** @type {THREE.Material} */ mat) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(S.pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(S.uv, 2));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(S.nrm, 3));
  geo.setIndex(S.idx);
  geo.computeBoundingSphere();
  const ms = new THREE.Mesh(geo, mat);
  ms.castShadow = ms.receiveShadow = false;
  ms.visible = false;
  scene.add(ms);
  return ms;
}

// the boards' picture: a row a platform (its station's name in white on dark, its lines' badges in their colours);
// each platform is told its row (p.row: [v0, v1])
function boardsMaterial(/** @type {any[]} */ plats) {
  const W = 1024, H = 192, can = document.createElement('canvas');
  can.width = W;
  can.height = H * plats.length;
  const x = /** @type {CanvasRenderingContext2D} */ (can.getContext('2d'));
  plats.forEach((p, k) => {
    const y = k * H;
    x.fillStyle = '#1d2329';
    x.fillRect(0, y, W, H);
    x.fillStyle = '#3a434c';
    x.fillRect(0, y + H - 10, W, 10);
    x.textBaseline = 'middle';
    let bx = 30;
    for (const ref of p.lines) {
      x.fillStyle = /** @type {Record<string, string>} */ (TRAIN_LOOK.lines)[ref] || '#777';
      x.beginPath();
      x.arc(bx + 60, y + H / 2, 58, 0, Math.PI * 2);
      x.fill();
      x.fillStyle = '#fff';
      x.font = 'bold 64px system-ui, sans-serif';
      x.textAlign = 'center';
      x.fillText(ref, bx + 60, y + H / 2 + 3);
      bx += 136;
    }
    x.fillStyle = '#fff';
    x.textAlign = 'left';
    let size = 92;
    x.font = `bold ${size}px system-ui, sans-serif`;
    while (x.measureText(p.stop).width > W - bx - 40 && size > 30) x.font = `bold ${(size -= 4)}px system-ui, sans-serif`;
    x.fillText(p.stop, bx + 20, y + H / 2 + 4);
    p.row = [1 - (k + 1) / plats.length, 1 - k / plats.length]; // (the picture's v grows up: the first row is at the top)
  });
  const tex = new THREE.CanvasTexture(can);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.8, roughness: 0.6 });
}

// the trains' picture: a car's side (silver; its windows lit from within, the seats' backs in them; three yellow doors
// a side, down to the platform's floor; its wheels' dark under it), its front (a dark windscreen, two lamps), its roof,
// the plain end between two cars; the rails' steel, the sleepers' concrete, a column's tiles, a bench
function paint(/** @type {CanvasRenderingContext2D} */ x, /** @type {number} */ P) {
  const W = P * 8, H = P; // (the side: the top row of the picture, the whole width; its top is under the roof's edge)
  const floor = 0.74; // (how far down its side the platform's floor is: its body above, its wheels' dark below)
  const body = x.createLinearGradient(0, 0, 0, H * floor);
  body.addColorStop(0, '#aeb5bb');
  body.addColorStop(0.1, '#d6dbe0');
  body.addColorStop(1, '#bcc2c8');
  x.fillStyle = body;
  x.fillRect(0, 0, W, H * floor);
  x.fillStyle = '#2b2f33';
  x.fillRect(0, H * floor, W, H * (1 - floor));
  x.fillStyle = '#1a1c1e';
  for (let i = 0; i < 2; i++) x.fillRect(W * (0.12 + i * 0.66), H * (floor + 0.06), W * 0.1, H * 0.16); // (the bogies)
  const glass = x.createLinearGradient(0, H * 0.14, 0, H * 0.45);
  glass.addColorStop(0, '#eef4f6');
  glass.addColorStop(0.55, '#a9bcc8');
  glass.addColorStop(1, '#5f7280');
  x.fillStyle = glass;
  x.fillRect(0, H * 0.14, W, H * 0.31);
  x.fillStyle = '#3d4a56'; // (the seats' backs inside)
  for (let i = 0; i < 24; i++) x.fillRect((W * (i + 0.2)) / 24, H * 0.36, (W / 24) * 0.6, H * 0.09);
  x.fillStyle = '#26303b';
  for (let i = 0; i < 4; i++) x.fillRect((W * (i + 0.5)) / 4 - 6, H * 0.14, 12, H * 0.31); // (the posts between the windows)
  for (let i = 0; i < 3; i++) {
    const cx = (W * (i + 0.5)) / 3, dw = W * 0.06;
    x.fillStyle = '#f2c200';
    x.fillRect(cx - dw, H * 0.06, dw * 2, H * (floor - 0.06));
    x.fillStyle = glass;
    x.fillRect(cx - dw * 0.8, H * 0.12, dw * 0.7, H * 0.36);
    x.fillRect(cx + dw * 0.1, H * 0.12, dw * 0.7, H * 0.36);
    x.fillStyle = '#3a3a3a';
    x.fillRect(cx - 1, H * 0.06, 2, H * (floor - 0.06));
  }
  x.fillStyle = '#8a9096';
  x.fillRect(0, H * (floor - 0.03), W, H * 0.03);
  // the bottom row's cells
  const fy = P, cell = (/** @type {number} */ k) => k * P;
  // the front
  x.fillStyle = '#c9ced3';
  x.fillRect(cell(0), fy, P, P);
  x.fillStyle = '#10161d';
  x.fillRect(cell(0) + P * 0.08, fy + P * 0.1, P * 0.84, P * 0.36);
  x.fillStyle = '#f2c200';
  x.fillRect(cell(0), fy + P * 0.52, P, P * 0.08);
  x.fillStyle = '#2b2f33';
  x.fillRect(cell(0), fy + P * floor, P, P * (1 - floor));
  x.fillStyle = '#fffbe8';
  x.shadowColor = '#fff3c0';
  x.shadowBlur = 10;
  x.fillRect(cell(0) + P * 0.12, fy + P * 0.63, P * 0.16, P * 0.06);
  x.fillRect(cell(0) + P * 0.72, fy + P * 0.63, P * 0.16, P * 0.06);
  x.shadowBlur = 0;
  // the roof
  x.fillStyle = '#7d848b';
  x.fillRect(cell(1), fy, P, P);
  x.fillStyle = '#6a7076';
  for (let i = 1; i < 8; i++) x.fillRect(cell(1), fy + (i * P) / 8, P, 2);
  // the plain end between two cars (its folds)
  x.fillStyle = '#2b2f33';
  x.fillRect(cell(2), fy, P, P);
  x.fillStyle = '#3b4045';
  for (let i = 1; i < 10; i++) x.fillRect(cell(2) + (i * P) / 10, fy, 3, P);
  // the rails' steel, bright on top
  x.fillStyle = '#5d5a55';
  x.fillRect(cell(3), fy, P, P);
  x.fillStyle = '#c8c6c0';
  x.fillRect(cell(3), fy, P, P * 0.25);
  // a sleeper's concrete
  x.fillStyle = '#7b776f';
  x.fillRect(cell(4), fy, P, P);
  x.fillStyle = '#5f5b54';
  x.fillRect(cell(4), fy + P * 0.45, P, P * 0.1);
  // a column's tiles: light, with a dark band
  x.fillStyle = '#e4e0d8';
  x.fillRect(cell(5), fy, P, P);
  x.strokeStyle = '#c4bfb4';
  x.lineWidth = 2;
  for (let i = 0; i <= 4; i++) {
    x.beginPath();
    x.moveTo(cell(5), fy + (i * P) / 4);
    x.lineTo(cell(5) + P, fy + (i * P) / 4);
    x.moveTo(cell(5) + (i * P) / 4, fy);
    x.lineTo(cell(5) + (i * P) / 4, fy + P);
    x.stroke();
  }
  x.fillStyle = '#3b4652';
  x.fillRect(cell(5), fy + P * 0.55, P, P * 0.08);
  // a platform's edge stone (its v: across it, from the train's side): the yellow band with its ridges, light granite
  const band = TRAIN_LOOK.lip.band / (TRAIN_LOOK.lip.to - TRAIN_LOOK.lip.from);
  x.fillStyle = '#c9c6bf';
  x.fillRect(cell(7), fy, P, P);
  x.fillStyle = '#b5b2ab';
  for (let i = 1; i < 4; i++) x.fillRect(cell(7) + (i * P) / 4, fy, 2, P);
  x.fillStyle = '#e2b70f';
  x.fillRect(cell(7), fy + P * (1 - band), P, P * band);
  x.fillStyle = '#c99f05';
  for (let i = 0; i < 6; i++) for (let k = 0; k < 2; k++) x.fillRect(cell(7) + (i + 0.3) * (P / 6), fy + P * (1 - band) + (k + 0.3) * ((P * band) / 2), P / 14, P / 14);
  x.fillStyle = '#f4f1ea';
  x.fillRect(cell(7), fy + P - 4, P, 4);
  // a bench: wooden slats on a dark frame
  x.fillStyle = '#2d3135';
  x.fillRect(cell(6), fy, P, P);
  x.fillStyle = '#9a6a3c';
  for (let i = 0; i < 4; i++) x.fillRect(cell(6), fy + P * (0.05 + i * 0.24), P, P * 0.18);
}
