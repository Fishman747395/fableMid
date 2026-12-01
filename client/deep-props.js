// The things of a deep dungeon on the page (client/deep-view.js draws the rock; the look by its key: deep-look.js):
// what its theme puts by its walls and in its halls (the Casemates' powder kegs, crates and cannons; the Labyrinth's
// amber and resin; the flooded mines' pools, timber, glowing caps and carts; the crystal caves' ice and icicles; the
// barrows' bones, stone idols and embers; the throne's braziers and cracks of fire), and its lamps on the walls. Where
// each stands is the page's own, from a stream seeded by the dungeon's key: the same on every machine. They are
// decoration: no wall of the Sim's (she and the creatures go through them; they stand by the walls, out of the way).
// Each thing is lit as it is built by the dungeon's baked light; a square of the map's things is one shape.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/addons/utils/BufferGeometryUtils.js';
import { rng } from '../shared/noise.js';

// The look (m, colours): how far apart along the walls a thing stands, and in the halls; the lamps' height on the wall
const PLACE = { wall: 16, hall: 30, stand: 22, lamp: 3.4, hallRoom: 2 }; // stand: m between two fire-bowls on pillars in a hall; hallRoom: cells of floor all round a thing of a hall
const C = {
  wood: 0x7a5232, darkWood: 0x4e3420, iron: 0x3c3836, band: 0x55504a, bone: 0xd8d0bc, stone: 0x8a8680, amber: 0xffa21a, resin: 0xc06a10,
  ice: 0xa8dcff, frost: 0xe8f4ff, cap: 0x5cff9a, stem: 0xd8f0d0, water: 0x163238, ember: 0xff5a1a, lava: 0xff4a10, clay: 0x8a5a3a,
};

/** A dungeon's cells: floor or not, by the wall, open all round. @param d  a dungeon of the map */
function cells(d) {
  const { w, h, floor } = d, isF = (i, j) => i >= 0 && j >= 0 && i < w && j < h && floor[j * w + i] === 1;
  const open = (i, j, r) => {
    for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) if (!isF(i + a, j + b)) return false;
    return true;
  };
  /** The way to the rock from a floor cell by it (one of four), or null: none by it. */
  const wallBy = (i, j) => (!isF(i + 1, j) ? [1, 0] : !isF(i - 1, j) ? [-1, 0] : !isF(i, j + 1) ? [0, 1] : !isF(i, j - 1) ? [0, -1] : null);
  return { isF, open, wallBy, mid: (i, j) => ({ x: d.x0 + (i + 0.5) * d.cell, z: d.z0 + (j + 0.5) * d.cell }) };
}

/**
 * Where a dungeon's lamps and things stand: [{kind, x, z, yaw, s, by?}] and the lights they bake into the rock
 * ([{x, y, z, glow?}]). Nothing in a gate's cells, nothing within 8 m of its way out or of the chest.
 * @param d  a dungeon of the map @param look  its DEEP_LOOK
 */
