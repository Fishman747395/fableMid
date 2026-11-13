// The metropolis.
// A city of districts on the grid of the old Mid-City (78 m cells: a 60 m block and an 18 m street): the old 6×6 middle stays as it
// was (its contacts, the hospital, the police, the gangs' block), round it grow the downtown towers, the midtown offices, the
// apartment quarters, the rich houses of the north, the factories of the east and the poor quarter of the south-west, with a
// central park, a mall, gas stations, parking lots, trees and lamps along the sidewalks and cars parked at the curbs.
// Pure data, the same on every machine: the shape (which cells are city), the streets (roads for cars, the traffic and the GPS),
// the blocks (sidewalks a step higher), the buildings and their collision boxes, and a list of things to draw (W.urb, drawn in
// 256 m chunks by client/city-chunks.js).
import { rng, makeNoise, hash2 } from './noise.js';

const hyp = Math.hypot;
const DEG = 180 / Math.PI;
export const URB_CH = 256; // the drawing chunk

// palettes: plaster and stone of the towers and houses, the poor quarter's tired colours, the roofs
const TOWER = [0x8fa3b8, 0x6f8499, 0xa9b8c4, 0x5d6d7e, 0xc2ccd6, 0x7f8c8d, 0x4a5a6a, 0xb7a58c];
const OFFICE = [0xc9b8a0, 0xb0a492, 0x9aa5ae, 0xd6cdbd, 0xa88f74, 0x8c9aa4, 0xe0d8c8, 0x9c8270];
const APT = [0xd8c3a5, 0xc9a98c, 0xb8c4c9, 0xe2d6c2, 0xc48e6e, 0xa9b49a, 0xd9b9a0, 0xe8e0d0];
const HOUSE = [0xf2ead8, 0xe8d8b8, 0xd6e2ea, 0xf0d8c8, 0xe0e6d2, 0xfaf4e8, 0xd8c8b0, 0xc8d8c0];
const POOR = [0x9c8a74, 0x8a7d6a, 0x7d8a84, 0xa08060, 0x8c6c5a, 0x6e7a6a, 0xa89a7a, 0x8a8a7a];
const ROOF = [0x7a3a2a, 0x5a4a3a, 0x3a4a5a, 0x6a2a2a, 0x4a4a4a, 0x8a5a3a];
const DESERT = [0xe8d4a8, 0xf0dcc0, 0xd9b38c, 0xe6c89a, 0xf2e6c8, 0xd8c0a0, 0xe0b890, 0xc8d0c0];
const IND = [0x9aa0a6, 0x7d858c, 0xb0a890, 0x8a9198, 0x6a7a84, 0xa49480];

// window styles (client/city-chunks.js draws them on the walls): 0 none, 1 office grid, 2 glass curtain wall, 3 apartments,
// 4 shop front (the ground floor only), 5 small old windows, 6 a high strip (factories)
export const WIN = { none: 0, office: 1, glass: 2, apt: 3, shop: 4, old: 5, strip: 6 };

