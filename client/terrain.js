// The ground of the 8x8 km world, loaded in 256 m chunks around the camera (like GTA streams its map):
// a height-mapped mesh with land colours, plus the trees, rocks, shrubs and reeds of the chunk as instanced meshes.
// Everything comes from the shared world functions, so it matches what the simulation collides with.
import * as THREE from 'three';
import { MESH_STEP } from '../shared/world/util.js';
import { farShapes, nearPlants } from './plants.js';
import { groundOf } from './island-ground.js';

// the grid is the one the simulation stands on (World.groundAt interpolates these very triangles)
const CH = 256, STEP = MESH_STEP, NV = CH / STEP + 1;
export const LOAD_R = 950, UNLOAD_R = 1200, VEG_R = 650;

const col = hex => new THREE.Color().setHex(hex); // sRGB hex -> linear
// How the ground's colour wanders. fine: the grain (a share of the colour, a few metres across); patch: the size of the broad
// patches (m); broad: how much lighter or darker a patch is (a share); warm: how much warmer or cooler (red up, blue down)
const GROUND = { fine: 0.035, patch: 150, broad: 0.12, warm: 0.06 };
const TAU = Math.PI * 2;
export const LAND = {
  fields: col(0x6f9a52), hills: col(0x83a057), forest: col(0x3f5c33), swamp: col(0x4d5a39), steppe: col(0xb5a46a), mountains: col(0x7d8a55),
  taiga: col(0x35553a), canyon: col(0xb5653c), desert: col(0xd9c38a), coast: col(0x98b062), // the new lands
};
const BEACH = col(0xe3d3a0), SEABED = col(0xb8a678), BANK = col(0x7b6a4a), RED = col(0x9c4a2c);
const CLIFF = col(0x7a7062), SNOW = col(0xeef2f7);
const DIRT = col(0x8f8259), MUD = col(0x4d4234), SAND = col(0xcbb88a), ROCKY = col(0x8a8270), CITY = col(0x3a3d42);
export const GROUND_COLOURS = { BEACH, SEABED, CLIFF, SNOW, ROCKY, RED }; // (the land seen from afar wears the same: client/island.js)
// The farmland: patches of crops, ploughed earth, hay and meadow over the fields and the steppe
const PATCH = [col(0x7fa64e), col(0x5e8a3e), col(0xc9b25a), col(0x8a6e48), col(0xa3b45a), col(0x6f9a52)];
const patchHash = (a, b) => {
  let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const ARENA = { scrap: col(0x6e5f4a), pool: col(0x4a4030), kurgan: col(0x9c8a5a), summit: col(0x5a5260) };

// ---------- the plant and rock shapes: Blender models (client/plants.js); these primitives stand in until they have loaded ----------
function part(geo, hex, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1 } = {}) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)));
  const c = col(hex), n = g.attributes.position.count, cs = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) cs.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(cs, 3));
  g.deleteAttribute('uv');
  return g;
}
function merge(parts) {
  const total = parts.reduce((s, g) => s + g.attributes.position.count, 0);
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), cs = new Float32Array(total * 3);
  let o = 0;
  for (const g of parts) {
    g.computeVertexNormals();
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    cs.set(g.attributes.color.array, o * 3);
    o += g.attributes.position.count;
  }
  const m = new THREE.BufferGeometry();
  m.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  m.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  m.setAttribute('color', new THREE.BufferAttribute(cs, 3));
  return m;
}
export const plantShapes = () => farShapes(primitiveShapes);
function primitiveShapes() {
  const trunk = (r0, r1, h) => {
    const g = new THREE.CylinderGeometry(r0, r1, h, 6);
    g.translate(0, h / 2, 0);
    return g;
  };
  const cone = (r, h) => {
    const g = new THREE.ConeGeometry(r, h, 7);
    g.translate(0, h / 2, 0);
    return g;
  };
  return {
    oak: merge([part(trunk(0.18, 0.26, 3.2), 0x5b3a22), part(new THREE.IcosahedronGeometry(1, 0), 0x4a8a3c, { y: 4.4, sx: 2.4, sy: 2.1, sz: 2.4 }),
      part(new THREE.IcosahedronGeometry(1, 0), 0x56963f, { x: 0.9, y: 5.5, z: 0.4, sx: 1.3, sy: 1.2, sz: 1.3 })]),
    pine: merge([part(trunk(0.16, 0.24, 2.2), 0x4a3020), part(cone(1.9, 4.6), 0x2f5a32, { y: 1.5 }), part(cone(1.3, 3.4), 0x356b3a, { y: 4.2 })]),
    dead: merge([part(trunk(0.1, 0.22, 5.2), 0x4a4036), part(trunk(0.05, 0.09, 2), 0x4a4036, { y: 3.1, rz: 0.9 }),
      part(trunk(0.05, 0.08, 1.6), 0x4a4036, { y: 2.4, rz: -1.0, ry: 1.2 }), part(trunk(0.04, 0.07, 1.4), 0x4a4036, { y: 4.1, rx: 0.8, ry: 2.4 })]),
    shrub: merge([part(new THREE.IcosahedronGeometry(1, 0), 0x7a8a40, { y: 0.45, sx: 1.1, sy: 0.75, sz: 1.1 }),
      part(new THREE.IcosahedronGeometry(1, 0), 0x8a9448, { x: 0.6, y: 0.4, z: 0.3, sx: 0.7, sy: 0.55, sz: 0.7 })]),
    reed: merge([0, 1, 2, 3, 4, 5].map(k => part(cone(0.06, 1.7), k % 2 ? 0x8a9a4a : 0x7a8a3a, { x: Math.cos(k * 1.1) * 0.35, z: Math.sin(k * 1.1) * 0.35, rx: Math.cos(k) * 0.15, rz: Math.sin(k) * 0.15 }))),
    rock: merge([part(new THREE.DodecahedronGeometry(1, 0), 0x8a8a85, { y: 0.25, sx: 0.75, sy: 0.6, sz: 0.75 })]),
    // The new lands: palms on the coast, cacti in the desert, birches in the taiga
    palm: merge([
      part(trunk(0.16, 0.28, 7), 0x8a6a48, { rz: 0.08 }),
      ...[0, 1, 2, 3, 4, 5, 6].map(k => part(new THREE.BoxGeometry(0.5, 0.06, 3.4), k % 2 ? 0x3f8a3a : 0x4f9a40, { x: Math.sin((k * Math.PI * 2) / 7) * 1.5, y: 6.9, z: Math.cos((k * Math.PI * 2) / 7) * 1.5, ry: (k * Math.PI * 2) / 7, rx: 0.35 })),
      part(new THREE.IcosahedronGeometry(0.35, 0), 0x6b4a2a, { x: 0.25, y: 6.8 }),
    ]),
    cactus: merge([part(trunk(0.32, 0.36, 3.2), 0x4f7a3a), part(trunk(0.2, 0.22, 1.3), 0x4f7a3a, { x: 0.55, y: 1.2, rz: -0.25 }), part(trunk(0.18, 0.2, 1.1), 0x4f7a3a, { x: -0.5, y: 1.6, rz: 0.3 })]),
    birch: merge([part(trunk(0.12, 0.18, 4.6), 0xe8e4da), part(new THREE.IcosahedronGeometry(1, 0), 0x7aa84a, { y: 5, sx: 1.6, sy: 2.2, sz: 1.6 })]),
  };
}

