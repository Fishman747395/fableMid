// Part of the world builder (shared/world.js): the city, the metropolis, village houses and gas stations, the kiosk, the stadium fence, the cars.
// Each step reads what the steps before it made from the context C and adds what the steps after it need.
import { STADIUM } from '../config.js';
import { fillGrid, streetsOf } from '../metro.js';
import { rng } from '../noise.js';
import { CORE_PAL, hyp } from './util.js';

// ================= the city =================
export function city(C) {
  const { BLOCK, CELL, HALF, N, ROAD, W, box, seed } = C;
  const RCity = rng(seed);
  for (let i = 0; i < N; i++)
    for (let j = 0; j < N; j++) {
      const cx = -HALF + ROAD / 2 + i * CELL + BLOCK / 2, cz = -HALF + ROAD / 2 + j * CELL + BLOCK / 2;
      W.blocks.push({ cx, cz, w: BLOCK, d: BLOCK, core: true });
      W.pedLoops.push({ group: 'city', cx, cz, o: BLOCK / 2 - 1.4 });
      W.urb.push({ t: 'g', x: cx, z: cz, w: BLOCK, d: BLOCK, y: 0.125, k: 'walk' });
      if ((i + j * 3) % 7 === 3) {
        W.parks.push({ cx, cz, w: BLOCK, d: BLOCK });
        W.urb.push({ t: 'g', x: cx, z: cz, w: BLOCK - 6, d: BLOCK - 6, y: 0.28, k: 'grass' }, { t: 'p', k: 'fountain', x: cx, z: cz, y: 0.25, yaw: 0 });
        for (let k = 0; k < 8; k++) {
          const x = cx + (RCity() - 0.5) * 44, z = cz + (RCity() - 0.5) * 44;
          W.cityTrees.push({ x, z, s: 1, k: 'oak' });
          box(x, z, 0.6, 0.6, true);
        }
        continue;
      }
      const downtown = i >= 2 && i <= 3 && j >= 2 && j <= 3;
      for (let a = 0; a < 2; a++)
        for (let b = 0; b < 2; b++) {
          // (the old middle is the heart of the metropolis now — its towers are the city's highest; the same random numbers)
          const w = BLOCK / 2 - 5, d = BLOCK / 2 - 5, h0 = downtown ? 25 + RCity() * 70 : 6 + RCity() * 22, h = downtown ? 120 + (h0 - 25) * 1.65 : 14 + (h0 - 6) * 2.2;
          const x = cx + (a - 0.5) * (BLOCK / 2), z = cz + (b - 0.5) * (BLOCK / 2);
          const color = (RCity() * 8) | 0;
          W.buildings.push({ x, z, w, d, h, color });
          W.urb.push({ t: 'b', x, z, w, d, y: 0.25, h, c: CORE_PAL[color], s: downtown ? 2 : h > 30 ? 1 : 3, k: downtown ? 'tower' : 'office', roof: 'flat', seed: (i * 31 + j * 7 + a * 3 + b) % 997, fl: downtown ? 3.6 : 3.3 });
          box(x, z, w, d, false, 0.25 + h); // a top: who flies higher passes over it (and may land on the roof); for all the rest a wall
          // The boxes of the lifts and the air on its roof (client/city-chunks.js draws them for these sizes): solid too
          if (w > 12 && d > 12) {
            box(x - w * 0.15, z, w * 0.3, d * 0.3, false, 0.25 + h + 2.2);
            box(x + w * 0.22, z + d * 0.2, 3, 3, false, 0.25 + h + 1.4);
          }
        }
      for (const [ox, oz] of [[-1, -1], [1, 1]]) {
        const x = cx + ox * (BLOCK / 2 - 1.5), z = cz + oz * (BLOCK / 2 - 1.5);
        W.lamps.push({ x, z, ox, y: 0.25 });
        box(x, z, 0.25, 0.25, true);
      }
    }
}

