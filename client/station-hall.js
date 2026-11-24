// The hall of Warsaw's Central station under the city (its layout: shared/config/station-hall.js, the same the Sim's
// walls are made of: shared/world/station-hall.js). Drawn once, from one picture painted here (a cell for the floor's
// stone, a wall, a light, a column, a ticket window, a ticket machine, a bench, the kiosk, the glass doors, the board of
// departures, the sign over the stairs, the stairs going down); shown only when the camera is near it. Lit by itself (its
// picture is its light too), whatever the hour, as the shop room is (client/shop-room.js).
import * as THREE from 'three';
import { STATION_HALL as R } from '../shared/config/station-hall.js';

// near: m the camera is within for the hall to be drawn (the boards over the street doors are always drawn); entry: m
// wide, m tall, m up from the ground a board over a street door, m back from the door's spot (at the station's wall); glow: how much of its own picture it shines; px: a cell's side in
// px; cells: where each is on the picture, [column, row, columns wide, rows tall]; departures: the board's lines (its own city's
// trains: real places' names), each [time, to, platform]
export const HALL_LOOK = {
  near: 60, entry: [5, 0.9, 3.4, 1.1], glow: 0.6, px: 128,
  cells: { floor: [0, 0], wall: [1, 0], light: [2, 0], column: [3, 0], kasa: [4, 0], machines: [5, 0], bench: [6, 0], kiosk: [7, 0], door: [0, 1], top: [1, 1], side: [2, 1], stairs: [3, 1], dark: [4, 1], sign: [0, 2, 4], name: [4, 2, 4], board: [0, 3, 8, 2] },
  departures: [['06:15', 'Kraków Główny', '2'], ['06:40', 'Gdańsk Główny', '4'], ['07:05', 'Poznań Główny', '1'], ['07:20', 'Wrocław Główny', '3'],
    ['07:45', 'Katowice', '2'], ['08:10', 'Lublin Główny', '4'], ['08:30', 'Berlin Hbf', '1'], ['09:00', 'Białystok', '3']],
};

