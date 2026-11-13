// Part of the world builder (shared/world.js): villages, boss arenas, the MID stadium, mesas, water, kurgans, the camps.
// Each step reads what the steps before it made from the context C and adds what the steps after it need.
import { ARENAS, BOSS_LEASH, BOSS_RESPAWN, CAMP_SETS, LAKE, MID, MOUNTAIN, STADIUM, VILLAGES, VILLAGE_R } from '../config.js';
import { rng, smooth } from '../noise.js';
import { hyp } from './util.js';

// ================= villages and boss arenas =================
export function villages(C) {
  const { W, addFeat } = C;
  for (const v of VILLAGES) {
    const h = W.heightAt(v.x, v.z);
    const vv = { ...v, h };
    W.villages.push(vv);
    addFeat({ kind: 'flat', x: v.x, z: v.z, r: VILLAGE_R - 10, b: 150, h, clear: VILLAGE_R - 6 });
    W.hubs.push({ id: v.id, name: v.name, x: v.x + 9, z: v.z + 9, yaw: 0 });
  }
  W.hubs.unshift({ id: 'city', name: 'Мид-Сити', x: 6, z: -205, yaw: Math.PI });
  W.spawn = W.hubs[0];
  for (const a of ARENAS) {
    const h = W.heightAt(a.x, a.z);
    // where its highway comes in: the gate of the arena faces it
    const end = W.roads.find(r => !r.city && hyp(r.pts[r.pts.length - 1][0] - a.x, r.pts[r.pts.length - 1][1] - a.z) < 120);
    const ep = end ? end.pts[end.pts.length - 1] : [a.x, a.z + 100];
    const gate = Math.atan2(ep[1] - a.z, ep[0] - a.x);
    W.arenas.push({ ...a, h, gate });
    if (a.kind === 'summit') addFeat({ kind: 'clear', x: a.x, z: a.z, r: 0, b: 0, clear: a.r + 10 }); // the summit is flat already
    else addFeat({ kind: 'flat', x: a.x, z: a.z, r: a.r + 12, b: 110, h, clear: a.r + 6 });
  }
}

// ================= the MID stadium (1×1 duels) just north-east of the city =================
export function stadium(C) {
  const { W, addFeat } = C;
  {
    const P = STADIUM, h = W.heightAt(P.x, P.z), hw = P.L / 2 + P.end, hd = P.wall, RAMP = 6.5;
    // the height of the lane over its ground: the high ground at both ends, ramps down, the river bed in the middle
    const prof = u => {
      const m = Math.min(u, P.L - u);
      let y = m <= MID.hgA ? P.hg : P.hg * (1 - smooth(MID.hgA, MID.hgA + RAMP, m));
      return y - 0.35 * (1 - smooth(2.4, 3.4, Math.abs(u - P.L / 2)));
    };
    const x0 = P.x - P.L / 2;
    W.stadium = {
      x: P.x, z: P.z, h, x0, L: P.L, Y: P.Y, wall: P.wall, hw, hd, prof, r: 60,
      gate: { x: P.x, z: P.z + P.wall + 3 }, // where you stand to start a duel (outside, facing the city)
      // lane coordinates -> world
      at: (u, v) => ({ x: x0 + u, z: P.z + v }),
      towers: [0, 1].map(t => ({ x: x0 + MID.towerX[t], z: P.z + MID.towerY[t] })),
      bushes: MID.bush.map(b => ({ x: x0 + b.u, z: P.z + b.v, r: b.r })),
      inside: (x, z, pad = 0) => Math.abs(x - P.x) < hw + pad && Math.abs(z - P.z) < hd + pad,
    };
    addFeat({ kind: 'stadium', x: P.x, z: P.z, x0, L: P.L, hw, hd, b: 40, h, prof, r: Math.hypot(hw, hd) });
  }
}

