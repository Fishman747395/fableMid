// The abandoned town by the Tract drawn (the Sim's: shared/atown.js W.atown says where every wall and thing stands;
// this decides nothing). Built to the owner's reference paintings (tools/gpt/raw/atown2-*.png):
//   the houses   the very boxes she walks (W.atown.parts), in broken plaster and concrete (photographs, CC0:
//                assets/CREDITS-atown.md), each house a tint of its own, dirt towards the ground; over them what only
//                the picture has: a ruin's walls' broken tops, what is left of its roof, ivy down its walls
//   the things   assets/models/atown/atown.glb (tools/blender/atown.py): the fountain, the fallen water tower, the
//                wrecks, the heaps of rubble, the signs, the road blocks, the dead lamps; each where the Sim says
//   the ground   the streets' cracked asphalt and the square's paving, laid on the land, their worn dashes, weeds
// Everything is welded into ONE mesh a material (nine draws for the whole town). No light of its own: a dead town is
// dark by night. Fetched after the game has begun, only on a map that has the town (late-models.js); in the scene once
// its shaders are built and its pictures sent (stream-loader.js built, send).
import * as THREE from 'three';
import { stream, PRIO } from './stream-loader.js';
import { ATOWN as A } from '../shared/config/atown.js';
import { TOWN } from '../shared/config/town.js';
import { toMap } from '../shared/atown.js';
import { frameOf } from '../shared/town-parts.js';

// The picture's numbers (not the game's). tile: m a photograph is laid over; tints: a house's plaster (taken in
// turn); dirt: how dark a wall is at the ground; inside: a floor's underside; concrete: times the photograph's light; teeth: a ruin's wall's broken top: a piece every `step` m, up to
// `h` m high, the share of them with a bar of iron standing out; chimney: the share of the walled houses with a
// brick chimney left standing, its side and m over the walls; truss: m of a house's length a piece of roof covers, the share of the pieces left; ivy: masses a house,
// m wide [least, most], the share of the wall's height [least, most]; ground: m over the land of the asphalt, the
// square, a dash; edge: m a street's edge is broken by; weeds: tufts along a street's 100 m, m [least, most] high;
// asphalt, square: the ground's tint and how many times the photograph's light (the port's asphalt is a wet night's)
export const LOOK = {
  tile: { plaster: 3.6, concrete: 3.2, asphalt: 7, square: 4.2 },
  tints: ['#dccbc8', '#d6d4ce', '#c9c9c9', '#d8d2c6', '#d6c4c2', '#cccdd0'],
  dirt: 0.74, inside: 0.9, concrete: 1.7,
  teeth: { step: 1.15, h: 1.5, iron: 0.3 }, iron: [0.5, 0.36, 0.3],
  chimney: { share: 0.6, side: 1.0, h: 2.6, tint: '#d08a6c' },
  truss: { every: 3.4, keep: 0.72, modelled: 10 },
  ivy: { n: [2, 4], w: [2.6, 5], h: [0.45, 0.95] },
  ground: { street: 0.07, square: 0.1, dash: 0.13, step: 3.5 }, edge: 0.9,
  weeds: { per: 22, h: [0.35, 0.75] },
  asphalt: ['#ffffff', 0.6], square: ['#d6d4d0', 1.05],
};
const DIR = 'assets/';
const PICS = { plaster: 'tex/atown/plaster.jpg', concrete: 'tex/harbour/concrete.jpg', rust: 'tex/harbour/rust.jpg', rubble: 'tex/atown/rubble.jpg', planks: 'tex/atown/planks.jpg', tiles: 'tex/atown/tiles.jpg', asphalt: 'tex/atown/asphalt.jpg', signs: 'tex/atown/signs.webp' };
const MODEL = DIR + 'models/atown/atown.glb', CELLS = DIR + 'tex/atown/signs.json';

// a number of a thing's own (the picture's, not the game's): by its place in its list
const rnd = i => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