export function thingsOf(d, look) {
  const R = rng([...d.id].reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7) >>> 0), { isF, open, wallBy, mid } = cells(d);
  const things = [], lamps = [], lights = [], taken = new Map(), SQ = 32; // (m: the squares of what stands, no smaller than the widest spacing asked)
  const near = (x, z, r) => {
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const p of taken.get((Math.floor(x / SQ) + a) * 100000 + Math.floor(z / SQ) + b) || []) if (Math.hypot(p.x - x, p.z - z) < r) return true;
    return false;
  };
  const take = p => (taken.get(Math.floor(p.x / SQ) * 100000 + Math.floor(p.z / SQ)) || taken.set(Math.floor(p.x / SQ) * 100000 + Math.floor(p.z / SQ), []).get(Math.floor(p.x / SQ) * 100000 + Math.floor(p.z / SQ))).push(p);
  const clear = (x, z) => Math.hypot(x - d.out.x, z - d.out.z) > 8 && Math.hypot(x - d.chest.x, z - d.chest.z) > 8 && Math.hypot(x - d.ent.x, z - d.ent.z) > 6;
  const inGate = (i, j) => d.seal[j * d.w + i] % 2 === 1;
  const wallKinds = look.things.filter(k => !HALL.has(k)), hallKinds = look.things.filter(k => HALL.has(k));
  // (lamps first, along the walls every look.every m; then the things by the walls, then in the halls)
  for (let j = 1; j < d.h - 1; j++)
    for (let i = 1; i < d.w - 1; i++) {
      if (!isF(i, j) || inGate(i, j)) continue;
      const wb = wallBy(i, j);
      if (!wb) continue;
      const p = mid(i, j), yaw = Math.atan2(-wb[0], -wb[1]); // (it looks into the room)
      if (!clear(p.x, p.z)) continue;
      if (!lamps.some(q => Math.abs(q.x - p.x) < look.every && Math.abs(q.z - p.z) < look.every && Math.hypot(q.x - p.x, q.z - p.z) < look.every) && R() < 0.5) {
        const L = { kind: 'lamp', x: p.x + wb[0] * d.cell * 0.42, z: p.z + wb[1] * d.cell * 0.42, yaw, s: 1 };
        lamps.push(L);
        lights.push({ x: L.x - wb[0] * 0.3, y: d.y + PLACE.lamp + 0.4, z: L.z - wb[1] * 0.3 });
        continue;
      }
      if (wallKinds.length && R() < 0.35 && !near(p.x, p.z, PLACE.wall)) {
        const kind = wallKinds[Math.floor(R() * wallKinds.length)], at = { kind, x: p.x + wb[0] * d.cell * 0.18, z: p.z + wb[1] * d.cell * 0.18, yaw, s: 0.8 + R() * 0.5, by: wb };
        things.push(at);
        take(at);
        if (GLOWS.has(kind)) lights.push({ x: at.x, y: d.y + 1.2, z: at.z, glow: true });
      }
    }
  // (a hall's light: a fire-bowl on a pillar every PLACE.stand m, its fire the dungeon's lamps' colour)
  for (let j = 3; j < d.h - 3; j += 2)
    for (let i = 3; i < d.w - 3; i += 2) {
      if (!open(i, j, PLACE.hallRoom) || inGate(i, j) || R() > 0.5) continue;
      const p = mid(i, j);
      if (!clear(p.x, p.z) || lamps.some(q => q.kind === 'stand' && Math.abs(q.x - p.x) < PLACE.stand && Math.abs(q.z - p.z) < PLACE.stand) || near(p.x, p.z, 6)) continue;
      const L = { kind: 'stand', x: p.x, z: p.z, yaw: R() * Math.PI * 2, s: 1 };
      lamps.push(L);
      take(L);
      lights.push({ x: p.x, y: d.y + 3.4, z: p.z });
    }
  if (hallKinds.length)
    for (let j = 3; j < d.h - 3; j += 2)
      for (let i = 3; i < d.w - 3; i += 2) {
        if (!open(i, j, PLACE.hallRoom) || inGate(i, j) || R() > 0.3) continue;
        const p = mid(i, j);
        if (!clear(p.x, p.z) || near(p.x, p.z, PLACE.hall)) continue;
        const kind = hallKinds[Math.floor(R() * hallKinds.length)], at = { kind, x: p.x, z: p.z, yaw: R() * Math.PI * 2, s: 0.8 + R() * 0.5 };
        things.push(at);
        take(at);
        if (GLOWS.has(kind)) lights.push({ x: at.x, y: d.y + 1.2, z: at.z, glow: true });
      }
  return { things, lamps, lights };
}

// the kinds that stand in a hall (else by a wall), and those with a light of their own (their glow is baked into the rock)
const HALL = new Set(['cannons', 'pools', 'idols', 'braziers', 'lava', 'carts', 'urns']);
const GLOWS = new Set(['amber', 'ice', 'caps', 'embers', 'braziers', 'lava']);

