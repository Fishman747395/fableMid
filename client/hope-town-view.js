// Город Надежды drawn (the Sim's: shared/hope-town.js W.hopeTown says where every house, street and thing is; this
// decides nothing). A small town of today: plastered and brick houses of two to four storeys, shops along the ground
// floor of the main street, the town hall with its tower on the square, a fountain, benches, lamps, a bus stop.
//   the houses   one mesh: boxes and pitched roofs, worn by the fronts of the real cities (client/real-city-facade.js:
//                its windows, shops, doors, roofs of felt and tiles, its lights at night; with the graphics low its
//                painted fronts): what a front is, is told by its vertices (aWin, aWall), as there
//   the ground   the carriageways in asphalt, the pavements and the square paved (client/real-city-ground.js), kerbs,
//                the painted lines and crossings: a mesh a material, laid on the land a few centimetres over it
//   the things   lamps, benches, the trees' beds, the bus stop, the fountain, the playground, the smith's anvil: one
//                mesh of plain shapes; the lamps' heads, the glass, the water, the signs each one more; at night the
//                lamps glow (a picture added over the scene, never a light each: CLAUDE.md)
// Some fifteen draws for all of it. Made after the game has begun, from client/hope-village.js (its code is not in
// the start's), put into the scene once its shaders are built (stream-loader.js built).
import * as THREE from 'three';
import { facadeMaterial, facadeUniforms, FRONT_KINDS, ALONG_SEED } from './real-city-facade.js';
import { wallRuns } from './real-city-walls.js';
import { groundMaterial } from './real-city-ground.js';
import { HOPE_TOWN as T } from '../shared/config/hope-town.js';
import { boxOf, toMap, yawOf } from '../shared/hope-town.js';
import { t as tr } from './i18n.js';

// The picture's numbers (not the game's). walls: the houses' colours (sRGB) by their tint; roofs: a flat roof's and a
// pitched one's; lift: m over the land of the asphalt, the pavements, the square, the lines; kerb: m wide and high;
// piece: m, the longest side of a patch of ground laid on the land (it follows the land under it); lamp: m, its height,
// its arm, the colour of its light; glow: m across a lamp's halo and its pool of light on the ground at night
export const LOOK = {
  walls: [0x8a8f9c, 0x6f7584, 0x9a8f8a, 0x5d6676, 0x7c8798, 0xa09a92, 0x6a6470, 0x86807a, 0x5a5e6a, 0x7a7088], // (the neon city's: concrete and soot, cold)
  roofs: { flat: 0x8d8a86, pitched: 0xa8573f, tower: 0x5b6f6a },
  lift: { road: 0.05, walk: 0.13, square: 0.14, line: 0.075, park: 0.09 }, kerb: [0.22, 0.16], piece: 6,
  lamp: { h: 5.4, arm: 1.1, light: 0xffd9a0 }, glow: { halo: 2.6, pool: 9 },
  line: { w: 0.15, dash: 3, gap: 4, zebra: 0.55 },
};
const SINK = 0.6; // m: a house's walls go this far under its lowest corner (no gap under it where the land falls away)
// the neon streets' small things (sRGB): a bin's, a vending machine's case and its lit name by its sort (`c`), its lit
// shelves and the cans on them, a dumpster's and its lid's
const STREET = {
  bin: 0x2c3a36,
  cases: [0xb3262c, 0xd6d6d0, 0x1f4c9c, 0x1b1d22], names: [0xff5a5a, 0x7fe6ff, 0x9fd0ff, 0xff7ae0], shelf: 0xe4f2ff,
  cans: [0xd8332f, 0xf2a32e, 0x3fae5a, 0x2f6fd0, 0xf4f4f0, 0x8a3fc0],
  dumpster: 0x2f5a48, lid: 0x24342e,
};

