// The starting world of Grapelz on the page (the Sim's: shared/grapelz-map.js W.grapelz; numbers: config/grapelz.js),
// fetched only for its map (game.js). The land, the sea, the road and the cars are the island's own drawers'; here is
// what stands on them, every shape made by code (no model: the pictures' task comes later), in a few merged meshes:
//   solid   the port's houses, the waystone's rock and steps, the ferry's wreck, the frames and the broken overpass,
//           barriers, guardrail, lamp posts, sign posts, the diner, rocks: one mesh, lit by the night's own light
//   signs   every board with words (English, as all text in the world): one picture of them all, one mesh; a sign
//           keeps its own colours over its dark board (light added to a bright sky is not seen)
//   lit     what shines by itself: lamp heads, the waystone's runes, the diner's tubes: one mesh
//   glows   pictures of light, never a lamp of three.js each: a halo round each lamp's head, a pool under it on the road
//   city    Город Надежды seen from afar: its wall, the gatehouse with the lit arch, its towers with lit windows, its
//           halos; drawn with no haze (`fog: false`, as МИД's spire is: island-spire.js), so that its warm light
//           stands over the bay from the port and from the whole road: the haze of the map would hide it at 900 m
// It decides nothing: every place is the Sim's map. Made once, with the game.
import * as THREE from 'three';
import { glowTex } from './fx.js';

// The picture's numbers (not the game's): colours (sRGB), m.
export const LOOK = {
  moon: 0x141c2c, // the night's own light on what stands in the dark: a faint blue of its own, so that a wall is a shape and not a hole
  rock: 0x565b66, rockDark: 0x40444e, step: 0x666a72, rune: 0x35f2e0, concrete: 0x7c7f83, concreteDark: 0x55585c, rust: 0x6e3f28, steel: 0x4c5158,
  hazard: [0xd9a520, 0x1c1d20], asphalt: 0x2a2c30,
  hall: 0x5a5f66, hallRoof: 0x3a3d42, shutter: 0x7a7d80, shed: 0x4b4f55,
  hull: [0x2f3f55, 0x5a3324, 0x8b8f92], // the ferry: its side, its rusty bottom, its house
  diner: { wall: 0xd8d2c4, band: 0xb3261e, roof: 0x3b3d42, glass: 0x1a2330, tube: 0xff3b2e },
  lamp: { post: 0x3a3d42, head: 0xffc27a, halo: 0xffb060, size: 5.5, pool: 8, poolK: 0.55, dead: 0.14 },
  stone: { halo: 7, pool: 9, poolK: 0.5 },
  city: {
    wall: 0x2c3550, wallTop: 0x3b4568, banner: 0xb3202a, arch: 0xffb648, archCore: 0xffe2a0, door: 0x8a4c14, slit: 0xffc070,
    towers: [0xffffff, 0xf2e6d8, 0xe6eeff, 0xfff0dc, 0xdfe8f5, 0xffe9cf, 0xeaeaf5, 0xfff4e6], neon: [0xff4fd0, 0x2ff0e6], beacon: 0xff3a2a,
    win: { across: 8, wide: 3, rows: 8, lit: 0.36, colours: [[0xffc878, 0.6], [0xffe6b8, 0.22], [0x7ff0ff, 0.1], [0xff7ae0, 0.08]], wall: '#1b2338', glass: '#0b0f1c' },
    lamp: 0xffc070, top: 0x9a7448,
    halo: { small: 30, mid: 95, midK: 0.7, big: 560, bigK: 0.22, n: 7 },
  },
};
// the boards' words (English, as every text in the world) and their look: [paper, ink, lines]; `km` is put in by the map
const BOARDS = {
  harbor: ['#27303c', '#e8e4d8', ['QUIET', 'HARBOR']], quarantine: ['#d8b020', '#141414', ['QUARANTINE', 'ZONE']], noentry: ['#b02a22', '#f2f0ea', ['NO', 'ENTRY']],
  danger: ['#a8261e', '#f4f0e6', ['DANGER']], ferry: ['#2f3f55', '#d8dde2', ['SEA FERRY']], tract: ['#3a3d42', '#d8d4c4', ['THE TRACT', 'HOPE CITY {km} KM  >']],
  km: ['#1f5a3a', '#f0f0ea', ['HOPE CITY', '{km} KM']], wastes: ['#7a2a1e', '#f0ece0', ['WASTES  >', 'HOPE CITY {km} KM']], diner: ['#16181c', '#ff4a3a', ['DINER']], gate: ['#2c3550', '#ffd9a0', ['MAIN GATE']],
};
const C = hex => new THREE.Color(hex), shade = (hex, k) => new THREE.Color(hex).multiplyScalar(k);