/** @param {THREE.Scene} scene @param {any} W the map, with W.stationHall */
export function buildStationHall(scene, W) {
  const S = W.stationHall, P = HALL_LOOK.px, can = document.createElement('canvas');
  can.width = P * 8;
  can.height = P * 5;
  paint(can.getContext('2d'), P);
  const pos = [], uv = [], nrm = [], idx = [];
  const cell = (/** @type {string} */ k, u0 = 0, v0 = 0, u1 = 1, v1 = 1) => {
    const [c, r, wide = 1, tall = 1] = HALL_LOOK.cells[k], W2 = can.width, H2 = can.height, e = 1.5, cw = P * wide, ch = P * tall; // (e: px kept off a cell's edge)
    return [(c * P + e + u0 * (cw - 2 * e)) / W2, 1 - (r * P + e + v1 * (ch - 2 * e)) / H2, (c * P + e + u1 * (cw - 2 * e)) / W2, 1 - (r * P + e + v0 * (ch - 2 * e)) / H2];
  };
  // a quad: its corners anticlockwise as seen from where its normal looks (bottom left first), its normal, its cell's box
  const quad = (/** @type {number[][]} */ c, /** @type {number[]} */ n, /** @type {number[]} */ [u0, v0, u1, v1]) => {
    const k = pos.length / 3;
    for (const q of c) pos.push(q[0], q[1], q[2]);
    uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
    for (let i = 0; i < 4; i++) nrm.push(n[0], n[1], n[2]);
    idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
  };
  // the hall's own frame (x east, z in, y up from the floor) → the world
  const X = (/** @type {number} */ x) => S.x + x, Z = (/** @type {number} */ z) => S.z + z, Y = (/** @type {number} */ y) => S.y + y;
  const hw = R.w / 2, [s0, sz0, s1, sz1] = R.stairs;
  // the floor, a stone two metres (the stairs' well left open: drawn below), the ceiling, a light every three metres
  const flat = (/** @type {number} */ x0, /** @type {number} */ z0, /** @type {number} */ x1, /** @type {number} */ z1, /** @type {number} */ y, /** @type {string} */ k, up = true) =>
    up ? quad([[X(x0), Y(y), Z(z1)], [X(x1), Y(y), Z(z1)], [X(x1), Y(y), Z(z0)], [X(x0), Y(y), Z(z0)]], [0, 1, 0], cell(k))
      : quad([[X(x0), Y(y), Z(z0)], [X(x1), Y(y), Z(z0)], [X(x1), Y(y), Z(z1)], [X(x0), Y(y), Z(z1)]], [0, -1, 0], cell(k));
  for (let x = -hw; x < hw - 1e-6; x += 2)
    for (let z = 0; z < R.d - 1e-6; z += 2) {
      const x1 = Math.min(hw, x + 2), z1 = Math.min(R.d, z + 2);
      if (!(x >= s0 - 1e-6 && x1 <= s1 + 1e-6 && z >= sz0 - 1e-6 && z1 <= sz1 + 1e-6)) flat(x, z, x1, z1, 0, 'floor');
      flat(x, z, x1, z1, R.h, (Math.round(x / 2) + Math.round(z / 2)) % 2 ? 'light' : 'top', false);
    }
  // the stairs going down: their steps in the floor's well, a rail round it, the sign over them
  for (let i = 0; i < 6; i++) {
    const z0 = sz0 + ((sz1 - sz0) * i) / 6, z1 = sz0 + ((sz1 - sz0) * (i + 1)) / 6, y = -0.3 * (i + 1);
    flat(s0, z0, s1, z1, y, 'stairs');
    quad([[X(s0), Y(y), Z(z0)], [X(s1), Y(y), Z(z0)], [X(s1), Y(y + 0.3), Z(z0)], [X(s0), Y(y + 0.3), Z(z0)]], [0, 0, -1], cell('dark'));
  }
  block(quad, cell, X, Y, Z, s0 - 0.06, sz0, s0, sz1, 0, 1.0, 'side', 'side', -1);
  block(quad, cell, X, Y, Z, s1, sz0, s1 + 0.06, sz1, 0, 1.0, 'side', 'side', -1);
  quad([[X(s1), Y(3.2), Z(sz0 - 0.5)], [X(s0), Y(3.2), Z(sz0 - 0.5)], [X(s0), Y(4.2), Z(sz0 - 0.5)], [X(s1), Y(4.2), Z(sz0 - 0.5)]], [0, 0, -1], cell('sign'));
  // the walls, seen from inside, a piece three metres long; the front's middle is its glass doors
  const wall = (/** @type {number[]} */ a, /** @type {number[]} */ b, /** @type {number[]} */ n, k = 'wall') =>
    quad([[X(b[0]), Y(0), Z(b[1])], [X(a[0]), Y(0), Z(a[1])], [X(a[0]), Y(R.h), Z(a[1])], [X(b[0]), Y(R.h), Z(b[1])]], n, cell(k));
  const run = (/** @type {number[]} */ a, /** @type {number[]} */ b, /** @type {number[]} */ n) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.round(len / 3));
    for (let i = 0; i < k; i++) wall([a[0] + ((b[0] - a[0]) * i) / k, a[1] + ((b[1] - a[1]) * i) / k], [a[0] + ((b[0] - a[0]) * (i + 1)) / k, a[1] + ((b[1] - a[1]) * (i + 1)) / k], n);
  };
  const dh = R.door / 2;
  run([hw, 0], [dh, 0], [0, 0, 1]);
  quad([[X(-dh), Y(0), Z(0.02)], [X(dh), Y(0), Z(0.02)], [X(dh), Y(3.4), Z(0.02)], [X(-dh), Y(3.4), Z(0.02)]], [0, 0, 1], cell('door'));
  wall([dh, 0], [-dh, 0], [0, 0, 1]);
  run([-dh, 0], [-hw, 0], [0, 0, 1]);
  run([-hw, R.d], [hw, R.d], [0, 0, -1]);
  run([-hw, 0], [-hw, R.d], [1, 0, 0]);
  run([hw, R.d], [hw, 0], [-1, 0, 0]);
  // the board of departures on the back wall
  const [bx0, bz, bx1, by0, by1] = R.board;
  quad([[X(bx1), Y(by0), Z(bz)], [X(bx0), Y(by0), Z(bz)], [X(bx0), Y(by1), Z(bz)], [X(bx1), Y(by1), Z(bz)]], [0, 0, -1], cell('board'));
  // the things: a box each, its faces by its kind
  for (const [x0, z0, x1, z1, h, kind] of R.things) {
    const k = /** @type {string} */ (kind), face = k === 'column' ? 'column' : k, faces = k === 'column' || k === 'kiosk' ? -1 : k === 'bench' ? ['-z', '+z'] : ['-z'];
    block(quad, cell, X, Y, Z, /** @type {number} */ (x0), /** @type {number} */ (z0), /** @type {number} */ (x1), /** @type {number} */ (z1), 0, /** @type {number} */ (h), face, k === 'bench' ? 'bench' : 'side', faces);
  }
  // the boards over the street doors: the station's name, seen from the street (a mesh of their own, always drawn)
  const first = idx.length;
  const [ew, eh, ey, eb] = HALL_LOOK.entry;
  for (const d of W.stationDoors) {
    const nx = Math.sin(d.yaw), nz = Math.cos(d.yaw), rx = nz, rz = -nx, x = d.x - nx * eb, z = d.z - nz * eb, y = d.y + ey;
    quad([[x - rx * (ew / 2), y, z - rz * (ew / 2)], [x + rx * (ew / 2), y, z + rz * (ew / 2)], [x + rx * (ew / 2), y + eh, z + rz * (ew / 2)], [x - rx * (ew / 2), y + eh, z - rz * (ew / 2)]], [nx, 0, nz], cell('name'));
  }
  const tex = new THREE.CanvasTexture(can);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setIndex(idx.slice(0, first));
  // (the same kind of material as the signs' and the shop room's: no other shader is built for it)
  const mat = new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: HALL_LOOK.glow, roughness: 0.7 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = mesh.receiveShadow = false; // (the land over it would shade it: it is lit by its own lamps)
  scene.add(mesh);
  const boards = new THREE.BufferGeometry();
  for (const k of ['position', 'uv', 'normal']) boards.setAttribute(k, geo.getAttribute(k));
  boards.setIndex(idx.slice(first));
  scene.add(new THREE.Mesh(boards, mat));
  const mid = { x: S.x, y: S.y + R.h / 2, z: S.z + R.d / 2 };
  return {
    /** @param {{x:number, y:number, z:number}} cam */
    update(cam) {
      mesh.visible = Math.hypot(cam.x - mid.x, cam.y - mid.y, cam.z - mid.z) < HALL_LOOK.near;
    },
  };
}