// ---------------------------------------------------------------- shapes
// A heap of flat-shaded triangles, each point with its colour (and, for the houses, what their front is)
class Heap {
  constructor() {
    this.pos = [];
    this.nor = [];
    this.col = [];
    this.win = [];
  }
  tri(a, b, c, colour, win) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    (nx /= l), (ny /= l), (nz /= l);
    for (const p of [a, b, c]) this.pos.push(p[0], p[1], p[2]), this.nor.push(nx, ny, nz), this.col.push(colour.r, colour.g, colour.b), win && this.win.push(...win);
  }
  // (a, b, c, d round it anticlockwise seen from outside)
  quad(a, b, c, d, colour, win) {
    this.tri(a, b, c, colour, win);
    this.tri(a, c, d, colour, win);
  }
  // a box from (x0, y0, z0) to (x1, y1, z1); its foot left out unless `foot`
  box(x0, y0, z0, x1, y1, z1, colour, foot = false, top = colour, win) {
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], colour, win);
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], colour, win);
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], colour, win);
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], colour, win);
    this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], top, win);
    if (foot) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], colour, win);
  }
  // a box of half sizes (hx, hz) round (x, z), turned by yaw, from y0 to y1
  turned(x, z, yaw, hx, hz, y0, y1, colour, ox = 0, oz = 0) {
    const c = Math.cos(yaw), s = Math.sin(yaw), at = (a, b, y) => [x + (a + ox) * c + (b + oz) * s, y, z - (a + ox) * s + (b + oz) * c];
    const p = [at(-hx, -hz, y0), at(hx, -hz, y0), at(hx, hz, y0), at(-hx, hz, y0), at(-hx, -hz, y1), at(hx, -hz, y1), at(hx, hz, y1), at(-hx, hz, y1)];
    this.quad(p[3], p[2], p[6], p[7], colour);
    this.quad(p[1], p[0], p[4], p[5], colour);
    this.quad(p[2], p[1], p[5], p[6], colour);
    this.quad(p[0], p[3], p[7], p[4], colour);
    this.quad(p[7], p[6], p[5], p[4], colour);
    this.quad(p[0], p[1], p[2], p[3], colour);
  }
  // a round post from y0 to y1, r its radius, n its sides
  post(x, z, r, y0, y1, colour, n = 8, r1 = r) {
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
      const p = (a, rr, y) => [x + Math.sin(a) * rr, y, z + Math.cos(a) * rr];
      this.quad(p(a0, r, y0), p(a1, r, y0), p(a1, r1, y1), p(a0, r1, y1), colour);
      this.tri([x, y1, z], p(a0, r1, y1), p(a1, r1, y1), colour);
    }
  }
  geometry(extra) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    if (extra) extra(g);
    g.computeBoundingSphere();
    return g;
  }
}
const C = hex => new THREE.Color(hex);

// ---------------------------------------------------------------- the houses
// What a house's front is (client/real-city-facade.js): its window style (1 flats, 3 narrow windows, 4 shops below and
// flats over them, 5 small windows, 6 a hall's strip of glass) and its picture's kind
function codeOf(h) {
  const style = h.row === 'hall' || h.row === 'tower' ? 3 : h.work ? 6 : h.front === 'house' ? 5 : h.row === 'main' || h.row === 'park' || h.row === 'back' || h.row === 'cross' || h.row === 'out' ? 4 : 1; // (4: shops on the ground storey, their signs)
  return style + 16 * (FRONT_KINDS.indexOf(h.front) + 1);
}
function houses(t, neon) {
  const heap = new Heap(), wall = new THREE.Color(), roof = new THREE.Color(), runs = [];
  for (const h of t.houses) {
    const x0 = h.x0 - t.x, x1 = h.x1 - t.x, z0 = h.z0 - t.z, z1 = h.z1 - t.z, y0 = h.y - SINK, top = h.y + h.h;
    wall.setHex(h.row === 'hall' || h.row === 'tower' ? 0xe8e0cf : LOOK.walls[h.tint % LOOK.walls.length]);
    roof.setHex(h.row === 'tower' ? LOOK.roofs.tower : LOOK.roofs[h.roof === 'pitched' ? 'pitched' : 'flat']);
    const win = [codeOf(h), T.house.storey, h.seed % 97, h.y], from = heap.pos.length;
    heap.box(x0, y0, z0, x1, top, z1, wall, false, roof, win);
    runs.push([from, heap.pos.length, h.seed]);
    if (h.roof !== 'pitched') continue;
    // a pitched roof over it: a ridge along its longer side (a tower's: a spire), its gables in the wall's colour
    const none = [0, T.house.storey, h.seed % 97, h.y], ridge = top + (h.row === 'tower' ? 5 : T.house.pitch), mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, r0 = heap.pos.length;
    if (h.row === 'tower') {
      const tip = [mx, ridge, mz], c = [[x0, top, z1], [x1, top, z1], [x1, top, z0], [x0, top, z0]];
      for (let i = 0; i < 4; i++) heap.tri(c[i], c[(i + 1) % 4], tip, roof, none);
    } else if (x1 - x0 >= z1 - z0) {
      heap.quad([x0, top, z1], [x1, top, z1], [x1, ridge, mz], [x0, ridge, mz], roof, none);
      heap.quad([x1, top, z0], [x0, top, z0], [x0, ridge, mz], [x1, ridge, mz], roof, none);
      heap.tri([x1, top, z1], [x1, top, z0], [x1, ridge, mz], wall, none);
      heap.tri([x0, top, z0], [x0, top, z1], [x0, ridge, mz], wall, none);
    } else {
      heap.quad([x1, top, z1], [x1, top, z0], [mx, ridge, z0], [mx, ridge, z1], roof, none);
      heap.quad([x0, top, z0], [x0, top, z1], [mx, ridge, z1], [mx, ridge, z0], roof, none);
      heap.tri([x0, top, z1], [x1, top, z1], [mx, ridge, z1], wall, none);
      heap.tri([x1, top, z0], [x0, top, z0], [mx, ridge, z0], wall, none);
    }
    runs.push([r0, heap.pos.length, -1]);
  }
  const g = heap.geometry(geo => {
    geo.setAttribute('aWin', new THREE.Float32BufferAttribute(heap.win, 4));
    // (which wall of its house a point is on, as the front's shader counts its doors along it: real-city-walls.js)
    const all = new Float32Array((heap.pos.length / 3) * 2).fill(-1);
    for (const [a, b, seed] of runs) {
      if (seed < 0) continue;
      const part = wallRuns(heap.pos.slice(a, b), heap.nor.slice(a, b), t.x, t.z, (seed % 97) * ALONG_SEED);
      all.set(part, (a / 3) * 2);
    }
    geo.setAttribute('aWall', new THREE.BufferAttribute(all, 2));
  });
  const m = new THREE.Mesh(g, facadeMaterial(neon));
  m.castShadow = m.receiveShadow = true;
  return m;
}