// spec: { id, ox, oz (a street line of the grid), C, ROAD, y, cells: [[i,j]...] or footprint(i,j), core(i,j) (left to the old
//   builder), district(cx,cz,i,j), specials: [{kind, i0,i1,j0,j1}], group (people), seed, names }
// api: { box(x,z,w,d,small,top), W }
export function planGrid(spec) {
  const { C, ROAD, ox, oz } = spec, R2 = ROAD / 2;
  const key = (i, j) => (i + 512) * 1024 + (j + 512);
  const cells = new Map();
  for (const [i, j] of spec.cells) cells.set(key(i, j), { i, j, x0: ox + C * i, z0: oz + C * j, cx: ox + C * i + C / 2, cz: oz + C * j + C / 2, blk: null });
  const cellOf = (i, j) => cells.get(key(i, j)) || null;
  // the merged blocks (a superblock over several cells: no street between them)
  const blocks = [];
  const mkBlock = (i0, i1, j0, j1, kind) => {
    const b = { i0, i1, j0, j1, kind, minX: ox + C * i0 + R2, maxX: ox + C * (i1 + 1) - R2, minZ: oz + C * j0 + R2, maxZ: oz + C * (j1 + 1) - R2 };
    b.cx = (b.minX + b.maxX) / 2;
    b.cz = (b.minZ + b.maxZ) / 2;
    b.w = b.maxX - b.minX;
    b.d = b.maxZ - b.minZ;
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) if (cellOf(i, j)) cellOf(i, j).blk = b;
    blocks.push(b);
    return b;
  };
  for (const s of spec.specials || []) {
    let ok = true;
    for (let i = s.i0; i <= s.i1; i++) for (let j = s.j0; j <= s.j1; j++) if (!cellOf(i, j) || cellOf(i, j).blk) ok = false;
    if (ok) Object.assign(mkBlock(s.i0, s.i1, s.j0, s.j1, s.kind), { special: s });
  }
  for (const c of cells.values()) if (!c.blk) mkBlock(c.i, c.i, c.j, c.j, null);
  // the street edges: along x at z = oz + C*j from cell i to i+1 (between cells (i,j-1) and (i,j)); along z likewise
  const sameBlk = (a, b) => a && b && a.blk === b.blk;
  const hEdge = (i, j) => (cellOf(i, j - 1) || cellOf(i, j)) && !sameBlk(cellOf(i, j - 1), cellOf(i, j));
  const vEdge = (i, j) => (cellOf(i - 1, j) || cellOf(i, j)) && !sameBlk(cellOf(i - 1, j), cellOf(i, j));
  let i0 = 1e9, i1 = -1e9, j0 = 1e9, j1 = -1e9;
  for (const c of cells.values()) (i0 = Math.min(i0, c.i)), (i1 = Math.max(i1, c.i)), (j0 = Math.min(j0, c.j)), (j1 = Math.max(j1, c.j));
  const G = { spec, key, cells, cellOf, blocks, hEdge, vEdge, i0, i1, j0, j1 };
  // a node (crossing) of the grid: how many streets meet there
  G.deg = (i, j) => (hEdge(i - 1, j) ? 1 : 0) + (hEdge(i, j) ? 1 : 0) + (vEdge(i, j - 1) ? 1 : 0) + (vEdge(i, j) ? 1 : 0);
  // the streets as straight runs of edges
  G.runs = [];
  for (let j = j0; j <= j1 + 1; j++) {
    let s = null;
    for (let i = i0; i <= i1 + 1; i++) {
      const e = i <= i1 && hEdge(i, j);
      if (e && s === null) s = i;
      if (!e && s !== null) {
        G.runs.push({ along: 'x', line: oz + C * j, a: ox + C * s, b: ox + C * i, k: j });
        s = null;
      }
    }
  }
  for (let i = i0; i <= i1 + 1; i++) {
    let s = null;
    for (let j = j0; j <= j1 + 1; j++) {
      const e = j <= j1 && vEdge(i, j);
      if (e && s === null) s = j;
      if (!e && s !== null) {
        G.runs.push({ along: 'z', line: ox + C * i, a: oz + C * s, b: oz + C * j, k: i });
        s = null;
      }
    }
  }
  // where a point is: the cell, the block whose sidewalk it is on
  G.cellAt = (x, z) => cellOf(Math.floor((x - ox) / C), Math.floor((z - oz) / C));
  G.blockAt = (x, z) => {
    const c = G.cellAt(x, z), b = c && c.blk;
    return b && x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ ? b : null;
  };
  // in the city: on a cell or on a street of one (pad: this much further out)
  G.inside = (x, z, pad = 0) => {
    const e = R2 + pad;
    for (let i = Math.floor((x - e - ox) / C); i <= Math.floor((x + e - ox) / C); i++)
      for (let j = Math.floor((z - e - oz) / C); j <= Math.floor((z + e - oz) / C); j++) if (cellOf(i, j)) return true;
    return false;
  };
  return G;
}

