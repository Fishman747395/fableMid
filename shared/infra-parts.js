// What the infrastructure's builders share (shared/infra.js, infra-hope.js): a site's frame on a road, does a plan
// fit there, and laying it: its things with their walls (W.solids), its ground, signs and lights for the page.
// Plain functions of the map: no DOM, no three.js, no Math.random, no clock.
import { INFRA as C, PARTS } from './config/infra.js';
import { rowsOf } from './island-harbour.js';
import { atan2, hypot, sin, cos } from './worldgen/det.js';

const r3 = v => Math.round(v * 1000) / 1000;
const CELL = 64; // m: the squares the packs' homes are kept in

/** @typedef {{x: number, z: number, y: number, U: number[], V: number[], s: number, side: number, road: string}} Frame */

/** The frame of a place by a road: `s` m along it, on its `side` (1: the right of one who goes as its points run). @returns {Frame | null} */
export function frameOn(road, s, side) {
  const i = road.len.findIndex(l => l >= s);
  if (i < 1) return null;
  const k = (s - road.len[i - 1]) / (road.len[i] - road.len[i - 1] || 1), a = road.pts[i - 1], b = road.pts[i], t = road.tan[i];
  return { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, y: road.hs[i - 1] + (road.hs[i] - road.hs[i - 1]) * k, U: [t[0], t[1]], V: [-t[1] * side, t[0] * side], s, side, road: road.id };
}
/** A frame that is no road's: at a place, `yaw` its way along (a), its b to the right of that. @returns {Frame} */
export const frameAt = (W, x, z, yaw) => ({ x, z, y: W.groundAt(x, z), U: [sin(yaw), cos(yaw)], V: [-cos(yaw), sin(yaw)], s: 0, side: 1, road: '' });
/** @returns {[number, number]} */
export const toMap = (f, a, b) => [f.x + f.U[0] * a + f.V[0] * b, f.z + f.U[1] * a + f.V[1] * b];
/** @returns {[number, number]} */
export const toFrame = (f, x, z) => [(x - f.x) * f.U[0] + (z - f.z) * f.U[1], (x - f.x) * f.V[0] + (z - f.z) * f.V[1]];
/** The yaw of a thing whose front looks the frame's way [da, db]. */
export const yawOf = (f, [da, db]) => atan2(f.U[0] * da + f.V[0] * db, f.U[1] * da + f.V[1] * db);

/** The four corners and the middle of a box turned on the ground: `wide` m across its front, `len` m along its way `yaw`. */
const corners = (x, z, yaw, wide, len) => {
  const ax = (sin(yaw) * len) / 2, az = (cos(yaw) * len) / 2, bx = (cos(yaw) * wide) / 2, bz = (-sin(yaw) * wide) / 2;
  return [[x + ax + bx, z + az + bz], [x + ax - bx, z + az - bz], [x - ax - bx, z - az - bz], [x - ax + bx, z - az + bz], [x, z]];
};

/** The layer being laid on the map W: what is gathered for W.infra, and what a site keeps off. */
export function layer(W) {
  const homes = new Map();
  for (const p of W.packs) {
    const k = Math.floor(p.x / CELL) * 8192 + Math.floor(p.z / CELL);
    (homes.get(k) || homes.set(k, []).get(k)).push(p);
  }
  /** Is a pack's home within r m of a place? */
  const packBy = (x, z, r) => {
    for (let ix = Math.floor((x - r) / CELL); ix <= Math.floor((x + r) / CELL); ix++)
      for (let iz = Math.floor((z - r) / CELL); iz <= Math.floor((z + r) / CELL); iz++) for (const p of homes.get(ix * 8192 + iz) || []) if (hypot(p.x - x, p.z - z) < r) return true;
    return false;
  };
  /** Is a pack's home in a rect of a frame (a from..to, b from..to), or within `pad` m of it? */
  const packIn = (f, a0, b0, a1, b1, pad) => {
    const r = hypot(a1 - a0, b1 - b0) / 2 + pad, [cx, cz] = toMap(f, (a0 + a1) / 2, (b0 + b1) / 2);
    for (let ix = Math.floor((cx - r) / CELL); ix <= Math.floor((cx + r) / CELL); ix++)
      for (let iz = Math.floor((cz - r) / CELL); iz <= Math.floor((cz + r) / CELL); iz++)
        for (const p of homes.get(ix * 8192 + iz) || []) {
          const [a, b] = toFrame(f, p.x, p.z);
          if (a > a0 - pad && a < a1 + pad && b > b0 - pad && b < b1 + pad) return true;
        }
    return false;
  };
  return { W, sites: [], things: [], wires: [], ground: [], signs: [], lights: [], folk: [], left: [], packBy, packIn }; // (left: what was not laid, and why)
}