// ---------------------------------------------------------------- the ground
// a rect of the map laid on the land `up` m over it, in pieces no longer than LOOK.piece
function lay(heap, W, t, box, up, colour) {
  const { x0, z0, x1, z1 } = box, nx = Math.max(1, Math.ceil((x1 - x0) / LOOK.piece)), nz = Math.max(1, Math.ceil((z1 - z0) / LOOK.piece));
  const p = (i, k) => {
    const x = x0 + ((x1 - x0) * i) / nx, z = z0 + ((z1 - z0) * k) / nz;
    return [x - t.x, W.groundAt(x, z) + up, z - t.z];
  };
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) heap.quad(p(i, k + 1), p(i + 1, k + 1), p(i + 1, k), p(i, k), colour);
}
function ground(W, t) {
  const L = LOOK.lift, road = new Heap(), walk = new Heap(), square = new Heap(), lines = new Heap(), kerbs = new Heap();
  const grey = C(0x8f8d88), pave = C(0xc9c3b6), sett = C(0xb9b0a0), white = C(0xf2f0e8), stone = C(0xb6b2aa);
  const rect = (r, pad = 0) => boxOf(t, r[0] - pad, r[1] - pad, r[2] + pad, r[3] + pad);
  for (const s of t.streets) lay(road, W, t, rect(s), L.road, grey);
  for (const w of t.walks) lay(walk, W, t, rect(w.r), L.walk, pave);
  for (const p of t.paved) lay(p[4] === 'park' ? walk : square, W, t, rect(p[4] === 'park' ? parkPath(p) : p), p[4] === 'park' ? L.park : L.square, p[4] === 'park' ? pave : sett);
  // the way in: a strip of asphalt from the main street's end to the road, as wide as the street
  if (t.access) {
    const A = t.access, dx = A.x1 - A.x0, dz = A.z1 - A.z0, l = Math.hypot(dx, dz) || 1, nx = (-dz / l) * (A.w / 2), nz = (dx / l) * (A.w / 2), n = Math.ceil(l / LOOK.piece);
    for (let i = 0; i < n; i++) {
      const p = (f, e) => {
        const x = A.x0 + dx * f + nx * e, z = A.z0 + dz * f + nz * e;
        return [x - t.x, W.groundAt(x, z) + L.road, z - t.z];
      };
      road.quad(p(i / n, -1), p(i / n, 1), p((i + 1) / n, 1), p((i + 1) / n, -1), grey);
    }
  }
  // the kerbs: along each pavement's edge by the carriageway
  const [kw, kh] = LOOK.kerb;
  for (const w of t.walks) {
    const [a0, b0, a1, b1] = w.r, k0 = w.kerb - (w.dir > 0 ? 0 : kw), k1 = w.kerb + (w.dir > 0 ? kw : 0);
    const b = boxOf(t, w.along ? a0 : k0, w.along ? k0 : b0, w.along ? a1 : k1, w.along ? k1 : b1), y = W.groundAt((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2);
    kerbs.box(b.x0 - t.x, y - 0.1, b.z0 - t.z, b.x1 - t.x, y + kh, b.z1 - t.z, stone);
  }
  // the painted lines: the main street's middle dashed, its parking lanes' edges; a crossing where a cross street
  // meets it, and before the square
  const M = T.main, Ln = LOOK.line, main = t.streets.find(s => s[4] === 'main'), mark = (a0, b0, a1, b1, c) => lay(lines, W, t, boxOf(t, a0, b0, a1, b1), L.line, c);
  if (main)
    for (let a = main[0] + 2; a < main[2] - Ln.dash; a += Ln.dash + Ln.gap) {
      if (T.cross.at.some(o => Math.abs(Math.abs(a) - o) < T.cross.road + 3)) continue;
      mark(a, -Ln.w / 2, a + Ln.dash, Ln.w / 2, white);
      for (const e of [-1, 1]) mark(a, e * (M.road - T.park) - Ln.w / 3, a + Ln.dash * 0.6, e * (M.road - T.park) + Ln.w / 3, white);
    }
  for (const za of [-T.cross.at[0] - T.cross.road - 3.5, T.cross.at[0] + T.cross.road + 0.5, -2]) for (let b = -M.road + 0.3; b < M.road - 0.3; b += Ln.zebra * 2) mark(za, b, za + 3, b + Ln.zebra, white);
  const out = [];
  for (const [heap, mat] of [[road, groundMaterial(6)], [walk, groundMaterial(4)], [square, groundMaterial(3, 'ground-setts')], [lines, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -14, polygonOffsetUnits: -28 })], [kerbs, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 })]]) {
    if (!heap.pos.length) continue;
    const m = new THREE.Mesh(heap.geometry(), mat);
    m.receiveShadow = true;
    out.push(m);
  }
  return out;
}
// the park's paths: a cross of them through it
function parkPath(p) {
  return [p[0] + 2, (p[1] + p[3]) / 2 - 1.2, p[2] - 2, (p[1] + p[3]) / 2 + 1.2];
}