// ============ the lots: what stands on a block ============
// out: { urb (things to draw), buildings, parks, lamps, trees, cars, shops, peds (walking loops) }
export function fillGrid(G, api, out) {
  const { spec } = G, { ROAD } = spec, y0 = spec.y || 0, Y = y0 + 0.25, SW = 3.2;
  const R = rng(spec.seed || 1);
  const rn = (a, b) => a + R() * (b - a);
  const pick = a => a[(R() * a.length) | 0];
  const U = out.urb;
  const solid = (x, z, w, d, small, top) => api.box(x, z, w, d, small, top);
  // a building: its box (a wall up to its roof for those who fly), the drawing
  const bld = (x, z, w, d, h, o = {}) => {
    const b = { t: 'b', x, z, w, d, y: o.y !== undefined ? o.y : Y, h, c: o.c !== undefined ? o.c : 0x999999, s: o.s || 0, k: o.k || 'box', roof: o.roof || 'flat', seed: (R() * 997) | 0 };
    if (o.fl) b.fl = o.fl;
    U.push(b);
    if (!o.noSolid) solid(x, z, w, d, false, b.y + h + (b.roof === 'pitch' ? Math.min(w, d) * 0.32 : 0.6));
    // The boxes of the lifts and the air on a tall flat roof (drawn by client/city-chunks.js buildings(): the same sizes) are
    // solid too: a helicopter landing on the roof used to sink into them
    if (!o.noSolid && b.roof === 'flat' && w > 12 && d > 12 && (b.k === 'tower' || b.k === 'office' || b.k === 'apt' || b.k === 'crown')) {
      const top = b.y + h;
      solid(x - w * 0.15, z, w * 0.3, d * 0.3, false, top + 2.2);
      solid(x + w * 0.22, z + d * 0.2, 3, 3, false, top + 1.4);
    }
    if (o.list !== false) out.buildings.push(b);
    return b;
  };
  const ground = (x0, z0, x1, z1, kind, y = Y) => U.push({ t: 'g', x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, y, k: kind });
  const tree = (x, z, k = 'oak', s = 1, y = Y) => {
    U.push({ t: 'tree', x, z, y, k, s, rot: R() * 6.28 });
    solid(x, z, 0.6 * s, 0.6 * s, true);
    out.trees++;
  };
  const prop = (k, x, z, yaw = 0, y = Y, extra) => U.push({ t: 'p', k, x, z, y, yaw, ...extra });
  const fence = (x0, z0, x1, z1, k = 'wood', h = 1.1, y = Y) => {
    U.push({ t: 'f', x: (x0 + x1) / 2, z: (z0 + z1) / 2, x0, z0, x1, z1, y, h, k });
    solid((x0 + x1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0) + 0.2, Math.abs(z1 - z0) + 0.2, true, y + h);
  };
  const cyl = (x, z, r, h, c, y = Y, k = 'cyl') => {
    U.push({ t: 'cyl', x, z, y, r, h, c, k });
    solid(x, z, r * 1.8, r * 1.8, false, y + h);
  };
  const park = (x, z, yaw, type) => {
    // a car parked at the curb: one of the world's cars (anybody may take it)
    const T = type || pick(['sedan', 'sedan', 'sedan', 'taxi', 'sport', 'truck', 'sedan']);
    out.cars.push({ type: T, color: T === 'taxi' ? 0xf4c20d : pick([0x3c6e9e, 0xa83232, 0x2e9e5b, 0xeeeeee, 0x555c66, 0x8a3fd1, 0xd8d0c0, 0x1b1b1b, 0x9c6b3a, 0x2a6fdb, 0xd93025]), x, z, yaw, park: spec.id });
  };

  // the lots of a block, by its district
  for (const B of G.blocks) {
    if (B.core) continue;
    const cell = G.cellOf(B.i0, B.j0);
    if (spec.core && spec.core(B.i0, B.j0)) {
      B.core = true;
      continue;
    }
    const d = B.special ? B.special.kind : spec.district(B.cx, B.cz, B.i0, B.j0, R);
    B.kind = d;
    const x0 = B.minX, x1 = B.maxX, z0 = B.minZ, z1 = B.maxZ;
    // the buildable part: inside the sidewalk
    const bx0 = x0 + SW, bx1 = x1 - SW, bz0 = z0 + SW, bz1 = z1 - SW, bw = bx1 - bx0, bd = bz1 - bz0, mx = (bx0 + bx1) / 2, mz = (bz0 + bz1) / 2;
    out.blocks.push(B);
    out.peds.push({ cx: B.cx, cz: B.cz, o: Math.min(B.w, B.d) / 2 - 1.4, ox: B.w / 2 - 1.4, oz: B.d / 2 - 1.4, y: Y });
    ground(x0, z0, x1, z1, 'walk', y0 + 0.125); // the sidewalk slab (drawn 0.25 high)
    // lamps at two corners, trees along the sidewalks where it is green
    const corner = (sx, sz) => [sx < 0 ? x0 + 1.5 : x1 - 1.5, sz < 0 ? z0 + 1.5 : z1 - 1.5];
    for (const [sx, sz] of [[-1, -1], [1, 1]]) {
      const [lx, lz] = corner(sx, sz);
      out.lamps.push({ x: lx, z: lz, ox: sx, y: Y });
      solid(lx, lz, 0.25, 0.25, true);
    }
    for (const [sx, sz] of [[1, -1], [-1, 1]]) if (B.w > 70 || B.d > 70) {
      // a long superblock: lamps along its sides too
      const [lx, lz] = corner(sx, sz);
      out.lamps.push({ x: lx, z: lz, ox: sx, y: Y });
      solid(lx, lz, 0.25, 0.25, true);
    }
    const green = { midtown: 0.5, resid: 0.9, suburb: 1, ghetto: 0.25, downtown: 0.35, industrial: 0.1, park: 0, bigpark: 0, mall: 0.6, gas: 0, parking: 0.4, plaza: 0, stadium: 0.6 }[d] ?? 0.5;
    if (green > 0) {
      const k = d === 'suburb' && R() < 0.3 ? 'pine' : spec.palms ? 'palm' : 'oak';
      for (const side of [0, 1, 2, 3]) {
        const along = side < 2, len = along ? B.w : B.d;
        for (let t = 9; t < len - 8; t += 14) {
          if (R() > green) continue;
          const x = along ? x0 + t : side === 2 ? x0 + 1.2 : x1 - 1.2, z = along ? (side === 0 ? z0 + 1.2 : z1 - 1.2) : z0 + t;
          tree(x, z, k, 0.75 + R() * 0.25);
        }
      }
    }
    // street things: a bench, a bin, a hydrant, a bus stop now and then
    if (d !== 'industrial' && R() < 0.55) prop('bench', mx + rn(-15, 15), z0 + 1.4, 0);
    if (R() < 0.5) prop('bin', x0 + 4, mz + rn(-10, 10), Math.PI / 2);
    if (R() < 0.45) prop('hydrant', x1 - 2.5, z1 - 6, 0);
    if ((d === 'midtown' || d === 'resid' || d === 'downtown') && R() < 0.12) prop('busstop', mx, z1 - 1.3, Math.PI);

    const tall = H => (R() < 0.5 ? WIN.glass : WIN.office);
    switch (d) {
      case 'downtown': {
        // towers: one with a podium, two, four, or one on a plaza; the nearer the middle, the higher
        const rho = hyp(B.cx - (spec.cx || 0), B.cz - (spec.cz || 0)), top = spec.top || 230;
        const Hm = 70 + (top - 70) * Math.pow(Math.max(0, 1 - rho / (spec.dtR || 560)), 1.2);
        const H = () => Hm * rn(0.45, 1);
        const r = R(), col = () => pick(TOWER);
        if (r < 0.32) {
          const h = H(), pw = bw, pd = bd, ph = rn(9, 16), s = tall();
          bld(mx, mz, pw, pd, ph, { c: pick(OFFICE), s: WIN.shop, k: 'podium' });
          const sw = pw * rn(0.6, 0.78), sd = pd * rn(0.6, 0.78), c = col();
          bld(mx, mz, sw, sd, h, { c, s, k: 'tower', fl: 3.6 });
          if (R() < 0.6) bld(mx, mz, sw * 0.62, sd * 0.62, h + rn(8, 26), { c, s, k: 'crown', fl: 3.6, list: false });
          else prop('antenna', mx, mz, 0, Y + h, { h: rn(12, 30) });
          if (R() < 0.35) prop('helipad', mx + sw * 0.2, mz, 0, Y + h + 0.05);
        } else if (r < 0.58) {
          for (const sz of [-1, 1]) {
            const h = H(), z = mz + sz * bd * 0.26;
            bld(mx, z, bw, bd * 0.44, h, { c: col(), s: tall(), k: 'tower', fl: 3.6 });
          }
        } else if (r < 0.84) {
          for (const sx of [-1, 1]) for (const sz of [-1, 1]) bld(mx + sx * bw * 0.26, mz + sz * bd * 0.26, bw * 0.42, bd * 0.42, H() * rn(0.6, 1), { c: col(), s: tall(), k: 'tower', fl: 3.6 });
        } else {
          ground(bx0, bz0, bx1, bz1, 'plaza', Y + 0.02);
          const h = H() * 1.1, w = bw * 0.5;
          bld(mx, mz - bd * 0.15, w, w * 0.9, h, { c: col(), s: WIN.glass, k: 'tower', fl: 3.6 });
          prop('fountain', mx, mz + bd * 0.3, 0);
          solid(mx, mz + bd * 0.3, 4, 4, true, Y + 0.9);
          for (const sx of [-1, 1]) tree(mx + sx * bw * 0.38, mz + bd * 0.3, 'oak', 0.9);
        }
        break;
      }
      case 'midtown': {
        const r = R();
        if (r < 0.45) {
          // four: offices and apartments with shops at their feet
          for (const sx of [-1, 1])
            for (const sz of [-1, 1]) {
              const h = rn(14, 58), x = mx + sx * bw * 0.26, z = mz + sz * bd * 0.26;
              bld(x, z, bw * 0.44, bd * 0.44, h, { c: R() < 0.5 ? pick(OFFICE) : pick(APT), s: R() < 0.55 ? WIN.office : WIN.apt, k: 'office' });
            }
        } else if (r < 0.75) {
          // a long one along the street and a row of shops behind
          const h = rn(20, 62);
          bld(mx, bz0 + bd * 0.3, bw, bd * 0.56, h, { c: pick(OFFICE), s: tall(), k: 'office' });
          for (let k = 0; k < 3; k++) bld(bx0 + bw * (k + 0.5) / 3, bz1 - bd * 0.17, bw / 3 - 1.2, bd * 0.3, rn(4.5, 7), { c: pick(APT), s: WIN.shop, k: 'shop', awn: true });
        } else {
          // a parking lot with a shop, or a small square
          if (R() < 0.6) {
            ground(bx0, bz0, bx1, bz1, 'lot', Y + 0.02);
            for (let k = 0; k < 5; k++) if (R() < 0.4) park(bx0 + 7 + k * ((bw - 14) / 4), mz - 6, 0);
            bld(mx, bz1 - 7, bw * 0.7, 11, rn(4.5, 6), { c: pick(APT), s: WIN.shop, k: 'shop', awn: true });
          } else {
            ground(bx0, bz0, bx1, bz1, 'plaza', Y + 0.02);
            bld(mx, mz, bw * 0.55, bd * 0.55, rn(25, 50), { c: pick(OFFICE), s: WIN.office, k: 'office' });
            for (const sx of [-1, 1]) for (const sz of [-1, 1]) tree(mx + sx * bw * 0.42, mz + sz * bd * 0.42, 'oak', 0.9);
          }
        }
        break;
      }
      case 'resid': {
        const r = R();
        if (r < 0.42) {
          // two slabs of flats with a yard between them
          ground(bx0, bz0, bx1, bz1, 'yard', Y + 0.02);
          for (const sz of [-1, 1]) bld(mx, mz + sz * bd * 0.32, bw, bd * 0.3, rn(12, 28), { c: pick(APT), s: WIN.apt, k: 'apt' });
          prop('playground', mx - 8, mz, 0);
          tree(mx + 12, mz, 'oak', 1);
        } else if (r < 0.72) {
          for (const sx of [-1, 1]) for (const sz of [-1, 1]) bld(mx + sx * bw * 0.26, mz + sz * bd * 0.26, bw * 0.4, bd * 0.4, rn(9, 20), { c: pick(APT), s: WIN.apt, k: 'apt' });
        } else {
          // row houses on two sides, gardens behind
          ground(bx0, bz0, bx1, bz1, 'yard', Y + 0.02);
          const n = 5, w = bw / n;
          for (let k = 0; k < n; k++)
            for (const sz of [-1, 1]) bld(bx0 + w * (k + 0.5), mz + sz * bd * 0.34, w - 0.6, bd * 0.26, rn(6.5, 9), { c: pick(APT), s: WIN.old, k: 'row', roof: 'pitch', rc: pick(ROOF) });
          tree(mx, mz, 'oak', 1);
        }
        break;
      }
      case 'suburb':
      case 'ghetto': {
        // houses on their lots: a fence, a yard, a pool or a car in front; the poor quarter — small, tired, close together
        const poor = d === 'ghetto', dry = !!spec.desert; // (the desert's houses: flat roofs, sand colours, gravel yards, palms)
        ground(bx0, bz0, bx1, bz1, poor || dry ? 'dirt' : 'yard', Y + 0.02);
        const nx = poor ? 3 : 2, nz = 2, lw = bw / nx, ld = bd / nz;
        for (let a = 0; a < nx; a++)
          for (let b = 0; b < nz; b++) {
            const lx0 = bx0 + a * lw, lz0 = bz0 + b * ld, lcx = lx0 + lw / 2, lcz = lz0 + ld / 2;
            const face = b === 0 ? -1 : 1; // the house looks at its street
            if (poor && R() < 0.14) {
              // an empty lot: junk, a burnt car, or a court
              if (R() < 0.5) {
                prop('wreck', lcx, lcz, R() * 3);
                solid(lcx, lcz, 4.2, 4.2, false, Y + 1.2);
              } else prop('court', lcx, lcz, 0, Y + 0.03, { w: lw - 2, d: ld - 2 });
              continue;
            }
            const hw = poor ? rn(7, 9) : rn(10, 13.5), hd = poor ? rn(7, 8.5) : rn(8.5, 11), hh = poor ? rn(3, 4.2) : R() < 0.45 ? rn(5.8, 6.8) : rn(3.4, 4);
            const hx = lcx + rn(-1, 1), hz = lcz - face * (ld / 2 - hd / 2 - (poor ? 2 : 4.5));
            bld(hx, hz, hw, hd, hh, { c: dry ? pick(DESERT) : poor ? pick(POOR) : pick(HOUSE), s: WIN.old, k: 'house', roof: dry ? (R() < 0.75 ? 'flat' : 'pitch') : poor && R() < 0.5 ? 'flat' : 'pitch', rc: dry ? 0xb5653c : pick(ROOF), face });
            // the fence round the lot (not on the street side)
            const fk = poor ? 'chain' : 'wood', fh = poor ? 1.6 : 1.1;
            if (a < nx - 1 && R() < 0.85) fence(lx0 + lw, lz0 + 0.5, lx0 + lw, lz0 + ld - 0.5, fk, fh);
            if (R() < 0.85) fence(lx0 + 0.5, b === 0 ? lz0 + ld : lz0, lx0 + lw - 0.5, b === 0 ? lz0 + ld : lz0, fk, fh);
            const yz = hz + face * (hd / 2 + 2.5); // between the house and the street... (face: -1 north, the street is at z0)
            const back = hz - face * (hd / 2 + 4);
            if (!poor && R() < 0.3) prop('pool', hx, back - face * 1.5, 0, Y + 0.02, { w: Math.min(hw - 2, 8), d: 4.2 });
            else if (R() < 0.6) tree(hx + rn(-3, 3), back - face * 1.5, dry ? (R() < 0.6 ? 'palm' : 'cactus') : poor ? 'dead' : 'oak', rn(0.8, 1.1));
            if (R() < (poor ? 0.05 : 0.1)) park(hx + hw / 2 - 1.2, yz - face * 0.5, face > 0 ? 0 : Math.PI);
            if (R() < 0.3) prop('mailbox', hx - hw / 2 - 1, face < 0 ? z0 + 2.2 : z1 - 2.2, 0);
          }
        if (poor && R() < 0.2) prop('graffiti', x0 + 2, mz, 0);
        break;
      }
      case 'industrial': {
        ground(bx0, bz0, bx1, bz1, 'lot', Y + 0.02);
        const r = R();
        if (r < 0.4) {
          bld(mx, mz - 3, bw - 4, bd * 0.7, rn(9, 14), { c: pick(IND), s: WIN.strip, k: 'warehouse', roof: 'ridge' });
          if (R() < 0.4) park(bx0 + 10, bz1 - 4, Math.PI / 2, 'truck');
        } else if (r < 0.7) {
          bld(mx - bw * 0.12, mz, bw * 0.66, bd * 0.8, rn(11, 16), { c: pick(IND), s: WIN.strip, k: 'factory', roof: 'saw' });
          for (let k = 0; k < (R() < 0.5 ? 2 : 1); k++) cyl(bx1 - 7, bz0 + 9 + k * 12, 1.3, rn(26, 42), 0x8a5a4a, Y, 'chimney');
          if (R() < 0.6) cyl(bx1 - 7, bz1 - 9, 4, rn(7, 11), 0xd0d4d8, Y, 'tank');
        } else {
          // a yard of containers and tanks
          for (let k = 0; k < 4; k++) {
            const n = 1 + ((R() * 3) | 0), x = bx0 + 9 + (k % 2) * (bw - 18), z = bz0 + 8 + ((k / 2) | 0) * (bd - 16);
            U.push({ t: 'cont', x, z, y: Y, n, c: pick([0xc62828, 0x1565c0, 0x2e7d32, 0xef6c00, 0x6a1b9a, 0x00838f]) });
            solid(x, z, 12.2, 2.5, false, Y + 2.6 * n);
          }
          cyl(mx, mz, 5, rn(8, 12), 0xc8ccd0, Y, 'tank');
        }
        // the fence: a high chain-link round it, a gate on the street side
        for (const [ax, az, bx, bz] of [[bx0, bz0, bx1, bz0], [bx0, bz0, bx0, bz1], [bx1, bz0, bx1, bz1]]) if (R() < 0.8) fence(ax, az, bx, bz, 'chain', 2.4);
        break;
      }
      case 'park':
      case 'bigpark': {
        ground(x0 + 1.5, z0 + 1.5, x1 - 1.5, z1 - 1.5, 'grass', Y + 0.03);
        // paths across, trees, benches; the big park has a pond-like fountain square and a café
        U.push({ t: 'g', x: B.cx, z: B.cz, w: B.w - 4, d: 3.4, y: Y + 0.05, k: 'path' }, { t: 'g', x: B.cx, z: B.cz, w: 3.4, d: B.d - 4, y: Y + 0.05, k: 'path' });
        const n = Math.round((B.w * B.d) / 260);
        for (let k = 0; k < n; k++) {
          const x = rn(x0 + 4, x1 - 4), z = rn(z0 + 4, z1 - 4);
          if (Math.abs(x - B.cx) < 4 || Math.abs(z - B.cz) < 4) continue;
          tree(x, z, R() < 0.25 ? 'pine' : 'oak', rn(0.8, 1.3));
        }
        for (let k = 0; k < 4; k++) prop('bench', B.cx + (k < 2 ? (k ? 6 : -6) : 2.6), B.cz + (k < 2 ? 2.6 : k === 2 ? 8 : -8), k < 2 ? 0 : Math.PI / 2);
        if (d === 'bigpark') {
          prop('fountain', B.cx, B.cz, 0, Y, { big: true });
          solid(B.cx, B.cz, 8, 8, true, Y + 1);
          bld(B.minX + 22, B.minZ + 18, 14, 9, 4, { c: 0xe8d8b8, s: WIN.shop, k: 'shop', awn: true });
          prop('court', B.maxX - 30, B.maxZ - 24, 0, Y + 0.04, { w: 26, d: 15 });
        } else prop('fountain', B.cx, B.cz, 0);
        out.parks.push({ cx: B.cx, cz: B.cz, w: B.w, d: B.d });
        break;
      }
      case 'mall': {
        ground(x0 + 1, z0 + 1, x1 - 1, z1 - 1, 'lot', Y + 0.02);
        bld(B.cx, B.minZ + B.d * 0.32, B.w - 14, B.d * 0.5, 13, { c: 0xe6dccb, s: WIN.shop, k: 'mall' });
        U.push({ t: 'sign', x: B.cx, z: B.minZ + B.d * 0.57 + 0.3, y: Y + 9.5, text: spec.mallName || 'ТЦ «ГАЛЕРЕЯ»', col: '#ffcc33', w: 26, h: 4, yaw: 0 });
        for (let r2 = 0; r2 < 2; r2++)
          for (let k = 0; k < 10; k++) if (R() < 0.3) park(B.minX + 9 + k * ((B.w - 18) / 9), B.maxZ - 8 - r2 * 9, r2 ? Math.PI : 0);
        break;
      }
      case 'gas': {
        ground(x0 + 1, z0 + 1, x1 - 1, z1 - 1, 'lot', Y + 0.02);
        U.push({ t: 'gas', x: mx, z: mz - 4, y: Y });
        for (const [u, w] of [[-6, -4], [6, -4], [-6, 4], [6, 4]]) solid(mx + u, mz - 4 + w, 0.4, 0.4, true);
        for (const u of [-3, 3]) solid(mx + u, mz - 4, 0.8, 0.8, true, Y + 1.2);
        bld(mx, bz1 - 6, 16, 9, 4.2, { c: 0xf2f2f2, s: WIN.shop, k: 'shop', awn: true });
        out.shops.push({ x: mx, z: bz1 - 12, name: 'Магазин АЗС · ' + (spec.name || 'город'), kind: 'station' });
        break;
      }
      case 'stadium': {
        ground(x0 + 1, z0 + 1, x1 - 1, z1 - 1, 'plaza', Y + 0.01);
        break;
      }
      case 'parking': {
        ground(bx0, bz0, bx1, bz1, 'lot', Y + 0.02);
        for (let r2 = 0; r2 < 3; r2++) for (let k = 0; k < 6; k++) if (R() < 0.25) park(bx0 + 6 + k * ((bw - 12) / 5), bz0 + 8 + r2 * ((bd - 16) / 2), r2 % 2 ? Math.PI : 0);
        prop('booth', bx0 + 3, mz, 0);
        break;
      }
      default: {
        // a plain block of four
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) bld(mx + sx * bw * 0.26, mz + sz * bd * 0.26, bw * 0.42, bd * 0.42, rn(8, 24), { c: pick(APT), s: WIN.apt });
      }
    }
    void cell;
  }
  // cars parked along the curbs (both sides of a street, in the parking lane), now and then
  for (const r of G.runs) {
    for (let t = r.a + 18; t < r.b - 18; t += 26) {
      if (R() > (spec.curbCars || 0.12)) continue;
      const side = R() < 0.5 ? -1 : 1, off = ROAD / 2 - 2.2;
      if (r.along === 'x') park(t, r.line + side * off, side > 0 ? Math.PI / 2 : -Math.PI / 2);
      else park(r.line + side * off, t, side > 0 ? Math.PI : 0);
    }
  }
}