// ---- the shapes of a kind: pieces [geometry, colour, own light] around its foot (x across, z out from the wall)
const cyl = (r0, r1, h, n = 7) => new THREE.CylinderGeometry(r0, r1, h, n, 1, n < 6);
const at = (g, x, y, z, rx = 0, ry = 0, rz = 0) => g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
const SHAPES = {
  kegs: R => {
    const out = [];
    for (let k = 0, n = 2 + Math.floor(R() * 3); k < n; k++) {
      const x = (k - (n - 1) / 2) * 1.0, lying = R() < 0.3;
      out.push([lying ? at(cyl(0.42, 0.42, 1.0), x, 0.42, -0.2, 0, 0, Math.PI / 2) : at(cyl(0.38, 0.44, 1.05), x, 0.52, -0.25), C.wood, 0]);
      if (!lying) out.push([at(cyl(0.45, 0.45, 0.08, 10), x, 0.75, -0.25), C.band, 0], [at(cyl(0.45, 0.45, 0.08, 10), x, 0.25, -0.25), C.band, 0]);
    }
    if (R() < 0.5) out.push([at(cyl(0.36, 0.4, 0.95), 0.2, 1.55, -0.3), C.wood, 0]); // (one on top)
    return out;
  },
  crates: R => {
    const out = [], n = 1 + Math.floor(R() * 3);
    for (let k = 0; k < n; k++) {
      const s = 0.8 + R() * 0.4;
      out.push([at(new THREE.BoxGeometry(s, s, s), (k - (n - 1) / 2) * 1.1, s / 2 + (k === 2 ? 1 : 0), -0.3, 0, R() * 0.4), C.darkWood, 0]);
    }
    return out;
  },
  cannons: () => [
    [at(new THREE.BoxGeometry(1.2, 0.5, 1.8), 0, 0.45, 0), C.darkWood, 0],
    [at(cyl(0.3, 0.22, 2.6, 10), 0, 0.95, 0.5, Math.PI / 2 - 0.12), C.iron, 0],
    ...[-1, 1].map(s => [at(cyl(0.42, 0.42, 0.14, 12), s * 0.68, 0.42, 0, 0, 0, Math.PI / 2), C.darkWood, 0]),
    [at(new THREE.SphereGeometry(0.2, 6, 4), 0.9, 0.2, 1.4), C.iron, 0],
  ],
  amber: R => {
    const out = [];
    for (let k = 0; k < 3 + Math.floor(R() * 3); k++) out.push([at(new THREE.OctahedronGeometry(0.4, 0).scale(1, 2.4, 1), (R() - 0.5) * 1.6, 0.6 + R() * 0.8, -0.3 + R() * 0.4, (R() - 0.5) * 0.6, R() * 3, (R() - 0.5) * 0.6), C.amber, 0.9]);
    return out;
  },
  resin: R => [[at(new THREE.SphereGeometry(0.9, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.4, 0.5, 1), (R() - 0.5), 0, -0.2), C.resin, 0.25]],
  urns: R => {
    const out = [];
    for (let k = 0; k < 2 + Math.floor(R() * 3); k++) out.push([at(new THREE.LatheGeometry([[0, 0], [0.3, 0.05], [0.42, 0.45], [0.3, 0.85], [0.2, 1], [0.24, 1.1]].map(([a, b]) => new THREE.Vector2(a, b)), 8), Math.cos(k * 2.1) * 1.2, 0, Math.sin(k * 2.1) * 1.2), C.clay, 0]);
    return out;
  },
  pools: R => [[at(new THREE.CircleGeometry(3 + R() * 3, 14).scale(1, 0.6 + R() * 0.4, 1), 0, 0.04, 0, -Math.PI / 2), C.water, 0.05]],
  timber: () => [
    [at(new THREE.BoxGeometry(0.34, 5, 0.34), -2.3, 2.5, -0.2), C.wood, 0],
    [at(new THREE.BoxGeometry(0.34, 5, 0.34), 2.3, 2.5, -0.2), C.wood, 0],
    [at(new THREE.BoxGeometry(5.2, 0.4, 0.4), 0, 5.1, -0.2), C.wood, 0],
  ],
  caps: R => {
    const out = [];
    for (let k = 0; k < 4 + Math.floor(R() * 4); k++) {
      const x = (R() - 0.5) * 1.8, z = (R() - 0.5) * 1.2, s = 0.6 + R() * 1.1;
      out.push([at(cyl(0.06 * s, 0.09 * s, 0.45 * s, 5), x, 0.22 * s, z), C.stem, 0.3], [at(new THREE.SphereGeometry(0.3 * s, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), x, 0.42 * s, z), C.cap, 1]);
    }
    return out;
  },
  carts: () => [
    [at(cyl(0.95, 0.7, 0.9, 4).scale(1, 1, 1.4), 0, 0.85, 0, 0, Math.PI / 4), C.iron, 0],
    ...[[-0.62, -0.7], [0.62, -0.7], [-0.62, 0.7], [0.62, 0.7]].map(([x, z]) => [at(cyl(0.28, 0.28, 0.12, 10), x, 0.28, z, 0, 0, Math.PI / 2), C.iron, 0]),
  ],
  ice: R => {
    const out = [];
    for (let k = 0; k < 4 + Math.floor(R() * 4); k++) out.push([at(new THREE.OctahedronGeometry(0.5, 0).scale(1, 2.8 + R() * 1.5, 1), (R() - 0.5) * 2.2, 1 + R() * 0.6, -0.4 + R() * 0.6, (R() - 0.5) * 0.7, R() * 3, (R() - 0.5) * 0.7), k % 2 ? C.ice : C.frost, 0.8]);
    return out;
  },
  icicles: R => {
    const out = [];
    for (let k = 0; k < 5 + Math.floor(R() * 4); k++) {
      const l = 1.2 + R() * 2.4;
      out.push([at(new THREE.ConeGeometry(0.18 + R() * 0.2, l, 6), (R() - 0.5) * 2.4, 11.6 - l / 2, -0.4 + R() * 0.6, Math.PI), C.frost, 0.35]);
    }
    return out;
  },
  bones: R => {
    const out = [];
    for (let k = 0; k < 4 + Math.floor(R() * 5); k++) out.push([at(cyl(0.05, 0.05, 0.5 + R() * 0.5, 5), (R() - 0.5) * 1.6, 0.06, (R() - 0.5) * 1.2, Math.PI / 2, R() * 3), C.bone, 0.1]);
    out.push([at(new THREE.SphereGeometry(0.18, 7, 5).scale(1, 1.1, 1.25), (R() - 0.5) * 0.8, 0.17, 0), C.bone, 0.1]);
    return out;
  },
  idols: R => [
    [at(new THREE.BoxGeometry(1.1, 3.2, 0.9), 0, 1.6, 0, 0, 0, (R() - 0.5) * 0.08), C.stone, 0],
    [at(new THREE.SphereGeometry(0.62, 8, 6).scale(1, 1.15, 0.9), 0, 3.6, 0), C.stone, 0],
    [at(new THREE.BoxGeometry(1.6, 0.4, 1.3), 0, 0.2, 0), C.stone, 0],
  ],
  embers: R => {
    const out = [];
    for (let k = 0; k < 5 + Math.floor(R() * 5); k++) out.push([at(new THREE.DodecahedronGeometry(0.12 + R() * 0.12, 0), (R() - 0.5) * 1.6, 0.08, (R() - 0.5) * 1.2), C.ember, 1.2]);
    out.push([at(new THREE.CircleGeometry(1.1, 10), 0, 0.03, 0, -Math.PI / 2), 0x2a2220, 0]);
    return out;
  },
  braziers: () => [
    ...[0, 2.1, 4.2].map(a => [at(cyl(0.05, 0.05, 1.3, 4), Math.sin(a) * 0.35, 0.6, Math.cos(a) * 0.35, Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3), C.iron, 0]),
    [at(cyl(0.6, 0.3, 0.4, 10), 0, 1.35, 0), C.iron, 0],
    [at(new THREE.ConeGeometry(0.45, 1.1, 7), 0, 2.0, 0), C.lava, 1.4],
  ],
  lava: R => {
    const out = [];
    let x = 0, z = 0, a = R() * 6.28;
    for (let k = 0; k < 6; k++) {
      const l = 1.2 + R() * 1.6;
      out.push([at(new THREE.PlaneGeometry(0.22 + R() * 0.2, l), x + Math.sin(a) * l / 2, 0.035, z + Math.cos(a) * l / 2, -Math.PI / 2, 0, -a), C.lava, 1.3]);
      x += Math.sin(a) * l;
      z += Math.cos(a) * l;
      a += (R() - 0.5) * 1.4;
    }
    return out;
  },
  stand: (R, look) => [
    [at(cyl(0.34, 0.42, 2.7, 6), 0, 1.35, 0), C.stone, 0],
    [at(cyl(0.62, 0.3, 0.42, 8), 0, 2.85, 0), C.iron, 0],
    [at(new THREE.ConeGeometry(0.42, 1.0, 7), 0, 3.5, 0), new THREE.Color(look.lamp.c[0], look.lamp.c[1], look.lamp.c[2]).getHex(), 0.8],
  ],
  lamp: () => [
    [at(new THREE.BoxGeometry(0.12, 0.7, 0.5), 0, 3.05, 0.05), C.iron, 0],
    [at(new THREE.ConeGeometry(0.16, 0.5, 6), 0, 3.6, -0.18), 0xffb050, 1.6],
  ],
};