// ---------------------------------------------------------------- the things
function things(t) {
  const heap = new Heap(), lights = new Heap(), glass = new Heap(), water = new Heap(), lit = new Heap(), halos = [], pools = [], B = T.bin;
  const iron = C(0x2d3033), wood = C(0x8a6040), soil = C(0x4a3a2c), concrete = C(0xb8b3aa), blue = C(0x2f6fb0), red = C(0xc0392b), yellow = C(0xe2b13c), lampC = C(LOOK.lamp.light), stone = C(0xd8d2c4), dark = C(0x5a5650);
  for (const p of t.props) {
    const x = p.x - t.x, z = p.z - t.z, y = p.y, c = Math.cos(p.yaw), s = Math.sin(p.yaw);
    if (p.kind === 'lamp') {
      const L = LOOK.lamp, ax = x + s * L.arm, az = z + c * L.arm;
      heap.post(x, z, 0.075, y, y + L.h, iron, 6, 0.055);
      heap.turned(x, z, p.yaw, 0.04, L.arm / 2, y + L.h - 0.1, y + L.h - 0.02, iron, 0, L.arm / 2);
      lights.turned(ax, az, p.yaw, 0.16, 0.28, y + L.h - 0.22, y + L.h - 0.08, lampC);
      halos.push(ax, y + L.h - 0.3, az);
      pools.push([ax, az, y]);
    } else if (p.kind === 'bed') {
      const r = (T.bed / 2) * (p.s || 1);
      heap.box(x - r, y - 0.1, z - r, x + r, y + 0.22, z + r, concrete, false, soil);
    } else if (p.kind === 'bench') {
      heap.turned(x, z, p.yaw, 0.9, 0.22, y + 0.42, y + 0.48, wood);
      heap.turned(x, z, p.yaw, 0.9, 0.03, y + 0.55, y + 0.9, wood, 0, -0.24);
      for (const e of [-0.75, 0.75]) heap.turned(x, z, p.yaw, 0.04, 0.24, y, y + 0.44, iron, e, 0);
    } else if (p.kind === 'bus-stop') {
      heap.turned(x, z, p.yaw, 2.1, 0.85, y + 2.45, y + 2.6, iron);
      for (const [a, b] of [[-2, -0.75], [2, -0.75], [-2, 0.75], [2, 0.75]]) heap.turned(x, z, p.yaw, 0.05, 0.05, y, y + 2.45, iron, a, b);
      glass.turned(x, z, p.yaw, 2, 0.02, y + 0.15, y + 2.4, C(0xa9c9d8), 0, -0.75);
      for (const e of [-2, 2]) glass.turned(x, z, p.yaw, 0.02, 0.7, y + 0.15, y + 2.4, C(0xa9c9d8), e, 0);
      heap.turned(x, z, p.yaw, 1.4, 0.2, y + 0.45, y + 0.52, wood, 0, -0.45);
      heap.turned(x, z, p.yaw, 0.04, 0.04, y, y + 3.1, iron, 2.6, 0.7);
      heap.turned(x, z, p.yaw, 0.04, 0.32, y + 2.55, y + 3.1, blue, 2.6, 0.7);
    } else if (p.kind === 'fountain') {
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        heap.turned(x + Math.sin(a) * 2.95, z + Math.cos(a) * 2.95, a, 0.62, 0.25, y, y + 0.6, stone);
      }
      water.post(x, z, 2.75, y + 0.05, y + 0.45, C(0x3f7fa6), 16);
      heap.post(x, z, 0.35, y, y + 1.7, stone, 10, 0.25);
      heap.post(x, z, 0.3, y + 1.7, y + 1.95, stone, 12, 1.1);
      water.post(x, z, 0.12, y + 1.9, y + 2.6, C(0x8fc3e0), 8, 0.02);
    } else if (p.kind === 'playground') {
      // a slide and its ladder on a frame, a swing beside it, in the colours of a playground
      heap.turned(x, z, p.yaw, 1.0, 1.0, y + 1.6, y + 1.75, yellow);
      for (const [a, b] of [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]]) heap.turned(x, z, p.yaw, 0.06, 0.06, y, y + 2.4, red, a, b);
      heap.turned(x, z, p.yaw, 0.95, 0.95, y + 2.3, y + 2.42, blue);
      for (let k = 0; k < 6; k++) heap.turned(x, z, p.yaw, 0.35, 0.05, y + 0.95 + k * 0.12, y + 1.0 + k * 0.12, yellow, 0, 1.05 + k * 0.28);
      heap.turned(x, z, p.yaw, 0.35, 1.6, y + 0.3, y + 0.38, red, 0, -2.4);
      for (const e of [-1.6, 1.6]) heap.turned(x, z, p.yaw, 0.05, 0.05, y, y + 2.2, iron, 3.2 + e, 0);
      heap.turned(x, z, p.yaw, 1.7, 0.05, y + 2.15, y + 2.22, iron, 3.2, 0);
      heap.turned(x, z, p.yaw, 0.25, 0.12, y + 0.5, y + 0.56, red, 3.2, 0);
    } else if (p.kind === 'anvil') {
      heap.post(x, z, 0.3, y, y + 0.55, wood, 8);
      heap.turned(x, z, p.yaw, 0.32, 0.13, y + 0.55, y + 0.82, dark);
      heap.turned(x, z, p.yaw, 0.12, 0.08, y + 0.7, y + 0.8, dark, 0.38, 0);
    } else if (p.kind === 'bin') {
      heap.post(x, z, B.r - 0.03, y, y + B.h - 0.08, C(STREET.bin), 10, B.r);
      heap.post(x, z, B.r + 0.02, y + B.h - 0.08, y + B.h, iron, 10);
    } else if (p.kind === 'vending') {
      // its case, its lit name over the shelves, its cans on three lit shelves, the slot below (a vending machine is lit
      // day and night: its light is its own colour, not the sun's)
      const V = T.vending, hw = V.w / 2 - 0.01, hd = V.d / 2, f = hd + 0.01, body = C(STREET.cases[p.c || 0]);
      heap.turned(x, z, p.yaw, hw, hd, y, y + V.h, body);
      lit.turned(x, z, p.yaw, hw - 0.06, 0.01, y + V.h - 0.3, y + V.h - 0.08, C(STREET.names[p.c || 0]), 0, f);
      lit.turned(x, z, p.yaw, hw - 0.06, 0.01, y + 0.75, y + V.h - 0.36, C(STREET.shelf), 0, f);
      for (let r = 0; r < 3; r++)
        for (let k = 0; k < 5; k++) lit.turned(x, z, p.yaw, 0.05, 0.02, y + 0.82 + r * 0.26, y + 0.98 + r * 0.26, C(STREET.cans[(k + r + (p.c || 0)) % STREET.cans.length]), -0.32 + k * 0.16, f + 0.01);
      heap.turned(x, z, p.yaw, hw - 0.12, 0.02, y + 0.2, y + 0.42, dark, 0, f);
    } else if (p.kind === 'dumpster') {
      const D = T.dumpster, hw = D.w / 2, hd = D.d / 2, skin = C(STREET.dumpster);
      heap.turned(x, z, p.yaw, hw, hd, y + 0.12, y + D.h - 0.1, skin);
      heap.turned(x, z, p.yaw, hw + 0.03, hd + 0.04, y + D.h - 0.1, y + D.h, C(STREET.lid));
      for (const [a, b] of [[-hw + 0.15, -hd + 0.15], [hw - 0.15, -hd + 0.15], [-hw + 0.15, hd - 0.15], [hw - 0.15, hd - 0.15]]) heap.turned(x, z, p.yaw, 0.06, 0.06, y, y + 0.12, dark, a, b);
    }
  }
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.15 });
  const shapes = new THREE.Mesh(heap.geometry(), mat);
  shapes.castShadow = shapes.receiveShadow = true;
  const lamps = new THREE.Mesh(lights.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, emissive: LOOK.lamp.light, emissiveIntensity: 0, roughness: 0.4 }));
  const panes = new THREE.Mesh(glass.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.38, depthWrite: false }));
  const pond = new THREE.Mesh(water.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.05, metalness: 0.3 }));
  const list = [shapes, lamps, panes, pond, ...glowOf(halos, pools)];
  if (lit.pos.length) list.push(new THREE.Mesh(lit.geometry(), new THREE.MeshBasicMaterial({ vertexColors: true })));
  return { list, lamps, pools };
}