// the streets, the crossings, the zebras and the traffic lights to draw
export function streetsOf(G, out) {
  const { spec } = G, { C, ROAD, ox, oz } = spec, y = (spec.y || 0) + 0.03, R2 = ROAD / 2;
  for (let i = G.i0; i <= G.i1 + 1; i++)
    for (let j = G.j0; j <= G.j1 + 1; j++) {
      const deg = G.deg(i, j);
      if (!deg) continue;
      const x = ox + C * i, z = oz + C * j;
      out.urb.push({ t: 'node', x, z, y, w: ROAD, deg });
      if (deg >= 3) out.cross.push({ x, z, i, j });
    }
  for (let i = G.i0; i <= G.i1; i++)
    for (let j = G.j0; j <= G.j1 + 1; j++) if (G.hEdge(i, j)) out.urb.push({ t: 'st', x: ox + C * i + C / 2, z: oz + C * j, y, len: C - ROAD, w: ROAD, along: 'x', zA: G.deg(i, j) >= 3, zB: G.deg(i + 1, j) >= 3 });
  for (let i = G.i0; i <= G.i1 + 1; i++)
    for (let j = G.j0; j <= G.j1; j++) if (G.vEdge(i, j)) out.urb.push({ t: 'st', x: ox + C * i, z: oz + C * j + C / 2, y, len: C - ROAD, w: ROAD, along: 'z', zA: G.deg(i, j) >= 3, zB: G.deg(i, j + 1) >= 3 });
  void R2;
}