// ================= the metropolis round the old middle (shared/metro.js) =================
export function metropolis(C) {
  const { MG, W, box } = C;
  {
    const out = { urb: W.urb, buildings: W.buildings, parks: W.parks, lamps: W.lamps, cars: [], shops: [], peds: [], blocks: W.blocks, cross: [], trees: 0 };
    fillGrid(MG, { box }, out);
    streetsOf(MG, out);
    for (const p of out.peds) W.pedLoops.push({ group: 'city', ...p });
    W.metroCars = out.cars;
    W.shops.push(...out.shops);
    W.metroCross = out.cross;
    for (const t of W.cityTrees) W.urb.push({ t: 'tree', x: t.x, z: t.z, y: 0.25, k: t.k, s: t.s, rot: (t.x * 13.7) % 6.28 });
  }
}

// ================= village houses, gas stations, arena props =================
export function villageHouses(C) {
  const { W, box, seed } = C;
  const buildVillage = v => {
    const RV = rng(seed * 31 + v.x * 7 + v.z * 3);
    W.pedLoops.push({ group: v.id, cx: v.x, cz: v.z, o: 17 });
    let n = 0;
    for (let tries = 0; n < 10 && tries < 400; tries++) {
      const a = RV() * Math.PI * 2, r = 30 + RV() * 55, x = v.x + Math.cos(a) * r, z = v.z + Math.sin(a) * r;
      const w = 8 + RV() * 5, d = 7 + RV() * 4;
      if (Math.max(Math.abs(x - v.x), Math.abs(z - v.z)) < 26 + Math.max(w, d) / 2) continue;
      if (!W.roadClear(x, z, Math.max(w, d) / 2 + 5)) continue;
      if (W.houses.some(o => Math.abs(o.x - x) < (o.w + w) / 2 + 4 && Math.abs(o.z - z) < (o.d + d) / 2 + 4)) continue;
      W.houses.push({ x, z, w, d, h: 3.4 + RV() * 1.6, y: v.h, roof: (RV() * 4) | 0, wall: (RV() * 5) | 0, rot: RV() < 0.5 });
      box(x, z, w, d, false, v.h + W.houses[W.houses.length - 1].h + 2.6); // with its roof
      n++;
    }
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + Math.PI / 4, x = v.x + Math.cos(a) * 22, z = v.z + Math.sin(a) * 22;
      W.lamps.push({ x, z, ox: 1, y: v.h });
      box(x, z, 0.25, 0.25, true);
    }
    // a gas station next to the highway, a little out of the village
    for (let tries = 0; tries < 300; tries++) {
      const a = RV() * Math.PI * 2, r = 70 + RV() * 25, x = v.x + Math.cos(a) * r, z = v.z + Math.sin(a) * r;
      const rd = W.roadNear(x, z, 30, true);
      if (!rd || rd.edge < 9 || rd.edge > 16) continue;
      if (W.houses.some(o => hyp(o.x - x, o.z - z) < 22)) continue;
      const yaw = Math.atan2(rd.tx, rd.tz);
      const st = { x, z, yaw, y: W.heightAt(x, z), village: v.id };
      W.stations.push(st);
      // canopy posts and pumps (thin), the shop behind (solid)
      const fx = Math.sin(yaw), fz = Math.cos(yaw), sx = fz, sz = -fx; // along the road / away from it
      const away = Math.sign((x - rd.x) * sx + (z - rd.z) * sz) || 1;
      st.away = away;
      for (const [u, w] of [[-4.5, -3], [4.5, -3], [-4.5, 3], [4.5, 3]]) box(x + fx * u + sx * w, z + fz * u + sz * w, 0.35, 0.35, true);
      for (const u of [-2, 2]) box(x + fx * u, z + fz * u, 0.7, 0.7, true);
      const shx = x + sx * away * 10, shz = z + sz * away * 10;
      st.shop = { x: shx, z: shz };
      box(shx, shz, 8, 8);
      W.shops.push({ x: shx, z: shz, name: 'Магазин АЗС · ' + v.name, kind: 'station' });
      W.cars.push({ type: 'truck', color: 0x9c6b3a, x: x + fx * 9 + sx * away * 1, z: z + fz * 9 + sz * away * 1, yaw });
      break;
    }
    // two cars parked in the village square
    W.cars.push({ type: 'sedan', color: [0x3c6e9e, 0xa83232, 0x2e9e5b][W.villages.indexOf(v) % 3], x: v.x + 13, z: v.z - 13, yaw: 0.6 });
    W.cars.push({ type: 'taxi', color: 0xf4c20d, x: v.x - 13, z: v.z + 13, yaw: 2.3 });
  };
  for (const v of W.villages) buildVillage(v);
  for (const a of W.arenas) {
    const RA = rng(seed * 101 + Math.round(a.x) * 3 + Math.round(a.z));
    const inGate = ang => Math.abs(Math.atan2(Math.sin(ang - a.gate), Math.cos(ang - a.gate))) < 0.4;
    if (a.kind === 'scrap') {
      for (let k = 0; k < 26; k++) {
        const ang = (k / 26) * Math.PI * 2 + RA() * 0.1;
        if (inGate(ang)) continue;
        const r = a.r - 6 + RA() * 6, x = a.x + Math.cos(ang) * r, z = a.z + Math.sin(ang) * r;
        const along = RA() < 0.5, w = along ? 4.4 : 2.1, d = along ? 2.1 : 4.4;
        const wr = { x, z, w, d, y: a.h, stack: RA() < 0.35 ? 2 : 1, color: (RA() * 4) | 0 };
        W.wrecks.push(wr);
        // the same shape as the model (scene.js): a body 0.9 m high, a cabin up to 1.425 m; a second wreck lies 1.25 m higher
        const base = a.h + (wr.stack - 1) * 1.25;
        box(x, z, w, d, false, base + 0.9);
        box(x, z, w * (w > d ? 0.5 : 0.85), d * (w > d ? 0.85 : 0.5), false, base + 1.425);
      }
      for (let k = 0; k < 10; k++) {
        const ang = RA() * Math.PI * 2, r = 12 + RA() * 22, x = a.x + Math.cos(ang) * r, z = a.z + Math.sin(ang) * r;
        if (inGate(ang)) continue;
        const n = 2 + ((RA() * 3) | 0);
        W.tires.push({ x, z, y: a.h, n });
        box(x, z, 1.3, 1.3, false, a.h + 0.4 * n); // a tire is 0.4 m high
      }
    } else if (a.kind === 'pool') {
      for (let k = 0; k < 18; k++) {
        const ang = (k / 18) * Math.PI * 2 + RA() * 0.2;
        if (inGate(ang)) continue;
        const r = a.r - 2 + RA() * 8, x = a.x + Math.cos(ang) * r, z = a.z + Math.sin(ang) * r;
        W.deadTrees.push({ x, z, y: W.heightAt(x, z), s: 1 + RA() * 0.6, rot: RA() * 6.28 });
        box(x, z, 0.7, 0.7, true);
      }
    } else {
      // standing stones in a ring (the kurgan; on Лысая гора — the witches' circle round their bonfire)
      const n = a.kind === 'summit' ? 14 : 12;
      for (let k = 0; k < n; k++) {
        const ang = (k / n) * Math.PI * 2;
        if (inGate(ang)) continue;
        const r = a.r - 3, x = a.x + Math.cos(ang) * r, z = a.z + Math.sin(ang) * r;
        W.stones.push({ x, z, y: W.heightAt(x, z), h: (a.kind === 'summit' ? 3.2 : 2.6) + RA() * 1.6, rot: ang, dark: a.kind === 'summit' });
        box(x, z, 1.4, 1.4);
      }
      if (a.kind === 'summit') W.fires.push({ x: a.x - Math.cos(a.gate) * 9, z: a.z - Math.sin(a.gate) * 9, big: true });
    }
  }
  Object.assign(C, { buildVillage });
}