// at night: a halo round each lamp's head and its pool of light on the ground, both added over the scene (one
// draw each, whatever the number of lamps); seen through by day (opacity 0)
function glowOf(halos, pools) {
  const pic = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,236,200,1)');
    g.addColorStop(0.35, 'rgba(255,214,150,0.45)');
    g.addColorStop(1, 'rgba(255,200,120,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  })();
  const pts = new THREE.BufferGeometry();
  pts.setAttribute('position', new THREE.Float32BufferAttribute(halos, 3));
  const halo = new THREE.Points(pts, new THREE.PointsMaterial({ map: pic, size: LOOK.glow.halo, sizeAttenuation: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, color: LOOK.lamp.light }));
  const heap = new Heap(), uv = [], r = LOOK.glow.pool / 2, white = C(0xffffff);
  for (const [x, z, y] of pools) {
    heap.quad([x - r, y + 0.2, z + r], [x + r, y + 0.2, z + r], [x + r, y + 0.2, z - r], [x - r, y + 0.2, z - r], white);
    uv.push(0, 1, 1, 1, 1, 0, 0, 1, 1, 0, 0, 0);
  }
  const pool = new THREE.Mesh(heap.geometry(g => g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))), new THREE.MeshBasicMaterial({ map: pic, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -20, polygonOffsetUnits: -40 }));
  return [halo, pool];
}