/**
 * May a site of round r stand with its middle at (x, z)? What every site keeps off, whatever it is. `walled`: it may
 * stand by Город Надежды's wall. `rect`: [frame, a0, b0, a1, b1]: the packs' homes keep off its ground, not off its round.
 * `kin(site)`: a site laid on one grid with it (a farm's yard and plots), which it need not keep its round off.
 */
export function clearOf(L, x, z, r, walled = false, rect = null, kin = null) {
  const W = L.W, O = C.off, near = (p, d) => !!p && hypot(p.x - x, p.z - z) < d;
  if (rect ? L.packIn(rect[0], rect[1], rect[2], rect[3], rect[4], O.pack) : L.packBy(x, z, r + O.pack)) return false;
  if ((W.portals || []).some(p => near(p, r + O.portal)) || (W.questPlaces || []).some(p => near(p, r + O.task)) || (W.stops || []).some(p => near(p, r + O.stop))) return false;
  if ((W.sites || []).some(s => near(s, r + s.r + 4)) || (W.villas || []).some(v => near(v, r + 60)) || near(W.town, r + (W.town ? W.town.r : 0) + 8) || near(W.atown, r + (W.atown ? W.atown.r : 0) + O.atown)) return false;
  if (!walled && W.hopeWall && near(W.hopeWall, r + W.hopeWall.keep + O.town)) return false;
  if (walled && W.hopeWall && near(W.hopeWall, r + W.hopeWall.out + 2)) return false;
  if (near(W.begin || W.start, r + O.start) || near(W.dailyStone, r + 14) || near(W.mine, r + 16) || Object.values(W.dunDoors || {}).some(p => near(p, r + 16)) || near(W.byHope && W.byHope.arena, r + 30)) return false;
  return !L.sites.some(s => !(kin && kin(s)) && near(s, (rect ? Math.min(r, hypot(rect[3] - rect[1], rect[4] - rect[2]) / 2) : r) + s.r + 3));
}

/** The things of a plan in a frame, as they would stand: [{part, x, z, yaw, s, dy, box: [w, l, h, small] | null}]. */
function stand(f, plan) {
  const out = [];
  for (const t of plan.things || []) {
    const [x, z] = toMap(f, t[1], t[2]);
    if (t[0] === '#post') out.push({ part: '', x, z, yaw: yawOf(f, [0, -1]), s: 1, dy: 0, box: [t[3], t[4], t[5], false] });
    else {
      const more = t[4] || {}, s = more.s || 1, B = PARTS[t[0]];
      out.push({ part: t[0], x, z, yaw: yawOf(f, t[3]), s, dy: more.dy || 0, free: !!more.free, box: B && more.solid !== false && !more.dy ? [B[0] * s, B[1] * s, B[2] * s, !!B[3]] : null });
    }
  }
  return out;
}

/**
 * Why a plan does not fit in a frame ('': it fits): its walls on free dry ground clear of every road and of what
 * stands there, its ground not far over or under the frame's height (a thing with `free` in its plan may stand higher: a board on a bank).
 */
export function unfit(L, f, plan, { rise = plan.rise || C.rise, dress = true } = {}) {
  const W = L.W, O = C.off;
  const bad = (x, z, pad, lim = rise) => (!W.roadClear(x, z, pad) ? 'road' : W.waterAt(x, z) > W.groundAt(x, z) ? 'water' : Math.abs(W.groundAt(x, z) - f.y) > lim ? 'rise' : dress && W.dress && W.dress.at(x, z) ? 'dress' : '');
  for (const g of plan.ground || [])
    for (const [a, b] of [[g[1], g[2]], [g[3], g[2]], [g[3], g[4]], [g[1], g[4]], [(g[1] + g[3]) / 2, (g[2] + g[4]) / 2]]) {
      const why = bad(...toMap(f, a, b), 0);
      if (why) return 'ground: ' + why;
    }
  for (const t of stand(f, plan)) {
    if (!t.box) continue;
    const P = corners(t.x, t.z, t.yaw, t.box[0], t.box[1]);
    for (const p of P) {
      const why = bad(p[0], p[1], O.road, t.free ? Infinity : rise) || (W.col.blocked(p[0], p[1]) ? 'wall' : '');
      if (why) return t.part + ': ' + why;
    }
    const x0 = Math.min(...P.map(p => p[0])) - O.wall, x1 = Math.max(...P.map(p => p[0])) + O.wall, z0 = Math.min(...P.map(p => p[1])) - O.wall, z1 = Math.max(...P.map(p => p[1])) + O.wall;
    /** @type {any} */
    let by = null;
    W.col.near(x0, z0, x1, z1, b => b.maxX > x0 && b.minX < x1 && b.maxZ > z0 && b.minZ < z1 && ((by = b), true));
    if (by) return t.part + ': a wall by it at ' + Math.round(by.minX) + ', ' + Math.round(by.minZ);
  }
  return '';
}
export const fits = (L, f, plan, how) => !unfit(L, f, plan, how);

