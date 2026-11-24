// A real city's underground drawn (its plan shared/world/warsaw-under.js; dug by shared/world/under-build.js, which
// leaves the city its groups' ground, m.underGround, and its walls' faces, m.underWalls): the floors and ceilings of its
// levels, its walls, its stairs, a group (what is joined underground: a station, a passage) a mesh. Drawn only while
// the camera is under the land near it: from the street nothing of it is seen. Lit by itself (its lamps), whatever the hour.
import * as THREE from 'three';
import { UNDER_CITY as K, TRAIN } from '../shared/config/core.js';

// near: m from a group's box the camera is within for it to be drawn; glow: how much of its own picture it shines;
// px: a cell of the picture; cells: where each is, [column, row]
export const UNDER_LOOK = {
  near: 250, glow: 0.4, px: 128,
  cells: { hall: [0, 0], deep: [1, 0], wallHall: [2, 0], wallDeep: [3, 0], ceiling: [4, 0], step: [5, 0], rock: [6, 0], bed: [7, 0], edge: [8, 0] },
};

/** @param {THREE.Scene} scene @param {any} m the real city (W.realCities), with its underground dug */
export function buildUnder(scene, m) {
  const U = m.under, ref = m.underGround, walls = m.underWalls;
  if (!U || !ref) return null;
  const P = UNDER_LOOK.px, N = Object.keys(UNDER_LOOK.cells).length, can = document.createElement('canvas');
  can.width = P * N;
  can.height = P;
  paint(can.getContext('2d'), P);
  const tex = new THREE.CanvasTexture(can);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  // (the same kind of material as the signs': no other shader is built for it)
  const mat = new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: UNDER_LOOK.glow, roughness: 0.75 });
  const cell = (/** @type {string} */ k) => {
    const [c] = UNDER_LOOK.cells[k], e = 2 / (P * N);
    return [c / N + e, (c + 1) / N - e];
  };
  const X = (/** @type {number} */ x) => m.x + x, Z = (/** @type {number} */ y) => m.z - y;
  // a group's shapes
  const G = U.groups.map(() => ({ pos: [], uv: [], nrm: [], idx: [], box: [Infinity, Infinity, -Infinity, -Infinity] }));
  // a quad: four corners (any way round: it is turned to look along n), its normal, its cell, how often its picture repeats across and up
  const quad = (/** @type {number} */ g, /** @type {number[][]} */ c, /** @type {number[]} */ n, /** @type {string} */ k, /** @type {number} */ ru = 1, /** @type {number} */ rv = 1) => {
    const A = G[g];
    if (!A) return;
    const e1 = [c[1][0] - c[0][0], c[1][1] - c[0][1], c[1][2] - c[0][2]], e2 = [c[2][0] - c[0][0], c[2][1] - c[0][1], c[2][2] - c[0][2]];
    const cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    if (cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] < 0) c = [c[1], c[0], c[3], c[2]];
    const [u0, u1] = cell(k), base = A.pos.length / 3;
    // (a picture repeated: the quad is cut in ru × rv pieces, each the whole cell)
    for (let a = 0; a < ru; a++)
      for (let b = 0; b < rv; b++) {
        const lerp = (/** @type {number} */ s, /** @type {number} */ t) => [0, 1, 2].map(q => c[0][q] + (c[1][q] - c[0][q]) * s + (c[3][q] - c[0][q]) * t);
        const k0 = A.pos.length / 3;
        for (const [s, t] of [[a / ru, b / rv], [(a + 1) / ru, b / rv], [(a + 1) / ru, (b + 1) / rv], [a / ru, (b + 1) / rv]]) A.pos.push(...lerp(s, t));
        A.uv.push(u0, 0, u1, 0, u1, 1, u0, 1);
        for (let q = 0; q < 4; q++) A.nrm.push(n[0], n[1], n[2]);
        A.idx.push(k0, k0 + 1, k0 + 2, k0, k0 + 2, k0 + 3);
      }
    for (const q of c) (A.box[0] = Math.min(A.box[0], q[0])), (A.box[1] = Math.min(A.box[1], q[2])), (A.box[2] = Math.max(A.box[2], q[0])), (A.box[3] = Math.max(A.box[3], q[2]));
    return base;
  };
  const reps = (/** @type {number} */ l, /** @type {number} */ each) => Math.max(1, Math.min(24, Math.round(l / each)));
  for (const [L, x0, y0, x1, y1, g] of U.rects) {
    const y = ref[g] + L * K.level, top = y + K.high, a = [X(x0), Z(y0)], b = [X(x1), Z(y1)], ru = reps(x1 - x0, 2), rv = reps(y1 - y0, 2);
    quad(g, [[a[0], y, a[1]], [b[0], y, a[1]], [b[0], y, b[1]], [a[0], y, b[1]]], [0, 1, 0], L === -1 ? 'hall' : 'deep', ru, rv);
    quad(g, [[a[0], top, a[1]], [b[0], top, a[1]], [b[0], top, b[1]], [a[0], top, b[1]]], [0, -1, 0], 'ceiling', reps(x1 - x0, 3), reps(y1 - y0, 3));
  }
  // the pits of the trains' beds: their gravel, their ceilings (the platform's)
  for (const [L, x0, y0, x1, y1, g] of U.beds || []) {
    const top = ref[g] + L * K.level + K.high, y = top - K.high - TRAIN.pit, a = [X(x0), Z(y0)], b = [X(x1), Z(y1)];
    quad(g, [[a[0], y, a[1]], [b[0], y, a[1]], [b[0], y, b[1]], [a[0], y, b[1]]], [0, 1, 0], 'bed', reps(x1 - x0, 2), reps(y1 - y0, 2));
    quad(g, [[a[0], top, a[1]], [b[0], top, a[1]], [b[0], top, b[1]], [a[0], top, b[1]]], [0, -1, 0], 'ceiling', reps(x1 - x0, 3), reps(y1 - y0, 3));
  }
  for (const [i, j, f, g] of U.steps) {
    const y = ref[g] + f * K.level, top = y + K.high;
    quad(g, [[X(i), y, Z(j)], [X(i + 1), y, Z(j)], [X(i + 1), y, Z(j + 1)], [X(i), y, Z(j + 1)]], [0, 1, 0], 'step');
    quad(g, [[X(i), top, Z(j)], [X(i + 1), top, Z(j)], [X(i + 1), top, Z(j + 1)], [X(i), top, Z(j + 1)]], [0, -1, 0], 'ceiling');
  }
  for (const [ax, az, bx, bz, base, top, nx, nz, g, edge] of walls) {
    if (edge) {
      // a platform's edge over the rails, its face (along a train its straight edge is drawn over it: client/metro-view.js)
      quad(g, [[ax, base, az], [bx, base, bz], [bx, top, bz], [ax, top, az]], [nx, 0, nz], 'edge', reps(Math.hypot(bx - ax, bz - az), 2), 1);
      continue;
    }
    const deep = top - base > K.high + 0.01 || base < ref[g] - K.level - 0.5; // (a deep level's wall, or a stair's side)
    quad(g, [[ax, base, az], [bx, base, bz], [bx, top, bz], [ax, top, az]], [nx, 0, nz], deep ? 'wallDeep' : 'wallHall', reps(Math.hypot(bx - ax, bz - az), 2), 1);
  }
  const meshes = [];
  for (const A of G) {
    if (!A.idx.length) continue;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(A.pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(A.uv, 2));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(A.nrm, 3));
    geo.setIndex(A.idx);
    geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = false; // (the land over it would shade it: it is lit by its own lamps)
    mesh.visible = false;
    scene.add(mesh);
    meshes.push({ mesh, box: A.box });
  }
  return {
    /** @param {{x:number, y:number, z:number}} cam @param {any} W the map: is the camera under the land */
    update(cam, W) {
      const under = !!W.underAt(cam.x, cam.z, cam.y);
      for (const { mesh, box } of meshes) {
        const dx = Math.max(box[0] - cam.x, 0, cam.x - box[2]), dz = Math.max(box[1] - cam.z, 0, cam.z - box[3]);
        mesh.visible = under && Math.hypot(dx, dz) < UNDER_LOOK.near;
      }
    },
  };
}