// Mid-City's own plan: the shape of the city (a rounded square that wanders a little), its districts, its big places
export function midCityPlan(seed, o) {
  const { C, M, R0, P } = o;
  const n = makeNoise(seed * 53 + 9);
  // how far the city reaches in the direction of the angle a (radians, atan2(z, x))
  const edge = a => {
    const c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
    return (R0 / Math.pow(Math.pow(c, P) + Math.pow(s, P), 1 / P)) * (1 + 0.07 * n(Math.cos(a) * 2.3 + 5, Math.sin(a) * 2.3 + 5) + 0.035 * n(Math.cos(a) * 7 - 3, Math.sin(a) * 7 + 1));
  };
  const cells = [];
  for (let i = -M; i < M; i++)
    for (let j = -M; j < M; j++) {
      const cx = C * i + C / 2, cz = C * j + C / 2;
      if (hyp(cx, cz) < edge(Math.atan2(cz, cx))) cells.push([i, j]);
    }
  const nd = makeNoise(seed * 53 + 17);
  const district = (cx, cz, i, j, R) => {
    const rho = hyp(cx, cz);
    // the big special lots are given by the plan; a few small parks, parking lots and squares among the rest
    if (rho < 460) return R() < 0.05 ? 'park' : R() < 0.06 ? 'parking' : 'downtown';
    if (rho < 670 + 50 * nd(cx / 300, cz / 300)) return R() < 0.05 ? 'park' : R() < 0.1 ? 'resid' : 'midtown';
    const a = Math.atan2(cx, -cz) * DEG + 18 * nd(cx / 500 + 3, cz / 500 - 2); // 0 north, 90 east
    if (R() < 0.045) return 'park';
    if (a > 55 && a < 140) return 'industrial';
    if (a < -95 && a > -150) return 'ghetto';
    if (Math.abs(a) < 58) return 'suburb';
    return R() < 0.3 ? 'suburb' : 'resid';
  };
  return { cells, edge, district };
}