// a box from y0 to y1 of the hall's frame: the faces named (`face`: its picture, a piece of about a metre and a half
// along it) or every side (-1), its top and its other sides `rest`
function block(quad, cell, X, Y, Z, x0, z0, x1, z1, y0, y1, face, rest, faces) {
  const all = faces === -1 ? ['-x', '+x', '-z', '+z'] : faces;
  const side = (/** @type {string} */ f, /** @type {number[]} */ a, /** @type {number[]} */ b, /** @type {number[]} */ n) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]), k = all.includes(f) ? Math.max(1, Math.round(len / 1.5)) : 1;
    for (let i = 0; i < k; i++) {
      const p = [a[0] + ((b[0] - a[0]) * i) / k, a[1] + ((b[1] - a[1]) * i) / k], q = [a[0] + ((b[0] - a[0]) * (i + 1)) / k, a[1] + ((b[1] - a[1]) * (i + 1)) / k];
      quad([[X(p[0]), Y(y0), Z(p[1])], [X(q[0]), Y(y0), Z(q[1])], [X(q[0]), Y(y1), Z(q[1])], [X(p[0]), Y(y1), Z(p[1])]], n, cell(all.includes(f) ? face : rest));
    }
  };
  side('-z', [x1, z0], [x0, z0], [0, 0, -1]);
  side('+z', [x0, z1], [x1, z1], [0, 0, 1]);
  side('-x', [x0, z0], [x0, z1], [-1, 0, 0]);
  side('+x', [x1, z1], [x1, z0], [1, 0, 0]);
  quad([[X(x0), Y(y1), Z(z1)], [X(x1), Y(y1), Z(z1)], [X(x1), Y(y1), Z(z0)], [X(x0), Y(y1), Z(z0)]], [0, 1, 0], cell(rest === 'bench' ? 'bench' : 'top'));
}

