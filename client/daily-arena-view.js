// The daily boss's places, drawn (shared/daily-arena.js says where each box is): the challenge stone by the portals,
// a dark standing stone with a band of gold, and the arenas over the sea, stone floors walled round. Plain boxes, lit as
// the world is: fetched after the game has begun, only on a map that has them (late-models.js), in the scene once
// their shader is built.
import * as THREE from 'three';
import { DAILY } from '../shared/config/daily.js';
import { nameSprite } from './dungeon-scene.js';

// stone: the standing stone's colour, gold: its band's (band: m high, at `at` of its height); floor, wall: an arena's;
// deep: m an arena's floor's sides go down (it stands on the sea's floor: only its top few metres are drawn); over: m its
// name stands over the stone
export const LOOK = { stone: 0x6d7386, gold: 0xe0b44a, band: 0.22, at: 0.72, floor: 0xcfc2a4, wall: 0x9c8f78, deep: 3, over: 1.4 };

// a box's six faces into the lists (its sides from y0 up to y1)
function box(pos, nor, b, y0, y1) {
  const { minX: x0, maxX: x1, minZ: z0, maxZ: z1 } = b;
  const face = (a, c, d, e, n) => {
    for (const p of [a, c, d, a, d, e]) pos.push(...p), nor.push(...n);
  };
  face([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [0, 1, 0]);
  face([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]);
  face([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1]);
  face([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0]);
  face([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0]);
}
const paints = new Map(); // (one material a colour: every arena's floor shares one)
function mesh(pos, nor, color, name) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  const m = new THREE.Mesh(g, paints.get(color) || paints.set(color, new THREE.MeshLambertMaterial({ color })).get(color));
  m.castShadow = m.receiveShadow = true;
  m.name = name;
  return m;
}

/** The stone and the arenas as meshes (an arena's floor and walls each) (late-models.js puts them into the scene). @param W  the map (W.dailyStone, W.dailyArenas) */
export function dailyMeshes(W) {
  const out = [], s = W.dailyStone, S = DAILY.stone;
  if (s) {
    const b = { minX: s.x - S.r, maxX: s.x + S.r, minZ: s.z - S.r, maxZ: s.z + S.r }, mid = s.y + S.h * LOOK.at;
    const p1 = [], n1 = [], p2 = [], n2 = [];
    box(p1, n1, b, s.y - 0.3, mid - LOOK.band / 2);
    box(p1, n1, b, mid + LOOK.band / 2, s.y + S.h);
    box(p2, n2, { minX: b.minX - 0.02, maxX: b.maxX + 0.02, minZ: b.minZ - 0.02, maxZ: b.maxZ + 0.02 }, mid - LOOK.band / 2, mid + LOOK.band / 2);
    out.push(mesh(p1, n1, LOOK.stone, 'dailyStone'), mesh(p2, n2, LOOK.gold, 'dailyBand'));
    const label = nameSprite('Камень вызова'); // (its name over it, as a portal's: it is the way into the arenas)
    label.position.set(s.x, s.y + S.h + LOOK.over, s.z);
    out.push(label);
  }
  // (an arena a mesh of its own: one mesh over all of them, kilometres wide, would be hidden by far-cull.js as far away)
  for (const a of W.dailyArenas || []) {
    const pf = [], nf = [], pw = [], nw = [];
    for (const p of a.parts) p.id === 'floor' ? box(pf, nf, p, a.y - LOOK.deep, p.top) : box(pw, nw, p, a.y, p.top);
    out.push(mesh(pf, nf, LOOK.floor, 'arenaFloor'), mesh(pw, nw, LOOK.wall, 'arenaWalls'));
  }
  return out;
}