// the street names of a city: along x (by z) and along z (by x)
export const STREETS_X = ['Лесная', 'Болотная', 'Степная', 'Центральная', 'Озёрная', 'Горная', 'Речная', 'Садовая', 'Луговая', 'Заводская', 'Школьная', 'Вокзальная', 'Солнечная', 'Полевая', 'Берёзовая', 'Сосновая', 'Рябиновая', 'Кленовая', 'Липовая', 'Морская', 'Пушкина', 'Гагарина', 'Кирова', 'Мира', 'Новая', 'Цветочная', 'Весенняя', 'Летняя', 'Тихая', 'Звёздная', 'Дачная', 'Северная', 'Южная'];
export const STREETS_Z = ['проспект Сома', 'Кузнечный проспект', 'Рыбный проспект', 'проспект Мира', 'Ведьмин проспект', 'Медвежий проспект', 'Горынычев проспект', 'Волчий проспект', 'Кабаний проспект', 'проспект Шишиги', 'Орлиный проспект', 'Барсов проспект', 'Гарпиин проспект', 'проспект Йети', 'Тролличий проспект', 'Кентавров проспект', 'Скорпионий проспект', 'проспект Атамана', 'Рыцарский проспект', 'Лучный проспект', 'Козий проспект', 'Совиный проспект', 'Лисий проспект', 'Бобровый проспект', 'Ежовый проспект', 'Щучий проспект', 'Утиный проспект', 'Журавлиный проспект', 'Соколиный проспект', 'Ястребиный проспект', 'Филинов проспект', 'Олений проспект', 'Лосиный проспект'];

