// Part of the world builder (shared/world.js): the new lands: rivers, Порт-Мид and Лас-Мидас, their villages, motorways and bridges.
// Each step reads what the steps before it made from the context C and adds what the steps after it need.
import { BRIDGE, CITIES, MOTORWAYS, OUTER, OUTER_CAMPS, OUTER_ROADS, OUTER_VILLAGES, RIVERS, VILLAGE_R } from '../config.js';
import { STREETS_X, STREETS_Z, distField, fillGrid, outerPlan, planGrid, streetsOf } from '../metro.js';
import { rng, smooth } from '../noise.js';
import { OUTER_GROW, hyp, portDistrict, spline, vegasDistrict } from './util.js';

// ================= the new lands: rivers, Порт-Мид and
export function newLands(C) {
  const { CELL, CO, RC, ROAD, RVC, W, addFeat, mkRoad, rgrid, rivGrid, seed } = C;
  // Песковегас, villages, the motorways and roads with bridges and flyovers, the camps out there. All of it after the old world
  // is made (its own randomness), so the old world stays as it was — but for the new roads through it and their bridges.
  const RO = rng(seed * 4241 + 77);
  const gridAdd = (map, cell, mul, a, b, pad, v) => {
    for (let ix = Math.floor((Math.min(a[0], b[0]) - pad) / cell); ix <= Math.floor((Math.max(a[0], b[0]) + pad) / cell); ix++)
      for (let iz = Math.floor((Math.min(a[1], b[1]) - pad) / cell); iz <= Math.floor((Math.max(a[1], b[1]) + pad) / cell); iz++) {
        const k = ix * mul + iz;
        let l = map.get(k);
        if (!l) map.set(k, (l = []));
        l.push(v);
      }
  };
  const avg = (g, i, k) => {
    let a = 0, c = 0;
    for (let j = Math.max(0, i - k); j <= Math.min(g.length - 1, i + k); j++) (a += g[j]), c++;
    return a / c;
  };
  // ---- rivers: the water level follows the ground down, never rising; a lake at the end of one ----
  for (const def of RIVERS) {
    const pts = spline(def.pts, false, 10), n = pts.length, g = pts.map(p => W.heightAt(p[0], p[1]));
    // the water: 1.2 m under the ground smoothed over 500 m (no water stands over the ground); at the mouth it comes to the sea's level
    const wl = g.map((_, i) => {
      const [x, z] = pts[i], v = avg(g, i, 25) - 1.2, sea = smooth(-500, -60, z - W.coastZ(x));
      return Math.min(v, g[i] - 1.2) * (1 - sea) + W.sea * sea;
    });
    const r = { id: def.id, name: def.name, w: def.w, pts, wl };
    W.rivers.push(r);
    const ri = W.rivers.length - 1;
    for (let i = 0; i < n - 1; i++) gridAdd(rivGrid, RVC, 1000, pts[i], pts[i + 1], def.w / 2 + 45, ri * 100000 + i);
    if (def.lake) {
      const L = def.lake, wy = wl[n - 1] - 0.3;
      addFeat({ kind: 'flat', x: L.x, z: L.z, r: L.r, b: 90, h: wy - 3, clear: L.r + 60 });
      W.ponds.push({ x: L.x, z: L.z, r: L.r, b: 90, wy, wr: L.r + 90 * 0.62, big: true, name: def.name });
    }
  }
  // ---- the new cities: a flat rectangle; the port's docks down to the quay ----
  for (const def of CITIES) {
    const hx = (def.nx * CELL) / 2, hz = (def.nz * CELL) / 2, Rx = hx + ROAD / 2, Rz = hz + ROAD / 2;
    const y = def.style === 'port' ? 2 : Math.round(W.heightAt(def.x, def.z) * 2) / 2;
    // (grid, inside, docks: set below, once the city's plan is made)
    const c = { ...def, hx, hz, Rx, Rz, y, blocks: [], buildings: [], parks: [], lamps: [], trees: [], containers: [], cranes: [], signs: [], grid: null, inside: null, docks: null };
    // The city grows round its old middle (hx, hz, Rx, Rz stay the middle's: the story's places hang on them)
    const port = def.style === 'port', E = OUTER_GROW[def.id];
    const avoid = [...MOTORWAYS.map(m => ({ pts: m.pts, w: m.w + 10 })), ...OUTER_ROADS.map(r => ({ pts: r.pts, w: r.w + 10 })), ...RIVERS.map(r => ({ pts: r.pts, w: r.w + 30 }))];
    const lh = { x: OUTER.bay.x - OUTER.bay.w * 1.35 };
    const plan = outerPlan(c, CELL, {
      ...E, seed: seed + def.nx, avoid,
      keep: port
        ? (x, z) => z + CELL / 2 < c.z + Rz + 4 || (Math.abs(x - CO.port.x) > CO.port.half + 50 && z + CELL / 2 < W.coastZ(x) - 90 && Math.abs(x - lh.x) > 120)
        : () => true,
    });
    const G = planGrid({
      id: c.id, name: c.name, ox: plan.ox, oz: plan.oz, C: CELL, ROAD, y, cells: plan.cells, seed: seed * 977 + def.nx * 13, core: plan.core, palms: true, desert: !port,
      district: port ? portDistrict(c) : vegasDistrict(c), specials: E.specials || [], curbCars: 0.04, cx: c.x, cz: c.z, mallName: port ? 'ТЦ «ЯКОРЬ»' : 'ТЦ «МИРАЖ»',
    });
    c.grid = G;
    c.inside = (x, z, m = 0) => G.inside(x, z, m);
    const b = port ? 90 : 170, df = distField(G, b + 40);
    addFeat({ kind: 'flat', dist: df, x: c.x, z: c.z, r: 0, b, h: y, rad: Math.hypot(df.bounds.x1 - df.bounds.x0, df.bounds.z1 - df.bounds.z0) / 2 + 20, clearFn: (x, z) => G.inside(x, z, 6) });
    if (def.style === 'port') {
      const P = CO.port, z0 = c.z + Rz, hz2 = (P.z - z0) / 2;
      c.docks = { x: P.x, z: z0 + hz2, hx: P.half, hz: hz2, y, quay: P.z };
      addFeat({ kind: 'flat', rect: true, x: P.x, z: z0 + hz2, hx: P.half, hz: hz2, r: 0, b: 8, h: y, rad: P.half + 30, clearBox: [P.half + 4, hz2 + 4] });
    }
    W.cities.push(c);
    W.hubs.push({ id: c.id, name: c.name, x: c.x - hx + Math.round(def.nx / 2) * CELL + 6, z: c.z + 20, yaw: 0 });
  }
  // ---- the new villages ----
  const nv0 = W.villages.length;
  for (const v of OUTER_VILLAGES) {
    const h = W.heightAt(v.x, v.z);
    W.villages.push({ ...v, h });
    addFeat({ kind: 'flat', x: v.x, z: v.z, r: VILLAGE_R - 10, b: 150, h, clear: VILLAGE_R - 6 });
    W.hubs.push({ id: v.id, name: v.name, x: v.x + 9, z: v.z + 9, yaw: 0 });
  }
  // ---- the new roads: the cities' streets, the motorways, the highways and the roads between the villages ----
  const r0 = W.roads.length;
  const addRoad = (def, pts, extra) => {
    const rd = mkRoad(def, pts, extra);
    W.roads.push(rd);
    const ri = W.roads.length - 1;
    for (let i = 0; i < pts.length - 1; i++) gridAdd(rgrid, RC, 1000, pts[i], pts[i + 1], rd.w / 2 + 12, ri * 100000 + i);
    return rd;
  };
  for (const c of W.cities.slice(1))
    for (const r of c.grid.runs) {
      const line = [];
      for (let t = r.a; t <= r.b + 0.01; t += 8) line.push(r.along === 'x' ? [t, r.line] : [r.line, t]);
      if (Math.abs(line[line.length - 1][r.along === 'x' ? 0 : 1] - r.b) > 0.01) line.push(r.along === 'x' ? [r.b, r.line] : [r.line, r.b]);
      const name = r.along === 'x' ? STREETS_X[(((r.k * 3 + c.nx) % STREETS_X.length) + STREETS_X.length) % STREETS_X.length] + ' улица' : STREETS_Z[(((r.k * 5 + c.nz) % STREETS_Z.length) + STREETS_Z.length) % STREETS_Z.length];
      addRoad({ id: c.id + (r.along === 'x' ? 'z' : 'x') + r.line + ':' + r.a, name, w: ROAD }, line, { city: true, cityId: c.id });
    }
  for (const def of MOTORWAYS) addRoad(def, spline(W.trimRoad(def), false, 8), { motorway: true });
  for (const def of OUTER_ROADS) addRoad(def, spline(def.pts, false, 8), {});
  Object.assign(C, { RO, gridAdd, avg, nv0, r0, addRoad });
}

