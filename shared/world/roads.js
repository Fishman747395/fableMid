// Part of the world builder (shared/world.js): the roads: the city streets, the highways, the serpentine; the road grid for roadNear.
// Each step reads what the steps before it made from the context C and adds what the steps after it need.
import { MOUNTAIN, ROADS } from '../config.js';
import { STREETS_X, STREETS_Z } from '../metro.js';
import { hyp, spline } from './util.js';

// ================= roads =================
export function roads(C) {
  const { CB, CELL, HALF, KC, MG, MT, N, ROAD, W, carves, hills } = C;
  for (let k = 0; k <= N; k++) W.streets.push(-HALF + k * CELL);
  const mkRoad = (def, pts, extra = {}) => {
    const tan = pts.map((p, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = hyp(b[0] - a[0], b[1] - a[1]) || 1;
      return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    });
    const len = [0];
    for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + hyp(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    return { id: def.id, name: def.name, w: def.w, closed: !!def.closed, pts, tan, len, ...extra };
  };
  // the highways that left the old little city now start where the metropolis ends: at the crossing of the city's edge nearest
  // to the line they took out of town (straight out of it for the first 60 m)
  const edgeNodes = [];
  for (let i = MG.i0; i <= MG.i1 + 1; i++)
    for (let j = MG.j0; j <= MG.j1 + 1; j++) {
      if (!MG.deg(i, j)) continue;
      const out = [MG.cellOf(i - 1, j - 1), MG.cellOf(i, j - 1), MG.cellOf(i - 1, j), MG.cellOf(i, j)].filter(c => !c).length;
      if (out) edgeNodes.push([CELL * i, CELL * j]);
    }
  W.cityExit = (ux, uz) => {
    let s = 0;
    while (s < 3000 && MG.inside(ux * s, uz * s)) s += 4;
    let best = null, bd = 1e9;
    for (const q of edgeNodes) {
      const d = hyp(q[0] - ux * s, q[1] - uz * s);
      if (d < bd) (bd = d), (best = q);
    }
    return best;
  };
  const trimmed = def => {
    if (def.closed || hyp(def.pts[0][0], def.pts[0][1]) > 400) return def.pts;
    const p0 = def.pts[0], l0 = hyp(p0[0], p0[1]), ux = p0[0] / l0, uz = p0[1] / l0, q = W.cityExit(ux, uz), ql = hyp(q[0], q[1]);
    // axis roads go straight out along their street; the others leave the edge crossing outwards
    const axis = Math.abs(ux) < 0.01 || Math.abs(uz) < 0.01, dx = axis ? ux : q[0] / ql, dz = axis ? uz : q[1] / ql;
    const rest = def.pts.filter(p => hyp(p[0], p[1]) > ql + 160 && !MG.inside(p[0], p[1], 120));
    return [q, [q[0] + dx * 60, q[1] + dz * 60], ...rest];
  };
  for (const def of ROADS) W.roads.push(mkRoad(def, spline(trimmed(def), def.closed, 8)));
  W.trimRoad = trimmed;
  // the city streets join the road network (for routes, the traffic and calling a car); they are drawn by the city itself
  for (const r of MG.runs) {
    const line = [];
    for (let t = r.a - (r.a <= MG.i0 * CELL ? 0 : 0); t <= r.b + 0.01; t += 8) line.push(r.along === 'x' ? [t, r.line] : [r.line, t]);
    if (Math.abs(line[line.length - 1][r.along === 'x' ? 0 : 1] - r.b) > 0.01) line.push(r.along === 'x' ? [r.b, r.line] : [r.line, r.b]);
    const name = r.along === 'x' ? STREETS_X[(((r.k + 16) % STREETS_X.length) + STREETS_X.length) % STREETS_X.length] + ' улица' : STREETS_Z[(((r.k + 16) % STREETS_Z.length) + STREETS_Z.length) % STREETS_Z.length];
    W.roads.push(mkRoad({ id: (r.along === 'x' ? 'cz' : 'cx') + r.line + ':' + r.a, name, w: ROAD }, line, { city: true }));
  }
  const RC = 64, rgrid = new Map();
  W.roads.forEach((rd, ri) => {
    for (let i = 0; i < rd.pts.length - 1; i++) {
      const a = rd.pts[i], b = rd.pts[i + 1], pad = rd.w / 2 + 12;
      for (let ix = Math.floor((Math.min(a[0], b[0]) - pad) / RC); ix <= Math.floor((Math.max(a[0], b[0]) + pad) / RC); ix++)
        for (let iz = Math.floor((Math.min(a[1], b[1]) - pad) / RC); iz <= Math.floor((Math.max(a[1], b[1]) + pad) / RC); iz++) {
          const k = ix * 1000 + iz;
          let l = rgrid.get(k);
          if (!l) rgrid.set(k, (l = []));
          l.push(ri * 100000 + i);
        }
    }
  });
  // the serpentine of Лысая гора: from the southern road to the summit, carved into the mountain
  {
    const rM = MT.road((x, z) => hills(x, z));
    // the way from the southern road to the foot of the mountain (on the ground as it is), then up
    const s0 = MOUNTAIN.start, p0 = rM.pts[0], p1 = rM.pts[3], tx = p0[0] - p1[0], tz = p0[1] - p1[1], tl = hyp(tx, tz);
    const lead = spline([s0, [(s0[0] + p0[0]) / 2 + (tx / tl) * 60, (s0[1] + p0[1]) / 2 + (tz / tl) * 60], [p0[0] + (tx / tl) * 40, p0[1] + (tz / tl) * 40]], false, 8);
    // the lead is carved too: an even grade from the southern road down (or up) to where the serpentine begins
    const h0 = hills(lead[0][0], lead[0][1]) + MT.rock(lead[0][0], lead[0][1]);
    const lh = lead.map((_, i) => h0 + ((rM.hs[0] - h0) * i) / lead.length);
    const pts = lead.concat(rM.pts), hs = lh.concat(rM.hs);
    const rd = mkRoad({ ...MOUNTAIN.road }, pts, { hs, mountain: true });
    W.roads.push(rd);
    const ri = W.roads.length - 1;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      // the road grid (for roadNear)
      for (let ix = Math.floor((Math.min(a[0], b[0]) - rd.w / 2 - 12) / RC); ix <= Math.floor((Math.max(a[0], b[0]) + rd.w / 2 + 12) / RC); ix++)
        for (let iz = Math.floor((Math.min(a[1], b[1]) - rd.w / 2 - 12) / RC); iz <= Math.floor((Math.max(a[1], b[1]) + rd.w / 2 + 12) / RC); iz++) {
          const k = ix * 1000 + iz;
          let l = rgrid.get(k);
          if (!l) rgrid.set(k, (l = []));
          l.push(ri * 100000 + i);
        }
      // the carve grid: only the part on the mountain
      if (hs[i] == null || hs[i + 1] == null) continue;
      const pad = rd.w / 2 + 4.5 + CB;
      for (let ix = Math.floor((Math.min(a[0], b[0]) - pad) / KC); ix <= Math.floor((Math.max(a[0], b[0]) + pad) / KC); ix++)
        for (let iz = Math.floor((Math.min(a[1], b[1]) - pad) / KC); iz <= Math.floor((Math.max(a[1], b[1]) + pad) / KC); iz++) {
          const k = ix * 10000 + iz;
          let l = carves.get(k);
          if (!l) carves.set(k, (l = []));
          l.push(i);
        }
    }
    C.carveRoad = rd;
  }
  // the nearest point of any road within R (or null): {d, x, z, tx, tz, road, edge: d - road.w/2}
  // (y: only the roads near that height — not the flyover over one's head)
  W.roadNear = (x, z, R, highwaysOnly = false, y) => {
    let best = null;
    for (let ix = Math.floor((x - R) / RC); ix <= Math.floor((x + R) / RC); ix++)
      for (let iz = Math.floor((z - R) / RC); iz <= Math.floor((z + R) / RC); iz++) {
        const l = rgrid.get(ix * 1000 + iz);
        if (!l) continue;
        for (const e of l) {
          const rd = W.roads[(e / 100000) | 0], i = e % 100000;
          if (highwaysOnly && rd.city) continue;
          if (y !== undefined && rd.hs && rd.hs[i] != null && Math.abs(rd.hs[i] - y) > 5) continue;
          const a = rd.pts[i], b = rd.pts[i + 1], sx = b[0] - a[0], sz = b[1] - a[1], ll = sx * sx + sz * sz || 1;
          const t = Math.max(0, Math.min(1, ((x - a[0]) * sx + (z - a[1]) * sz) / ll));
          const px = a[0] + sx * t, pz = a[1] + sz * t, d = hyp(x - px, z - pz);
          if (d <= R && (!best || d - rd.w / 2 < best.edge)) {
            const l2 = Math.sqrt(ll);
            best = { d, x: px, z: pz, tx: sx / l2, tz: sz / l2, road: rd, edge: d - rd.w / 2 };
          }
        }
      }
    return best;
  };
  // no road surface within `pad` metres of the point
  W.roadClear = (x, z, pad) => {
    const r = W.roadNear(x, z, pad + 10);
    return !r || r.edge > pad;
  };
  Object.assign(C, { mkRoad, RC, rgrid });
}