// the 256 m chunks of the things to draw
export function indexUrb(list) {
  const map = new Map();
  for (const o of list) {
    const ix = Math.floor(o.x / URB_CH), iz = Math.floor(o.z / URB_CH), k = ix * 1000 + iz;
    let l = map.get(k);
    if (!l) map.set(k, (l = Object.assign([], { ix, iz })));
    l.push(o);
  }
  return map;
}
export { hash2 };

// how far a point is from the city (its cells and their streets), worked out once on a grid (two passes of a chamfer):
// the ground is levelled within the city and comes back to the hills over the next ~170 m
export function distField(G, pad = 240, step = 12) {
  const { C, ox, oz } = G.spec, x0 = ox + C * G.i0 - pad, z0 = oz + C * G.j0 - pad;
  const nx = Math.ceil((C * (G.i1 - G.i0 + 1) + 2 * pad) / step) + 1, nz = Math.ceil((C * (G.j1 - G.j0 + 1) + 2 * pad) / step) + 1;
  const d = new Float32Array(nx * nz), INF = 1e9, s2 = step * Math.SQRT2;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) d[j * nx + i] = G.inside(x0 + i * step, z0 + j * step) ? 0 : INF;
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      let v = d[j * nx + i];
      if (i > 0) v = Math.min(v, d[j * nx + i - 1] + step);
      if (j > 0) v = Math.min(v, d[(j - 1) * nx + i] + step);
      if (i > 0 && j > 0) v = Math.min(v, d[(j - 1) * nx + i - 1] + s2);
      if (i < nx - 1 && j > 0) v = Math.min(v, d[(j - 1) * nx + i + 1] + s2);
      d[j * nx + i] = v;
    }
  for (let j = nz - 1; j >= 0; j--)
    for (let i = nx - 1; i >= 0; i--) {
      let v = d[j * nx + i];
      if (i < nx - 1) v = Math.min(v, d[j * nx + i + 1] + step);
      if (j < nz - 1) v = Math.min(v, d[(j + 1) * nx + i] + step);
      if (i < nx - 1 && j < nz - 1) v = Math.min(v, d[(j + 1) * nx + i + 1] + s2);
      if (i > 0 && j < nz - 1) v = Math.min(v, d[(j + 1) * nx + i - 1] + s2);
      d[j * nx + i] = v;
    }
  const f = (x, z) => {
    const gx = (x - x0) / step, gz = (z - z0) / step, i = Math.floor(gx), j = Math.floor(gz);
    if (i < 0 || j < 0 || i >= nx - 1 || j >= nz - 1) return pad;
    const fx = gx - i, fz = gz - j, a = d[j * nx + i], b = d[j * nx + i + 1], c = d[(j + 1) * nx + i], e = d[(j + 1) * nx + i + 1];
    return Math.min(pad, a + (b - a) * fx + (c - a) * fz + (a - b - c + e) * fx * fz);
  };
  f.bounds = { x0, z0, x1: x0 + (nx - 1) * step, z1: z0 + (nz - 1) * step };
  return f;
}