export class Terrain {
  constructor(scene, W) {
    this.scene = scene;
    this.W = W;
    this.chunks = new Map();
    this.loadR = LOAD_R; // the camera high up on a mountain sees further: main.js raises it
    this.isle = W.island ? groundOf(W) : null; // (the island's ground is its lands' own, colours and pictures: island-ground.js)
    this.mat = this.isle ? this.isle.material : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96 });
    this.vegMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });
    this.shapes = plantShapes();
    // one index buffer for every chunk (they all have the same grid)
    const idx = [];
    for (let j = 0; j < NV - 1; j++)
      for (let i = 0; i < NV - 1; i++) {
        const a = j * NV + i, b = a + 1, c = a + NV, d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
    this.index = new THREE.BufferAttribute(new Uint16Array(idx), 1);
  }
  key(ix, iz) {
    return ix * 1000 + iz;
  }
  // keeps the chunks around (fx, fz): builds the missing ones nearest first within a time budget, drops the far ones
  update(fx, fz, budgetMs = 6, all = false) {
    const t0 = performance.now(), W = this.W, LR = this.loadR, R = Math.ceil(LR / CH) + 1, VR = this.vegR || VEG_R; // (vegR: the graphics settings)
    const want = [];
    const ci = Math.floor(fx / CH), cj = Math.floor(fz / CH);
    for (let i = ci - R; i <= ci + R; i++)
      for (let j = cj - R; j <= cj + R; j++) {
        const cx = (i + 0.5) * CH, cz = (j + 0.5) * CH;
        if (Math.abs(cx) > W.edge + CH || Math.abs(cz) > W.edge + CH) continue;
        const d = Math.hypot(cx - fx, cz - fz);
        if (d > LR) continue;
        const k = this.key(i, j), c = this.chunks.get(k);
        if (!c) want.push({ i, j, d, k, veg: d < VR });
        else if (!c.veg && d < VR) want.push({ i, j, d, k, veg: true, add: c });
      }
    want.sort((a, b) => a.d - b.d);
    // the grass ring (its own, smaller): one chunk a frame at most
    const GR = this.grassR ?? 240;
    if (GR > 0)
      for (const c of [...this.chunks.values()].sort((a, b) => Math.hypot(a.cx - fx, a.cz - fz) - Math.hypot(b.cx - fx, b.cz - fz))) {
        if (!c.grass && Math.hypot(c.cx - fx, c.cz - fz) < GR + CH * 0.5) {
          this.addGrass(c);
          break;
        }
      }
    for (const c of this.chunks.values()) if (c.grass && (GR <= 0 || Math.hypot(c.cx - fx, c.cz - fz) > GR + CH * 0.5 + 120)) this.dropGrass(c);
    for (const w of want) {
      if (w.add) this.addVeg(w.add);
      else {
        const c = this.build(w.i, w.j);
        this.chunks.set(w.k, c);
        if (w.veg) this.addVeg(c);
      }
      if (!all && performance.now() - t0 > budgetMs) break;
    }
    nearPlants.update(this.scene, fx, fz);
    for (const [k, c] of this.chunks) {
      const d = Math.hypot(c.cx - fx, c.cz - fz);
      if (d > LR + UNLOAD_R - LOAD_R) {
        this.drop(c);
        this.chunks.delete(k);
      } else if (c.veg && d > VR + 160) this.dropVeg(c);
    }
    return want.length;
  }
  build(i, j) {
    const W = this.W, x0 = i * CH, z0 = j * CH, N2 = NV + 2;
    // heights on the grid plus one ring around it (for the normals at the seams)
    const H = new Float32Array(N2 * N2);
    for (let b = 0; b < N2; b++) for (let a = 0; a < N2; a++) H[b * N2 + a] = W.meshHeightAt(x0 + (a - 1) * STEP, z0 + (b - 1) * STEP); // (sunk under the stadium, which draws its own ground)
    const pos = new Float32Array(NV * NV * 3), nor = new Float32Array(NV * NV * 3), cs = new Float32Array(NV * NV * 3);
    // the features that colour this chunk
    const pad = 120, inBox = o => o.x > x0 - pad && o.x < x0 + CH + pad && o.z > z0 - pad && o.z < z0 + CH + pad;
    const camps = W.camps.filter(inBox), ponds = W.ponds.filter(o => o.x > x0 - o.wr - 30 && o.x < x0 + CH + o.wr + 30 && o.z > z0 - o.wr - 30 && o.z < z0 + CH + o.wr + 30);
    const villages = W.villages.filter(o => o.x > x0 - 200 && o.x < x0 + CH + 200 && o.z > z0 - 200 && o.z < z0 + CH + 200);
    const arenas = W.arenas.filter(o => o.x > x0 - 150 && o.x < x0 + CH + 150 && o.z > z0 - 150 && o.z < z0 + CH + 150);
    const c = new THREE.Color(), tmp = new THREE.Color();
    const outer = W.inner && Math.max(Math.abs(x0 + CH / 2), Math.abs(z0 + CH / 2)) > W.inner - CH * 2; // (the new lands' colours)
    const isle = this.isle;
    for (let b = 0; b < NV; b++)
      for (let a = 0; a < NV; a++) {
        const x = x0 + a * STEP, z = z0 + b * STEP, k = b * NV + a, hk = (b + 1) * N2 + (a + 1), h = H[hk];
        pos[k * 3] = x;
        pos[k * 3 + 1] = h;
        pos[k * 3 + 2] = z;
        const nx = H[hk - 1] - H[hk + 1], nz = H[hk - N2] - H[hk + N2], ny = 2 * STEP, l = Math.hypot(nx, ny, nz);
        nor[k * 3] = nx / l;
        nor[k * 3 + 1] = ny / l;
        nor[k * 3 + 2] = nz / l;
        if (isle) {
          isle.colour(c, x, z, h, Math.hypot(nx, nz) / (2 * STEP)).toArray(cs, k * 3);
          continue;
        }
        // land colour, blended across borders
        const w = W.biomeW(x, z);
        c.setRGB(0, 0, 0);
        for (const land in w) if (w[land] > 0.001) c.add(tmp.copy(LAND[land]).multiplyScalar(w[land]));
        const slope = Math.hypot(nx, nz) / (2 * STEP);
        const farm = (w.fields || 0) + (w.steppe || 0) * 0.6 + (w.hills || 0) * 0.35;
        if (farm > 0.15 && slope < 0.15) {
          const u = Math.floor((x * 0.8 + z * 0.6) / 74), v = Math.floor((-x * 0.6 + z * 0.8) / 48), hsh = patchHash(u, v);
          if (hsh < 0.7) c.lerp(PATCH[(hsh * 1000) % PATCH.length | 0], Math.min(0.55, farm * 0.6));
        }
        if (slope > 0.18) c.lerp(ROCKY, Math.min(0.55, (slope - 0.18) * 2.5));
        // the mountains: bare rock on the walls, the snow cap (its edge wanders; on the ledges it lies lower than on the walls)
        if (w.mountains > 0.05) {
          if (slope > 0.6) c.lerp(CLIFF, Math.min(1, (slope - 0.6) * 1.4) * w.mountains);
          const sn = W.mountain.snow + 12 * Math.sin(x * 0.021 + z * 0.013) + 8 * Math.sin(x * 0.057 - z * 0.041) + slope * 25;
          if (h > sn - 18) c.lerp(SNOW, Math.min(1, (h - sn + 18) / 18));
        }
        // villages, arenas, camps, shores, the city
        for (const v of villages) {
          const d = Math.hypot(x - v.x, z - v.z);
          if (d < 95) c.lerp(DIRT, (1 - Math.max(0, (d - 60) / 35)) * 0.75);
        }
        for (const ar of arenas) {
          const d = Math.hypot(x - ar.x, z - ar.z);
          if (d < ar.r + 22) c.lerp(ARENA[ar.kind], Math.min(1, (ar.r + 22 - d) / 14));
        }
        for (const cp of camps) {
          const d = Math.hypot(x - cp.x, z - cp.z);
          if (d < 12) c.lerp(cp.zone === 'steppe' ? SAND : cp.zone === 'forest' || cp.zone === 'swamp' ? MUD : DIRT, Math.min(1, (12 - d) / 4) * 0.85);
        }
        for (const p of ponds) {
          const d = Math.hypot(x - p.x, z - p.z);
          if (d < p.wr + 6) c.lerp(p.lake ? SAND : MUD, Math.min(1, (p.wr + 6 - d) / 6));
        }
        let paved = false;
        if (Math.abs(x) < W.cityR + 4 && Math.abs(z) < W.cityR + 4 && W.inCity(x, z, 3)) c.copy(CITY), (paved = true);
        // the rivers' banks (one of them starts in the old lands)
        if (W.rivers && W.rivers.length) {
          const rv = W.riverAt(x, z, 6);
          if (rv) c.lerp(BANK, Math.min(1, (rv.r.w / 2 + 6 - rv.d) / 6) * 0.8);
        }
        // the new lands: the beach and the sea floor, the cities and the docks, the canyons' red walls
        if (outer) {
          if (w.coast > 0.05 || h < 1) {
            if (h < -0.5) c.copy(SEABED);
            else if (h < 2.4) c.lerp(BEACH, Math.min(1, (2.4 - h) / 1.2));
          }
          if (w.canyon > 0.3 && slope > 0.35) c.lerp(RED, Math.min(1, (slope - 0.35) * 2) * w.canyon);
          for (let ci = 1; ci < W.cities.length; ci++) {
            const C = W.cities[ci];
            if (C.inside(x, z, 4) || (C.docks && Math.abs(x - C.docks.x) < C.docks.hx + 3 && Math.abs(z - C.docks.z) < C.docks.hz + 3)) c.copy(CITY), (paved = true);
          }
        }
        // noise so big fields are not one flat colour: a fine grain everywhere, and off the paving broad patches of lighter
        // and darker, warmer and cooler ground (GROUND)
        let nn = (Math.sin(x * 0.173 + z * 0.091) + Math.sin(x * 0.051 - z * 0.137)) * GROUND.fine + 1, warm = 0;
        if (!paved) {
          const q = TAU / GROUND.patch;
          nn += (Math.sin(x * q + z * q * 0.47 + 1.7) * Math.sin(z * q * 0.83 - x * q * 0.31) + 0.5 * Math.sin(x * q * 2.3 - z * q * 1.9)) * GROUND.broad;
          warm = Math.sin(x * q * 0.61 - z * q * 0.87 + 4.2) * GROUND.warm;
        }
        cs[k * 3] = c.r * nn * (1 + warm);
        cs[k * 3 + 1] = c.g * nn;
        cs[k * 3 + 2] = c.b * nn * (1 - warm);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.BufferAttribute(cs, 3));
    g.setIndex(this.index);
    g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, this.mat);
    mesh.receiveShadow = true;
    this.scene.add(mesh);
    return { i, j, cx: x0 + CH / 2, cz: z0 + CH / 2, mesh, veg: null };
  }
  // The grass: tufts round the camera only (the graphics settings say how far and how thick), no collisions
  addGrass(c) {
    const W = this.W, n = Math.round(1400 * (this.grassK ?? 1)), x0 = c.i * CH, z0 = c.j * CH, A = W.decor && W.decor.airfield;
    if (!this.grassGeo) {
      const g = [];
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI, h = 0.42 + (k % 2) * 0.18, cA = Math.cos(a) * 0.22, sA = Math.sin(a) * 0.22;
        g.push(-cA, 0, -sA, cA, 0, sA, cA * 0.2, h, sA * 0.2);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(g, 3));
      const cs = [];
      for (let k = 0; k < 4; k++) cs.push(0.55, 0.62, 0.35, 0.55, 0.62, 0.35, 0.85, 0.9, 0.55);
      geo.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(g.length).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
      this.grassGeo = geo;
      this.grassMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
      // both sides of a blade are lit as its front (the normal points up): no dark backs
      this.grassMat.onBeforeCompile = sh => {
        sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n\tnormal = normalize( vNormal );');
      };
    }
    const TINT = { fields: [0.52, 0.72, 0.32], hills: [0.58, 0.7, 0.34], forest: [0.32, 0.5, 0.24], swamp: [0.42, 0.48, 0.26], steppe: [0.8, 0.72, 0.42], mountains: [0.5, 0.6, 0.34], taiga: [0.36, 0.52, 0.28], canyon: [0.75, 0.6, 0.38], desert: [0.85, 0.75, 0.5], coast: [0.6, 0.72, 0.36] };
    const SKIP = { desert: 0.75, canyon: 0.6, steppe: 0.2 };
    const im = new THREE.InstancedMesh(this.grassGeo, this.grassMat, n), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), tint = new THREE.Color();
    let k = 0, seed = (c.i * 73856093) ^ (c.j * 19349663);
    const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
    im.setColorAt(0, tint.setRGB(1, 1, 1)); // (a square where no tuft grows, the sea's, a beach's, has its colours all the same: without them it is another kind of thing to the video card, and a shader is built in the frame it comes)
    for (let t = 0; t < n; t++) {
      const x = x0 + rnd() * CH, z = z0 + rnd() * CH, r1 = rnd(), r2 = rnd(), r3 = rnd();
      const land = W.biomeAt(x, z), isle = this.isle;
      if (land === 'sea' || r1 < (isle ? isle.thin(x, z) : SKIP[land] || 0) || (W.dunAt && W.dunAt(x, z))) continue; // (a dungeon's floor, the mine's: stone)
      if ((W.cityR && Math.abs(x) < W.cityR + 10 && Math.abs(z) < W.cityR + 10 && W.inCity(x, z, 4)) || !W.roadClear(x, z, 1.5)) continue;
      if (W.cities && W.cities.slice(1).some(C => C.inside(x, z, 6))) continue;
      if (A && Math.abs(x - A.x) < A.len / 2 + 1.5 && Math.abs(z - A.z) < A.w / 2 + 1.5) continue; // (the runway's tarmac: no tuft grows through it)
      if (W.town && (x - W.town.x) * (x - W.town.x) + (z - W.town.z) * (z - W.town.z) < W.town.r * W.town.r) continue; // (nor through the town's paving: client/town-view.js)
      if (W.atown && W.atown.paved(x, z, 0.4)) continue; // (the abandoned town's paving)
      if (W.infra && W.infra.paved(x, z, -0.6)) continue; // (a station's tarmac, a field's soil: shared/infra.js)
      const y = W.groundAt(x, z);
      if ((W.rivers && W.riverAt(x, z, 1)) || (W.waterAt && W.waterAt(x, z) > y)) continue; // (a river; the island's water: a lake's, a river's bed)
      const tn = isle ? isle.tuft(x, z) : TINT[land] || TINT.fields, f = 0.8 + r2 * 0.4;
      m4.compose(v.set(x, y - 0.02, z), q.setFromAxisAngle(up, r3 * 6.28), s.set(1, 0.7 + r2 * 0.9, 1));
      im.setMatrixAt(k, m4);
      im.setColorAt(k, tint.setRGB(tn[0] * f, tn[1] * f, tn[2] * f));
      k++;
    }
    im.count = k;
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.computeBoundingSphere();
    im.receiveShadow = false;
    this.scene.add(im);
    c.grass = im;
  }
  dropGrass(c) {
    this.scene.remove(c.grass);
    c.grass.dispose();
    c.grass = null;
  }
  addVeg(c) {
    const W = this.W, VC = W.VC, per = CH / VC, byKind = {};
    for (let a = 0; a < per; a++)
      for (let b = 0; b < per; b++)
        for (const o of W.vegCell(c.i * per + a, c.j * per + b).objs) (byKind[o.k] || (byKind[o.k] = [])).push(o);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), tint = new THREE.Color();
    c.veg = [];
    for (const k in byKind) {
      const list = byKind[k], im = new THREE.InstancedMesh(this.shapes[k], this.vegMat, list.length);
      list.forEach((o, n) => {
        q.setFromAxisAngle(up, o.rot);
        const y = W.groundAt(o.x, o.z) - (k === 'rock' ? 0.25 * o.s : 0.15);
        m4.compose(v.set(o.x, y, o.z), q, s.set(o.s, o.s, o.s));
        im.setMatrixAt(n, m4);
        const t = 0.86 + ((o.rot * 1000) % 1) * 0.26;
        im.setColorAt(n, tint.setRGB(t, t * (0.97 + ((o.x * 7) % 1) * 0.06), t));
      });
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere();
      nearPlants.track(im, k); // (round the camera: the full model)
      im.castShadow = k !== 'reed';
      im.receiveShadow = true;
      this.scene.add(im);
      c.veg.push(im);
    }
  }
  dropVeg(c) {
    for (const im of c.veg) {
      this.scene.remove(im);
      im.dispose();
    }
    c.veg = null;
  }
  drop(c) {
    if (c.veg) this.dropVeg(c);
    if (c.grass) this.dropGrass(c);
    this.scene.remove(c.mesh);
    c.mesh.geometry.dispose();
  }
}