// ================= the kiosk of Mid-City: a little shop just north of the city, by the northern highway =================
export function kiosk(C) {
  const { W, box } = C;
  {
    const nr = W.roads.find(r => r.id === 'N'), p = nr.pts[0], x = p[0] + 17, z = p[1] - 34;
    W.kiosk = { x, z, y: W.heightAt(x, z) };
    W.shops.unshift({ x, z, name: 'Лавка Мид-Сити', kind: 'kiosk' });
    box(x, z, 2.4, 3); // its counter looks west, at the highway
  }
}

// ================= the stadium: a fence with a narrow gate (no car gets in), the towers, the two ancients =================
export function stadiumFence(C) {
  const { W, box } = C;
  {
    const S = W.stadium, t = 0.6, gw = STADIUM.gate;
    box(S.x, S.z - S.hd - t / 2, 2 * S.hw + 2 * t, t); // the far side
    box((S.x - S.hw - t + S.x - gw / 2) / 2, S.z + S.hd + t / 2, S.x - gw / 2 - (S.x - S.hw - t), t); // the near side, left of the gate
    box((S.x + gw / 2 + S.x + S.hw + t) / 2, S.z + S.hd + t / 2, S.x + S.hw + t - (S.x + gw / 2), t); // right of the gate
    box(S.x - S.hw - t / 2, S.z, t, 2 * S.hd); // the ends
    box(S.x + S.hw - t / 2 + t, S.z, t, 2 * S.hd);
    for (const p of S.towers) box(p.x, p.z, 2.2, 2.2);
    for (const u of [-1.4, S.L + 1.4]) box(S.x0 + u, S.z, 2, 2);
  }
}

