// The infrastructure round Город Надежды (config/infra.js HOPE_INFRA): the farms in the north and the west, the
// scrapyard in the east, the market before the gate, the cemetery on the hill, the pumping station, the wind turbines
// and the line of pylons from them to the wall. A step of infra.js, over the island as it stands: every place is
// looked for by rule (free ground clear of every pack's home, road, task and wall), nothing laid before is moved.
// Plain functions of the map: no DOM, no three.js, no Math.random, no clock.
import { HOPE_INFRA as H } from './config/infra.js';
import { frameAt, frameOn, toMap, clearOf, fits, lay } from './infra-parts.js';
import { atan2, hypot, sin, cos, RAD } from './worldgen/det.js';

/** A plan with a fence round it and rows of things in it, as a plan of things: {fence: {a, b, gate: [from, to] along its front, parts, piece}, rows: {a, b, da, db, parts}}. */
function whole(plan, k = 0) {
  const things = [...(plan.things || [])], F = plan.fence, R = plan.rows;
  if (F) {
    const [a0, a1] = F.a, [b0, b1] = F.b, part = i => F.parts[(i + k) % F.parts.length];
    let i = 0;
    for (let a = a0 + F.piece / 2; a < a1; a += F.piece, i++) {
      if (!(a > F.gate[0] - 0.1 && a < F.gate[1] + F.piece - 0.1)) things.push([part(i), a, b0, [0, -1]]);
      things.push([part(i + 1), a, b1, [0, 1]]);
    }
    for (let b = b0 + F.piece / 2; b < b1; b += F.piece, i++) things.push([part(i), a0, b, [-1, 0]], [part(i + 2), a1, b, [1, 0]]);
  }
  if (R) {
    let i = k;
    for (let b = R.b[0]; b <= R.b[1] + 1e-6; b += R.db) for (let a = R.a[0]; a <= R.a[1] + 1e-6; a += R.da, i++) if ((i * 7) % 11 !== 3) things.push([R.parts[(i * 5 + ((i / 3) | 0)) % R.parts.length], a + (((i * 13) % 5) - 2) * 0.12, b + (((i * 7) % 5) - 2) * 0.1, [(((i * 3) % 5) - 2) * 0.06, -1]]);
  }
  return { ...plan, things };
}

/** A farm's plot of a crop: fenced soil, its rows; or the greenhouses' plot. */
function plotOf(kind, n) {
  const P = H.plot, l = P.l, w = P.w, things = [];
  if (kind === 'hoops') things.push(['hoop', -9, 0, [0, -1]], ['hoop', -2.5, 0.5, [0, -1]], ['greenhouse', 7.5, 1, [0, -1]], ['barrel', 2.6, -7.6, [1, 0]], ['barrel', 3.5, -7.2, [0, 1]], ['crate', 12.6, -6.4, [0.3, -1]], ['farmer-b', 3.2, -4.6, [0.4, -1]]);
  else {
    for (let b = -w / 2 + 2; b <= w / 2 - 2; b += P.row) for (let a = -l / 2 + 1.5 + P.piece / 2; a <= l / 2 - 1.5 - P.piece / 2 + 0.01; a += P.piece) things.push(['crop-' + kind, a, b, [0, -1]]);
    if (n % 2 === 0) things.push(['scarecrow', (n % 3) * 5 - 5, 1.2, [0.2, -1]]);
    if (n % 3 === 1) things.push(['farmer', 6 - n, -3.5, [0.6, -1]]);
  }
  return whole({ r: P.r, rise: P.rise, ground: [[kind === 'wheat' ? 'wheat' : kind === 'hoops' ? 'dirt' : 'soil', -l / 2, -w / 2, l / 2, w / 2]], things, fence: { a: [-l / 2, l / 2], b: [-w / 2, w / 2], gate: [-P.gate * P.fence * 0.5, P.gate * P.fence * 0.5 - P.fence], parts: ['fence'], piece: P.fence }, signs: [], lights: [] }, n);
}