export function newRoadHeights(C) {
  const { DKC, KC, OCB, RC, W, addRoad, avg, deckGrid, gridAdd, inner, ocarves, r0, rgrid, riverAt } = C;
  // ---- the height of every road: its bed, its bridges ----
  // the new roads: the ground smoothed, cut at most BRIDGE.cut into a hill, no steeper than BRIDGE.grade (a dip deeper than that —
  // a gorge, a river bed — is crossed by a bridge); over a river the deck stands 3.5 m over the water; a motorway goes over the
  // roads it crosses (a flyover); over the bay the high deck of the suspension bridge. The old roads stay on their ground, but
  // for their bridges over the new rivers.
  const segX = (a, b, c, d) => {
    const rx = b[0] - a[0], rz = b[1] - a[1], sx = d[0] - c[0], sz = d[1] - c[1], den = rx * sz - rz * sx;
    if (Math.abs(den) < 1e-9) return null;
    const t = ((c[0] - a[0]) * sz - (c[1] - a[1]) * sx) / den, u = ((c[0] - a[0]) * rz - (c[1] - a[1]) * rx) / den;
    return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : null;
  };
  const G = BRIDGE.grade;
  W.decks = [];
  W.flyovers = [];
  // where a motorway crosses another road: it goes over (a flyover), and two slip roads join them (an interchange)
  W.roads.forEach((rd, ri) => {
    if (!rd.motorway) return;
    const n = rd.pts.length;
    for (let i = 0; i < n - 1; i++) {
      const a = rd.pts[i], b = rd.pts[i + 1], seen = new Set();
      for (let ix = Math.floor(Math.min(a[0], b[0]) / RC); ix <= Math.floor(Math.max(a[0], b[0]) / RC); ix++)
        for (let iz = Math.floor(Math.min(a[1], b[1]) / RC); iz <= Math.floor(Math.max(a[1], b[1]) / RC); iz++)
          for (const e of rgrid.get(ix * 1000 + iz) || []) {
            const oj = (e / 100000) | 0, j = e % 100000, o = W.roads[oj];
            if (oj === ri || o.city || o.motorway || seen.has(e)) continue;
            seen.add(e);
            const t = segX(a, b, o.pts[j], o.pts[j + 1]);
            if (t === null) continue;
            const x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
            const ends = [rd.pts[0], rd.pts[n - 1], o.pts[0], o.pts[o.pts.length - 1]];
            if (ends.some(q => hyp(q[0] - x, q[1] - z) < 60) || W.flyovers.some(F => hyp(F.x - x, F.z - z) < 50)) continue; // a junction, not a crossing
            W.flyovers.push({ x, z, over: ri, under: oj, i, j, y: W.heightAt(x, z) + BRIDGE.fly });
          }
    }
  });
  for (const F of W.flyovers) {
    const M = W.roads[F.over], L = W.roads[F.under], tx = M.tan[F.i][0], tz = M.tan[F.i][1];
    const at = (rd, i0, ds) => {
      let i = i0;
      const s0 = rd.len[i0];
      if (ds > 0) while (i < rd.pts.length - 1 && rd.len[i] - s0 < ds) i++;
      else while (i > 0 && s0 - rd.len[i] < -ds) i--;
      return rd.pts[i];
    };
    for (const sg of [-1, 1]) {
      const A = at(M, F.i, sg * 300);
      const B1 = at(L, F.j, 110), B2 = at(L, F.j, -110), B = ((B1[0] - F.x) * tx + (B1[1] - F.z) * tz) * sg > 0 ? B1 : B2;
      // through the corner of the quadrant, well away from the crossing
      const mx = (A[0] + B[0]) / 2, mz = (A[1] + B[1]) / 2, ox = mx - F.x, oz = mz - F.z, ol = hyp(ox, oz) || 1;
      const C = [mx + (ox / ol) * 40, mz + (oz / ol) * 40];
      addRoad({ id: 'J' + W.flyovers.indexOf(F) + (sg > 0 ? 'b' : 'a'), name: 'Съезд', w: 8 }, spline([A, C, B], false, 8), { slip: true });
    }
  }
  W.roads.forEach((rd, ri) => {
    const n = rd.pts.length;
    if (rd.city) {
      const c = W.cities.find(q => q.id === (rd.cityId || 'city'));
      rd.hs = rd.pts.map(() => c.y);
      rd.deck = rd.pts.map(() => false);
      return;
    }
    if (rd.mountain) {
      rd.deck = rd.pts.map(() => false);
      return;
    }
    const isNew = ri >= r0, g = rd.pts.map(p => W.heightAt(p[0], p[1]));
    let p = isNew ? g.map((_, i) => Math.max(avg(g, i, 7), g[i] - BRIDGE.cut)) : g.slice();
    // in a village or a city the road lies on its square
    const pin = rd.pts.map(([x, z]) => W.villages.some(v => hyp(v.x - x, v.z - z) < VILLAGE_R + 20) || W.cities.some(c => c.inside(x, z, 30)));
    const need = new Array(n).fill(-1e9);
    const kind = new Array(n).fill('');
    for (let i = 0; i < n; i++) {
      const [x, z] = rd.pts[i], rv = riverAt(x, z, 8);
      if (rv && rv.wl + 3.5 > need[i]) (need[i] = rv.wl + 3.5), (kind[i] = 'river');
      if (z > inner && (W.seaAt(x, z) || z > W.coastZ(x) - 40) && BRIDGE.bay > need[i]) (need[i] = BRIDGE.bay), (kind[i] = 'bay');
    }
    for (const F of W.flyovers)
      if (F.over === ri) for (let k = Math.max(0, F.i - 3); k <= Math.min(n - 1, F.i + 4); k++) if (F.y > need[k]) (need[k] = F.y), (kind[k] = 'fly');
    // the constraints spread out along the road at the grade at most (a tent on each side)
    for (let i = 0; i < n; i++) p[i] = Math.max(p[i], need[i]);
    if (isNew) {
      for (let i = 1; i < n; i++) p[i] = Math.max(p[i], p[i - 1] - G * (rd.len[i] - rd.len[i - 1]));
      for (let i = n - 2; i >= 0; i--) p[i] = Math.max(p[i], p[i + 1] - G * (rd.len[i + 1] - rd.len[i]));
      // and down into the village squares at the grade at most
      let lim = 1e9;
      for (let i = 0; i < n; i++) {
        if (pin[i]) p[i] = g[i];
        lim = pin[i] ? p[i] : lim + G * (i ? rd.len[i] - rd.len[i - 1] : 0);
        p[i] = Math.min(p[i], Math.max(lim, need[i]));
      }
      lim = 1e9;
      for (let i = n - 1; i >= 0; i--) {
        lim = pin[i] ? p[i] : lim + G * (i < n - 1 ? rd.len[i + 1] - rd.len[i] : 0);
        p[i] = Math.min(p[i], Math.max(lim, need[i]));
      }
    } else {
      const tent = new Array(n).fill(-1e9);
      for (let i = 1; i < n; i++) tent[i] = Math.max(need[i], tent[i - 1] - G * (rd.len[i] - rd.len[i - 1]));
      for (let i = n - 2; i >= 0; i--) tent[i] = Math.max(tent[i], need[i], tent[i + 1] - G * (rd.len[i + 1] - rd.len[i]));
      for (let i = 0; i < n; i++) p[i] = Math.max(p[i], tent[i]);
    }
    // a deck where it runs high over the ground (a point more at each end: the bridge starts on the bank); the rest lies on its bed
    const hi = p.map((v, i) => v - g[i] > BRIDGE.clear);
    rd.deck = hi.map((v, i) => v || (i > 0 && hi[i - 1]) || (i < n - 1 && hi[i + 1]));
    rd.hs = p;
    rd.ck = rd.deck.map((d, i) => (d ? 0 : isNew || p[i] - g[i] > 0.05 ? 1 : 0));
    for (let i = 0; i < n - 1; i++) {
      const a = rd.pts[i], b = rd.pts[i + 1];
      if (rd.ck[i] > 0 || rd.ck[i + 1] > 0) gridAdd(ocarves, KC, 10000, a, b, rd.w / 2 + 4 + OCB, ri * 100000 + i);
      if (rd.deck[i] && rd.deck[i + 1]) gridAdd(deckGrid, DKC, 10000, a, b, rd.w / 2 + 8, ri * 100000 + i);
    }
    // the decks, for the drawing: where each bridge is, what it is over
    for (let i = 0; i < n; i++) {
      if (!rd.deck[i] || (i > 0 && rd.deck[i - 1])) continue;
      let j = i;
      while (j + 1 < n && rd.deck[j + 1]) j++;
      if (j > i) {
        const over = kind.slice(i, j + 1);
        W.decks.push({ ri, i0: i, i1: j, kind: over.includes('bay') ? 'bay' : over.includes('fly') ? 'fly' : over.includes('river') ? 'river' : 'gorge' });
      }
      i = j;
    }
  });
}

