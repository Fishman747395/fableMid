// What stands on a real city's streets (shared/world/warsaw-props.js, made by tools/real-city/osm-props.mjs): benches,
// litter bins, post boxes, fountains, the city's bikes, kiosks, advertising columns, the stops' shelters, the metro's
// signs, the memorial plaques on the walls. A square of the map at a time (client/real-city-scene.js), one mesh of plain
// boxes in their colours, a few faces with a picture (the metro's M, a column's posters, a plaque's carving).
// The page's only: nothing here is a wall (she and the cars go through a bench as through a lamp: the Sim's walls are
// the houses').
import * as THREE from 'three';

// colours of the things' parts; px: the picture's cells (white: a plain colour's; the metro's sign; posters; a plaque)
export const PROPS = {
  px: 128,
  colour: {
    wood: 0x8a5a34, iron: 0x2e3136, bin: 0x3d5a46, post: 0xd52b1e, stone: 0xa7a197, water: 0x4f86b0, bike: 0x2f9a8a,
    kiosk: 0xe8e2d2, roof: 0x4a4f55, glass: 0x9fb8c4, cap: 0x2f4a3a, metro: 0x3a3d42, white: 0xffffff, sign: 0xf2c200,
  },
};
const CELL = { plain: 0, metro: 1, poster: 2, plaque: 3 };
let atlas = null; // (one picture for every square: made the first time it is wanted)

/**
 * @param {any[]} list the square's things [kind, x, y (dm), deg] @param {string[]} kinds their kinds' names
 * @param {(x: number, y: number) => number} hAt the ground's height at the map's local metres
 * @returns {{mesh: THREE.Mesh, night: (k: number) => void, dispose: () => void} | null}
 */