/** @param L  the layer (infra-parts.js) @param {() => number} _R  the layer's own luck (no luck here: the places are found by rule) */
export function hopeInfra(L, _R) {
  const W = L.W, C = W.hopeWall || (W.cities && W.cities.hope);
  if (!C || !W.hopeWall) return;
  /** The frame of a place by the town: its front looks at the town's middle. */
  const facing = (x, z) => {
    const d = hypot(x - C.x, z - C.z) || 1, vx = (x - C.x) / d, vz = (z - C.z) / d;
    return frameAt(W, x, z, atan2(vz, -vx));
  };
  /** The frames where a plan fits in a sector of the land round the town: the nearest ring first, from the sector's middle outwards; `most` of them at most. */
  const places = (plan, arc, far, most) => {
    const list = [], mid = (arc[0] + arc[1]) / 2, half = (arc[1] - arc[0]) / 2;
    for (let r = far[0]; r <= far[1]; r += H.seek.ring)
      for (let k = 0; k * H.seek.arc <= half; k++)
        for (const e of k ? [1, -1] : [1]) {
          const t = (mid + e * k * H.seek.arc) * RAD, x = C.x + cos(t) * r, z = C.z + sin(t) * r, f = facing(x, z);
          if (clearOf(L, x, z, plan.r, true, rectOf(f, plan)) && fits(L, f, plan) && list.push(f) >= most) return list;
        }
    return list;
  };
  /** The frame where a plan fits in a sector (the first; `high`: of them all, the highest ground), or null. */
  const find = (plan, arc, far, high = false) => {
    const list = places(plan, arc, far, high ? Infinity : 1);
    return list.reduce((best, f) => (!best || f.y > best.y ? f : best), null);
  };
  /** A plan's ground in its frame (its first laid ground, else its fence's), for the packs' homes to keep off. */
  const rectOf = (f, plan) => {
    const g = plan.ground && plan.ground[0], F = plan.fence;
    return g ? [f, g[1], g[2], g[3], g[4]] : F ? [f, F.a[0], F.b[0], F.a[1], F.b[1]] : null;
  };
  const put = (kind, plan, f, more) => (f ? lay(L, kind, f, plan, more) : (L.left.push(kind + ': no room'), null));

  // ---- the scrapyard in the east, the cemetery on the hill, the pumping station (the big ones first: the plots fill what is left)
  const S = H.scrapyard, yard = whole(S.plan);
  put('scrapyard', yard, find(yard, S.arc, S.far));
  const Ce = H.cemetery, graves = whole(Ce.plan);
  put('cemetery', graves, find(graves, Ce.arc, Ce.far, Ce.high));
  const Pu = H.pumping, pump = whole(Pu.plan);
  put('pumping', pump, find(pump, Pu.arc, Pu.far));

  // ---- the market before the gate, by the Tract
  const G = W.hopeWall.gate, tract = W.roads.find(r => r.id === G.road);
  if (tract) {
    let at = -1;
    tract.pts.forEach((p, i) => (at < 0 || hypot(p[0] - G.x, p[1] - G.z) < hypot(tract.pts[at][0] - G.x, tract.pts[at][1] - G.z)) && (at = i));
    const out = hypot(tract.pts[0][0] - C.x, tract.pts[0][1] - C.z) > hypot(tract.pts[tract.pts.length - 1][0] - C.x, tract.pts[tract.pts.length - 1][1] - C.z) ? -1 : 1; // (which way along it leads out of the town)
    let f = null;
    const M = H.market;
    for (let d = M.back[0]; d <= M.back[1] && !f; d += 4)
      for (const side of [-1, 1]) {
        const q = frameOn(tract, tract.len[at] + out * d, side);
        if (!f && q && clearOf(L, ...toMap(q, 0, M.plan.mid), M.plan.r, true, rectOf(q, M.plan)) && fits(L, q, M.plan)) f = q;
      }
    put('market', M.plan, f);
  }

  // ---- the wind turbines in the north, and the pylons from them to the wall
  const Wd = H.wind, mast = { r: Wd.r, rise: 30, things: [['turbine', 0, 0, [0, -1]]], signs: [], lights: [] };
  const w0 = put('windfarm', mast, find(mast, Wd.arc, Wd.far, true));
  if (w0) line(w0, mast);

  // ---- the farms: a yard where the most plots fit round it (of the first `tries` places a yard fits), then its plots
  const plotsBy = f => H.plots.map(([da, db], i) => {
    const [x, z] = toMap(f, da, db), plan = plotOf(H.crops[i % H.crops.length], i), q = frameAt(W, x, z, atan2(f.U[0], f.U[1]));
    return clearOf(L, x, z, plan.r, true, rectOf(q, plan), () => false) && fits(L, q, plan) ? [da, db] : null;
  }).filter(Boolean);
  for (const F of H.farms) {
    let f = null, most = -1;
    for (const q of places(H.yard, F.arc, F.far, H.tries)) {
      const n = Math.min(H.most, plotsBy(q).length);
      if (n > most && most < H.enough) (f = q), (most = n);
    }
    // (each farm its own barn)
    const yard = F.barn ? { ...H.yard, things: H.yard.things.map(t => (t[0] === 'barn' ? [F.barn, ...t.slice(1)] : t)) } : H.yard;
    if (!put('farm', yard, f, { name: F.name })) continue;
    let n = 0;
    for (const [da, db] of H.plots) {
      if (n >= H.most) break;
      const [x, z] = toMap(f, da, db), plan = plotOf(H.crops[n % H.crops.length], n), q = frameAt(W, x, z, atan2(f.U[0], f.U[1]));
      if (clearOf(L, x, z, plan.r, true, rectOf(q, plan), o => o.farm === F.name || (o.kind === 'farm' && o.name === F.name)) && fits(L, q, plan)) lay(L, 'plot', q, plan, { farm: F.name }), n++;
    }
  }

  /** The other turbines by the first, and the pylons from it to the wall. */
  function line(w0, mast) {
  const tx = -(w0.z - C.z), tz = w0.x - C.x, tl = hypot(tx, tz) || 1; // (across the line from the town to the first)
  for (let k = 1, e = 1; k < Wd.n; k++, e = -e) {
    const x = w0.x + (tx / tl) * Wd.apart * e * Math.ceil(k / 2), z = w0.z + (tz / tl) * Wd.apart * e * Math.ceil(k / 2), f = facing(x, z);
    if (clearOf(L, x, z, mast.r, true) && fits(L, f, mast)) lay(L, 'turbine', f, mast);
  }
  const Ln = H.line, tower = { r: Ln.r, rise: 30, things: [['pylon', 0, 0, [0, -1]]], signs: [], lights: [] };
  const dx = w0.x - C.x, dz = w0.z - C.z, len = hypot(dx, dz), ux = dx / len, uz = dz / len;
  /** A pylon's (or the wall's) wire ends: across the line. */
  const tips = (x, y, z, arms) => arms.map(([d, up]) => [x - uz * d, y + up, z + ux * d]);
  let last = tips(C.x + ux * W.hopeWall.r, W.hopeWall.y, C.z + uz * W.hopeWall.r, Ln.arms.map(([d]) => [d * 0.5, W.hopeWall.h + 0.4])), lastAt = W.hopeWall.r, first = true;
  for (let d = W.hopeWall.out + Ln.first; d < len - 30; d += Ln.step) {
    let f = null;
    for (const s of Ln.shift) {
      const x = C.x + ux * (d + s), z = C.z + uz * (d + s), q = facing(x, z);
      if (!f && !L.packBy(x, z, tower.r + 4) && fits(L, q, tower, { dress: false })) f = q;
    }
    if (!f) continue;
    lay(L, first ? 'powerline' : 'pylon', f, tower);
    const t = L.things[L.things.length - 1], now = tips(t.x, t.y, t.z, Ln.arms), far = hypot(t.x - C.x, t.z - C.z);
    first = false;
    for (let k = 0; k < now.length; k++) L.wires.push([...last[k], ...now[k], Ln.sag * Math.min(1, (far - lastAt) / Ln.step)].map(v => Math.round(v * 100) / 100));
    (last = now), (lastAt = far);
  }
  // (the last span: to the first turbine's foot, where its cable goes into the ground)
  const end = tips(w0.x - ux * 3, w0.y, w0.z - uz * 3, Ln.arms.map(([d]) => [d * 0.2, 2.5]));
  for (let k = 0; k < end.length; k++) L.wires.push([...last[k], ...end[k], Ln.sag * 0.5].map(v => Math.round(v * 100) / 100));
}
}