// ================= cars in the city; the first one is the hero's own =================
export function cityCars(C) {
  const { CELL, HALF, W } = C;
  const rc = k => -HALF + k * CELL;
  W.cars.unshift(
    { type: 'sport', color: 0xd93025, x: 4, z: -222, yaw: Math.PI, starter: true },
    { type: 'truck', color: 0x8b5a2b, x: -4, z: -275, yaw: Math.PI },
    { type: 'taxi', color: 0xf4c20d, x: rc(2) - 4, z: rc(3) - 10, yaw: Math.PI },
    { type: 'police', color: 0x1b1b1b, x: rc(3) + 15, z: rc(2) + 4, yaw: Math.PI / 2 },
    { type: 'sedan', color: 0x3c6e9e, x: rc(4) + 4, z: rc(4) + 25, yaw: 0 },
    { type: 'truck', color: 0x6d7d4a, x: rc(1) - 4, z: rc(4) - 20, yaw: Math.PI },
    { type: 'sedan', color: 0xeeeeee, x: rc(4) - 20, z: rc(1) - 4, yaw: -Math.PI / 2 },
    { type: 'sedan', color: 0x8a3fd1, x: rc(3) - 4, z: rc(3) + 30, yaw: Math.PI },
    { type: 'taxi', color: 0x2e9e5b, x: rc(3) + 22, z: rc(3) + 4, yaw: Math.PI / 2 },
    { type: 'sport', color: 0xf07f2a, x: rc(2) + 30, z: rc(3) - 4, yaw: -Math.PI / 2 },
    { type: 'truck', color: 0x555c66, x: rc(3) + 4, z: rc(4) - 15, yaw: 0 },
    { type: 'sport', color: 0x2a6fdb, x: -4, z: 300, yaw: 0 },
    { type: 'sedan', color: 0xd8d0c0, x: 300, z: 4, yaw: Math.PI / 2 },
  );
  W.cars.push(...W.metroCars);
  W.peds = { city: 150, v_n: 6, v_w: 6, v_e: 6 };
}
