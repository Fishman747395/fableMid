// The island's places on the page (the Sim's: shared/island-places.js W.sites): each town's, village's and camp's
// name on a board by its road, across the way, read from both sides, on its two posts.
// (Its houses and what stands by their doors are things of the kits: client/island-kits.js; its trodden square is
// the kits' ground: client/island-dress.js.)
// Built once, with the game: one thing of the scene a place for its posts and one for its board, two materials (no
// light of its own, no map but the boards' one picture of all the names), so what lies past the haze is not drawn
// (far-cull.js) and all of it has gone to the video card before she turns to it (first-sight.js).
import * as THREE from 'three';
import { ISLE } from '../shared/config/island.js';
import { baseOf } from './island-kits.js';

// cell: px: a name's place in the boards' picture [w, h]
export const PLACES = { cell: [512, 128] };
// a gate's name over its arch (client/zone-shapes.js gateArch): its foot's height over the arch's foot, its width
// and height, m; out: m in front of the arch's face (its ring of stones stands 0.06 out of it)
const GATE = { y: 8.75, w: 6.4, h: 1.6, out: 2.32 };
const COL = { post: 0x5a5148 };
// the boards' picture: every place's name in a cell of its own, two cells a row
function namesTexture(names) {
  const [cw, ch] = PLACES.cell, c = document.createElement('canvas');
  c.width = cw * 2;
  c.height = ch * Math.ceil(names.length / 2);
  const x = c.getContext('2d');
  names.forEach((name, i) => {
    const x0 = (i % 2) * cw, y0 = Math.floor(i / 2) * ch;
    x.fillStyle = '#f4f1e6';
    x.fillRect(x0, y0, cw, ch);
    x.strokeStyle = '#22405c';
    x.lineWidth = 8;
    x.strokeRect(x0 + 8, y0 + 8, cw - 16, ch - 16);
    x.fillStyle = '#1b2a3a';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    let size = 58;
    x.font = `700 ${size}px system-ui, sans-serif`;
    while (size > 24 && x.measureText(name).width > cw - 48) x.font = `700 ${(size -= 4)}px system-ui, sans-serif`;
    x.fillText(name, x0 + cw / 2, y0 + ch / 2 + 3);
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// a place's solid parts, gathered into one shape: flat-shaded quads and triangles, each with its colour
function shape() {
  const pos = [], nor = [], col = [], c = new THREE.Color();
  const tri = (a, b, d, colour) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    (nx /= l), (ny /= l), (nz /= l);
    c.setHex(colour);
    for (const p of [a, b, d]) pos.push(p[0], p[1], p[2]), nor.push(nx, ny, nz), col.push(c.r, c.g, c.b);
  };
  const quad = (a, b, d, e, colour) => (tri(a, b, d, colour), tri(a, d, e, colour)); // (a, b, d, e round it, anticlockwise seen from outside)
  // a box's four sides and its top (no bottom: it stands in the ground)
  const box = (x0, x1, y0, y1, z0, z1, colour, top = colour) => {
    quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], colour);
    quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], colour);
    quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], colour);
    quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], colour);
    quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], top);
  };
  return {
    tri, quad, box,
    geometry() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      return g;
    },
  };
}

/**
 * The island's places on the stage. @param scene @param W  the island (shared/island.js buildIsland)
 * @returns {{things: import('three').Mesh[]}}
 */
export function buildIslandPlaces(scene, W) {
  const sites = W.sites || [], B = ISLE.sites.sign, things = [];
  if (!sites.length) return { things };
  const solid = new THREE.MeshLambertMaterial({ vertexColors: true });
  const board = new THREE.MeshLambertMaterial({ map: namesTexture(sites.map(s => s.name)) });
  const rows = Math.ceil(sites.length / 2);
  sites.forEach((s, k) => {
    const S = shape();
    // the board's two posts
    const g = s.sign, gy = W.groundAt(g.x, g.z), top = gy + B.foot + B.h;
    for (const e of [-1, 1]) {
      const px = g.x + (g.nx * e * B.w) / 2, pz = g.z + (g.nz * e * B.w) / 2, h = B.post / 2;
      S.box(px - h, px + h, gy - 0.5, top + 0.15, pz - h, pz + h, COL.post);
    }
    const mesh = new THREE.Mesh(S.geometry(), solid);
    mesh.name = 'island-place';
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
    // the board: the name on both its faces (a place's cell of the one picture)
    const u0 = (k % 2) / 2, v1 = 1 - Math.floor(k / 2) / rows, v0 = v1 - 1 / rows, pos = [], uv = [], nor = [];
    for (const face of [1, -1]) {
      // (its face looks along the road, `face` the way; its width runs across the road)
      const fx = g.nz * face, fz = -g.nx * face, wx = -fz, wz = fx, ox = g.x + fx * 0.04, oz = g.z + fz * 0.04, y0 = gy + B.foot;
      const at = (side, y, u, v) => (pos.push(ox + (wx * side * B.w) / 2, y, oz + (wz * side * B.w) / 2), uv.push(u, v), nor.push(fx, 0, fz));
      at(1, y0, u0, v0), at(-1, y0, u0 + 0.5, v0), at(-1, top, u0 + 0.5, v1);
      at(1, y0, u0, v0), at(-1, top, u0 + 0.5, v1), at(1, top, u0, v1);
    }
    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    bg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    bg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    const sign = new THREE.Mesh(bg, board);
    sign.name = 'island-place-board';
    scene.add(sign);
    things.push(mesh, sign);
  });
  // a town's gate (shared/island-gate.js) wears its name over its arch, on both faces, bigger than a board by the road
  for (const p of W.kits ? W.kits.list.filter(q => q.kind === 'gate-arch') : []) {
    const k = sites.findIndex(s => s.key === W.kits.sets[p.set].at);
    if (k < 0) continue;
    const u0 = (k % 2) / 2, v1 = 1 - Math.floor(k / 2) / rows, v0 = v1 - 1 / rows, pos = [], uv = [], nor = [], c = Math.cos(p.yaw), sn = Math.sin(p.yaw), y = baseOf(W, p) + GATE.y;
    for (const face of [1, -1]) {
      const fx = sn * face, fz = c * face, ox = p.x + fx * GATE.out, oz = p.z + fz * GATE.out, wx = c * face, wz = -sn * face; // (its width runs across the road, read from its face)
      const at = (side, yy, u, v) => (pos.push(ox + (wx * side * GATE.w) / 2, yy, oz + (wz * side * GATE.w) / 2), uv.push(u, v), nor.push(fx, 0, fz));
      at(-1, y, u0, v0), at(1, y, u0 + 0.5, v0), at(1, y + GATE.h, u0 + 0.5, v1);
      at(-1, y, u0, v0), at(1, y + GATE.h, u0 + 0.5, v1), at(-1, y + GATE.h, u0, v1);
    }
    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    bg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    bg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    const sign = new THREE.Mesh(bg, board);
    sign.name = 'island-gate-board';
    scene.add(sign);
    things.push(sign);
  }
  return { things };
}