// ---------------------------------------------------------------- shapes
// Flat-shaded triangles, each point with its colour (and its place in a picture); `at` turns and moves what is put
// next: a thing's own +z is its front, +x its left, as a body's of the game (yaw 0 looks along +z)
class Heap {
  constructor() {
    this.pos = [];
    this.nor = [];
    this.col = [];
    this.uv = [];
    this.m = new THREE.Matrix4();
    this.v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    this.n = new THREE.Vector3();
    this.e = new THREE.Vector3();
  }
  at(x, y, z, yaw = 0, roll = 0, pitch = 0) {
    this.m.makeRotationFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ')).setPosition(x, y, z);
    return this;
  }
  quad(p, colour, uv = null) {
    const v = this.v;
    for (let k = 0; k < 4; k++) v[k].set(p[k][0], p[k][1], p[k][2]).applyMatrix4(this.m);
    this.n.subVectors(v[1], v[0]).cross(this.e.subVectors(v[2], v[0]));
    if (this.n.lengthSq() < 1e-12) this.n.subVectors(v[2], v[0]).cross(this.e.subVectors(v[3], v[0])); // (a triangle given as a quad: two of its points are one)
    this.n.normalize();
    for (const k of [0, 1, 2, 0, 2, 3]) this.pos.push(v[k].x, v[k].y, v[k].z), this.nor.push(this.n.x, this.n.y, this.n.z), this.col.push(colour.r, colour.g, colour.b), this.uv.push(...(uv ? uv[k] : [0, 0]));
  }
  // a box w (across), h (up), d (along) m with its foot's middle at (x, y, z) of the thing; its top `taper` times its foot
  box(w, h, d, colour, x = 0, y = 0, z = 0, taper = 1, top = colour) {
    const a = w / 2, b = d / 2, c = a * taper, e = b * taper, y1 = y + h;
    this.quad([[x - a, y, z + b], [x + a, y, z + b], [x + c, y1, z + e], [x - c, y1, z + e]], colour);
    this.quad([[x + a, y, z - b], [x - a, y, z - b], [x - c, y1, z - e], [x + c, y1, z - e]], colour);
    this.quad([[x + a, y, z + b], [x + a, y, z - b], [x + c, y1, z - e], [x + c, y1, z + e]], colour);
    this.quad([[x - a, y, z - b], [x - a, y, z + b], [x - c, y1, z + e], [x - c, y1, z - e]], colour);
    this.quad([[x - c, y1, z + e], [x + c, y1, z + e], [x + c, y1, z - e], [x - c, y1, z - e]], top);
  }
  // a board w × h m looking along the thing's +z, its foot's middle at (x, y, z); uv: its place in the picture
  board(w, h, colour, x, y, z, uv = null) {
    const r = uv || [0, 0, 0, 0];
    this.quad([[x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z]], colour, [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]]);
  }
  // a round of `n` sides, r m at its foot and r × taper at its top
  round(r, h, n, colour, y = 0, taper = 1, top = colour) {
    const p = (k, s, yy) => [Math.sin((k / n) * 2 * Math.PI) * r * s, yy, Math.cos((k / n) * 2 * Math.PI) * r * s];
    for (let k = 0; k < n; k++) {
      this.quad([p(k, 1, y), p(k + 1, 1, y), p(k + 1, taper, y + h), p(k, taper, y + h)], colour);
      this.quad([[0, y + h, 0], p(k, taper, y + h), p(k + 1, taper, y + h), [0, y + h, 0]], top);
    }
  }
  // a flat ring from r0 to r1 m, lying (its normal up)
  ring(r0, r1, n, colour, y = 0) {
    const p = (k, r) => [Math.sin((k / n) * 2 * Math.PI) * r, y, Math.cos((k / n) * 2 * Math.PI) * r];
    for (let k = 0; k < n; k++) this.quad([p(k, r0), p(k, r1), p(k + 1, r1), p(k + 1, r0)], colour);
  }
  mesh(mat) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.computeBoundingSphere();
    return new THREE.Mesh(g, mat);
  }
}
// points of light: one size a set (a halo round a lamp, a city's glow)
class Lights {
  constructor() {
    this.pos = [];
    this.col = [];
  }
  add(x, y, z, colour) {
    this.pos.push(x, y, z);
    this.col.push(colour.r, colour.g, colour.b);
  }
  points(size, fog, opacity = 1) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    const o = new THREE.Points(g, new THREE.PointsMaterial({ map: glowTex, size, vertexColors: true, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, fog }));
    o.frustumCulled = false; // (a whole road's lamps in one: its ball is always in sight)
    return o;
  }
}
const tex = (canvas, repeat = false) => {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
};

// ---------------------------------------------------------------- the boards' picture
// One picture of every board: a cell each (512 × 256), found by its kind and its km. Worn paint: scratches over it.
function boards(list) {
  const cw = 512, ch = 256, cols = 4, rows = Math.ceil(list.length / cols), c = document.createElement('canvas');
  c.width = cw * cols;
  c.height = ch * rows;
  const x = c.getContext('2d'), cells = new Map();
  let s = 777;
  const rand = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  list.forEach(([key, kind, km], i) => {
    const [paper, ink, lines] = BOARDS[kind], x0 = (i % cols) * cw, y0 = Math.floor(i / cols) * ch;
    x.fillStyle = paper;
    x.fillRect(x0, y0, cw, ch);
    if (kind === 'quarantine' || kind === 'danger') {
      // (a hazard band along the foot)
      for (let k = -1; k < 14; k++) {
        x.fillStyle = k % 2 ? '#141414' : '#d8b020';
        x.beginPath();
        x.moveTo(x0 + k * 40, y0 + ch), x.lineTo(x0 + k * 40 + 40, y0 + ch), x.lineTo(x0 + k * 40 + 70, y0 + ch - 34), x.lineTo(x0 + k * 40 + 30, y0 + ch - 34);
        x.fill();
      }
    }
    x.fillStyle = ink;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    const words = lines.map(l => l.replace('{km}', km == null ? '' : km.toFixed(1))), room = kind === 'quarantine' || kind === 'danger' ? ch - 40 : ch;
    words.forEach((word, k) => {
      let px = Math.min(room / words.length - 14, 150);
      x.font = `900 ${px}px Impact, "Arial Black", Arial, sans-serif`;
      while (x.measureText(word).width > cw - 44 && px > 16) x.font = `900 ${--px}px Impact, "Arial Black", Arial, sans-serif`;
      x.fillText(word, x0 + cw / 2, y0 + (room * (k + 0.5)) / words.length + 4);
    });
    // (wear: dark scratches and a frame's rust)
    x.strokeStyle = 'rgba(20,14,10,0.35)';
    x.lineWidth = 3;
    for (let k = 0; k < 16; k++) {
      const ax = x0 + rand() * cw, ay = y0 + rand() * ch;
      x.beginPath();
      x.moveTo(ax, ay), x.lineTo(ax + (rand() - 0.5) * 90, ay + (rand() - 0.5) * 30);
      x.stroke();
    }
    x.lineWidth = 8;
    x.strokeRect(x0 + 4, y0 + 4, cw - 8, ch - 8);
    cells.set(key, [(x0 + 2) / c.width, 1 - (y0 + ch - 2) / c.height, (x0 + cw - 2) / c.width, 1 - (y0 + 2) / c.height]);
  });
  return { map: tex(c), cell: key => cells.get(key) };
}