// ================= high grounds round the foot of Лысая гора: mesas =================
export function mesas(C) {
  const { MG, MT, W, addFeat, edge, inner, seed } = C;
  // a flat top 20–44 m over the ground, a wall of rock all round, one path up (as wide as four cells of the terrain mesh,
  // along a grid line, so the mesh draws it straight); paths are steep but walkable, their sides are walls too
  W.mesas = [];
  {
    const RM = rng(seed * 977 + 3), M = MOUNTAIN;
    for (let tries = 0; W.mesas.length < M.mesas && tries < 400; tries++) {
      const ang = RM() * Math.PI * 2, dist = (M.R * (0.98 + RM() * 0.14)) / MT.elong(ang), r = 28 + RM() * 26, a = 20 + RM() * 24;
      const x = M.x + Math.cos(ang) * dist, z = M.z + Math.sin(ang) * dist;
      const ground = W.heightAt(x, z), rl = a / 0.42, reach = r * 1.2 + rl + 10;
      if (Math.abs(x) > inner - reach - 40 || Math.abs(z) > inner - reach - 40) continue;
      if (!W.roadClear(x, z, reach + 25) || hyp(x - LAKE.x, z - LAKE.z) < LAKE.r + 110 + reach + 40) continue;
      if (W.mesas.some(o => hyp(o.x - x, o.z - z) < o.reach + reach + 30)) continue;
      // the path goes away from the mountain, along x or z
      const out = Math.atan2(z - M.z, x - M.x), ra = (Math.round(out / (Math.PI / 2)) * Math.PI) / 2;
      const p1 = RM() * 6.28, p2 = RM() * 6.28, r0 = r * (1 + 0.12 * Math.sin(5 * ra + p1) + 0.06 * Math.sin(11 * ra + p2)) - 2; // r0: where the path leaves the top
      W.mesas.push(addFeat({ kind: 'mesa', x, z, r, a, top: ground + a, ground, cw: 6, rw: 16, ra, rl, reach, p1, p2, r0, clear: r * 1.2 + 4 }));
    }
  }

  // what the terrain mesh shows: inside the stadium it sinks, the stadium draws its own finer ground over it
  W.meshHeightAt = (x, z) => (W.stadium.inside(x, z, 1.5) ? W.stadium.h - 4 : W.heightAt(x, z));

  // city / village / arena / land
  W.zoneAt = (x, z) => {
    if (W.stadium.inside(x, z, 2)) return 'stadium';
    if (Math.abs(x) < W.cityR && Math.abs(z) < W.cityR && MG.inside(x, z)) return 'city';
    for (const v of W.villages) if (hyp(x - v.x, z - v.z) < VILLAGE_R) return v.id;
    for (const s of W.safeSpots) if (hyp(x - s.x, z - s.z) < s.r) return s.id; // safe places the GTA layer adds (the airfield)
    for (const a of W.arenas) if (hyp(x - a.x, z - a.z) < a.r + 18) return a.id;
    if (Math.max(Math.abs(x), Math.abs(z)) > inner) for (let i = 1; i < W.cities.length; i++) if (W.cities[i].inside(x, z)) return W.cities[i].id;
    return W.biomeAt(x, z);
  };
  // the city at a point (Mid-City or a new one) or null
  W.cityAt = (x, z) => {
    for (const c of W.cities) if (c.inside(x, z)) return c;
    return null;
  };
  // the edge of the world, and the sea in the south (nobody walks or drives out into it)
  W.clampEdge = p => {
    const e = edge - 3;
    if (p.x < -e) p.x = -e;
    if (p.x > e) p.x = e;
    if (p.z < -e) p.z = -e;
    if (p.z > e) p.z = e;
    if (p.z > inner + 900) {
      const lim = W.seaLimit(p.x);
      if (p.z > lim && !(p.y !== undefined && W.deckAt(p.x, p.z, p.y + 1.6))) {
        p.z = lim;
        if (p.vz > 0) p.vz = 0;
      }
    }
  };
}

// ================= water: swamp ponds, the boss pool, the southern lake =================
export function water(C) {
  const { R, W, addFeat, inner } = C;
  const farFrom = (x, z, list, pad) => list.every(o => hyp(x - o.x, z - o.z) > (o.r || 0) + pad);
  const addPond = (x, z, r, b, depth, lvl) => {
    const hc = W.heightAt(x, z);
    const p = { x, z, r, b, wy: hc - lvl, wr: r + b * 0.62 };
    addFeat({ kind: 'flat', x, z, r, b, h: hc - depth, clear: p.wr + 1 });
    W.ponds.push(p);
    return p;
  };
  for (const a of W.arenas)
    if (a.kind === 'pool') addPond(a.x - Math.cos(a.gate) * (a.r + 4), a.z - Math.sin(a.gate) * (a.r + 4), 24, 16, 1.8, 0.8);
  addPond(LAKE.x, LAKE.z, LAKE.r, 110, 6, 2.2).lake = true;
  for (let tries = 0, n = 0; n < 28 && tries < 8000; tries++) {
    const x = (R() * 2 - 1) * (inner - 200), z = (R() * 2 - 1) * (inner - 200), r = 9 + R() * 20;
    if (W.biomeAt(x, z) !== 'swamp' || !W.roadClear(x, z, r + 45)) continue;
    if (!farFrom(x, z, W.villages, 320) || !farFrom(x, z, W.arenas, 160) || !farFrom(x, z, W.ponds, r + 50)) continue;
    addPond(x, z, r, 16, 1.8, 0.8);
    n++;
  }
  Object.assign(C, { farFrom });
}