// the picture: a cell each (the passages' light stone, the deep levels' granite, their walls' tiles, the lit ceiling,
// a stair's edges)
function paint(x, P) {
  const at = (/** @type {string} */ k) => UNDER_LOOK.cells[k][0] * P;
  const tiles = (/** @type {string} */ k, /** @type {string} */ fill, /** @type {string} */ line, /** @type {number} */ n) => {
    const cx = at(k);
    x.fillStyle = fill;
    x.fillRect(cx, 0, P, P);
    x.strokeStyle = line;
    x.lineWidth = 2;
    for (let i = 0; i <= n; i++) {
      x.beginPath();
      x.moveTo(cx + (i * P) / n, 0);
      x.lineTo(cx + (i * P) / n, P);
      x.moveTo(cx, (i * P) / n);
      x.lineTo(cx + P, (i * P) / n);
      x.stroke();
    }
    return cx;
  };
  tiles('hall', '#d9d3c7', '#bdb5a6', 4);
  tiles('deep', '#7d7f84', '#5f6166', 2);
  let cx = tiles('wallHall', '#ece8df', '#cfc8bb', 8);
  x.fillStyle = '#2f5f9e'; // (a band of colour along the passages' walls)
  x.fillRect(cx, P * 0.55, P, P * 0.08);
  x.fillStyle = '#b9b2a4';
  x.fillRect(cx, P * 0.9, P, P * 0.1);
  cx = tiles('wallDeep', '#a9aeb5', '#8e939a', 4);
  x.fillStyle = '#d8b02a';
  x.fillRect(cx, P * 0.62, P, P * 0.05);
  cx = at('ceiling');
  x.fillStyle = '#e6e6e2';
  x.fillRect(cx, 0, P, P);
  x.fillStyle = '#ffffff';
  x.shadowColor = '#fff7df';
  x.shadowBlur = 16;
  x.fillRect(cx + P * 0.15, P * 0.42, P * 0.7, P * 0.16);
  x.shadowBlur = 0;
  cx = at('step');
  x.fillStyle = '#8f8b84';
  x.fillRect(cx, 0, P, P);
  x.fillStyle = '#e0c040';
  x.fillRect(cx, 0, P, P * 0.08);
  x.fillStyle = '#6d6a64';
  for (let i = 1; i < 6; i++) x.fillRect(cx, (i * P) / 6, P, 2);
  cx = at('rock');
  x.fillStyle = '#4a4845';
  x.fillRect(cx, 0, P, P);
  // the rails' bed: dark gravel
  cx = at('bed');
  x.fillStyle = '#34312d';
  x.fillRect(cx, 0, P, P);
  for (let i = 0; i < 260; i++) {
    const r = (i * 7919) % 997, q = (i * 104729) % 991; // (stones strewn by a fixed rule: the same picture every time)
    x.fillStyle = ['#4a453f', '#2a2724', '#5a544c'][i % 3];
    x.fillRect(cx + (r / 997) * P, (q / 991) * P, 3 + (i % 3), 2 + (i % 2));
  }
  // a platform's edge seen from the rails: concrete, darker under its lip
  cx = at('edge');
  x.fillStyle = '#8d8b86';
  x.fillRect(cx, 0, P, P);
  x.fillStyle = '#5b5955';
  x.fillRect(cx, P * 0.12, P, P * 0.18);
  x.fillStyle = '#d9d6cf';
  x.fillRect(cx, 0, P, P * 0.06);
}