// the towers' windows: one tile, a cell a window: lit by the share, in the city's warm colours, some neon
function windows() {
  const Q = LOOK.city.win, cell = 32, c = document.createElement('canvas');
  c.width = Q.across * cell;
  c.height = Q.rows * cell;
  const x = c.getContext('2d');
  x.fillStyle = Q.wall;
  x.fillRect(0, 0, c.width, c.height);
  let s = 4242;
  const rand = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  for (let j = 0; j < Q.rows; j++)
    for (let i = 0; i < Q.across; i++) {
      let hex = null, k = rand();
      if (rand() < Q.lit) for (const [col, share] of Q.colours) if (hex === null && (k -= share) < 0) hex = col;
      x.fillStyle = hex === null ? Q.glass : '#' + hex.toString(16).padStart(6, '0');
      x.fillRect(i * cell + 7, j * cell + 8, cell - 14, cell - 15);
    }
  return { map: tex(c, true), tile: [Q.across * Q.wide, Q.rows] };
}
// a soft round pool of light on the ground
function poolTex() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.45, 'rgba(255,255,255,.5)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

// ---------------------------------------------------------------- the port, the road's things, the diner
function near(W, P, pic) {
  const L = LOOK, solid = new Heap(), signs = new Heap(), lit = new Heap(), halos = new Lights(), pools = new Heap(), white = C(0xbdbdbd), g = (x, z) => W.groundAt(x, z);
  // a pool of light lying on the ground as it slopes: r m round (x, z)
  const pool = (x, z, r, colour) => {
    const p = [[-r, r], [r, r], [r, -r], [-r, -r]].map(([a, b]) => [x + a, g(x + a, z + b) + 0.1, z + b]);
    pools.at(0, 0, 0).quad(p, colour, [[0, 0], [1, 0], [1, 1], [0, 1]]);
  };
  // a board on two posts at a place, looking along yaw: w × h m, its foot `up` m over the ground
  const sign = (q, key, w, h, up, roll = 0) => {
    solid.at(q.x, q.y - 0.2, q.z, q.yaw, roll);
    for (const e of [-1, 1]) solid.box(0.14, up + h + 0.2, 0.14, C(L.steel), (e * w) / 2.6, 0, -0.1);
    solid.box(w + 0.16, h + 0.16, 0.08, C(L.concreteDark), 0, up + 0.12, -0.05);
    signs.at(q.x, q.y - 0.2, q.z, q.yaw, roll).board(w, h, white, 0, up + 0.2, 0.01, pic.cell(key));
  };

  // ---- the waystone: stepped round stones, a jagged rock of shards, a rune ring on the face that looks at her
  const S = P.stone, toHer = Math.atan2(W.start.x - S.x, W.start.z - S.z), rune = shade(L.rune, 1.5);
  solid.at(S.x, S.y - 0.3, S.z);
  [1, 0.82, 0.62].forEach((k, i) => solid.round(S.base * k, 0.6 + i * 0.26, 14, C(i % 2 ? L.rockDark : L.step))); // (three steps, 0.3, 0.56 and 0.82 m over the ground)
  lit.at(S.x, S.y + 0.02, S.z).ring(S.base * 0.9, S.base * 0.97, 28, rune, 0.31);
  lit.at(S.x, S.y + 0.02, S.z).ring(S.base * 0.52, S.base * 0.56, 28, rune, 0.82);
  [[0, 0, 1, 1, 0.1, 0.04], [-0.9, 0.5, 0.55, 0.62, 0.5, -0.16], [0.85, -0.3, 0.5, 0.5, -0.7, 0.14], [0.2, 1.0, 0.42, 0.36, 1.2, 0.1], [-0.5, -0.9, 0.45, 0.44, 2.2, -0.12]].forEach(([dx, dz, kw, kh, turn, lean], i) => {
    solid.at(S.x + dx * S.r, S.y + 0.8, S.z + dz * S.r, toHer + turn, lean, lean * 0.6);
    solid.box(S.r * 1.5 * kw, S.h * kh * 0.7, S.r * 1.2 * kw, C(i % 2 ? L.rockDark : L.rock), 0, 0, 0, 0.72);
    solid.box(S.r * 1.5 * kw * 0.72, S.h * kh * 0.3, S.r * 1.2 * kw * 0.72, C(i % 2 ? L.rock : L.rockDark), 0, S.h * kh * 0.7, 0, 0.25);
  });
  // (the rune: a circle and a line down from it, a hand before the rock's face)
  const fx = Math.sin(toHer), fz = Math.cos(toHer), face = S.r * 0.74;
  lit.at(S.x + fx * face, S.y + 0.8 + S.h * 0.5, S.z + fz * face, toHer, 0, Math.PI / 2 - 0.1).ring(0.56, 0.66, 20, rune);
  lit.at(S.x + fx * face, S.y + 0.8 + S.h * 0.5, S.z + fz * face, toHer, 0, Math.PI / 2 - 0.1).ring(0.1, 0.17, 10, rune);
  lit.at(S.x + fx * (face + 0.06), S.y + 1.0, S.z + fz * (face + 0.06), toHer, 0, -0.1).box(0.08, S.h * 0.5 - 0.8, 0.04, rune);
  // (cracks of the same light in the rock: [m to the face's left, m up, m long, rad leaning])
  for (const [a, up, len, lean] of [[0.95, 0.4, 1.5, 0.12], [-0.9, 0.9, 1.2, -0.1], [0.62, 4.9, 0.9, -0.14], [-0.6, 4.4, 0.7, 0.1]]) lit.at(S.x + fx * (face + 0.1) + fz * a, S.y + 0.8 + up, S.z + fz * (face + 0.1) - fx * a, toHer, lean, -0.1).box(0.06, len, 0.04, rune);
  halos.add(S.x, S.y + 0.9, S.z, shade(L.rune, 0.35));
  pool(S.x, S.z, L.stone.pool, shade(L.rune, L.stone.poolK));

  // ---- the port's houses: the hall (its shutter and its name look at the road), the sheds; barrels by the hall
  for (const h of P.houses) {
    const w = h.x1 - h.x0, d = h.z1 - h.z0, hall = h.kind === 'harbour';
    solid.at((h.x0 + h.x1) / 2, h.y - 0.5, (h.z0 + h.z1) / 2);
    solid.box(w, h.h + 0.5, d, C(hall ? L.hall : L.shed), 0, 0, 0, 1, C(L.hallRoof));
    solid.box(w + 0.8, 0.5, d + 0.8, C(L.hallRoof), 0, h.h + 0.5);
    if (!hall) continue;
    // (its east wall: left of the thing is +x, east)
    solid.at(h.x1, h.y, h.z1 - d * 0.3, Math.PI / 2).box(d * 0.3, 4.6, 0.16, C(L.shutter), 0, 0, 0.02);
    for (let k = 1; k < 9; k++) solid.box(d * 0.3, 0.06, 0.2, C(L.concreteDark), 0, k * 0.5, 0.03);
    // (its name hangs out from the wall over the yard, looking down the road at one who begins, and up it too)
    const sz = h.z1 - d * 0.38;
    solid.at(h.x1 + 3.6, h.y, sz).box(7, 3.9, 0.16, C(L.concreteDark), 0, 3.2);
    solid.box(7.2, 0.14, 0.14, C(L.steel), 0, 7.2);
    for (const e of [0, Math.PI]) signs.at(h.x1 + 3.6, h.y, sz, e).board(6.7, 3.6, white, 0, 3.35, 0.1, pic.cell('harbor'));
    // (a lamp on the wall's corner, and rusty barrels under it)
    const lx = h.x1 + 1.4, lz = h.z1 - 1.5;
    solid.at(h.x1, h.y + h.h - 1.6, lz, Math.PI / 2).box(0.12, 0.12, 1.5, C(L.lamp.post), 0, 0, 0.75);
    lit.at(lx, h.y + h.h - 1.75, lz).box(0.5, 0.16, 0.5, shade(L.lamp.head, 1.5));
    halos.add(lx, h.y + h.h - 1.8, lz, C(L.lamp.halo));
    pool(lx + 1, lz, L.lamp.pool, shade(L.lamp.halo, L.lamp.poolK));
    [[1.1, 4.5, L.rust], [1.9, 5.3, 0x3f5560], [1.2, 6.1, L.rust], [2.3, 3.4, 0x4c4f3a]].forEach(([a, b, hex]) => solid.at(h.x1 + a, g(h.x1 + a, h.z1 - b), h.z1 - b).round(0.34, 0.95, 8, C(hex)));
  }

  // ---- the ferry's wreck: listing at the shore; her name on the side that looks at the port
  const F = P.ferry, hy = F.y - 1.6, [side, rust, house] = L.hull;
  solid.at(F.x, hy, F.z, F.yaw, F.roll);
  solid.box(F.wide, F.h * 0.2, F.len * 0.94, C(rust));
  solid.box(F.wide, F.h * 0.38, F.len * 0.94, C(side), 0, F.h * 0.2, 0, 1, C(L.steel));
  solid.box(F.wide * 0.8, F.h * 0.58, F.len * 0.12, C(side), 0, 0, F.len * 0.5, 0.5); // (the bow)
  solid.box(F.wide * 0.84, F.h * 0.2, F.len * 0.56, C(house), 0, F.h * 0.58, -F.len * 0.1, 1, C(L.steel));
  solid.box(F.wide * 0.7, F.h * 0.17, F.len * 0.3, C(house), 0, F.h * 0.78, -F.len * 0.06, 1, C(L.steel));
  solid.box(2.6, F.h * 0.3, 3.4, C(rust), 0, F.h * 0.95, -F.len * 0.16, 0.8);
  solid.box(0.3, F.h * 0.75, 0.3, C(L.steel), 0, F.h * 0.95, F.len * 0.1);
  for (const e of [-1, 1]) for (let k = -3; k <= 3; k++) solid.box(0.06, 1.3, 1.6, C(0x10141c), e * (F.wide * 0.42 + 0.02), F.h * 0.62, -F.len * 0.1 + k * 4.6); // (dark windows of her house)
  for (const e of [-1, 1]) {
    // (her name on both sides: a board laid on the hull, reading from outside)
    signs.at(F.x, hy, F.z, F.yaw, F.roll);
    const zc = F.len * 0.16, r = pic.cell('ferry'), xx = e * (F.wide / 2 + 0.05), y0 = F.h * 0.27, y1 = y0 + 3.6, a = zc + e * 7.5, b = zc - e * 7.5;
    signs.quad([[xx, y0, a], [xx, y0, b], [xx, y1, b], [xx, y1, a]], white, [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]]);
  }

  // ---- the rubble of the breakwater, the rocks of the coast's pack
  P.rubble.forEach((r, i) => solid.at(r.x, r.y - r.s * 0.25, r.z, r.yaw, (i % 5) * 0.11 - 0.2, (i % 3) * 0.14 - 0.14).box(r.s * 1.2, r.s * 0.9, r.s, C(i % 3 ? L.concrete : L.concreteDark)));
  P.rocks.forEach((r, i) => solid.at(r.x, r.y - 0.4, r.z, i * 1.3, 0.08, -0.06).box(r.r * 1.7, r.h + 0.4, r.r * 1.5, C(i % 2 ? L.rock : L.rockDark), 0, 0, 0, 0.55));

  // ---- the frame over the port's road with its board; the broken overpass with the road's name; the highway's ruins
  for (const f of P.frames) {
    solid.at(f.x, f.y - 0.3, f.z, f.yaw);
    for (const e of [-1, 1]) {
      solid.box(f.post, f.h + 0.3, f.post, C(L.rust), e * f.side);
      solid.box(0.2, f.h * 0.9, 0.2, C(L.rust), e * (f.side - 1.6), 0, 0);
    }
    solid.box(2 * f.side + f.post, 0.5, 0.5, C(L.rust), 0, f.h + 0.3);
    solid.box(2 * f.side + f.post, 0.3, 0.3, C(L.rust), 0, f.h - 1.4);
    // (its board looks back at one who comes: the frame's own -z; tilted a little, one chain gone)
    solid.at(f.x, f.y, f.z, f.yaw + Math.PI, 0.05).box(9.4, 2.9, 0.12, C(L.concreteDark), 0.6, f.h - 3.2, 0.2);
    signs.at(f.x, f.y, f.z, f.yaw + Math.PI, 0.05).board(9.2, 2.7, white, 0.6, f.h - 3.1, 0.33, pic.cell(f.kind));
  }
  const deck = (o, len, mid, tilt = 0) => {
    // (a deck across the thing's way: `len` m along its x, its middle `mid` m to its left)
    solid.at(o.x, o.y, o.z, o.yaw, tilt);
    solid.box(len, o.thick, o.wide, C(L.concrete), mid, o.top, 0, 1, C(L.asphalt));
    for (const e of [-1, 1]) solid.box(len, 0.9, 0.3, C(L.concreteDark), mid, o.top + o.thick, (e * (o.wide - 0.3)) / 2);
  };
  const piers = o => {
    for (const p of o.piers) {
      const h = o.y + o.top - p.y + 1; // (from a metre under the ground to the deck's foot)
      solid.at(p.x, p.y - 1, p.z, o.yaw).box(o.pier, h, o.pier, C(L.concreteDark));
      solid.box(o.pier + 1.6, 0.9, o.wide * 0.8, C(L.concrete), 0, h - 0.9);
    }
  };
  const O = P.over;
  deck(O, O.len[0] + O.len[1] - 8, (O.len[0] - O.len[1]) / 2);
  deck({ ...O, top: O.top - 2.2 }, 12, O.len[0] + 3, 0.34); // (its broken end hangs)
  piers(O);
  solid.at(O.x, O.y, O.z, O.yaw + Math.PI).box(13, 3.3, 0.14, C(L.concreteDark), 0, O.top - 2.6, O.wide / 2 + 0.1);
  signs.at(O.x, O.y, O.z, O.yaw + Math.PI).board(12.6, 3, white, 0, O.top - 2.45, O.wide / 2 + 0.24, pic.cell('tract'));
  for (const r of P.ruins) {
    // (a ruin's deck runs along its own way: the thing's x is that way's left, so it is turned a quarter)
    const o = { ...r, yaw: r.yaw + Math.PI / 2 };
    deck(o, r.len, 0);
    deck({ ...o, top: r.top - 1.6 }, 9, -r.len / 2 - 3, -0.3);
    piers(o);
  }

  // ---- the barriers (striped in the port), the guardrail
  P.barriers.forEach((b, i) => {
    solid.at(b.x, b.y - 0.1, b.z, b.yaw, 0, (i % 4 === 3 ? 0.12 : 0));
    const n = 4, part = b.len / n, striped = i % 3 !== 2;
    for (let k = 0; k < n; k++) solid.box(b.wide, 1.05, part, C(striped ? L.hazard[k % 2] : L.concrete), 0, 0, (k - (n - 1) / 2) * part, 0.45);
  });
  for (const r of P.rails) {
    solid.at(r.x, r.y - 0.1, r.z, r.yaw);
    solid.box(0.1, 0.34, r.len, C(L.steel), 0, 0.5);
    solid.box(0.14, 0.9, 0.14, C(L.concreteDark), 0, 0, 0);
  }

  // ---- the lamps: a post, an arm over the road, a head that shines; its halo and its pool
  const M = L.lamp;
  P.lamps.forEach((l, i) => {
    const dead = (i * 2654435761) % 11 === 3 && l.s > 200 && l.s < 3400; // (a lamp in eleven is out, in the wastes: a hash of its number)
    solid.at(l.x, l.y - 0.2, l.z, l.yaw);
    solid.box(0.2, l.h + 0.2, 0.2, C(M.post));
    solid.box(0.12, 0.12, 2.2, C(M.post), 0, l.h + 0.1, 1.1);
    const hx = l.x + Math.sin(l.yaw) * 2.1, hz = l.z + Math.cos(l.yaw) * 2.1;
    lit.at(l.x, l.y, l.z, l.yaw).box(0.42, 0.14, 0.8, shade(M.head, dead ? M.dead : 1.5), 0, l.h - 0.24, 2.1);
    if (dead) return;
    halos.add(hx, l.y + l.h - 0.3, hz, C(M.halo));
    pool(l.x + Math.sin(l.yaw) * 4.5, l.z + Math.cos(l.yaw) * 4.5, M.pool, shade(M.halo, M.poolK));
  });

  // ---- the signs by the road
  const SIZE = { danger: [4.6, 2.3, 1.2, 0.13], noentry: [2.6, 1.9, 1.5, -0.04], quarantine: [4, 2, 0.9, -0.1], km: [5.4, 2.7, 2.2, 0.02], wastes: [6, 3, 2, -0.03] };
  for (const s of P.signs) {
    const [w, h, up, roll] = SIZE[s.kind];
    sign(s, s.km == null ? s.kind : `${s.kind}:${s.km}`, w, h, up, roll);
  }

  // ---- the diner: a low house with a red band and dark glass, its name in red tubes on the roof, looking at the road
  const D = P.diner, K = L.diner, dw = D.x1 - D.x0, dd = D.z1 - D.z0, yawOf = { e: Math.PI / 2, w: -Math.PI / 2, s: 0, n: Math.PI }[D.front]; // (the thing's +z looks at the road)
  const deep = D.front === 'e' || D.front === 'w' ? dw : dd, wide = D.front === 'e' || D.front === 'w' ? dd : dw, dx = (D.x0 + D.x1) / 2, dz = (D.z0 + D.z1) / 2;
  solid.at(dx, D.y - 0.5, dz, yawOf);
  solid.box(wide, D.h + 0.5, deep, C(K.wall), 0, 0, 0, 1, C(K.roof));
  solid.box(wide + 1.6, 0.5, deep + 2.4, C(K.band), 0, D.h + 0.3, 0.4, 1, C(K.roof));
  solid.box(wide + 0.1, 0.5, deep + 0.1, C(K.band), 0, 1.2);
  for (let k = -3; k <= 3; k++) if (k) solid.box(2.6, 1.9, 0.1, C(K.glass), k * 3.3, 2.2, deep / 2 + 0.02);
  solid.box(1.5, 2.9, 0.12, C(L.shutter), 0, 0.5, deep / 2 + 0.02);
  solid.box(10.4, 2.9, 0.2, C(0x16181c), 0, D.h + 0.8, deep / 2 - 0.4);
  signs.at(dx, D.y - 0.5, dz, yawOf).board(10, 2.6, C(0xffffff), 0, D.h + 0.95, deep / 2 - 0.28, pic.cell('diner'));
  const ax = Math.sin(yawOf), az = Math.cos(yawOf);
  halos.add(dx + ax * (deep / 2 + 0.3), D.y + D.h + 1.8, dz + az * (deep / 2 + 0.3), shade(K.tube, 0.6));
  pool(dx + ax * (deep / 2 + 5), dz + az * (deep / 2 + 5), 7, shade(K.tube, 0.22));

  // ---- the blocks before the gate
  const city = P.city;
  city.bars.forEach((b, i) => solid.at((b.x0 + b.x1) / 2, city.y - 0.1, (b.z0 + b.z1) / 2, Math.PI / 2).box(b.z1 - b.z0, 1.2, b.x1 - b.x0, C(L.hazard[i % 2]), 0, 0, 0, 0.5));

  const solidMesh = solid.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0.04, emissive: L.moon }));
  solidMesh.castShadow = solidMesh.receiveShadow = true;
  const signMesh = signs.mesh(new THREE.MeshBasicMaterial({ map: pic.map, vertexColors: true }));
  const litMesh = lit.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  const poolMesh = pools.mesh(new THREE.MeshBasicMaterial({ map: poolTex(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -16, polygonOffsetUnits: -32 }));
  poolMesh.frustumCulled = false; // (the whole road's pools in one)
  return [solidMesh, signMesh, litMesh, poolMesh, halos.points(M.size, true)];
}