export function newCities(C) {
  const { BLOCK, CELL, RO, ROAD, W, addFeat, box, buildVillage, edge, farFrom, inner, nv0, riverAt, seed, steep } = C;
  // ---- the new cities: their blocks and buildings ----
  for (const c of W.cities.slice(1)) {
    const RC2 = rng(seed * 613 + c.nx * 7 + c.nz);
    const strip = c.style === 'vegas' ? Math.round(c.nx / 2) : -1; // the Strip: the street down the middle, casinos on both sides
    const casinos = ['ЗОЛОТЫЕ ПЕСКИ', 'КЛЕОПАТРА', 'СЧАСТЛИВАЯ 7', 'МИРАЖ', 'ФЛАМИНГО', 'КОРОНА', 'ОАЗИС', 'ДЖЕКПОТ', 'ПАЛЬМЫ', 'ФОРТУНА', 'ЗВЕЗДА ПУСТЫНИ', 'ЦЕЗАРЬ', 'РОЯЛЬ', 'ИМПЕРИЯ'];
    let ci = 0;
    for (let i = 0; i < c.nx; i++)
      for (let j = 0; j < c.nz; j++) {
        const cx = c.x - c.hx + ROAD / 2 + i * CELL + BLOCK / 2, cz = c.z - c.hz + ROAD / 2 + j * CELL + BLOCK / 2;
        c.blocks.push({ cx, cz });
        W.pedLoops.push({ group: c.id, cx, cz, o: BLOCK / 2 - 1.4, y: c.y + 0.25 });
        const bld = (x, z, w, d, h, color, kind = '') => {
          c.buildings.push({ x, z, w, d, h, y: c.y + 0.25, color, kind });
          box(x, z, w, d, false, c.y + 0.25 + h);
        };
        const lamps = () => {
          for (const [ox, oz] of [[-1, -1], [1, 1]]) {
            const x = cx + ox * (BLOCK / 2 - 1.5), z = cz + oz * (BLOCK / 2 - 1.5);
            c.lamps.push({ x, z, ox, y: c.y + 0.25 });
            box(x, z, 0.25, 0.25, true);
          }
        };
        if (c.style === 'port') {
          if ((i * 5 + j * 3) % 11 === 4) {
            c.parks.push({ cx, cz });
            for (let k = 0; k < 6; k++) {
              const x = cx + (RC2() - 0.5) * 44, z = cz + (RC2() - 0.5) * 44;
              c.trees.push({ x, z, k: 'palm' });
              box(x, z, 0.6, 0.6, true);
            }
            lamps();
            continue;
          }
          if (j === c.nz - 1) bld(cx, cz, BLOCK - 8, BLOCK - 14, 9 + RC2() * 4, 8 + ((RC2() * 2) | 0), 'warehouse'); // by the docks
          else {
            const down = i >= 2 && i <= 3 && j <= 1;
            for (let a = 0; a < 2; a++)
              for (let b2 = 0; b2 < 2; b2++) {
                const h = down ? 30 + RC2() * 55 : 6 + RC2() * 18;
                bld(cx + (a - 0.5) * (BLOCK / 2), cz + (b2 - 0.5) * (BLOCK / 2), BLOCK / 2 - 5, BLOCK / 2 - 5, h, (RC2() * 8) | 0);
              }
          }
          lamps();
        } else {
          // Песковегас: casinos along the Strip, the black pyramid, the tower at its north end; low sandy houses, motels, parking
          const onStrip = i === strip - 1 || i === strip;
          if (onStrip && j === 1 && i === strip - 1) bld(cx, cz, BLOCK - 6, BLOCK - 6, 42, 10, 'pyramid');
          else if (onStrip && j === 0 && i === strip) {
            bld(cx, cz, 9, 9, 120, 11, 'tower');
            c.lamps.push({ x: cx + 20, z: cz + 20, ox: 1, y: c.y + 0.25 });
          } else if (onStrip) {
            const name = casinos[ci++ % casinos.length], face = i === strip - 1 ? 1 : -1; // its front looks at the Strip
            bld(cx - face * 3, cz, BLOCK - 14, BLOCK - 8, 18 + RC2() * 30, 12 + (ci % 4), 'casino');
            c.signs.push({ text: name, x: cx + face * (BLOCK / 2 - 8.5), z: cz, y: c.y + 0.25, face, col: ['#ff3d8b', '#ffd23a', '#3dd8ff', '#9dff3d', '#ff7a2a'][ci % 5] });
          } else if ((i + j * 2) % 5 === 2) {
            // a parking lot: cars, no building
            for (let k = 0; k < 3; k++) W.cars.push({ type: ['sedan', 'sport', 'super', 'taxi'][(i + j + k) % 4], color: [0xd93025, 0xf2f2f2, 0x2a6fdb, 0x111111, 0xf4c20d][(i * 3 + k) % 5], x: cx - 12 + k * 12, z: cz, yaw: 0, park: c.id });
          } else
            for (let a = 0; a < 2; a++)
              for (let b2 = 0; b2 < 2; b2++) bld(cx + (a - 0.5) * (BLOCK / 2), cz + (b2 - 0.5) * (BLOCK / 2), BLOCK / 2 - 6, BLOCK / 2 - 6, 4 + RC2() * 9, 13 + ((RC2() * 3) | 0), 'low');
          lamps();
        }
      }
    // the port: rows of containers on the docks, the gantry cranes on the quay, the lighthouse on the point
    if (c.docks) {
      const D2 = c.docks, qz = D2.quay - 6;
      for (let k = 0; k < 5; k++) {
        const x = D2.x - D2.hx + 90 + k * ((2 * D2.hx - 180) / 4);
        c.cranes.push({ x, z: qz - 6, y: D2.y, h: 46 });
        for (const lx of [-6, 6]) for (const lz of [-7, 7]) box(x + lx, qz - 6 + lz, 1.4, 1.4, false, D2.y + 46);
      }
      const cols = [0xc62828, 0x1565c0, 0x2e7d32, 0xef6c00, 0x6a1b9a, 0x00838f, 0x9e9d24];
      for (let row = 0; row < 3; row++)
        for (let k = 0; k < 22; k++) {
          const x = D2.x - D2.hx + 40 + k * 22, z = D2.z - D2.hz + 18 + row * 22;
          if (Math.abs(x - c.x) < 14 || RC2() < 0.2) continue; // a lane through the middle
          const n = 1 + ((RC2() * 3) | 0);
          c.containers.push({ x, z, y: D2.y, n, col: cols[(RC2() * cols.length) | 0], rot: false });
          box(x, z, 12.2, 2.5, false, D2.y + 2.6 * n);
        }
    }
  }
  // the lighthouse: on the point between the port and the bay
  {
    const x = OUTER.bay.x - OUTER.bay.w * 1.35, z = W.coastZ(x) - 18;
    W.lighthouse = { x, z, y: W.heightAt(x, z), h: 30 };
    box(x, z, 5, 5, false, W.lighthouse.y + 30);
  }
  // The new parts of the outer cities: their lots (shared/metro.js), their walking loops, parked cars, shops
  for (const c of W.cities.slice(1)) {
    const out = { urb: W.urb, buildings: c.buildings, parks: c.parks, lamps: c.lamps, cars: [], shops: [], peds: [], blocks: (c.xblocks = []), cross: [], trees: 0 };
    fillGrid(c.grid, { box }, out);
    streetsOf(c.grid, out);
    // (the old middle draws its own streets and sidewalks: client/scene-outer.js)
    for (let k = W.urb.length - 1; k >= 0; k--) {
      const o = W.urb[k];
      if ((o.t === 'st' || o.t === 'node') && Math.abs(o.x - c.x) < c.Rx - 1 && Math.abs(o.z - c.z) < c.Rz - 1) W.urb.splice(k, 1);
    }
    for (const p of out.peds) W.pedLoops.push({ group: c.id, ...p });
    W.cars.push(...out.cars);
    W.shops.push(...out.shops);
    c.cross = out.cross;
  }
  // the parked cars of the new cities: a few on the streets
  for (const c of W.cities.slice(1)) {
    const line = k => c.x - c.hx + k * CELL;
    W.cars.push(
      { type: 'sport', color: 0xffd23a, x: line(1) - 4, z: c.z - 20, yaw: Math.PI },
      { type: 'taxi', color: 0xf4c20d, x: line(2) + 4, z: c.z + 30, yaw: 0 },
      { type: 'super', color: 0xe91e63, x: line(c.nx - 1) - 4, z: c.z + 10, yaw: Math.PI },
      { type: 'sedan', color: 0x3c6e9e, x: line(c.nx - 2) + 4, z: c.z - 40, yaw: 0 },
    );
  }
  // ---- the new villages: houses, a gas station by the road, cars ----
  for (let i = nv0; i < W.villages.length; i++) buildVillage(W.villages[i]);
  // ---- the camps of the new lands ----
  for (const land in OUTER_CAMPS) {
    const S = OUTER_CAMPS[land], placed = [];
    for (let tries = 0; placed.length < S.count && tries < 30000; tries++) {
      const x = (RO() * 2 - 1) * (edge - 170), z = (RO() * 2 - 1) * (edge - 170);
      if (Math.max(Math.abs(x), Math.abs(z)) < inner + 250) continue;
      if (W.biomeAt(x, z) !== land || W.zoneAt(x, z) !== land || W.seaAt(x, z + 60)) continue;
      if (!W.roadClear(x, z, 45) || !farFrom(x, z, W.villages, 320) || W.cities.some(c => c.inside(x, z, 260)) || riverAt(x, z, 40)) continue;
      if (!farFrom(x, z, W.ponds, 40) || !farFrom(x, z, W.camps, 260) || steep(x, z) > 0.32) continue;
      const tt = Math.max(0, Math.min(1, (Math.max(Math.abs(x), Math.abs(z)) - inner) / (edge - inner)));
      const ci = Math.max(0, Math.min(S.comps.length - 1, Math.floor(tt * S.comps.length + (RO() - 0.5) * 1.4)));
      const camp = { id: land[0].toUpperCase() + land[1] + (placed.length + 1), zone: land, x, z, mons: S.comps[ci].slice(), leash: 0, respawn: 0, tt };
      placed.push(camp);
      W.camps.push(camp);
      addFeat({ kind: 'flat', x, z, r: 10, b: 20, h: W.heightAt(x, z), clear: 12 });
      if (camp.mons.some(m => ['bandit', 'archer', 'poacher', 'boghag', 'kharakternik', 'ataman', 'centaur'].includes(m))) W.fires.push({ x, z });
    }
    if (placed.length) placed.reduce((a, b) => (Math.max(Math.abs(b.x), Math.abs(b.z)) > Math.max(Math.abs(a.x), Math.abs(a.z)) ? b : a)).mons = S.comps[S.comps.length - 1].slice();
  }
  W.peds.port = 70;
  W.peds.vegas = 80;
  for (let i = nv0; i < W.villages.length; i++) W.peds[W.villages[i].id] = 5;
}