// the picture: a cell each
function paint(x, P) {
  const at = (/** @type {string} */ k) => HALL_LOOK.cells[k].slice(0, 2).map((/** @type {number} */ v) => v * P);
  const fill = (/** @type {string} */ k, /** @type {string} */ c) => {
    const [cx, cy] = at(k), [, , wide = 1, tall = 1] = HALL_LOOK.cells[k];
    x.fillStyle = c;
    x.fillRect(cx, cy, P * wide, P * tall);
    return [cx, cy];
  };
  const text = (/** @type {string} */ t, /** @type {number} */ px, /** @type {number} */ py, /** @type {string} */ c, /** @type {number} */ size, align = 'left') => {
    x.fillStyle = c;
    x.font = `700 ${size}px system-ui, Arial, sans-serif`;
    x.textAlign = /** @type {CanvasTextAlign} */ (align);
    x.textBaseline = 'middle';
    x.fillText(t, px, py);
  };
  // the floor: big grey stones with dark joints
  let [cx, cy] = fill('floor', '#b9b6ae');
  x.fillStyle = '#a9a59c';
  x.fillRect(cx, cy, P / 2, P / 2);
  x.fillRect(cx + P / 2, cy + P / 2, P / 2, P / 2);
  x.strokeStyle = '#7d7a73';
  x.lineWidth = 3;
  x.strokeRect(cx + 1.5, cy + 1.5, P - 3, P - 3);
  // a wall: pale stone, a blue band at a person's shoulder (the railway's colour), a dark plinth
  [cx, cy] = fill('wall', '#e4e0d6');
  x.fillStyle = '#2d5aa0';
  x.fillRect(cx, cy + P * 0.62, P, P * 0.05);
  x.fillStyle = '#7d7a73';
  x.fillRect(cx, cy + P * 0.94, P, P * 0.06);
  x.strokeStyle = '#d2cdc2';
  x.lineWidth = 2;
  x.strokeRect(cx + 1, cy + 1, P - 2, P * 0.6);
  // the ceiling: a light panel; plain ceiling
  [cx, cy] = fill('light', '#d9d8d2');
  x.fillStyle = '#ffffff';
  x.shadowColor = '#fff8e0';
  x.shadowBlur = 20;
  x.fillRect(cx + P * 0.15, cy + P * 0.15, P * 0.7, P * 0.7);
  x.shadowBlur = 0;
  fill('top', '#cfcdc6');
  // a column: stone with a darker edge
  [cx, cy] = fill('column', '#d7d2c6');
  x.fillStyle = '#b5afa2';
  x.fillRect(cx, cy, P * 0.08, P);
  x.fillRect(cx + P * 0.92, cy, P * 0.08, P);
  // a ticket window: a wooden counter, glass over it, the word «KASA» lit
  [cx, cy] = fill('kasa', '#6b4a2e');
  x.fillStyle = '#9fc7e6';
  x.fillRect(cx + P * 0.1, cy + P * 0.25, P * 0.8, P * 0.38);
  x.fillStyle = '#1f3e6e';
  x.fillRect(cx, cy, P, P * 0.18);
  text('KASA', cx + P / 2, cy + P * 0.09, '#ffffff', P * 0.13, 'center');
  x.fillStyle = '#4a321e';
  x.fillRect(cx, cy + P * 0.63, P, P * 0.06);
  // a ticket machine: red and white, a screen
  [cx, cy] = fill('machines', '#c8222a');
  x.fillStyle = '#f2f2f2';
  x.fillRect(cx + P * 0.12, cy + P * 0.08, P * 0.76, P * 0.5);
  x.fillStyle = '#1c3c64';
  x.fillRect(cx + P * 0.2, cy + P * 0.14, P * 0.6, P * 0.3);
  text('BILETY', cx + P / 2, cy + P * 0.7, '#ffffff', P * 0.12, 'center');
  // a bench: wooden slats
  [cx, cy] = fill('bench', '#8a5a32');
  x.fillStyle = '#6d4626';
  for (let i = 0; i < 5; i++) x.fillRect(cx, cy + (i * P) / 5, P, 3);
  // the kiosk: green, its window full of papers
  [cx, cy] = fill('kiosk', '#2f6b45');
  x.fillStyle = '#efe7c8';
  x.fillRect(cx + P * 0.1, cy + P * 0.3, P * 0.8, P * 0.4);
  x.fillStyle = '#c84030';
  for (let i = 0; i < 4; i++) x.fillRect(cx + P * (0.14 + i * 0.19), cy + P * 0.36, P * 0.14, P * 0.26);
  text('PRASA', cx + P / 2, cy + P * 0.14, '#ffffff', P * 0.13, 'center');
  // the glass doors: the daylight of the street behind them
  [cx, cy] = fill('door', '#cfe3ef');
  x.fillStyle = '#5b6a74';
  x.fillRect(cx, cy, P * 0.05, P);
  x.fillRect(cx + P * 0.475, cy, P * 0.05, P);
  x.fillRect(cx + P * 0.95, cy, P * 0.05, P);
  x.fillRect(cx, cy, P, P * 0.05);
  // a side and the steps: dark stone; the stairs' sign: «PERONY» and an arrow down
  fill('side', '#8f8a80');
  [cx, cy] = fill('stairs', '#6f6b63');
  x.fillStyle = '#8d887f';
  x.fillRect(cx, cy, P, P * 0.15);
  fill('dark', '#3a3834');
  // the station's name over its street doors: white on the railway's blue
  [cx, cy] = fill('name', '#1f4f9e');
  text('WARSZAWA CENTRALNA', cx + P * 2, cy + P / 2, '#ffffff', P * 0.27, 'center');
  [cx, cy] = fill('sign', '#1f3e6e');
  text('↓ PERONY · DO POCIĄGÓW', cx + P * 2, cy + P / 2, '#ffffff', P * 0.3, 'center');
  // the board of departures: dark, amber letters, as big as its rows allow
  [cx, cy] = fill('board', '#111316');
  text('ODJAZDY · DEPARTURES', cx + P * 0.2, cy + P * 0.17, '#ffd23a', P * 0.2);
  HALL_LOOK.departures.forEach(([t, to, pl], i) => {
    const row = cy + P * (0.46 + i * 0.19);
    text(t, cx + P * 0.2, row, '#ffb020', P * 0.16);
    text(to, cx + P * 1.3, row, '#ffb020', P * 0.16);
    text(`peron ${pl}`, cx + P * 7.8, row, '#ffb020', P * 0.16, 'right');
  });
}