// ================= kurgans: mounds in the steppe =================
export function kurgans(C) {
  const { R, W, addFeat, farFrom, inner } = C;
  {
    const a = W.arenas.find(q => q.kind === 'kurgan');
    if (a) W.mounds.push(addFeat({ kind: 'mound', x: a.x + Math.cos(a.gate + Math.PI) * 210, z: a.z + Math.sin(a.gate + Math.PI) * 210, r: 80, a: 18 }));
  }
  for (let tries = 0, n = 0; n < 16 && tries < 6000; tries++) {
    const x = (R() * 2 - 1) * (inner - 200), z = (R() * 2 - 1) * (inner - 200), r = 35 + R() * 35;
    if (W.biomeAt(x, z) !== 'steppe' || !W.roadClear(x, z, r + 35)) continue;
    if (!farFrom(x, z, W.villages, 320) || !farFrom(x, z, W.arenas, 260) || !farFrom(x, z, W.mounds, r + 60)) continue;
    W.mounds.push(addFeat({ kind: 'mound', x, z, r, a: 6 + R() * 8 }));
    n++;
  }
}

// ================= camps =================
export function camps(C) {
  const { R, W, addFeat, farFrom, fieldsR, inner } = C;
  const lakeObj = W.ponds.find(p => p.lake);
  const steep = (x, z, e = 6) => hyp(W.heightAt(x + e, z) - W.heightAt(x - e, z), W.heightAt(x, z + e) - W.heightAt(x, z - e)) / (2 * e);
  // on the high grounds: shooters who see you coming, a pack, and the tallest one keeps the yeti
  {
    const sets = [['harpy', 'harpy', 'harpy'], ['snowleopard', 'eagle', 'eagle'], ['yeti', 'harpy', 'snowleopard']];
    const tops = W.mesas.slice().sort((a, b) => a.a - b.a).slice(-3);
    tops.forEach((m, i) => {
      // the middle of the top, a little away from where the path comes up
      const x = m.x - Math.cos(m.ra) * m.r * 0.25, z = m.z - Math.sin(m.ra) * m.r * 0.25;
      W.camps.push({ id: 'H' + (i + 1), zone: 'mountains', x, z, mons: sets[i].slice(), leash: Math.min(m.r, 26), respawn: 0, tt: 1, mesa: true, spread: Math.min(5, m.r * 0.25) });
    });
  }
  for (const land in CAMP_SETS) {
    const S = CAMP_SETS[land], placed = [];
    for (let tries = 0; placed.length < S.count && tries < 20000; tries++) {
      const x = (R() * 2 - 1) * (inner - 170), z = (R() * 2 - 1) * (inner - 170);
      if (W.biomeAt(x, z) !== land || W.zoneAt(x, z) !== land) continue;
      if (land === 'mountains' && (steep(x, z) > 0.3 || W.mesas.some(m => hyp(m.x - x, m.z - z) < m.reach + 20))) continue;
      if (W.inCity(x, z, 110)) continue;
      if (!W.roadClear(x, z, 40) || !farFrom(x, z, W.villages, 300) || !farFrom(x, z, W.arenas, 260) || !farFrom(x, z, [W.stadium], 200)) continue;
      if (!farFrom(x, z, W.ponds, 28) || !farFrom(x, z, W.mounds, 18) || !farFrom(x, z, W.camps, 230)) continue;
      if (hyp(x - lakeObj.x, z - lakeObj.z) < lakeObj.wr + 60) continue;
      const r0 = land === 'fields' ? W.cityR + 60 : fieldsR, r1 = land === 'fields' ? fieldsR : inner * 1.1;
      const tt = Math.max(0, Math.min(1, (hyp(x, z) - r0) / (r1 - r0)));
      const ci = Math.max(0, Math.min(S.comps.length - 1, Math.floor(tt * S.comps.length + (R() - 0.5) * 1.4)));
      const camp = { id: land[0].toUpperCase() + (placed.length + 1), zone: land, x, z, mons: S.comps[ci].slice(), leash: 0, respawn: 0, tt };
      placed.push(camp);
      W.camps.push(camp);
    }
    // the furthest camp of a land gets its hardest (elite) set
    if (placed.length) placed.reduce((a, b) => (hyp(b.x, b.z) > hyp(a.x, a.z) ? b : a)).mons = S.comps[S.comps.length - 1].slice();
  }
  for (const a of W.arenas) W.camps.push({ id: a.id, zone: a.id, x: a.x, z: a.z, mons: a.mons.slice(), leash: BOSS_LEASH, respawn: BOSS_RESPAWN, spread: 7, boss: true });
  for (const c of W.camps) {
    if (!c.boss && !c.mesa) addFeat({ kind: 'flat', x: c.x, z: c.z, r: 10, b: 20, h: W.heightAt(c.x, c.z), clear: 12 });
    if (c.mons.some(m => ['bandit', 'archer', 'poacher', 'boghag', 'kharakternik', 'ataman', 'centaur'].includes(m)) && !c.boss) W.fires.push({ x: c.x, z: c.z });
  }
  Object.assign(C, { steep });
}