// ---------------------------------------------------------------- Город Надежды from afar
function cityOf(P, pic) {
  const Q = P.city, K = LOOK.city, y = Q.y, wins = windows(), walls = new Heap(), glass = new Heap(), halos = new Lights(), mid = new Lights(), big = new Lights();
  // a box of the city on the map's own lines; with the windows' picture its walls carry it in metres
  const box = (heap, x0, z0, x1, z1, y0, y1, colour, tile = null, top = colour) => {
    const u = v => (tile ? v / tile[0] : 0), v = yy => (tile ? yy / (Q.storey * tile[1]) : 0);
    const sideOf = (p, a, b, k) => heap.quad(p, k === 1 ? colour : colour.clone().multiplyScalar(k), [[u(a), v(y0)], [u(b), v(y0)], [u(b), v(y1)], [u(a), v(y1)]]);
    heap.at(0, 0, 0);
    sideOf([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], x0, x1, 1); // (the south face: the one the port and the road see)
    sideOf([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], -x1, -x0, 0.8);
    sideOf([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], -z1, -z0, 0.7);
    sideOf([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], z0, z1, 0.86);
    heap.quad([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], top);
  };
  // ---- the towers: lit windows on every wall; the landmark's spire, a red beacon on the tallest
  for (const t of Q.towers) {
    box(glass, t.x0, t.z0, t.x1, t.z1, y, y + t.h, C(K.towers[t.tint % K.towers.length]), wins.tile, C(0x0c1020));
    const mx = (t.x0 + t.x1) / 2, mz = (t.z0 + t.z1) / 2;
    if (t.mega) {
      const w = (t.x1 - t.x0) * 0.56;
      box(glass, mx - w / 2, mz - w / 2, mx + w / 2, mz + w / 2, y + t.h, y + t.h + t.spire * 0.55, C(0xffffff), wins.tile, C(0x0c1020));
      walls.at(mx, y + t.h + t.spire * 0.55, mz).box(w * 0.4, t.spire * 0.45, w * 0.4, shade(K.arch, 0.9), 0, 0, 0, 0.1);
      halos.add(mx, y + t.h + t.spire + 2, mz, shade(K.archCore, 1.2));
      for (const e of [-1, 1]) walls.at(mx + (e * (t.x1 - t.x0)) / 2, y + t.h * 0.3, t.z1 + 0.4).box(1.6, t.h * 0.66, 0.3, shade(K.neon[e > 0 ? 0 : 1], 1.3)); // (its neon edges)
    } else if (t.h > 120) halos.add(mx, y + t.h + 3, mz, C(K.beacon));
    if (t.seed % 5 === 0 && !t.mega) walls.at(t.x0 + 2, y + t.h * 0.35, t.z1 + 0.4).box(1.2, t.h * 0.5, 0.3, shade(K.neon[t.seed % 2], 1.25)); // (a neon line up a tower in five)
  }
  // ---- the wall, its towers, the gatehouse: stone, lighter along the top; banners and runes on its outer face
  const stone = C(K.wall), cap = C(K.top), T = Q.wall.t, top = y + Q.wall.h, G = Q.gate;
  for (const [x0, z0, x1, z1] of [[Q.x0, Q.z0, Q.x1, Q.z0 + T], [Q.x0, Q.z1 - T, Q.x1, Q.z1], [Q.x0, Q.z0 + T, Q.x0 + T, Q.z1 - T], [Q.x1 - T, Q.z0 + T, Q.x1, Q.z1 - T]]) {
    box(walls, x0, z0, x1, z1, y - 6, top - 3, stone);
    box(walls, x0 - 0.6, z0 - 0.6, x1 + 0.6, z1 + 0.6, top - 3, top, cap);
  }
  for (const t of Q.wallTowers) {
    box(walls, t.x0, t.z0, t.x1, t.z1, y - 6, y + t.h - 4, stone);
    box(walls, t.x0 - 1, t.z0 - 1, t.x1 + 1, t.z1 + 1, y + t.h - 4, y + t.h, cap);
    const mx = (t.x0 + t.x1) / 2, mz = (t.z0 + t.z1) / 2, south = t.z1 > Q.z1, west = t.x0 < Q.x0, east = t.x1 > Q.x1;
    // (a lit slit and a lamp on each tower's outer faces)
    if (south) walls.at(mx, y + t.h * 0.55, t.z1 + 0.2).box(1.4, 6, 0.2, shade(K.slit, 1.3));
    if (west) walls.at(t.x0 - 0.2, y + t.h * 0.55, mz, Math.PI / 2).box(1.4, 6, 0.2, shade(K.slit, 1.3));
    if (east) walls.at(t.x1 + 0.2, y + t.h * 0.55, mz, Math.PI / 2).box(1.4, 6, 0.2, shade(K.slit, 1.3));
    mid.add(mx + (west ? -12 : east ? 12 : 0), y + t.h - 6, mz + (south ? 12 : 0), C(K.lamp));
  }
  // (banners and cyan runes between the towers of the south and west walls: the faces the road sees)
  const span = Q.x1 - Q.x0, n = Math.round(span / 62);
  for (let i = 1; i < n; i++) {
    const x = Q.x0 + (span * i) / n;
    if (Math.abs(x - G.x) < G.x1 - G.x + 8 || Q.wallTowers.some(t => x > t.x0 - 4 && x < t.x1 + 4 && t.z1 > Q.z1)) continue;
    walls.at(x, top - 24, Q.z1 + 0.3).box(i % 2 ? 5 : 0.9, i % 2 ? 19 : 15, 0.2, i % 2 ? C(K.banner) : shade(LOOK.rune, 1.2));
    halos.add(x, top + 1.5, Q.z1 + 1, C(K.lamp)); // (a lamp on the wall's top over each)
  }
  const deepZ = Q.z1 - Q.z0, nz = Math.round(deepZ / 62);
  for (let i = 1; i < nz; i++) walls.at(Q.x0 - 0.3, top - 24, Q.z0 + (deepZ * i) / nz, Math.PI / 2).box(i % 2 ? 5 : 0.9, i % 2 ? 19 : 15, 0.2, i % 2 ? C(K.banner) : shade(LOOK.rune, 1.2));
  // the gatehouse and its arch: a lit door behind bars, a brighter band round it; its name over it
  box(walls, G.x0, G.z0, G.x1, G.z1, y - 6, y + G.h - 5, stone);
  box(walls, G.x0 - 1.5, G.z0, G.x1 + 1.5, G.z1 + 1.5, y + G.h - 5, y + G.h, cap);
  for (const e of [-1, 1]) box(walls, G.x + e * (G.x1 - G.x - 9) - 9, G.z1, G.x + e * (G.x1 - G.x - 9) + 9, G.z1 + 5, y - 6, y + G.h + 8, cap); // (its two shoulders)
  const [aw, ah] = G.arch, r = aw / 2, sy = ah - r, z = G.z1 + 0.4, arch = (k, colour, dz) => {
    walls.at(G.x, y, z + dz);
    walls.quad([[-r * k, 0, 0], [r * k, 0, 0], [r * k, sy, 0], [-r * k, sy, 0]], colour);
    for (let i = 0; i < 14; i++) {
      const a0 = (i / 14) * Math.PI, a1 = ((i + 1) / 14) * Math.PI;
      walls.quad([[0, sy, 0], [Math.cos(a0) * r * k, sy + Math.sin(a0) * r * k, 0], [Math.cos(a1) * r * k, sy + Math.sin(a1) * r * k, 0], [0, sy, 0]], colour);
    }
  };
  arch(1.14, shade(K.archCore, 1.25), 0);
  arch(1, shade(K.arch, 1.05), 0.1);
  arch(0.86, shade(K.door, 1), 0.2);
  for (let k = -5; k <= 5; k++) walls.at(G.x + k * 2.3, y, z + 0.3).box(0.5, sy + Math.sqrt(Math.max(0, r * r * 0.74 - k * k * 5.29)) * 0.98, 0.1, C(0x1a1208)); // (the portcullis: shut)
  for (const e of [-1, 1]) for (const k of [0, 1]) walls.at(G.x + e * (r + 9 + k * 7), y + 16 + k * 3, G.z1 + 5.2).box(1.5, 9, 0.2, shade(K.slit, 1.3));
  mid.add(G.x, y + sy * 0.8, z + 2, shade(K.archCore, 1.2));
  for (const e of [-1, 1]) mid.add(G.x + e * (r + 12), y + G.h, z + 6, C(K.lamp));
  // ---- the city's glow: wide soft halos over its roofs (seen from the port as a warm dome)
  for (let i = 0; i < K.halo.n; i++) big.add(Q.x0 + (span * (i + 0.5)) / K.halo.n, y + 70 + (i % 2) * 40, (Q.z0 + Q.z1) / 2 + 80, shade(K.arch, 1));
  big.add(G.x, y + 20, G.z1 + 6, shade(K.arch, 0.6));
  const out = [
    glass.mesh(new THREE.MeshBasicMaterial({ map: wins.map, vertexColors: true, fog: false })),
    walls.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide })),
    halos.points(K.halo.small, false),
    mid.points(K.halo.mid, false, K.halo.midK),
    big.points(K.halo.big, false, K.halo.bigK),
  ];
  for (const m of out) m.frustumCulled = false; // (always drawn: it is seen from everywhere, its shaders built in the first frame)
  // its name over the arch: near, it is read; a board of the road's own kind
  const name = new Heap();
  name.at(G.x, y, G.z1 + 0.5).board(24, 7.5, C(0xffffff), 0, ah + 3, 0, pic.cell('gate'));
  const nameMesh = name.mesh(new THREE.MeshBasicMaterial({ map: pic.map, vertexColors: true, fog: false }));
  nameMesh.frustumCulled = false;
  return [...out, nameMesh];
}

/** The starting world of Grapelz drawn into the scene. @param scene @param W  the map (W.grapelz) */
export function grapelzView(scene, W) {
  const P = W.grapelz;
  // (the boards there are: one of each kind, and one for each distance a sign shows)
  const list = [['harbor', 'harbor'], ['quarantine', 'quarantine'], ['noentry', 'noentry'], ['danger', 'danger'], ['ferry', 'ferry'], ['diner', 'diner'], ['gate', 'gate'], ['tract', 'tract', P.over.km]];
  for (const s of P.signs) if (s.km != null && !list.some(l => l[0] === `${s.kind}:${s.km}`)) list.push([`${s.kind}:${s.km}`, s.kind, s.km]);
  const pic = boards(list), meshes = [...near(W, P, pic), ...cityOf(P, pic)];
  for (const m of meshes) (m.name = 'grapelz'), scene.add(m); // (named: tools/headless/grapelz-shots.mjs counts what this file draws)
  return meshes;
}