// The outer cities grow round their old middles: Порт-Мид up from the docks, Песковегас out into the desert
// avoid: polylines [{pts, w}] (motorways, roads, rivers) no block may stand on; keep(cx, cz): any other condition
export function outerPlan(c, C, o) {
  const n = makeNoise((o.seed || 1) * 31 + 7);
  const ox = c.x - c.hx, oz = c.z - c.hz, cells = [];
  const segD = (x, z, a, b) => {
    const sx = b[0] - a[0], sz = b[1] - a[1], ll = sx * sx + sz * sz || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * sx + (z - a[1]) * sz) / ll));
    return hyp(x - a[0] - sx * t, z - a[1] - sz * t);
  };
  const clearOf = (x, z) => o.avoid.every(L => L.pts.every((p, i) => i === 0 || segD(x, z, L.pts[i - 1], p) > L.w / 2 + C * 0.72 + 14));
  for (let i = -o.E; i < c.nx + o.E; i++)
    for (let j = -o.E; j < c.nz + o.E; j++) {
      const cx = ox + C * i + C / 2, cz = oz + C * j + C / 2, core = i >= 0 && i < c.nx && j >= 0 && j < c.nz;
      if (core) {
        cells.push([i, j]);
        continue;
      }
      const u = (cx - o.cx) / o.ax, v = (cz - o.cz) / o.az, a = Math.atan2(v, u);
      if (u * u + v * v > Math.pow(1 + 0.12 * n(Math.cos(a) * 2 + 3, Math.sin(a) * 2 + 3), 2)) continue;
      if (!clearOf(cx, cz) || (o.keep && !o.keep(cx, cz))) continue;
      cells.push([i, j]);
    }
  return { ox, oz, cells, core: (i, j) => i >= 0 && i < c.nx && j >= 0 && j < c.nz };
}