// Triangles gathered into one mesh
class Heap {
  constructor() {
    this.p = []; this.n = []; this.u = []; this.c = [];
  }
  /** A four-cornered face (a, b, d, e anticlockwise from outside), its corners' pictures' places and colours. */
  quad(a, b, d, e, n, uv, cols) {
    for (const k of [0, 1, 2, 0, 2, 3]) {
      const q = [a, b, d, e][k];
      this.p.push(q[0], q[1], q[2]), this.n.push(n[0], n[1], n[2]), this.u.push(uv[k][0], uv[k][1]), this.c.push(cols[k][0], cols[k][1], cols[k][2]);
    }
  }
  /** A box of the world [x0, y0, z0, x1, y1, z1], its picture by the world's metres over `tile`; lo, hi: its colour at its foot and its top. */
  box(x0, y0, z0, x1, y1, z1, tile, lo, hi, foot = true) {
    const f = (a, b, d, e, n, st) => this.quad(a, b, d, e, n, [a, b, d, e].map(q => st(q).map(v => v / tile)), [a, b, d, e].map(q => (q[1] === y1 ? hi : lo)));
    f([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [0, 1, 0], q => [q[0], q[2]]);
    if (foot) f([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], q => [q[0], q[2]]);
    f([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], q => [q[0], q[1]]);
    f([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], q => [q[0], q[1]]);
    f([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], q => [q[2], q[1]]);
    f([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], q => [q[2], q[1]]);
  }
  /** A part of the model, moved to its place. */
  add(geo, M, tint = 1) {
    const P = geo.attributes.position, N = geo.attributes.normal, T = geo.attributes.uv, C = geo.attributes.color, nm = new THREE.Matrix3().getNormalMatrix(M), v = new THREE.Vector3();
    const one = i => {
      v.fromBufferAttribute(P, i).applyMatrix4(M);
      this.p.push(v.x, v.y, v.z);
      v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
      this.n.push(v.x, v.y, v.z);
      this.u.push(T ? T.getX(i) : 0, T ? T.getY(i) : 0);
      // (the model's tint is a share of the picture's colour: Blender keeps it as a screen colour, so back from the file's linear one)
      this.c.push(C ? C.getX(i) ** 0.4545 * tint : tint, C ? C.getY(i) ** 0.4545 * tint : tint, C ? C.getZ(i) ** 0.4545 * tint : tint);
    };
    if (geo.index) for (let i = 0; i < geo.index.count; i++) one(geo.index.getX(i));
    else for (let i = 0; i < P.count; i++) one(i);
  }
  mesh(mat, name, shadow) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat);
    m.name = name;
    m.castShadow = shadow;
    m.receiveShadow = true;
    return m;
  }
}

/**
 * The town's meshes, from the map, its pictures and its model.
 * @param W  the map (W.atown) @param {Record<string, THREE.Texture | null>} pics @param gltf  the model's file
 * @param {Record<string, number[]>} cells  the sheet of signs' cells @returns {THREE.Mesh[]}
 */