// at night, with the neon (a look's lights.neon): a lamp's light on the wet asphalt, a streak where its head is
// mirrored in the street, drawn out towards the eye and away, as a lamp's light runs on a wet street (one draw: each streak a quad turned to the camera by the
// vertex shader; added over the scene, out by day). One lamp in S.every has it, taken along the lamps' list, which
// goes kerb by kerb: so they stand spread over the whole town
function streaksOf(pools, S) {
  const pos = [], at = [], corner = [];
  for (const [x, z, y] of pools.filter((_, i) => i % S.every === 0))
    for (const [u, v] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) pos.push(x, y, z), at.push(x, y, z), corner.push(u, v);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aAt', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('aCorner', new THREE.Float32BufferAttribute(corner, 2));
  const m = new THREE.ShaderMaterial({
    uniforms: { uSee: { value: 0 }, uColor: { value: new THREE.Color(LOOK.lamp.light) } },
    vertexShader: `
attribute vec3 aAt;
attribute vec2 aCorner;
varying vec2 vC;
void main() {
  vec3 foot = (modelMatrix * vec4(aAt, 1.0)).xyz;
  vec2 to = cameraPosition.xz - foot.xz;
  float d = max(length(to), 0.001);
  vec2 dir = to / d, side = vec2(-dir.y, dir.x);
  // (the lamp's head mirrored in the street is where the ray from the eye meets the ground: of the way from its foot
  // to the eye, its height's share of the two heights; a wet street smears it along the look, both ways)
  float hc = max(cameraPosition.y - foot.y, 0.5), mid = d * ${LOOK.lamp.h.toFixed(2)} / (${LOOK.lamp.h.toFixed(2)} + hc);
  float len = min(${S.len.toFixed(1)}, d * 0.9) * d / (d + 2.0 * hc); // (from above a wet street's mirror is short)
  float s = clamp(mid + (aCorner.y - 0.5) * len, -${S.back.toFixed(2)}, d - 1.0);
  vec2 p = foot.xz + dir * s + side * aCorner.x * ${(S.wide / 2).toFixed(2)};
  vC = aCorner;
  gl_Position = projectionMatrix * viewMatrix * vec4(p.x, foot.y + ${S.lift.toFixed(2)}, p.y, 1.0);
}`,
    fragmentShader: `
uniform float uSee;
uniform vec3 uColor;
varying vec2 vC;
void main() {
  float across = exp(-vC.x * vC.x * 5.0), along = exp(-(vC.y - 0.5) * (vC.y - 0.5) * 14.0);
  gl_FragColor = vec4(uColor * across * along * uSee, 1.0);
}`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -20, polygonOffsetUnits: -40,
  });
  const o = new THREE.Mesh(g, m);
  o.frustumCulled = false; // (its points are turned in the shader: its box is not where it is drawn)
  return o;
}

