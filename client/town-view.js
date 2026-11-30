// The half-abandoned town by Город Надежды, drawn as a grey box (shared/town.js W.town: every part of every house, the
// rubble, the cars, the plaza's plinth, as the Sim walks them): the checker of metres of the obstacle course
// (course-view.js), so that a height and a distance are read at a glance, tinted by what a box is (a wall, a floor,
// a stair, rubble, a burnt car) and by where it stands (the inner blocks, still lived in, warm; the outer, given up, cold).
// One material for all of it; a mesh a block (its boxes merged: the town is some twenty draws, each block cut off
// when it is out of sight), and the paving under it. Fetched after the game has begun, only on a map that has a town
// (late-models.js): its dress, the next slice's, will take its place.
import * as THREE from 'three';
import { checker, LOOK as COURSE } from './course-view.js';
import { MESH_STEP } from '../shared/world/util.js';

// The numbers of the picture. tint: a box's colour by its kind (times the checker's greys); ring: by its block's ring
// (1 inner, 2 outer, 0 the plaza); paving: the ground's [the town's round, the plaza's square] colours and m over the
// ground (the lot is level: its paving lies just over it, pushed towards the eye so that it never sinks into it);
// edge: m inside the town's round the paving ends (the land's mesh meets the lot's level a square of its mesh in)
export const LOOK = {
  tint: { wall: '#ffffff', slab: '#d9d6d0', step: '#e8e0d2', rail: '#cfcac2', post: '#f0ece4', rubble: '#9d968b', car: '#5d5651', plinth: '#f4efe4' },
  ring: { 0: '#fff4e2', 1: '#fff1dc', 2: '#dfe5ec' },
  paving: { town: '#9a978f', plaza: '#c9c2b3', up: 0.04, plazaUp: 0.07 },
  edge: 2 * MESH_STEP,
};

const K = 1 / (2 * COURSE.cell); // (the picture by the metres of the world: a repeat is two squares)

/** The town's meshes: a block each, and the paving (late-models.js puts them into the scene, their shader built). @param W  the map (W.town) */
export function townMeshes(W) {
  const T = W.town, mat = new THREE.MeshLambertMaterial({ map: checker(), vertexColors: true }), c = new THREE.Color(), r = new THREE.Color();
  const byBlock = new Map();
  for (const p of T.parts) {
    const b = p.house !== undefined ? T.houses[p.house].block : blockAt(T, (p.x0 + p.x1) / 2, (p.z0 + p.z1) / 2);
    (byBlock.get(b) || byBlock.set(b, []).get(b)).push(p);
  }
  const out = [];
  for (const [b, parts] of byBlock) {
    const pos = [], nor = [], uv = [], col = [], ring = b >= 0 ? T.blocks[b].ring : 0;
    for (const p of parts) {
      c.set(LOOK.tint[p.kind] || LOOK.tint.wall).multiply(r.set(LOOK.ring[ring]));
      box(p, T.y, c, pos, nor, uv, col);
    }
    out.push(meshOf(pos, nor, uv, col, mat, 'town-' + b, true));
  }
  out.push(paving(T));
  return out;
}

// the block a point is in or by (its cell of the grid), -1: none
function blockAt(T, x, z) {
  let best = -1, bd = Infinity;
  T.blocks.forEach((b, i) => {
    const d = Math.hypot((b.rect[0] + b.rect[2]) / 2 - x, (b.rect[1] + b.rect[3]) / 2 - z);
    if (d < bd) (bd = d), (best = i);
  });
  return best;
}

// a box's faces (not its foot, when it stands on the ground: nobody sees it), its picture by the world's metres
function box(p, y, c, pos, nor, uv, col) {
  const x0 = p.x0, x1 = p.x1, z0 = p.z0, z1 = p.z1, y0 = y + p.y0, y1 = y + p.y1;
  const face = (a, b, d, e, n, st) => {
    for (const q of [a, b, d, a, d, e]) pos.push(...q), nor.push(...n), uv.push(...st(q).map(v => v * K)), col.push(c.r, c.g, c.b);
  };
  face([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [0, 1, 0], q => [q[0], q[2]]);
  if (p.y0 > 0) face([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], q => [q[0], q[2]]);
  face([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], q => [q[0], q[1]]);
  face([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], q => [q[0], q[1]]);
  face([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], q => [q[2], q[1]]);
  face([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], q => [q[2], q[1]]);
}

function meshOf(pos, nor, uv, col, mat, name, shadow) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeBoundingSphere();
  const mesh = new THREE.Mesh(g, mat);
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  mesh.name = name;
  return mesh;
}

// the paving: the town's round (a fan of triangles), and the plaza's square over it; their own material (no checker:
// the ground is not a box to measure), pushed towards the eye
function paving(T) {
  const pos = [], nor = [], uv = [], col = [], c = new THREE.Color(), P = LOOK.paving, R = T.r - LOOK.edge, n = 64, y = T.y + P.up;
  c.set(P.town);
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
    for (const [x, z] of [[T.x, T.z], [T.x + Math.sin(a0) * R, T.z + Math.cos(a0) * R], [T.x + Math.sin(a1) * R, T.z + Math.cos(a1) * R]]) pos.push(x, y, z), nor.push(0, 1, 0), uv.push(x * K, z * K), col.push(c.r, c.g, c.b);
  }
  c.set(P.plaza);
  const [x0, z0, x1, z1] = T.plaza, yp = T.y + P.plazaUp;
  for (const [x, z] of [[x0, z0], [x0, z1], [x1, z1], [x0, z0], [x1, z1], [x1, z0]]) pos.push(x, yp, z), nor.push(0, 1, 0), uv.push(x * K, z * K), col.push(c.r, c.g, c.b);
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  return meshOf(pos, nor, uv, col, mat, 'town-paving', false);
}