/**
 * The things and lamps of a dungeon as shapes, a square of the map's (`tile` cells a side) one shape, each lit as it
 * is put. @param d  the dungeon @param {{things:any[], lamps:any[]}} T  thingsOf's @param lit  the baked light
 * @param look  its DEEP_LOOK @param {number} tile @returns {Map<number, THREE.BufferGeometry>}  a square's number (j * columns + i) → its shape
 */
export function thingShapes(d, T, lit, look, tile) {
  const R = rng(0x5eed ^ d.i), per = new Map(), cols = Math.ceil(d.w / tile), base = new THREE.Color(), out = new THREE.Color(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  for (const t of [...T.lamps, ...T.things]) {
    const key = Math.floor((t.z - d.z0) / d.cell / tile) * cols + Math.floor((t.x - d.x0) / d.cell / tile);
    for (const [geo, color, own] of SHAPES[t.kind](R, look)) {
      const g = geo.index ? geo.toNonIndexed() : geo;
      g.applyMatrix4(m4.compose(v.set(t.x, d.y, t.z), q.setFromAxisAngle(UP, t.yaw), sc.set(t.s, t.kind === 'lamp' || t.kind === 'stand' || t.kind === 'icicles' || t.kind === 'timber' ? 1 : t.s, t.s))); // (what hangs or stands to the ceiling keeps its height)
      const p = g.attributes.position, c = new Float32Array(p.count * 3);
      base.set(color);
      for (let k = 0; k < p.count; k++) {
        lit(p.getX(k), p.getY(k), p.getZ(k), base, out);
        c.set([out.r + base.r * own, out.g + base.g * own, out.b + base.b * own], k * 3);
      }
      g.setAttribute('color', new THREE.BufferAttribute(c, 3));
      g.deleteAttribute('normal');
      g.deleteAttribute('uv');
      (per.get(key) || per.set(key, []).get(key)).push(g);
    }
  }
  const shapes = new Map();
  for (const [key, list] of per) shapes.set(key, mergeGeometries(list));
  return shapes;
}