// at night, with the neon: the town's glow over it, seen from the roads and fields round it — the haze over a city of
// neon lit from below, its colours (a dome of light: one quad turned to the camera; out near the town, where the
// signs themselves are seen, and by day)
function skyGlowOf(t, G) {
  const g = new THREE.PlaneGeometry(1, 1), foot = t.houses.reduce((a, h) => a + h.y, 0) / Math.max(1, t.houses.length); // (the town's ground: its houses' feet)
  const m = new THREE.ShaderMaterial({
    uniforms: { uSee: { value: 0 }, uA: { value: new THREE.Color(G.colors[0]) }, uB: { value: new THREE.Color(G.colors[1]) } },
    vertexShader: `
varying vec2 vUv;
varying float vK;
void main() {
  vec3 mid = (modelMatrix * vec4(0.0, ${(foot + G.up).toFixed(1)}, 0.0, 1.0)).xyz;
  vec3 to = cameraPosition - mid;
  vec2 dir = normalize(to.xz + vec2(1e-4)), side = vec2(dir.y, -dir.x);
  vec3 p = mid + vec3(side.x, 0.0, side.y) * position.x * ${G.wide.toFixed(1)} + vec3(0.0, (position.y + 0.5) * ${G.tall.toFixed(1)}, 0.0);
  vUv = uv;
  vK = smoothstep(${G.near[0].toFixed(1)}, ${G.near[1].toFixed(1)}, length(to.xz));
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`,
    fragmentShader: `
uniform float uSee;
uniform vec3 uA, uB;
varying vec2 vUv;
varying float vK;
void main() {
  vec2 q = (vUv - vec2(0.5, 0.18)) / vec2(0.5, 0.82);
  float k = exp(-dot(q, q) * 3.2);
  vec3 c = mix(uA, uB, smoothstep(-0.6, 0.6, q.x + 0.3 * q.y));
  gl_FragColor = vec4(c * k * uSee * vK, 1.0);
}`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  });
  const o = new THREE.Mesh(g, m);
  o.frustumCulled = false; // (turned in the shader)
  o.renderOrder = -1; // (before the town's own glows: under them)
  return o;
}