export function props(list, kinds, hAt) {
  if (!list.length) return null;
  atlas ??= paint();
  const pos = [], uv = [], col = [], nrm = [], idx = [], C = PROPS.colour, tmp = new THREE.Color();
  const cellUV = (/** @type {number} */ c, u = 0.5, v = 0.5) => [(c + 0.04 + u * 0.92) / 4, 1 - (0.04 + v * 0.92)];
  for (const [k, px, py, deg] of list) {
    const a = (deg * Math.PI) / 180, fx = Math.cos(a), fz = -Math.sin(a), rx = fz, rz = -fx, wx = px / 10, wz = -py / 10, y0 = hAt(px / 10, py / 10);
    // a point of the thing's own frame (x to its right, y up from the ground, z forward: the way it faces; turned as the
    // world's x and z are, so a face's corners keep their order)
    const P = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z) => [wx + rx * x + fx * z, y0 + y, wz + rz * x + fz * z];
    // a face: four corners anticlockwise as seen from outside, its normal (in the frame), its colour, its picture's box
    const face = (/** @type {number[][]} */ c, /** @type {number[]} */ n, /** @type {number} */ hex, cell = CELL.plain, box = [0.5, 0.5, 0.5, 0.5]) => {
      const i0 = pos.length / 3;
      for (const q of c) pos.push(...P(q[0], q[1], q[2]));
      const w = [rx * n[0] + fx * n[2], n[1], rz * n[0] + fz * n[2]];
      for (let i = 0; i < 4; i++) nrm.push(...w);
      tmp.set(hex);
      for (let i = 0; i < 4; i++) col.push(tmp.r, tmp.g, tmp.b);
      const [u0, v0, u1, v1] = box;
      uv.push(...cellUV(cell, u0, v1), ...cellUV(cell, u1, v1), ...cellUV(cell, u1, v0), ...cellUV(cell, u0, v0));
      idx.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
    };
    // a box: its middle's x and z, its foot y, its size; its colour; the picture on its front (+z) face, if any
    const box = (/** @type {number} */ x, /** @type {number} */ z, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h, /** @type {number} */ d, /** @type {number} */ hex, front = -1) => {
      const a0 = x - w / 2, a1 = x + w / 2, b0 = z - d / 2, b1 = z + d / 2, y1 = y + h;
      face([[a0, y, b1], [a1, y, b1], [a1, y1, b1], [a0, y1, b1]], [0, 0, 1], front >= 0 ? C.white : hex, front >= 0 ? front : CELL.plain, front >= 0 ? [0, 0, 1, 1] : undefined);
      face([[a1, y, b0], [a0, y, b0], [a0, y1, b0], [a1, y1, b0]], [0, 0, -1], hex);
      face([[a1, y, b1], [a1, y, b0], [a1, y1, b0], [a1, y1, b1]], [1, 0, 0], hex);
      face([[a0, y, b0], [a0, y, b1], [a0, y1, b1], [a0, y1, b0]], [-1, 0, 0], hex);
      face([[a0, y1, b1], [a1, y1, b1], [a1, y1, b0], [a0, y1, b0]], [0, 1, 0], hex);
    };
    // a ring of n boxes round the thing's middle (a column, a fountain's basin), the picture round its outside if any
    const ring = (/** @type {number} */ r, /** @type {number} */ y, /** @type {number} */ h, /** @type {number} */ t, /** @type {number} */ n, /** @type {number} */ hex, cell = -1) => {
      for (let i = 0; i < n; i++) {
        const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2, o = [Math.cos(a0) * r, Math.sin(a0) * r], p = [Math.cos(a1) * r, Math.sin(a1) * r];
        const m = (a0 + a1) / 2, nx = Math.cos(m), nz = Math.sin(m), box0 = cell >= 0 ? [i / n, 0, (i + 1) / n, 1] : undefined;
        face([[p[0], y, p[1]], [o[0], y, o[1]], [o[0], y + h, o[1]], [p[0], y + h, p[1]]], [nx, 0, nz], cell >= 0 ? C.white : hex, cell >= 0 ? cell : CELL.plain, box0);
        if (t) {
          const q = [o[0] * (1 - t / r), o[1] * (1 - t / r)], s = [p[0] * (1 - t / r), p[1] * (1 - t / r)];
          face([[q[0], y, q[1]], [s[0], y, s[1]], [s[0], y + h, s[1]], [q[0], y + h, q[1]]], [-nx, 0, -nz], hex);
          face([[o[0], y + h, o[1]], [q[0], y + h, q[1]], [s[0], y + h, s[1]], [p[0], y + h, p[1]]], [0, 1, 0], hex);
        }
      }
    };
    switch (kinds[k]) {
      case 'bench': // a seat of boards on iron legs, its back away from the street
        box(0, 0, 0.42, 1.7, 0.06, 0.45, C.wood);
        box(0, -0.24, 0.5, 1.7, 0.42, 0.05, C.wood);
        for (const x of [-0.7, 0.7]) box(x, -0.05, 0, 0.06, 0.42, 0.5, C.iron);
        break;
      case 'bin':
        box(0, 0, 0, 0.42, 0.85, 0.42, C.bin);
        box(0, 0, 0.85, 0.48, 0.06, 0.48, C.iron);
        break;
      case 'postbox': // the post's red box on its foot
        box(0, 0, 0, 0.12, 0.8, 0.12, C.iron);
        box(0, 0, 0.8, 0.42, 0.58, 0.32, C.post);
        break;
      case 'fountain': // a round stone basin, its water, a column in the middle
        ring(2.2, 0, 0.5, 0.25, 12, C.stone);
        ring(1.95, 0.32, 0.02, 0, 12, C.water);
        box(0, 0, 0.3, 0.5, 1.4, 0.5, C.stone);
        break;
      case 'bikes': // the station's post and five of the city's bikes in their docks
        box(-2.2, 0, 0, 0.35, 1.6, 0.3, C.roof);
        for (let i = 0; i < 5; i++) {
          box(-1.4 + i * 0.75, 0.2, 0, 0.06, 1.0, 1.7, C.bike);
          box(-1.4 + i * 0.75, -0.75, 0, 0.12, 0.7, 0.12, C.iron);
        }
        break;
      case 'kiosk':
        box(0, 0, 0, 2.4, 2.4, 2.0, C.kiosk);
        box(0, 0.15, 2.4, 2.8, 0.15, 2.5, C.roof);
        box(0, 1.02, 0.9, 1.4, 1.0, 0.02, C.glass);
        break;
      case 'column': // the round advertising column: posters all round, its green cap
        ring(0.62, 0, 2.6, 0, 10, C.white, CELL.poster);
        ring(0.68, 2.6, 0.35, 0.68, 10, C.cap);
        box(0, 0, 2.95, 0.25, 0.35, 0.25, C.cap);
        break;
      case 'shelter': // the stop's glass shelter: its roof, its back and sides of glass, a bench, the stop's pole by it
        box(0, -0.1, 2.45, 4.0, 0.12, 1.6, C.roof);
        box(0, -0.85, 0, 3.9, 2.45, 0.05, C.glass);
        for (const x of [-1.95, 1.95]) box(x, -0.4, 0, 0.05, 2.45, 0.9, C.glass);
        for (const x of [-1.95, 1.95]) box(x, -0.85, 0, 0.08, 2.45, 0.08, C.iron);
        box(0, -0.55, 0.45, 1.8, 0.05, 0.35, C.wood);
        box(2.6, 0.3, 0, 0.08, 2.8, 0.08, C.iron);
        box(2.6, 0.3, 2.4, 0.5, 0.5, 0.04, C.sign);
        break;
      case 'metro': // the metro's sign: a dark post, a white cube with the red M on its faces
        box(0, 0, 0, 0.3, 2.4, 0.3, C.metro);
        box(0, 0, 2.4, 0.7, 0.7, 0.7, C.white);
        for (const [nx, nz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
          const o = 0.352, ux = nz, uz = -nx, h = 0.33; // (its face's middle and its right, a hair out of the cube)
          face([[nx * o - ux * h, 2.42, nz * o - uz * h], [nx * o + ux * h, 2.42, nz * o + uz * h], [nx * o + ux * h, 3.08, nz * o + uz * h], [nx * o - ux * h, 3.08, nz * o - uz * h]], [nx, 0, nz], C.white, CELL.metro, [0, 0, 1, 1]);
        }
        break;
      case 'plaque': // a memorial plaque of stone on its wall, at the eyes' height
        box(0, 0.03, 1.3, 0.6, 0.85, 0.06, C.stone, CELL.plaque);
        break;
    }
  }
  if (!idx.length) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  const mat = atlas.mat, mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  return { mesh, night() {}, dispose: () => geo.dispose() };
}

