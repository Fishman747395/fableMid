// The island's places on the page (the Sim's: shared/island-places.js W.sites): each town, village and camp as it
// is built by its kind's template:
//   the houses   a box of plaster under a gable roof, a door on the side that looks at the lot's middle, windows; a
//                camp's huts: timber under a steep roof; each stands where its wall is (one box along the map's axes)
//   the yard     the lot's middle: trodden earth, a round a little over the level ground
//   the board    the place's name by the road, across the way, read from both sides, on its two posts
// Built once, with the game: one thing of the scene a place for its solid parts and one for its board (36 in all),
// three materials (no light of its own, no map but the boards' one picture of all the names), so what lies past the
// haze is not drawn (far-cull.js) and all of it has gone to the video card before she turns to it (first-sight.js).
// (Plain shapes: the houses' models and textures are a task of their own, Higgsfield's.)
import * as THREE from 'three';
import { ISLE } from '../shared/config/island.js';

// yard: the trodden round is this share of the lot's radius, lifted so many m over the ground; foot: m a wall goes
// into the ground (a house by a road's bank); eave: m a roof reaches past the walls; door: [width, height] m;
// pane: a window's [width, height, its sill's height] m; cell: px: a name's place in the boards' picture [w, h]
export const PLACES = { yard: 0.5, lift: 0.05, foot: 1.5, eave: 0.45, door: [1.1, 2.1], pane: [1.0, 1.1, 1.1], cell: [512, 128] };
const COL = {
  walls: [0xd9cdb4, 0xcfc3a6, 0xe2d8c4, 0xc8b79a, 0xd6c2a8], roofs: [0x8a3f2c, 0x6f3a2a, 0x5b6068, 0x7d4a33], timber: [0x7a5a3c, 0x6b4e34], thatch: [0x8f7b4a, 0x7c6a40],
  door: 0x4a3324, pane: 0x26384a, earth: 0x8a7a62, post: 0x5a5148, back: 0x3a4652,
};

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

// one house into a shape: its walls down into the ground, a gable roof along its longer side (a hut's: steep, to
// one ridge too), a door on the side that looks at (cx, cz), a window in each other side
function house(S, b, y, cx, cz) {
  const P = PLACES, pick = (list, k) => list[Math.floor(b.tint * 97 * k) % list.length];
  const x0 = b.x - b.w / 2, x1 = b.x + b.w / 2, z0 = b.z - b.d / 2, z1 = b.z + b.d / 2, top = y + b.h;
  const wall = b.hut ? pick(COL.timber, 1) : pick(COL.walls, 1), roof = b.hut ? pick(COL.thatch, 3) : pick(COL.roofs, 3);
  S.box(x0, x1, y - P.foot, top, z0, z1, wall);
  // the roof: its ridge along x if the house is longer that way
  const e = P.eave, ry = top + b.roof, alongX = b.w >= b.d;
  if (alongX) {
    const a = [x0 - e, top, z1 + e], c = [x1 + e, top, z1 + e], d = [x1 + e, top, z0 - e], f = [x0 - e, top, z0 - e], r0 = [x0 - e, ry, b.z], r1 = [x1 + e, ry, b.z];
    S.quad(a, c, r1, r0, roof);
    S.quad(d, f, r0, r1, roof);
    S.tri(f, a, r0, wall);
    S.tri(c, d, r1, wall);
  } else {
    const a = [x0 - e, top, z1 + e], c = [x1 + e, top, z1 + e], d = [x1 + e, top, z0 - e], f = [x0 - e, top, z0 - e], r0 = [b.x, ry, z0 - e], r1 = [b.x, ry, z1 + e];
    S.quad(c, d, r0, r1, roof);
    S.quad(f, a, r1, r0, roof);
    S.tri(a, c, r1, wall);
    S.tri(d, f, r0, wall);
  }
  // the door and the windows: flat on the walls, a hair before them. Each side: its middle, its way out, its way along
  const sides = [[b.x, z1, 0, 1, 1, 0], [b.x, z0, 0, -1, -1, 0], [x1, b.z, 1, 0, 0, -1], [x0, b.z, -1, 0, 0, 1]];
  let front = 0, best = -Infinity;
  sides.forEach((s, i) => {
    const dot = (cx - b.x) * s[2] + (cz - b.z) * s[3];
    if (dot > best) (best = dot), (front = i);
  });
  sides.forEach(([mx, mz, ox, oz, ax, az], i) => {
    const flat = (w, h, foot, colour, shift = 0) => {
      const px = mx + ox * 0.03 + ax * shift, pz = mz + oz * 0.03 + az * shift, hx = (ax * w) / 2, hz = (az * w) / 2;
      S.quad([px - hx, y + foot, pz - hz], [px + hx, y + foot, pz + hz], [px + hx, y + foot + h, pz + hz], [px - hx, y + foot + h, pz - hz], colour);
    };
    const len = i < 2 ? b.w : b.d;
    if (i === front) flat(P.door[0], Math.min(P.door[1], b.h - 0.2), 0, COL.door);
    if (b.hut) return;
    if (i === front) for (const side of [-1, 1]) flat(P.pane[0], P.pane[1], P.pane[2], COL.pane, side * len * 0.3);
    else flat(P.pane[0], P.pane[1], P.pane[2], COL.pane);
  });
}

/**
 * The island's places on the stage. @param scene @param W  the island (shared/island.js buildIsland)
 * @returns {{things: import('three').Mesh[]}}
 */
export function buildIslandPlaces(scene, W) {
  const sites = W.sites || [], B = ISLE.sites.sign, P = PLACES, things = [];
  if (!sites.length) return { things };
  const solid = new THREE.MeshLambertMaterial({ vertexColors: true });
  const earth = new THREE.MeshLambertMaterial({ color: COL.earth, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const board = new THREE.MeshLambertMaterial({ map: namesTexture(sites.map(s => s.name)) });
  const rows = Math.ceil(sites.length / 2);
  sites.forEach((s, k) => {
    const S = shape();
    for (const b of s.houses) house(S, b, s.y, s.x, s.z);
    // the board's two posts and its back
    const g = s.sign, gy = W.groundAt(g.x, g.z), top = gy + B.foot + B.h;
    for (const e of [-1, 1]) {
      const px = g.x + (g.nx * e * B.w) / 2, pz = g.z + (g.nz * e * B.w) / 2, h = B.post / 2;
      S.box(px - h, px + h, gy - 0.5, top + 0.15, pz - h, pz + h, COL.post);
    }
    const mesh = new THREE.Mesh(S.geometry(), solid);
    mesh.name = 'island-place';
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
    // the yard
    const yard = new THREE.Mesh(new THREE.CircleGeometry(s.r * P.yard, 28), earth);
    yard.name = 'island-place-yard';
    yard.rotation.x = -Math.PI / 2;
    yard.position.set(s.x, s.y + P.lift, s.z);
    yard.receiveShadow = true;
    scene.add(yard);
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
    things.push(mesh, yard, sign);
  });
  return { things };
}