// ---------------------------------------------------------------- the signs
// the words over the doors: the town hall's, the workshop's, the bus stop's (one picture, a cell each: Russian, or
// English for an English player: i18n)
const SIGNS = [['РАТУША', '#f3ead2', '#2d3a4a'], ['МАСТЕРСКАЯ', '#f6d36b', '#262626'], ['АВТОБУС', '#ffffff', '#2f6fb0']];
function signs(t) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96 * SIGNS.length;
  const x = c.getContext('2d');
  SIGNS.forEach(([word, ink, back], i) => {
    x.fillStyle = back;
    x.fillRect(0, i * 96, 512, 96);
    x.fillStyle = ink;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    let size = 64;
    x.font = `700 ${size}px Georgia, serif`;
    while (size > 24 && x.measureText(tr(word)).width > 470) x.font = `700 ${(size -= 4)}px Georgia, serif`;
    x.fillText(tr(word), 256, i * 96 + 50);
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const heap = new Heap(), uv = [], white = C(0xffffff);
  // a sign w by h m, its middle at (x, y, z) of the mesh, its face looking along yaw, its cell i
  const sign = (x, y, z, yaw, w, h, i) => {
    const rx = Math.cos(yaw) * (w / 2), rz = -Math.sin(yaw) * (w / 2), X = x + Math.sin(yaw) * 0.08, Z = z + Math.cos(yaw) * 0.08, v0 = 1 - (i + 1) / SIGNS.length, v1 = 1 - i / SIGNS.length;
    heap.quad([X - rx, y - h / 2, Z - rz], [X + rx, y - h / 2, Z + rz], [X + rx, y + h / 2, Z + rz], [X - rx, y + h / 2, Z - rz], white);
    uv.push(0, v0, 1, v0, 1, v1, 0, v0, 1, v1, 0, v1);
  };
  const local = (a, b) => {
    const [x, z] = toMap(t, a, b);
    return [x - t.x, z - t.z];
  };
  const hall = t.houses.find(h => h.row === 'hall'), shop = t.houses.find(h => h.work), stop = t.props.find(p => p.kind === 'bus-stop');
  if (hall) {
    const [x, z] = local(0, hall.b0);
    sign(x, hall.y + T.house.storey * 1.25, z, yawOf(t, 0, -1), 5.2, 0.95, 0);
  }
  if (shop) {
    const [x, z] = local((shop.a0 + shop.a1) / 2, shop.b0);
    sign(x, shop.y + T.house.storey * 0.95, z, yawOf(t, 0, -1), 4.6, 0.8, 1);
  }
  if (stop) {
    // (on its pole, read from both ways along the street)
    const c = Math.cos(stop.yaw), s = Math.sin(stop.yaw), x = stop.x - t.x + 2.6 * c + 0.7 * s, z = stop.z - t.z - 2.6 * s + 0.7 * c;
    for (const e of [0, Math.PI]) sign(x, stop.y + 2.83, z, yawOf(t, 1, 0) + e, 0.62, 0.5, 2);
  }
  if (!heap.pos.length) return [];
  return [new THREE.Mesh(heap.geometry(g => g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }))];
}

/**
 * The town's meshes, at the town's middle (its numbers kept small for the video card), and what changes with the
 * hour. @param W  the map (W.hopeTown) @param {any} [neon]  the look's neon (client/look.js LIGHTS.neon), or nothing @returns {{meshes:any[], update:(night:number, sky:any) => void}}
 */
export function hopeTownView(W, neon = null) {
  const t = W.hopeTown, th = things(t), wet = neon ? streaksOf(th.pools, neon.wet) : null, dome = neon ? skyGlowOf(t, neon.dome) : null;
  const meshes = [houses(t, neon), ...ground(W, t), ...th.list, ...signs(t), ...(wet ? [wet, dome] : [])];
  for (const m of meshes) m.position.set(t.x, 0, t.z);
  const [halo, pool] = th.list.slice(-2);
  let was = -1;
  return {
    meshes,
    update(night, sky) {
      if (sky && sky.isColor) facadeUniforms.uSky.value.copy(sky); // (the glass mirrors today's sky)
      facadeUniforms.uNight.value = night;
      if (Math.abs(night - was) < 0.01) return;
      was = night;
      th.lamps.material.emissiveIntensity = 2.2 * night;
      halo.material.opacity = 0.9 * night;
      pool.material.opacity = 0.55 * night;
      if (wet) wet.material.uniforms.uSee.value = neon.wet.see * night;
      if (dome) dome.material.uniforms.uSee.value = neon.dome.see * night;
    },
  };
}