export function atownMeshes(W, pics, gltf, cells) {
  const T = W.atown, L = LOOK, y = T.y, col = new THREE.Color();
  const rgb = (hex, k = 1) => (col.set(hex), [col.r * k, col.g * k, col.b * k]);
  const heaps = Object.fromEntries(['plaster', 'concrete', 'rust', 'rubble', 'planks', 'tiles', 'asphalt', 'signs'].map(k => [k, new Heap()]));
  const parts = {};
  if (gltf) {
    gltf.scene.updateMatrixWorld(true);
    for (const top of gltf.scene.children) top.traverse(o => o.isMesh && (parts[top.name] = parts[top.name] || []).push(o));
  }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), V = new THREE.Vector3(), S = new THREE.Vector3();
  /** A part of the model at a place of the map: turned to `yaw`, `s` times its size ([across, up, along] or one number). */
  const put = (name, x, z, { up = 0, yaw = 0, roll = 0, s = 1, tint = 1 } = {}) => {
    E.set(0, yaw, roll);
    M.compose(V.set(x, W.groundAt(x, z) + up, z), Q.setFromEuler(E), typeof s === 'number' ? S.set(s, s, s) : S.set(s[0], s[1], s[2]));
    for (const o of parts[name] || []) {
      const k = o.material.name;
      heaps[k in heaps ? k : 'rust'].add(o.geometry, M, k === 'dark' ? 0.12 : tint);
    }
  };
  // a cell of the sheet as a quad's four corners' places in the picture (from its lower left, anticlockwise)
  const cellUv = name => {
    const [u0, v0, u1, v1] = cells[name] || [0, 0, 0, 0];
    return [[u0, v1], [u1, v1], [u1, v0], [u0, v0]];
  };
  const white = [1, 1, 1];
  /** A patch of the sheet standing in the world: from (x0, z0) to (x1, z1) along the ground, from y0 up to y1; seen from both sides. */
  const card = (name, x0, z0, x1, z1, y0, y1, tint = white, lean = [0, 0]) => {
    const n = [z0 - z1, 0, x1 - x0], l = Math.hypot(n[0], n[2]) || 1;
    heaps.signs.quad([x0, y0, z0], [x1, y0, z1], [x1 + lean[0], y1, z1 + lean[1]], [x0 + lean[0], y1, z0 + lean[1]], [n[0] / l, 0.35, n[2] / l], cellUv(name), [tint, tint, tint, tint]);
  };

  // ---- the houses: the Sim's boxes; a house's tint, darker at the ground and inside
  const top = h => h.n * TOWN.storey;
  T.parts.forEach((p, i) => {
    if (p.house === undefined) return;
    const h = T.houses[p.house], k = 0.94 + 0.12 * rnd(i);
    if (p.kind === 'wall') {
      const tint = rgb(L.tints[p.house % L.tints.length], k);
      heaps.plaster.box(p.x0, y + p.y0, p.z0, p.x1, y + p.y1, p.z1, L.tile.plaster, p.y0 === 0 ? tint.map(v => v * L.dirt) : tint, tint, p.y0 > 0);
      // (a ruin's top storey's walls end broken: pieces of any height over them)
      if (h.kind === 'ruin' && Math.abs(p.y1 - top(h)) < 0.01) {
        const along = p.x1 - p.x0 > p.z1 - p.z0, len = along ? p.x1 - p.x0 : p.z1 - p.z0, n = Math.max(1, Math.round(len / L.teeth.step));
        for (let j = 0; j < n; j++) {
          const r = rnd(i * 31 + j), up = r < 0.3 ? 0 : (r - 0.3) * L.teeth.h * 1.4, a = j / n, b = (j + 1) / n;
          if (up < 0.1) continue;
          if (along) heaps.plaster.box(p.x0 + len * a, y + p.y1, p.z0, p.x0 + len * b, y + p.y1 + up, p.z1, L.tile.plaster, tint, tint, false);
          else heaps.plaster.box(p.x0, y + p.y1, p.z0 + len * a, p.x1, y + p.y1 + up, p.z0 + len * b, L.tile.plaster, tint, tint, false);
          // (the wall's iron stands out of a broken piece now and then)
          if (rnd(i * 53 + j) < L.teeth.iron) {
            const bx = along ? p.x0 + len * (a + b) / 2 : (p.x0 + p.x1) / 2, bz = along ? (p.z0 + p.z1) / 2 : p.z0 + len * (a + b) / 2, hh = 0.5 + rnd(i + j * 3) * 1.1;
            heaps.rust.box(bx - 0.04, y + p.y1 + up, bz - 0.04, bx + 0.04, y + p.y1 + up + hh, bz + 0.04, 1.8, L.iron, L.iron, false);
          }
        }
      }
    } else {
      const c = rgb(p.kind === 'step' ? '#c9c2b6' : p.kind === 'slab' ? '#b5b1a9' : '#c4c0b8', k * L.concrete);
      heaps.concrete.box(p.x0, y + p.y0, p.z0, p.x1, y + p.y1, p.z1, L.tile.concrete, p.y0 === 0 ? c.map(v => v * 0.8) : c.map(v => v * L.inside), c, p.y0 > 0);
    }
  });
  T.houses.forEach((h, i) => {
    const F = frameOf(h), cx = (h.x0 + h.x1) / 2, cz = (h.z0 + h.z1) / 2, H = top(h);
    // ---- what is left of a ruin's roof: pieces of rafters along its length, across its depth
    if (h.kind === 'ruin') {
      const n = Math.max(1, Math.floor(F.L / L.truss.every)), s = F.D / L.truss.modelled;
      for (let j = 0; j < n; j++) {
        if (rnd(i * 17 + j) > L.truss.keep) continue;
        const u = (j + 0.5) / n - 0.5, x = h.along === 'x' ? cx + u * F.L : cx, z = h.along === 'x' ? cz : cz + u * F.L;
        E.set(0, (h.along === 'x' ? 0 : Math.PI / 2) + (rnd(i + j) < 0.5 ? Math.PI : 0), (rnd(i * 5 + j) - 0.5) * 0.08);
        M.compose(V.set(x, y + H - 0.1, z), Q.setFromEuler(E), S.set(s, 0.8 + 0.3 * rnd(j + i), F.L / n / 3.9));
        for (const o of parts.truss || []) heaps[o.material.name in heaps ? o.material.name : 'planks'].add(o.geometry, M, 1);
      }
    }
    if (h.kind === 'frame') return;
    // ---- a chimney left standing over a corner
    if (rnd(i * 3 + 1) < L.chimney.share) {
      const C = L.chimney, cx0 = rnd(i) < 0.5 ? h.x0 + 0.35 : h.x1 - 0.35 - C.side, cz0 = rnd(i + 9) < 0.5 ? h.z0 + 0.35 : h.z1 - 0.35 - C.side, c = rgb(C.tint), hh = C.h * (0.6 + 0.6 * rnd(i * 2));
      heaps.plaster.box(cx0, y + H - 0.3, cz0, cx0 + C.side, y + H + hh, cz0 + C.side, L.tile.plaster / 2, c.map(v => v * 0.8), c, false);
      heaps.plaster.box(cx0 - 0.08, y + H + hh, cz0 - 0.08, cx0 + C.side + 0.08, y + H + hh + 0.18, cz0 + C.side + 0.08, L.tile.plaster / 2, c, c, true);
    }
    // ---- ivy down its walls, from their tops
    const n = L.ivy.n[0] + Math.floor(rnd(i * 7 + 3) * (L.ivy.n[1] - L.ivy.n[0] + 1));
    for (let j = 0; j < n; j++) {
      const side = Math.floor(rnd(i * 13 + j * 5) * 4), w = L.ivy.w[0] + rnd(i + j * 3) * (L.ivy.w[1] - L.ivy.w[0]), hh = H * (L.ivy.h[0] + rnd(i * 3 + j) * (L.ivy.h[1] - L.ivy.h[0])), off = 0.07;
      const lenX = h.x1 - h.x0, lenZ = h.z1 - h.z0, t = rnd(i * 11 + j * 7), tintK = 0.8 + 0.3 * rnd(i + j), g = [tintK, tintK, tintK * 0.9];
      const a = side < 2 ? h.x0 + t * Math.max(0, lenX - w) : 0, c = side >= 2 ? h.z0 + t * Math.max(0, lenZ - w) : 0;
      if (side === 0) card('ivy', a + w, h.z0 - off, a, h.z0 - off, y + H - hh, y + H + 0.3, g);
      else if (side === 1) card('ivy', a, h.z1 + off, a + w, h.z1 + off, y + H - hh, y + H + 0.3, g);
      else if (side === 2) card('ivy', h.x0 - off, c, h.x0 - off, c + w, y + H - hh, y + H + 0.3, g);
      else card('ivy', h.x1 + off, c + w, h.x1 + off, c, y + H - hh, y + H + 0.3, g);
    }
  });
  // ---- the town's name painted on the wall that looks at the Tract, and a warning on another: on the two houses nearest the junction
  const byRoad = T.houses.map((h, i) => ({ h, i, d: Math.hypot((h.x0 + h.x1) / 2 - T.j.x, (h.z0 + h.z1) / 2 - T.j.z) })).sort((a, b) => a.d - b.d).slice(0, 2);
  byRoad.forEach(({ h }, k) => {
    const cx = (h.x0 + h.x1) / 2, cz = (h.z0 + h.z1) / 2, dx = T.j.x - T.U[0] * 30 - cx, dz = T.j.z - T.U[1] * 30 - cz, w = k ? 3.6 : 5.2, hh = k ? 1.9 : 2.1, y0 = y + (k ? 1.1 : TOWN.storey + 0.6), name = k ? 'warn' : 'paint';
    // (the wall that looks back down the Tract, to the one who comes from the harbour)
    if (Math.abs(dx) > Math.abs(dz)) {
      const x = dx > 0 ? h.x1 + 0.05 : h.x0 - 0.05, s = dx > 0 ? -1 : 1;
      card(name, x, cz - (s * w) / 2, x, cz + (s * w) / 2, y0, y0 + hh);
    } else {
      const z = dz > 0 ? h.z1 + 0.05 : h.z0 - 0.05, s = dz > 0 ? 1 : -1;
      card(name, cx - (s * w) / 2, z, cx + (s * w) / 2, z, y0, y0 + hh);
    }
  });

  // ---- the things, each where the Sim says
  T.props.forEach((p, i) => {
    if (p.kind === 'rubble') put('rubble' + (i % 3), p.x, p.z, { yaw: Math.round(p.yaw / (Math.PI / 2)) * (Math.PI / 2), s: [p.s / 2.2, p.h / 0.85, p.w / 2.2], up: -0.05 });
    else if (p.kind === 'car') put('car', p.x, p.z, { yaw: p.yaw, up: -0.08, roll: (p.k - 0.5) * 0.08, tint: 0.75 + 0.4 * p.k });
    else if (p.kind === 'fountain') put('fountain', p.x, p.z, { yaw: p.yaw });
    else if (p.kind === 'tower') put('tower', p.x, p.z, { yaw: p.yaw, up: -0.15 });
    else put(p.kind, p.x, p.z, { yaw: p.yaw, up: -0.04 });
  });

  // ---- the ground: the streets' asphalt and the square's paving on the land, a strip of the frame cut into squares
  const G = L.ground, asph = rgb(...L.asphalt), sq = rgb(...L.square);
  const strip = (heap, a0, b0, a1, b1, up, tile, c, ragged) => {
    const na = Math.max(1, Math.round((a1 - a0) / G.step)), nb = Math.max(1, Math.round((b1 - b0) / G.step));
    const at = (i, j) => {
      // (a street's edge is broken: its outer corners wander in and out)
      const ea = ragged && (i === 0 || i === na) && nb > na ? (rnd(j * 7 + i + a0) - 0.5) * 2 * L.edge : 0, eb = ragged && (j === 0 || j === nb) && na > nb ? (rnd(i * 5 + j + b0) - 0.5) * 2 * L.edge : 0;
      const [x, z] = toMap(T, a0 + ((a1 - a0) * i) / na + ea, b0 + ((b1 - b0) * j) / nb + eb);
      return [x, W.groundAt(x, z) + up, z];
    };
    for (let i = 0; i < na; i++)
      for (let j = 0; j < nb; j++) {
        const q = [at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)], k = j => 0.86 + 0.2 * rnd(i * 3 + j * 11 + a0);
        // (the frame may be a mirror of the map: the face must look up)
        const upward = (q[1][0] - q[0][0]) * (q[2][2] - q[0][2]) - (q[1][2] - q[0][2]) * (q[2][0] - q[0][0]) < 0;
        const o = upward ? q : [q[0], q[3], q[2], q[1]];
        heap.quad(o[0], o[1], o[2], o[3], [0, 1, 0], o.map(v => [v[0] / tile, v[2] / tile]), o.map((v, n) => c.map(w => w * k(n))));
      }
  };
  const Mn = A.main, Sq = A.square, Sd = A.side, road = (W.roads.find(r => r.id === A.road) || { w: 10 }).w;
  strip(heaps.asphalt, -Mn.w / 2, road / 2 - 0.6, Mn.w / 2, Mn.to, G.street, L.tile.asphalt, asph, true);
  strip(heaps.asphalt, -Sd.to, Sq.b - Sd.w / 2, -Sq.side / 2, Sq.b + Sd.w / 2, G.street, L.tile.asphalt, asph, true);
  strip(heaps.asphalt, Sq.side / 2, Sq.b - Sd.w / 2, Sd.to, Sq.b + Sd.w / 2, G.street, L.tile.asphalt, asph, true);
  strip(heaps.concrete, -Sq.side / 2, Sq.b - Sq.side / 2, Sq.side / 2, Sq.b + Sq.side / 2, G.square, L.tile.square, sq, false);
  // (the main street's worn dashes, where they are left)
  const flat = (name, a, b, la, lb, up, tint = white) => {
    const c = [[a - la, b - lb], [a + la, b - lb], [a + la, b + lb], [a - la, b + lb]].map(([p, q]) => {
      const [x, z] = toMap(T, p, q);
      return [x, W.groundAt(x, z) + up, z];
    });
    const upward = (c[1][0] - c[0][0]) * (c[2][2] - c[0][2]) - (c[1][2] - c[0][2]) * (c[2][0] - c[0][0]) < 0, o = upward ? c : [c[0], c[3], c[2], c[1]], uv = cellUv(name);
    heaps.signs.quad(o[0], o[1], o[2], o[3], [0, 1, 0], upward ? [uv[0], uv[3], uv[2], uv[1]] : uv, [tint, tint, tint, tint]);
  };
  for (let b = 12, k = 0; b < Mn.to - 4; b += 6, k++) if (Math.abs(b - Sq.b) > Sq.side / 2 + 1 && rnd(k * 3 + 1) < 0.7) flat('dash', 0, b, 0.11, 1.4, G.dash, [0.8, 0.8, 0.76]);
  // ---- weeds along the streets' edges and round the square: two crossed cards a tuft
  const tuft = (a, b, k) => {
    const [x, z] = toMap(T, a, b), g = W.groundAt(x, z), hh = L.weeds.h[0] + rnd(k * 3) * (L.weeds.h[1] - L.weeds.h[0]), w = hh * 0.9, an = rnd(k * 7) * Math.PI, c = [1.15 + 0.3 * rnd(k), 1.25 + 0.25 * rnd(k + 1), 0.95];
    for (const t of [an, an + Math.PI / 2]) card('weeds', x - Math.cos(t) * w, z - Math.sin(t) * w, x + Math.cos(t) * w, z + Math.sin(t) * w, g - 0.03, g + hh, c);
  };
  let nw = 0;
  const edge = (a0, b0, a1, b1) => {
    const len = Math.hypot(a1 - a0, b1 - b0), n = Math.round((len / 100) * L.weeds.per);
    for (let i = 0; i < n; i++) {
      const t = rnd(nw * 13 + 5), off = (rnd(nw * 3 + 1) - 0.35) * 1.6;
      tuft(a0 + (a1 - a0) * t + (b1 === b0 ? 0 : off), b0 + (b1 - b0) * t + (b1 === b0 ? off : 0), nw++);
    }
  };
  for (const e of [-1, 1]) {
    edge((e * Mn.w) / 2, road / 2 + 2, (e * Mn.w) / 2, Sq.b - Sq.side / 2);
    edge((e * Mn.w) / 2, Sq.b + Sq.side / 2, (e * Mn.w) / 2, Mn.to);
    edge(e * (Sq.side / 2), Sq.b + (e * Sd.w) / 2, e * Sd.to, Sq.b + (e * Sd.w) / 2);
    edge(e * (Sq.side / 2), Sq.b - (e * Sd.w) / 2, e * Sd.to, Sq.b - (e * Sd.w) / 2);
  }
  for (let i = 0; i < 26; i++) tuft((rnd(i * 5 + 2) - 0.5) * Sq.side * 0.96, Sq.b + (rnd(i * 9 + 4) - 0.5) * Sq.side * 0.96, nw++); // (through the square's cracks)

  // ---- the meshes: a material each
  const lam = (map, more) => new THREE.MeshLambertMaterial({ map, vertexColors: true, ...more });
  const under = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
  const out = [
    heaps.plaster.mesh(lam(pics.plaster), 'atown-plaster', true), heaps.concrete.mesh(lam(pics.concrete), 'atown-concrete', true), heaps.rust.mesh(lam(pics.rust), 'atown-rust', true),
    heaps.rubble.mesh(lam(pics.rubble), 'atown-rubble', true), heaps.planks.mesh(lam(pics.planks), 'atown-planks', true), heaps.tiles.mesh(lam(pics.tiles, { side: THREE.DoubleSide }), 'atown-tiles', false),
    heaps.asphalt.mesh(lam(pics.asphalt, under), 'atown-asphalt', false), heaps.signs.mesh(lam(pics.signs, { alphaTest: 0.5, side: THREE.DoubleSide }), 'atown-signs', false),
  ];
  return out.filter(m => m.geometry.attributes.position.count > 0);
}

/** The town's meshes, its files fetched: none on a map with no such town. @param W  the map @returns {Promise<THREE.Mesh[]>} */
export async function atownView(W) {
  if (!W.atown) return [];
  const pics = {}, wait = [];
  for (const [k, file] of Object.entries(PICS))
    wait.push(stream.pic(DIR + file, PRIO.near).then(tex => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.flipY = false; // (the model's own way of counting a picture's rows: glTF's)
      if (k !== 'signs') tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.anisotropy = 4;
      pics[k] = tex;
    }, () => (pics[k] = null)));
  const [gltf, cells] = await Promise.all([stream.glb(MODEL, PRIO.near).catch(() => null), stream.json(CELLS, PRIO.near).catch(() => null)]);
  await Promise.all(wait);
  const meshes = atownMeshes(W, pics, gltf, cells || {});
  await Promise.all(Object.values(pics).map(tex => (tex ? stream.send(tex) : null)));
  return meshes;
}