// the one picture of every thing, and its material (kept for the game's life: it is small)
function paint() {
  const P = PROPS.px, can = document.createElement('canvas');
  can.width = P * 4;
  can.height = P;
  const x = can.getContext('2d');
  x.fillStyle = '#fff';
  x.fillRect(0, 0, P * 4, P);
  // the metro's sign: the red M on white
  x.fillStyle = '#d6202a';
  x.font = `900 ${Math.round(P * 0.8)}px system-ui, Arial, sans-serif`;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText('M', P * 1.5, P * 0.55);
  // posters round a column: bright sheets side by side
  const hues = [8, 45, 200, 120, 280, 30, 330, 170, 60, 220];
  for (let i = 0; i < 10; i++) {
    const cx = P * 2 + (i * P) / 10;
    x.fillStyle = `hsl(${hues[i]},60%,55%)`;
    x.fillRect(cx + 1, 6, P / 10 - 2, P * 0.55);
    x.fillStyle = `hsl(${hues[(i + 3) % 10]},55%,70%)`;
    x.fillRect(cx + 1, P * 0.62, P / 10 - 2, P * 0.32);
    x.fillStyle = 'rgba(255,255,255,0.85)';
    x.fillRect(cx + 3, P * 0.2, P / 10 - 6, 3);
  }
  // a plaque: grey stone, the cross over the lines of its words
  x.fillStyle = '#b4aea3';
  x.fillRect(P * 3, 0, P, P);
  x.fillStyle = '#6f6a62';
  x.fillRect(P * 3.47, P * 0.08, P * 0.06, P * 0.36);
  x.fillRect(P * 3.36, P * 0.17, P * 0.28, P * 0.06);
  for (let i = 0; i < 5; i++) x.fillRect(P * 3.15, P * (0.52 + i * 0.08), P * 0.7, 3);
  const tex = new THREE.CanvasTexture(can);
  tex.colorSpace = THREE.SRGBColorSpace;
  return { tex, mat: new THREE.MeshStandardMaterial({ map: tex, vertexColors: true, roughness: 0.7, metalness: 0.1 }) };
}