/** A wall of the layer: a box turned on the ground, into W.solids as rows along the map's axes. */
export function wall(L, x, z, yaw, wide, len, y, h, small, site) {
  const W = L.W, more = { top: r3(y + h), small: !!small, infra: true, site };
  if (small || (wide <= 1.2 && len <= 1.2)) {
    const P = corners(x, z, yaw, wide, len);
    W.solids.add({ minX: Math.min(...P.map(p => p[0])), maxX: Math.max(...P.map(p => p[0])), minZ: Math.min(...P.map(p => p[1])), maxZ: Math.max(...P.map(p => p[1])), ...more });
  } else for (const b of rowsOf(x, z, yaw, len, wide, 0.5)) W.solids.add({ ...b, ...more });
}

/** A thing of the layer at a place of the map: for the page, and its wall (a part with one). @returns the thing */
export function thing(L, part, x, z, yaw, { s = 1, dy = 0, solid = true, site = -1, y = undefined } = {}) {
  const g = y === undefined ? L.W.groundAt(x, z) : y, B = PARTS[part];
  const t = { part, x: r3(x), y: r3(g + dy), z: r3(z), yaw: r3(yaw), s, site };
  L.things.push(t);
  if (B && solid && !dy) wall(L, x, z, yaw, B[0] * s, B[1] * s, g, B[2] * s, !!B[3], site);
  return t;
}

/** Lays a plan in a frame: the site, its things and their walls, its ground, signs and lights. @returns the site */
export function lay(L, kind, f, plan, more = {}) {
  const W = L.W, n = L.sites.length, [x, z] = toMap(f, 0, plan.mid || 0);
  const site = { kind, n, x: r3(x), z: r3(z), y: r3(f.y), r: plan.r, yaw: r3(yawOf(f, [0, -1])), road: f.road, at: Math.round(f.s), side: f.side, ...more };
  L.sites.push(site);
  for (const t of stand(f, plan)) {
    // (a thing wider than a step stands on the lowest ground under it: on a slope its uphill side is in the ground, none of it in the air)
    const y = t.box && Math.max(t.box[0], t.box[1]) > 2 ? Math.min(...corners(t.x, t.z, t.yaw, t.box[0], t.box[1]).map(p => W.groundAt(p[0], p[1]))) : W.groundAt(t.x, t.z);
    if (t.part) L.things.push({ part: t.part, x: r3(t.x), y: r3(y + t.dy), z: r3(t.z), yaw: r3(t.yaw), s: t.s, site: n });
    if (t.box) wall(L, t.x, t.z, t.yaw, t.box[0], t.box[1], y, t.box[2], t.box[3], n);
  }
  for (const g of plan.ground || []) {
    const [gx, gz] = toMap(f, (g[1] + g[3]) / 2, (g[2] + g[4]) / 2);
    L.ground.push({ kind: g[0], x: r3(gx), z: r3(gz), yaw: r3(atan2(f.U[0], f.U[1])), l: Math.abs(g[3] - g[1]), w: Math.abs(g[4] - g[2]), site: n, ...(g[5] || {}) });
  }
  for (const s of plan.signs || []) {
    const [sx, sz] = toMap(f, s[1], s[2]);
    L.signs.push({ name: s[0] === '@board' ? more.board : s[0], x: r3(sx), y: r3(W.groundAt(sx, sz) + s[3]), z: r3(sz), yaw: r3(yawOf(f, s[4])), w: s[5], h: s[6], site: n });
  }
  for (const l of plan.lights || []) {
    const [lx, lz] = toMap(f, l[0], l[1]);
    L.lights.push({ kind: l[3], x: r3(lx), y: r3(W.groundAt(lx, lz) + l[2]), z: r3(lz), yaw: site.yaw, site: n });
  }
  return site;
}

/** Is a place on a laid ground that grows no grass (or within `pad` m of one)? The grounds are kept by the square of the map: the page asks for every tuft. */
export function pavedOf(list) {
  const cells = new Map(), G = 64;
  for (const g of list) {
    if (g.grass) continue;
    const r = hypot(g.l, g.w) / 2 + 2;
    for (let ix = Math.floor((g.x - r) / G); ix <= Math.floor((g.x + r) / G); ix++) for (let iz = Math.floor((g.z - r) / G); iz <= Math.floor((g.z + r) / G); iz++) (cells.get(ix * 8192 + iz) || cells.set(ix * 8192 + iz, []).get(ix * 8192 + iz)).push({ ...g, s: sin(g.yaw), c: cos(g.yaw) });
  }
  return (x, z, pad = 0) => {
    const l = cells.get(Math.floor(x / G) * 8192 + Math.floor(z / G));
    if (l) for (const g of l) if (Math.abs((x - g.x) * g.s + (z - g.z) * g.c) < g.l / 2 + pad && Math.abs((x - g.x) * g.c - (z - g.z) * g.s) < g.w / 2 + pad) return true;
    return false;
  };
}
