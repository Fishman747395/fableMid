// Life along the roads: what one passes between the
// cities, as in GTA's countryside — farms with a barn and a silo, motels and diners with their signs, gas stations, junkyards,
// trailer parks, cabins in the woods, ranches in the desert; telegraph poles with their wires along the roads and the pylons of a
// power line along the motorways. Laid out from the built world (the same on every machine): each lot on fairly flat ground by
// a road, away from the cities, villages, camps, water and one another; its ground levelled, its trees cleared. The solid parts go
// into the world's collisions, the rest is only drawn (W.urb, client/city-chunks.js).
import { rng } from './noise.js';

const hyp = Math.hypot;

export function buildRoadside(W, api) {
  const { box, addFeat, VILLAGE_R } = api;
  const R = rng(W.seed * 7331 + 17);
  const rn = (a, b) => a + R() * (b - a);
  const pick = a => a[(R() * a.length) | 0];
  const U = W.urb, lots = [];
  W.lots = lots;
  const lotOk = (x, z, rad) => {
    if (Math.abs(x) > W.edge - rad - 60 || Math.abs(z) > W.edge - rad - 60) return false;
    if (W.inCity(x, z, rad + 140)) return false;
    for (let i = 1; i < W.cities.length; i++) if (W.cities[i].inside(x, z, rad + 120)) return false;
    if (W.seaAt(x, z + rad + 40) || (W.coastZ && z > W.coastZ(x) - rad - 30)) return false;
    if (W.villages.some(v => hyp(v.x - x, v.z - z) < VILLAGE_R + rad + 50)) return false;
    if (W.camps.some(c => hyp(c.x - x, c.z - z) < rad + 110)) return false;
    if (W.arenas.some(a => hyp(a.x - x, a.z - z) < a.r + rad + 120)) return false;
    if (W.stadium.inside(x, z, rad + 60)) return false;
    if ((W.mesas || []).some(m => hyp(m.x - x, m.z - z) < m.reach + rad + 30)) return false;
    if (W.ponds.some(p => hyp(p.x - x, p.z - z) < p.wr + rad + 25)) return false;
    if (W.riverAt(x, z, rad + 20)) return false;
    if (W.mountain && hyp(W.mountain.x - x, W.mountain.z - z) < W.mountain.R * 1.02 + rad) return false;
    if (lots.some(l => hyp(l.x - x, l.z - z) < l.r + rad + 90)) return false;
    if (!W.roadClear(x, z, rad * 0.62)) return false; // (its own road runs at rad*0.72 + 6 from the middle)
    // fairly flat: the ground within the lot varies by a few metres at most
    let lo = 1e9, hi = -1e9;
    for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]]) {
      const h = W.heightAt(x + a * rad, z + b * rad);
      lo = Math.min(lo, h);
      hi = Math.max(hi, h);
    }
    return hi - lo < 5.5 ? (lo + hi) / 2 : null;
  };
  // a lot's frame: a — toward the road (snapped to an axis), b — along it; at(a, b) -> world; dims(wa, wb) -> [wx, wz]
  const frame = (x, z, ux, uz) => {
    const alongX = Math.abs(ux) >= Math.abs(uz), s = alongX ? Math.sign(ux) || 1 : Math.sign(uz) || 1;
    return {
      at: (a, b) => (alongX ? [x + a * s, z + b] : [x + b, z + a * s]),
      dims: (wa, wb) => (alongX ? [wa, wb] : [wb, wa]),
      face: alongX ? (s > 0 ? 'e' : 'w') : s > 0 ? 's' : 'n',
    };
  };
  const solid = (x, z, w, d, small, top) => box(x, z, w, d, small, top);
  const bld = (F, a, b, wa, wb, h, y, o = {}) => {
    const [x, z] = F.at(a, b), [w, d] = F.dims(wa, wb);
    const it = { t: 'b', x, z, w, d, y, h, c: o.c ?? 0xd8c8a8, s: o.s ?? 5, k: o.k || 'house', roof: o.roof || 'pitch', rc: o.rc ?? 0x7a3a2a, seed: (R() * 997) | 0 };
    if (o.awn) it.awn = true;
    U.push(it);
    solid(x, z, w, d, false, y + h + (it.roof === 'pitch' ? Math.min(w, d) * 0.32 : 0.6));
    return it;
  };
  const plate = (F, a, b, wa, wb, y, k) => {
    const [x, z] = F.at(a, b), [w, d] = F.dims(wa, wb);
    U.push({ t: 'g', x, z, w, d, y, k });
  };
  const fenceRect = (F, a0, b0, a1, b1, y, k = 'wood', h = 1.2, gap = null) => {
    const P = [F.at(a0, b0), F.at(a1, b0), F.at(a1, b1), F.at(a0, b1)];
    for (let i = 0; i < 4; i++) {
      if (gap === i) continue;
      const [x0, z0] = P[i], [x1, z1] = P[(i + 1) % 4];
      U.push({ t: 'f', x: (x0 + x1) / 2, z: (z0 + z1) / 2, x0, z0, x1, z1, y, h, k });
      solid((x0 + x1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0) + 0.2, Math.abs(z1 - z0) + 0.2, true, y + h);
    }
  };
  const cyl = (F, a, b, r, h, c, y, k = 'cyl') => {
    const [x, z] = F.at(a, b);
    U.push({ t: 'cyl', x, z, y, r, h, c, k });
    solid(x, z, r * 1.8, r * 1.8, false, y + h);
  };
  const prop = (F, k, a, b, y, extra = {}) => {
    const [x, z] = F.at(a, b);
    U.push({ t: 'p', k, x, z, y, yaw: extra.yaw || 0, ...extra });
  };
  const tree = (F, a, b, y, k = 'oak', s = 1) => {
    const [x, z] = F.at(a, b);
    U.push({ t: 'tree', x, z, y, k, s, rot: R() * 6.28 });
    solid(x, z, 0.6 * s, 0.6 * s, true);
  };
  const sign = (F, a, b, y, text, col, yaw) => {
    const [x, z] = F.at(a, b);
    U.push({ t: 'pole', x, z, y, h: 6.5, k: 'sign' });
    U.push({ t: 'sign', x, z, y: y + 7.2, text, col, w: 7, h: 2, yaw });
    solid(x, z, 0.4, 0.4, true);
  };
  const car = (F, a, b, yaw) => {
    const [x, z] = F.at(a, b);
    api.cars.push({ type: pick(['sedan', 'truck', 'sedan', 'sport', 'truck']), color: pick([0x3c6e9e, 0xa83232, 0x2e9e5b, 0xeeeeee, 0x555c66, 0x9c6b3a, 0xd8d0c0]), x, z, yaw, park: 'road' });
  };
  // the yaw that faces the road from the lot (for the signs)
  const yawTo = F => ({ e: Math.PI / 2, w: -Math.PI / 2, s: 0, n: Math.PI })[F.face];

  const MOTELS = ['МОТЕЛЬ «ДОРОГА»', 'МОТЕЛЬ «КАКТУС»', 'МОТЕЛЬ «ЗАКАТ»', 'МОТЕЛЬ «ПРИВАЛ»', 'МОТЕЛЬ «66»', 'МОТЕЛЬ «ОАЗИС»'];
  const DINERS = ['ЗАКУСОЧНАЯ', 'ЧЕБУРЕЧНАЯ', 'БУРГЕРЫ 24', 'КАФЕ «ТРАССА»', 'ПЕЛЬМЕННАЯ', 'ШАШЛЫК'];
  const FARMS = ['ФЕРМА', 'МОЛОКО · МЁД', 'ЯЙЦА · СЫР', 'РАНЧО'];
  let gasN = 0;
  const kinds = {
    fields: ['farm', 'farm', 'farm', 'diner', 'gas', 'house'],
    hills: ['farm', 'farm', 'house', 'diner', 'motel'],
    forest: ['cabin', 'cabin', 'sawmill', 'diner'],
    swamp: ['cabin', 'junk', 'fish'],
    steppe: ['farm', 'motel', 'junk', 'trailers', 'gas', 'ranch'],
    mountains: ['cabin'],
    taiga: ['cabin', 'cabin', 'sawmill', 'gas'],
    canyon: ['ranch', 'motel', 'junk', 'diner'],
    desert: ['motel', 'trailers', 'junk', 'gas', 'diner', 'ranch'],
    coast: ['diner', 'motel', 'house', 'fish', 'gas'],
  };
  const make = {
    // a farm: the house by the road, a barn and a silo behind, a fenced pasture with hay bales
    farm(F, y) {
      bld(F, 10, -14, 10, 12, rn(5.5, 6.5), y, { c: pick([0xf2ead8, 0xe8d8b8, 0xd6e2ea]), rc: pick([0x7a3a2a, 0x3a4a5a]) });
      bld(F, -12, 8, 16, 22, rn(7, 8.5), y, { c: 0xa8322a, s: 0, k: 'barn', rc: 0x4a4a4a });
      cyl(F, -12, -10, 3.2, rn(13, 17), 0xc0c4c8, y, 'silo');
      fenceRect(F, -40, -30, -24, 34, y, 'wood', 1.2);
      for (let k = 0; k < 6; k++) prop(F, 'hay', rn(-38, -26), rn(-26, 30), y);
      plate(F, 10, 6, 16, 12, y + 0.04, 'dirt');
      if (R() < 0.6) car(F, 14, 4, 0);
      for (let k = 0; k < 3; k++) tree(F, rn(0, 14), rn(14, 26), y);
      if (R() < 0.6) sign(F, 22, -2, y, pick(FARMS), '#ffe08a', yawTo(F));
    },
    ranch(F, y) {
      bld(F, 8, -8, 14, 10, 4, y, { c: 0xd9b38c, s: 5, roof: 'flat' });
      bld(F, -10, 10, 12, 16, 6, y, { c: 0x8a5a3a, s: 0, k: 'barn', rc: 0x5a4a3a });
      fenceRect(F, -38, -24, -18, 30, y, 'wood', 1.4, 0);
      cyl(F, -6, -14, 2.4, 9, 0x9aa0a6, y, 'tank');
      prop(F, 'windmill', -26, -18, y);
      solid(...F.at(-26, -18), 1.6, 1.6, false, y + 12);
      if (R() < 0.6) car(F, 14, 4, 0);
    },
    // a motel: a long low wing along the road, the office, the parking, the sign and a pool
    motel(F, y, rad) {
      bld(F, -6, 0, 10, 46, 3.6, y, { c: pick([0xf0d8c0, 0xe6c89a, 0xd8e6ea]), s: 5, roof: 'flat', k: 'motel' });
      bld(F, 4, 18, 8, 8, 4.2, y, { c: 0xf2e6c8, s: 4, roof: 'flat', k: 'shop', awn: true });
      plate(F, 8, -4, 14, 34, y + 0.04, 'lot');
      for (let k = 0; k < 4; k++) if (R() < 0.6) car(F, 7, -16 + k * 8, Math.PI / 2);
      prop(F, 'pool', -6, -30, y + 0.02, { w: 9, d: 5 });
      sign(F, 18, 22, y, pick(MOTELS), '#ff5a8a', yawTo(F));
      void rad;
    },
    diner(F, y) {
      bld(F, -2, 0, 12, 18, 4, y, { c: pick([0xd8e6ea, 0xf2f2f2, 0xf0d8c0]), s: 4, roof: 'flat', k: 'shop', awn: true });
      plate(F, 10, 0, 12, 26, y + 0.04, 'lot');
      for (let k = 0; k < 3; k++) if (R() < 0.55) car(F, 10, -8 + k * 7.5, Math.PI / 2);
      sign(F, 16, 13, y, pick(DINERS), '#ffd23a', yawTo(F));
      prop(F, 'bin', -9, 9, y);
    },
    gas(F, y) {
      const [x, z] = F.at(6, 0);
      plate(F, 4, 0, 22, 28, y + 0.04, 'lot');
      U.push({ t: 'gas', x, z, y });
      for (const [u, w] of [[-6, -4], [6, -4], [-6, 4], [6, 4]]) solid(x + u, z + w, 0.4, 0.4, true);
      for (const u of [-3, 3]) solid(x + u, z, 0.8, 0.8, true, y + 1.2);
      bld(F, -12, 0, 9, 14, 4.2, y, { c: 0xf2f2f2, s: 4, roof: 'flat', k: 'shop', awn: true });
      const [sx, sz] = F.at(-6, 0);
      gasN++;
      W.shops.push({ x: sx, z: sz, name: 'Магазин АЗС · трасса', kind: 'station' });
      sign(F, 16, 14, y, 'АЗС · 24', '#ff4a3a', yawTo(F));
    },
    junk(F, y) {
      fenceRect(F, -30, -26, 6, 26, y, 'chain', 2.4, 1);
      for (let k = 0; k < 14; k++) {
        const a = rn(-26, 2), b = rn(-22, 22), [x, z] = F.at(a, b);
        prop(F, 'wreck', a, b, y, { yaw: R() * 3 });
        solid(x, z, 3.6, 3.6, false, y + 1.2);
      }
      for (let k = 0; k < 6; k++) prop(F, 'tires', rn(-26, 2), rn(-22, 22), y);
      bld(F, -26, -20, 6, 5, 3, y, { c: 0x8a8a7a, s: 5, roof: 'flat', k: 'shed' });
    },
    trailers(F, y) {
      for (let k = 0; k < 6; k++) {
        const a = -6 - (k % 2) * 16, b = -20 + ((k / 2) | 0) * 18;
        bld(F, a, b, 3.2, 9, 3.1, y, { c: pick([0xd8d0c0, 0xc0c8d0, 0xe0d0a0, 0xa8b0a0]), s: 5, roof: 'flat', k: 'trailer' });
      }
      W.fires.push({ x: F.at(-14, 0)[0], z: F.at(-14, 0)[1] });
      fenceRect(F, -30, -30, 4, 30, y, 'chain', 1.6, 1);
      if (R() < 0.7) car(F, 0, 10, 0);
    },
    cabin(F, y) {
      bld(F, 0, 0, 8, 7, 3.2, y, { c: 0x7a5232, s: 5, rc: 0x3a3a32, k: 'cabin' });
      prop(F, 'woodpile', 0, 6, y);
      bld(F, -9, 8, 3, 3, 2.2, y, { c: 0x6a4a2a, s: 0, rc: 0x3a3a32, k: 'shed' });
      if (R() < 0.5) car(F, 8, -6, 0);
      W.fires.push({ x: F.at(-6, -6)[0], z: F.at(-6, -6)[1] });
    },
    sawmill(F, y) {
      bld(F, -8, 0, 14, 26, 6, y, { c: 0x8a6a4a, s: 0, k: 'barn', roof: 'ridge' });
      for (let k = 0; k < 5; k++) prop(F, 'logs', 8, -14 + k * 7, y);
      plate(F, 4, 0, 16, 32, y + 0.04, 'dirt');
      if (R() < 0.7) car(F, 10, 14, 0);
      sign(F, 16, -16, y, 'ЛЕСОПИЛКА', '#ffcc66', yawTo(F));
    },
    fish(F, y) {
      bld(F, -4, 0, 10, 14, 4, y, { c: 0x6a8a9a, s: 5, roof: 'ridge', k: 'shed' });
      for (let k = 0; k < 3; k++) prop(F, 'boat', -18, -8 + k * 8, y);
      sign(F, 10, 10, y, 'РЫБА · РАКИ', '#7fe0ff', yawTo(F));
    },
    house(F, y) {
      bld(F, 0, 0, rn(10, 13), rn(9, 11), rn(5.5, 6.8), y, { c: pick([0xf2ead8, 0xe8d8b8, 0xd6e2ea, 0xf0d8c8]), rc: pick([0x7a3a2a, 0x3a4a5a, 0x5a4a3a]) });
      fenceRect(F, -14, -14, 12, 14, y, 'wood', 1.1, 1);
      for (let k = 0; k < 3; k++) tree(F, rn(-12, -6), rn(-12, 12), y);
      if (R() < 0.5) car(F, 8, 8, 0);
      prop(F, 'mailbox', 13, 10, y);
    },
  };
  const RAD = { farm: 44, ranch: 42, motel: 36, diner: 22, gas: 24, junk: 34, trailers: 34, cabin: 14, sawmill: 24, fish: 22, house: 18 };

  // ---------- walk the roads: a lot every few hundred metres, by the land ----------
  for (const rd of W.roads) {
    if (rd.city || rd.slip || rd.id === 'M') continue;
    const step = rd.motorway ? 260 : 190;
    for (let s = 120; s < rd.len[rd.len.length - 1] - 120; s += step * rn(0.7, 1.3)) {
      let i = 1;
      while (i < rd.pts.length - 1 && rd.len[i] < s) i++;
      if (rd.deck && rd.deck[i]) continue;
      if (R() > 0.75) continue;
      const [px, pz] = rd.pts[i], [tx, tz] = rd.tan[i], side = R() < 0.5 ? 1 : -1;
      const land = W.biomeAt(px, pz), list = kinds[land];
      if (!list) continue;
      let kind = pick(list);
      if (kind === 'gas' && gasN > 14) kind = 'diner';
      const rad = RAD[kind], off = rd.w / 2 + rad * 0.72 + 6;
      const x = px - tz * side * off, z = pz + tx * side * off;
      const h = lotOk(x, z, rad);
      if (h === null || h === false) continue;
      // toward the road
      const F = frame(x, z, (px - x) / off, (pz - z) / off);
      const y = Math.round(h * 10) / 10;
      addFeat({ kind: 'flat', x, z, r: rad * 0.9, b: 18, h: y, clear: rad });
      W.clearVeg({ minX: x - rad, maxX: x + rad, minZ: z - rad, maxZ: z + rad });
      // Where its people stand to talk (by the main door, toward the road) and where its cattle graze (shared/gta/country.js)
      const DOOR = { farm: [17, -14], ranch: [16, -8], motel: [9.5, 18], diner: [5, 0], gas: [-6, 0], junk: [8, 0], trailers: [4, 0], cabin: [5.5, 0], sawmill: [1.5, 0], fish: [2, 0], house: [8, 0] };
      const [dx, dz] = F.at(...DOOR[kind]);
      lots.push({ x, z, r: rad, kind, y, door: { x: dx, z: dz }, pad: kind === 'farm' ? F.at(-32, 2) : kind === 'ranch' ? F.at(-28, 3) : null });
      make[kind](F, y, rad);
    }
  }

  // ---------- the telegraph poles along the roads, the pylons of a power line along the motorways ----------
  const free = (x, z, pad) => !W.inCity(x, z, 40) && !W.cities.slice(1).some(c => c.inside(x, z, 30)) && !W.villages.some(v => hyp(v.x - x, v.z - z) < VILLAGE_R + 10) && W.roadClear(x, z, pad) && !W.riverAt(x, z, 4) && !W.seaAt(x, z) && !lots.some(l => hyp(l.x - x, l.z - z) < l.r + 4);
  for (const rd of W.roads) {
    if (rd.city || rd.slip || rd.id === 'M') continue;
    const mw = rd.motorway, step = mw ? 140 : 48, off = rd.w / 2 + (mw ? 30 : 4.5), side = rd.id.length % 2 ? 1 : -1;
    let prev = null;
    for (let s = 30; s < rd.len[rd.len.length - 1] - 30; s += step) {
      let i = 1;
      while (i < rd.pts.length - 1 && rd.len[i] < s) i++;
      const [px, pz] = rd.pts[i], [tx, tz] = rd.tan[i], x = px - tz * side * off, z = pz + tx * side * off;
      if ((rd.deck && rd.deck[i]) || !free(x, z, mw ? 10 : 2) || W.ponds.some(p => hyp(p.x - x, p.z - z) < p.wr + 3) || (W.mountain && hyp(W.mountain.x - x, W.mountain.z - z) < W.mountain.R * 0.9)) {
        prev = null;
        continue;
      }
      const y = W.groundAt(x, z), H = mw ? 26 : 8;
      if (mw) {
        U.push({ t: 'pylon', x, z, y, h: H, yaw: Math.atan2(tx, tz) });
        solid(x, z, 4, 4, false, y + H);
      } else {
        U.push({ t: 'pole', x, z, y, h: H, k: 'tele', yaw: Math.atan2(tx, tz) });
        solid(x, z, 0.35, 0.35, true);
      }
      if (prev && hyp(prev.x - x, prev.z - z) < step * 1.6) {
        const yaw = Math.atan2(tx, tz), ca = Math.cos(yaw), sa = Math.sin(yaw);
        for (const o of mw ? [-6, 0, 6] : [-0.8, 0.8]) {
          const ox = ca * o, oz = -sa * o;
          U.push({ t: 'wire', x: (x + prev.x) / 2, z: (z + prev.z) / 2, a: [prev.x + ox, prev.y + prev.H - (mw ? 1 : 0.3), prev.z + oz], b: [x + ox, y + H - (mw ? 1 : 0.3), z + oz], sag: mw ? 3 : 0.8 });
        }
      }
      prev = { x, z, y, H };
    }
  }
  return lots;
}
