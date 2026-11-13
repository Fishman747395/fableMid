// @ts-nocheck — the types of this file are still to be added (npm run typecheck skips it)
// The look of GTA on the map: where the big things stand that make the world feel like Los Santos. Worked out from the built world
// (the same on every machine); the solid ones (posts, the pier's deck, the hangar, the towers) go into the world's collisions once,
// so the server and the browser agree. The browser draws them all (client/gta-scene.js).
//   the hillside sign «МИД-СИТИ» on Лысая гора (as VINEWOOD) · billboards along the highways and on the roofs · the pier with a
//   Ferris wheel and a beach at the lake · traffic lights and zebra crossings in the city · an airfield (a runway, a hangar, a tower,
//   planes) · wind turbines in the steppe · a TV tower on the highest mesa · the hospital and the police station of Mid-City ·
//   «Мид-Колор», the paint shop: drive in while the police has lost sight of you — the stars are gone (as GTA's Pay'n'Spray) ·
//   stunt ramps on the shoulders of the highways (part of the ground) · hidden packages all over the map
import { RAMP } from '../config.js';
import { rng } from '../noise.js';

const hyp = Math.hypot;

export const ADS = [
  ['ПИВО «ШИШИГА»', 'болотно вкусное!', '#2e7d32', '#c8e6c9'],
  ['БАНК МИД-СИТИ', 'кредит за 5 минут*', '#0d47a1', '#bbdefb'],
  ['ГОРЫНЫЧ МОТОРС', 'три головы лучше одной', '#b71c1c', '#ffcdd2'],
  ['MID · ДУЭЛИ 1×1', 'стадион — каждый день', '#4a148c', '#e1bee7'],
  ['ШАУРМА «У КОНДРАТА»', 'круглосуточно', '#e65100', '#ffe0b2'],
  ['ЛЫСАЯ ГОРА', 'курорт. йети не кусаются', '#263238', '#eceff1'],
  ['ТАКСИ «ВОЛЧОНОК»', 'домчим быстрее волка', '#f9a825', '#212121'],
  ['АДВОКАТ ПЕТРОВ', 'розыск? звоните!', '#37474f', '#ffd54f'],
  ['СТРАХОВАНИЕ', '«Железный медведь»', '#5d4037', '#d7ccc8'],
  ['КЛУБ «MID»', 'лучшие ночи города', '#880e4f', '#f8bbd0'],
  ['РЫБА «СОМ-ЦАРЬ»', 'ресторан «Омут»', '#006064', '#b2ebf2'],
  ['MET', 'монета Мид-Сити', '#1a237e', '#7fe0ff'],
  ['ЗЕЛЬЯ ЗДОРОВЬЯ', 'лавка Мид-Сити', '#1b5e20', '#a5d6a7'],
  ['МИХАЛЫЧ', 'ремонт · угон не делаем', '#3e2723', '#ffcc80'],
];

export function buildDecor(W, P) {
  if (W.decor) return W.decor;
  const D = { sign: [], boards: [], lights: [], zebra: [], turbines: [], blips: [] };
  // top: how high it stands (an aircraft or wings fly over it); by default a post 4 m, a building 25 m over the ground
  const solid = (x, z, w, d, small = true, top) => {
    const b = { minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, small };
    b.top = top !== undefined ? top : W.groundAt(x, z) + (small ? 4 : 25);
    W.solids.add(b);
  };
  const free = (x, z, pad) => W.roadClear(x, z, pad) && !W.col.blocked(x, z) && !W.ponds.some(p => hyp(p.x - x, p.z - z) < p.wr + 4);

  // ---------- the hillside sign on the slope of Лысая гора that looks at the city ----------
  const M = W.mountain;
  if (M) {
    // u: toward the city; r: the reader's right as she looks at the mountain from the city
    const dx = -M.x, dz = -M.z, l = hyp(dx, dz), ux = dx / l, uz = dz / l;
    const word = 'МИД-СИТИ', step = 24;
    // the place: along the line to the city, the first spot from 0.4 R outwards where the whole word is off the serpentine
    // (the video audit: the letters stood on a straight line across the terraces of the slope — its ends lower down the cone, each letter on its own terrace: «МИД-СИТИ» jumped up and down. Now they go round the mountain at one distance from its middle, so on one height, and all of them stand on the highest ground under the word: their posts reach down to their own ground)
    // the place: from 0.42 R outwards, the first ring where the whole word is off the serpentine and its ground is even (the slope is
    // terraced, not a true cone: within 6 m), else the most even one
    const a0 = Math.atan2(ux, uz);
    let best = null;
    for (let f = 0.42; f < 0.8; f += 0.02) {
      const rr = M.R * f;
      const pts = [...word].map((ch, i) => {
        const a = a0 + ((i - (word.length - 1) / 2) * step) / rr; // + toward the reader's right (rx, rz)
        return { ch, x: M.x + Math.sin(a) * rr, z: M.z + Math.cos(a) * rr, yaw: a };
      });
      if (!pts.every(p => W.roadClear(p.x, p.z, 12))) continue;
      const gs = pts.map(p => W.groundAt(p.x, p.z)), spread = Math.max(...gs) - Math.min(...gs);
      if (!best || spread < best.spread) best = { pts, gs, spread, cx: M.x + ux * rr, cz: M.z + uz * rr };
      if (spread < 6) break;
    }
    if (best) {
      const top = Math.max(...best.gs);
      best.pts.forEach((p, i) => D.sign.push({ ...p, y: top, gy: best.gs[i] }));
      D.signAt = { x: best.cx, z: best.cz };
    }
  }
  // ---------- billboards: along the highways, facing the road ----------
  let ad = 0;
  for (const rd of W.roads) {
    if (rd.city || rd.id === 'M') continue;
    for (let i = 40, n = 0; i < rd.pts.length - 20; i += 45, n++) {
      const [x, z] = rd.pts[i], [tx, tz] = rd.tan[i], side = n % 2 ? 1 : -1;
      const bx = x - tz * side * (rd.w / 2 + 9), bz = z + tx * side * (rd.w / 2 + 9);
      if (!free(bx, bz, 5) || W.zoneAt(bx, bz) === 'city' || D.boards.some(b => hyp(b.x - bx, b.z - bz) < 250)) continue;
      if (W.slopeAt && W.slopeAt(bx, bz).s > 0.35) continue;
      if (W.villages.some(v => hyp(v.x - bx, v.z - bz) < 140)) continue;
      // it faces the road
      D.boards.push({ x: bx, z: bz, y: W.groundAt(bx, bz), yaw: Math.atan2(x - bx, z - bz), ad: ad++ % ADS.length, w: 9, h: 4.5, up: 5.5 });
      // two posts: they stop bodies, not spells
      const fx = Math.cos(Math.atan2(x - bx, z - bz)), fz = -Math.sin(Math.atan2(x - bx, z - bz));
      solid(bx + fx * 3, bz + fz * 3, 0.5, 0.5);
      solid(bx - fx * 3, bz - fz * 3, 0.5, 0.5);
    }
  }
  // and on the roofs downtown
  const tall = W.buildings.filter(b => b.h > 45).sort((a, b) => b.h - a.h).slice(0, 4);
  for (const b of tall) D.boards.push({ x: b.x, z: b.z + b.d / 2 - 2, y: b.h, yaw: 0, ad: ad++ % ADS.length, w: 14, h: 6, up: 1.5, roof: true });

  // ---------- the city: traffic lights at the crossings, zebra crossings ----------
  // (the metropolis) at every crossing of three or four streets: lights at two of its corners (the lamps stand at the
  // others), zebras on the streets that come into it
  const MG = W.metro, o2 = W.ROAD / 2 + 1.5;
  for (const X of W.metroCross || []) {
    for (const [sx, sz] of [[1, -1], [-1, 1]]) {
      const x = X.x + sx * o2, z = X.z + sz * o2;
      if (!MG.blockAt(x, z) || W.col.blocked(x, z)) continue;
      D.lights.push({ x, z, y: 0.25, ix: X.i, iz: X.j });
      solid(x, z, 0.3, 0.3);
    }
    const o = W.ROAD / 2 + 2.2;
    if (MG.hEdge(X.i - 1, X.j)) D.zebra.push({ x: X.x - o, z: X.z, along: 'z' });
    if (MG.hEdge(X.i, X.j)) D.zebra.push({ x: X.x + o, z: X.z, along: 'z' });
    if (MG.vEdge(X.i, X.j - 1)) D.zebra.push({ x: X.x, z: X.z - o, along: 'x' });
    if (MG.vEdge(X.i, X.j)) D.zebra.push({ x: X.x, z: X.z + o, along: 'x' });
  }

  // ---------- the hospital, the police station, the paint shop of Mid-City (signs on city buildings) ----------
  const blk = (i, j) => ({ cx: -W.HALF + W.ROAD / 2 + i * W.CELL + W.BLOCK / 2, cz: -W.HALF + W.ROAD / 2 + j * W.CELL + W.BLOCK / 2 });
  const face = (b, side) => {
    const o = W.BLOCK / 4 - 2.5 + 0.15, d = { e: [o, 0], w: [-o, 0], s: [0, o], n: [0, -o] }[side];
    return { x: b.x + d[0], z: b.z + d[1], yaw: { e: Math.PI / 2, w: -Math.PI / 2, s: 0, n: Math.PI }[side] };
  };
  const bAt = (i, j, a, c) => {
    const B = blk(i, j);
    return W.buildings.find(q => Math.abs(q.x - (B.cx + a * 15)) < 1 && Math.abs(q.z - (B.cz + c * 15)) < 1);
  };
  const hosp = bAt(2, 0, -1, -1), cop = bAt(1, 1, 1, -1), spray = bAt(4, 4, -1, 1);
  if (hosp) D.hospital = { ...face(hosp, 'n'), h: Math.min(hosp.h, 16), name: 'Больница Мид-Сити' };
  if (cop) D.police = { ...face(cop, 'e'), h: Math.min(cop.h, 14), name: 'Полиция Мид-Сити' };
  if (spray) {
    const f = face(spray, 'w');
    D.spray = { ...f, h: Math.min(spray.h, 12), name: 'Покраска «Мид-Колор»', car: { x: f.x - 1.3 - 10.3, z: f.z } };
  }

  // ---------- neon signs downtown: they light up at night (a casino, a bar, a hotel...) ----------
  D.neon = [];
  {
    const NEON = [['КАЗИНО', '#ff2bd6'], ['БАР «БОЛОТО»', '#39ff6a'], ['ОТЕЛЬ «МИД»', '#2bd9ff'], ['ШАУРМА 24', '#ffb02b'], ['КАРАОКЕ', '#ff3b3b'],
      ['ЛОМБАРД', '#ffe12b'], ['КИНО', '#b45bff'], ['ПИЦЦА', '#ff7a2b'], ['АПТЕКА', '#3bff9e'], ['ДИСКО', '#ff2b8a'], ['МОТЕЛЬ', '#2b8aff'], ['ГРИЛЬ-БАР', '#ff5a2b']];
    const used = new Set(['2,0', '1,1', '4,4']), sides = { '-1,-1': ['w', 'n'], '1,-1': ['e', 'n'], '-1,1': ['w', 's'], '1,1': ['e', 's'] };
    let k = 0;
    for (let j = 0; j < 6 && k < NEON.length; j++)
      for (let i = 0; i < 6 && k < NEON.length; i++) {
        if (used.has(i + ',' + j) || (i + j) % 2) continue;
        // the first tall enough building of the block (from a corner that changes block to block), its street side
        let b = null, a = 0, c = 0;
        for (let q = 0; q < 4 && !b; q++) {
          const r = (q + i + j) % 4;
          a = r % 2 ? 1 : -1;
          c = r > 1 ? 1 : -1;
          const o = bAt(i, j, a, c);
          if (o && o.h >= 10) b = o;
        }
        if (!b) continue;
        const sd = sides[a + ',' + c][(i * 3 + j) % 2], f = face(b, sd);
        D.neon.push({ x: f.x, z: f.z, yaw: f.yaw, y: Math.min(b.h - 2, 9 + ((i * 7 + j * 3) % 5)), text: NEON[k][0], col: NEON[k][1], vert: k % 3 === 0 });
        k++;
      }
  }

  // ---------- the lake: a pier going out into the water, a Ferris wheel at its end, a beach ----------
  const L = W.ponds.find(p => p.lake);
  if (L) {
    // from the north-east shore toward the lake's middle, along x (the deck's boxes are square to the axes)
    const z = L.z - L.wr * 0.35, x0 = L.x + Math.sqrt(Math.max(0, L.wr * L.wr - (z - L.z) ** 2)) + 6, len = 70, w = 7;
    const y = W.groundAt(x0, z) + 0.3; // one step up from the shore (JUMP.step)
    D.pier = { x0, x1: x0 - len, z, w, y, wheel: { x: x0 - len + 12, z, r: 16 } };
    for (let x = x0; x > x0 - len; x -= 8) solid(x - 4, z, 8, w, false, y);
    solid(x0 - len + 12, z, 3, 3, false, y + 46); // the wheel's foot
    D.beach = { x: x0 + 14, z: z + 30, r: 32, umbrellas: [] };
    for (let k = 0; k < 7; k++) {
      const a = k * 0.9, r = 8 + (k % 3) * 7, ux = D.beach.x + Math.cos(a) * r, uz = D.beach.z + Math.sin(a) * r;
      if (W.ponds.some(p => hyp(p.x - ux, p.z - uz) < p.wr)) continue;
      D.beach.umbrellas.push({ x: ux, z: uz, y: W.groundAt(ux, uz), c: k });
      solid(ux, uz, 0.3, 0.3);
    }
  }

  // ---------- an airfield: the flattest long strip of the fields or the steppe ----------
  {
    let best = null;
    for (let gx = -3400; gx <= 3400; gx += 200)
      for (let gz = -3400; gz <= 3400; gz += 200) {
        const land = W.biomeAt(gx, gz);
        if (land !== 'steppe' && land !== 'fields') continue;
        if (W.inCity(gx, gz, 450) || W.villages.some(v => hyp(v.x - gx, v.z - gz) < 500) || W.camps.some(c => hyp(c.x - gx, c.z - gz) < 220)) continue;
        let lo = 1e9, hi = -1e9, ok = true;
        for (let s = -150; s <= 150 && ok; s += 25)
          for (const o of [-14, 0, 14]) {
            const x = gx + s, z = gz + o;
            if (!W.roadClear(x, z, 12) || W.ponds.some(p => hyp(p.x - x, p.z - z) < p.wr + 20)) ok = false;
            const h = W.groundAt(x, z);
            lo = Math.min(lo, h);
            hi = Math.max(hi, h);
          }
        if (!ok || W.solids.near(gx - 175, gz - 30, gx + 175, gz + 80, () => true)) continue; // (nothing built on the field)
        const score = hi - lo;
        if (!best || score < best.score) best = { x: gx, z: gz, score };
      }
    if (best) {
      const { x, z } = best;
      D.airfield = { x, z, len: 300, w: 26, hangar: { x: x - 60, z: z + 45, w: 34, d: 24, h: 13 }, tower: { x: x + 70, z: z + 40, h: 22 }, planes: [{ x: x - 60, z: z + 22, yaw: 0 }, { x: x + 20, z: z + 30, yaw: 2.4 }] };
      // The hangar is solid by its shape (client/gta-scene/airfield.js draws the same): walls H.wall m high and on them a round
      // roof along it, half a cylinder of the hangar's half depth — cut into strips 1 m wide, each as high as the arc over its
      // middle: one walks up the roof and stands on its ridge
      const H = D.airfield.hangar, hg = W.groundAt(H.x, H.z), hr = H.d / 2;
      H.wall = H.h * 0.55;
      // (the walls as one box: somebody against them is pushed out of the whole hangar, not from strip to strip; the strips a
      // hair wider than 1 m: no slit between two of them for a ray to go through)
      solid(H.x, H.z, H.w, H.d, false, hg + H.wall);
      for (let dz = -hr + 0.5; dz < hr; dz++) solid(H.x, H.z + dz, H.w, 1.04, false, hg + H.wall + Math.sqrt(hr * hr - dz * dz));
      solid(D.airfield.tower.x, D.airfield.tower.z, 4, 4, false, W.groundAt(D.airfield.tower.x, D.airfield.tower.z) + 16);
      // The two small planes are solid by their shape (client/gta-scene.js makePlane: along +x, its middle 1.3 m up): the
      // fuselage, the wings, the tailplane and the fin, each cut into 1 m boxes (they stand turned); one stands on them from above
      for (const p of D.airfield.planes) {
        const g0 = W.groundAt(p.x, p.z), c = Math.cos(p.yaw), sn = Math.sin(p.yaw);
        // [x0, x1, z0, z1, top] in the plane's own frame
        const parts = [
          [-4.25, 4.25, -0.75, 0.75, 2.05], // the fuselage
          [0.8, 2.3, -0.55, 0.55, 2.4], // the cabin
          [-0.5, 1.7, -5.5, 5.5, 1.7], // the wings
          [-4.5, -3.1, -1.8, 1.8, 1.8], // the tailplane
          [-4.5, -3.1, -0.3, 0.3, 3.3], // the fin
        ];
        for (const [x0, x1, z0, z1, top] of parts)
          for (let lx = x0 + 0.4; lx < x1 + 0.4; lx += 0.8)
            for (let lz = z0 + 0.4; lz < z1 + 0.4; lz += 0.8) {
              const ax = Math.min(lx, x1 - 0.4), az = Math.min(lz, z1 - 0.4);
              const wx = p.x + ax * c + az * sn, wz = p.z - ax * sn + az * c;
              W.solids.add({ minX: wx - 0.5, maxX: wx + 0.5, minZ: wz - 0.5, maxZ: wz + 0.5, small: true, top: g0 + top });
            }
      }
      // its own helicopter on a pad by the hangar and a jet at the west end of the runway: anybody's, no stars (as the owner wished:
      // «респаун около вертолета+самолета»); you come into the world (and back after death) here, between the hangar and the pad
      const A = D.airfield, gy = (x, z) => W.groundAt(x, z);
      A.heli = { x: x - 10, z: z + 52, y: gy(x - 10, z + 52), r: 9, yaw: Math.PI };
      A.jet = { x: x - 40, z, y: gy(x - 40, z), yaw: Math.PI / 2 }; // facing east: 190 m of runway ahead (it lifts after ~40)
      A.hub = { id: 'airfield', name: 'Аэродром', x: x - 22, z: z + 38, yaw: Math.atan2(A.heli.x - (x - 22), A.heli.z - (z + 38)) };
      A.carAt = { x: x + 4, z: z + 40, yaw: Math.PI }; // your own car waits by the pad, nose to the runway
      // a red dragon to ride (shared/air.js drake) on the grass past the pad, looking at where one comes into the world
      A.drake = { x: x - 24, z: z + 70, yaw: Math.atan2(A.hub.x - (x - 24), A.hub.z - (z + 70)) };
      // a safe place (as a village): the monsters do not come onto the field
      A.safe = { id: 'airfield', x, z: z + 20, r: 200 };
      W.safeSpots.push(A.safe);
      // no rocks nor bushes on the field (a rock is solid: a jet on its run would hit it)
      W.clearVeg({ minX: x - A.len / 2 - 15, maxX: x + A.len / 2 + 15, minZ: z - A.w / 2 - 17, maxZ: z + 75 });
    }
  }
  // ---------- wind turbines on the steppe ----------
  {
    const st = W.villages.find(v => v.id === 'v_e');
    for (let k = 0; k < 14 && D.turbines.length < 8; k++) {
      const x = st.x + 260 + (k % 4) * 120, z = st.z - 520 - Math.floor(k / 4) * 140;
      if (!free(x, z, 15) || W.biomeAt(x, z) !== 'steppe' || W.camps.some(c => hyp(c.x - x, c.z - z) < 60)) continue;
      D.turbines.push({ x, z, y: W.groundAt(x, z), ph: k * 1.3 });
      solid(x, z, 1.6, 1.6, false, W.groundAt(x, z) + 50);
    }
  }
  // ---------- a TV tower on the highest mesa ----------
  if (W.mesas && W.mesas.length) {
    const m = W.mesas.slice().sort((a, b) => b.top - a.top)[0];
    D.tower = { x: m.x, z: m.z, y: m.top, h: 70 };
    solid(m.x, m.z, 3, 3, false, m.top + 80);
  }

  // ---------- stunt jumps: ramps on the shoulders of the highways (GTA's unique stunt jumps) ----------
  // A ramp is a part of the ground (W.groundAt rises over it), so cars, people and monsters go up it by the same rules as up a hill;
  // off its lip a fast car flies (shared/drive.js). It stands where the run-up and the landing ahead are clear and fairly flat.
  D.ramps = [];
  {
    const { len: RL, h: RH, w: RW } = RAMP;
    // nothing a car (radius 1.6) could hit within r of the point, no water
    const clear = (x, z, r = 2.2) =>
      !W.ponds.some(p => hyp(p.x - x, p.z - z) < p.wr + 6) &&
      !W.col.near(x - r, z - r, x + r, z + r, b => hyp(x - Math.max(b.minX, Math.min(x, b.maxX)), z - Math.max(b.minZ, Math.min(z, b.maxZ))) < r);
    const fits = (x, z, ux, uz) => {
      if (W.zoneAt(x, z) === 'city' || W.inCity(x, z, 250)) return false;
      if (W.villages.some(v => hyp(v.x - x, v.z - z) < 260) || W.camps.some(c => hyp(c.x - x, c.z - z) < 140)) return false;
      if (D.ramps.some(r => hyp(r.x - x, r.z - z) < 700)) return false;
      if (W.mountain && hyp(W.mountain.x - x, W.mountain.z - z) < W.mountain.R * 0.9) return false;
      const g0 = W.groundAt(x, z), px = uz, pz = -ux;
      // the run-up and the ramp itself: off the road, clear, flat
      for (let a = -RL - 70; a <= 0; a += 2) {
        const sx = x + ux * a, sz = z + uz * a;
        if (!W.roadClear(sx, sz, 3) || Math.abs(W.groundAt(sx, sz) - g0) > 2.5) return false;
        for (const o of [0, 2, -2]) if (!clear(sx + px * o, sz + pz * o)) return false;
        if (a > -RL - 6 && (!clear(sx + px * RW, sz + pz * RW) || !clear(sx - px * RW, sz - pz * RW))) return false;
      }
      // the landing: nothing to hit for 130 m ahead and a car's width to each side, no deep drop, no rise above the lip
      for (let a = 2; a <= 175; a += 2) {
        const sx = x + ux * a, sz = z + uz * a, g = W.groundAt(sx, sz);
        for (const o of [0, 2, -2]) if (!clear(sx + px * o, sz + pz * o, 2.6)) return false;
        if (g > g0 + 1.5 || g < g0 - 10 || W.slopeAt(sx, sz).s > 0.3) return false;
      }
      return true;
    };
    for (const rd of W.roads) {
      if (rd.city || rd.id === 'M') continue;
      for (let i = 70; i < rd.pts.length - 70 && D.ramps.length < 14; i += 17)
        for (const side of [1, -1])
          for (const dir of [1, -1]) {
            const [x, z] = rd.pts[i], [tx, tz] = rd.tan[i], off = rd.w / 2 + 8;
            const lx = x - tz * side * off, lz = z + tx * side * off, ux = tx * dir, uz = tz * dir;
            if (D.ramps.length >= 14 || !fits(lx, lz, ux, uz)) continue;
            D.ramps.push({ id: D.ramps.length, x: lx, z: lz, ux, uz, len: RL, h: RH, w: RW, y: W.groundAt(lx, lz) });
          }
    }
    // the ramps are part of the ground (W.groundAt is called very often): a grid of 64 m cells over the map holds the ramp of each
    // cell (they stand 700 m apart: one at most), so most points cost one array read
    const N = 160, cellOf = (x, z) => {
      const i = Math.floor(x / 64) + N / 2, j = Math.floor(z / 64) + N / 2;
      return i >= 0 && i < N && j >= 0 && j < N ? i * N + j : -1;
    };
    const grid = new Int16Array(N * N).fill(-1);
    for (const r of D.ramps)
      for (let a = -r.len - 2; a <= 2; a += 2)
        for (let o = -r.w; o <= r.w; o += r.w / 2) {
          const k = cellOf(r.x + r.ux * a + r.uz * o, r.z + r.uz * a - r.ux * o);
          if (k >= 0) grid[k] = r.id;
        }
    // how high a ramp lifts the ground at (x,z): 0 off the ramps, rising from its foot to RAMP.h at its lip
    W.rampAt = (x, z) => {
      const k = cellOf(x, z), id = k < 0 ? -1 : grid[k];
      if (id < 0) return 0;
      const r = D.ramps[id], dx = x - r.x, dz = z - r.z, a = dx * r.ux + dz * r.uz;
      if (a > 0 || a < -r.len || Math.abs(dx * r.uz - dz * r.ux) > r.w / 2) return 0;
      return (r.h * (a + r.len)) / r.len;
    };
    W.rampOf = (x, z) => {
      for (const r of D.ramps) if (hyp(r.x - x, r.z - z) < r.len + 4) return r;
      return null;
    };
    if (D.ramps.length) {
      const base = W.groundAt;
      W.groundAt = (x, z) => base(x, z) + W.rampAt(x, z);
    }
  }

  // ---------- hidden packages (тайники, as GTA's hidden packages): on the mesas, at the summit, under the pier, out in the wilds ----------
  D.packages = [];
  {
    const R = rng(90210), ok = (x, z) => !W.col.blocked(x, z) && !W.ponds.some(p => hyp(p.x - x, p.z - z) < p.wr + 2) && W.slopeAt(x, z).s < 0.9;
    const put = (x, z, where) => {
      if (D.packages.some(p => hyp(p.x - x, p.z - z) < 150)) return false;
      D.packages.push({ id: D.packages.length, x, z, y: W.surfaceAt(x, z), where });
      return true;
    };
    for (const m of W.mesas || []) {
      // at the far edge of the top, away from the path up
      const a = m.ra + Math.PI, x = m.x + Math.cos(a) * m.r * 0.55, z = m.z + Math.sin(a) * m.r * 0.55;
      if (ok(x, z)) put(x, z, 'на вершине скалы');
    }
    if (W.mountain) {
      const M = W.mountain;
      put(M.x + 14, M.z - 10, 'на вершине Лысой горы');
    }
    if (D.pier) put(D.pier.x1 + 3, D.pier.z + D.pier.w / 2 - 1, 'на краю пирса');
    if (D.airfield) put(D.airfield.hangar.x + D.airfield.hangar.w / 2 + 3, D.airfield.hangar.z - D.airfield.hangar.d / 2 + 3, 'за ангаром');
    if (D.tower) put(D.tower.x + 6, D.tower.z + 6, 'у телевышки');
    // the city: the back corners of a few blocks (between the buildings and the street)
    for (const [i, j] of [[0, 0], [5, 2], [3, 5], [1, 4]]) {
      const B = W.blocks.find(b => Math.abs(b.cx - (-W.HALF + W.ROAD / 2 + i * W.CELL + W.BLOCK / 2)) < 1 && Math.abs(b.cz - (-W.HALF + W.ROAD / 2 + j * W.CELL + W.BLOCK / 2)) < 1);
      if (!B) continue;
      for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
        const x = B.cx + sx * (W.BLOCK / 2 - 1.2), z = B.cz + sz * (W.BLOCK / 2 - 1.2);
        if (ok(x, z) && put(x, z, 'в закоулке Мид-Сити')) break;
      }
    }
    // the wilds: a few in every land, off the roads
    const lands = [['fields', 4], ['hills', 4], ['swamp', 4], ['forest', 4], ['steppe', 4], ['mountains', 3]];
    for (const [land, n] of lands)
      for (let k = 0, got = 0; k < 3000 && got < n; k++) {
        const x = (R() - 0.5) * 7400, z = (R() - 0.5) * 7400;
        if (W.biomeAt(x, z) !== land || !ok(x, z) || !W.roadClear(x, z, 30)) continue;
        if (W.villages.some(v => hyp(v.x - x, v.z - z) < 200) || W.camps.some(c => hyp(c.x - x, c.z - z) < 50)) continue;
        if (put(x, z, { fields: 'в полях', hills: 'в холмах', swamp: 'в болотах', forest: 'в лесу', steppe: 'в степи', mountains: 'в горах' }[land])) got++;
      }
  }

  // ---------- the gangs' turf (shared/gta/gangs.js): a block of Mid-City (the Шишки, green), a trailer park by Сухой Лог (the
  // Степные, yellow); their spots: where the members hang about ----------
  D.turf = [];
  {
    const B = blk(0, 5), o = W.BLOCK / 2 - 1.6, spots = [];
    for (const [a, b] of [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]]) {
      const x = B.cx + a * o, z = B.cz + b * o;
      if (!W.col.blocked(x, z)) spots.push([x, z]);
    }
    D.turf.push({ id: 'shishki', name: 'Шишкин квартал', gang: 'Шишки', col: '#43a047', x: B.cx, z: B.cz, r: W.BLOCK / 2 + 14, spots });
  }
  {
    const v = W.villages.find(q => q.id === 'v_e');
    let best = null;
    for (let k = 0; k < 24 && v; k++) {
      const a = (k / 24) * Math.PI * 2, x = v.x + Math.cos(a) * 250, z = v.z + Math.sin(a) * 250;
      if (!W.roadClear(x, z, 26) || W.camps.some(c => hyp(c.x - x, c.z - z) < 90) || W.ponds.some(p => hyp(p.x - x, p.z - z) < p.wr + 30)) continue;
      if (D.ramps.some(r => hyp(r.x - x, r.z - z) < 160) || D.packages.some(p => hyp(p.x - x, p.z - z) < 40) || (D.fort && hyp(D.fort.x - x, D.fort.z - z) < 300)) continue;
      if (W.solids.near(x - 40, z - 40, x + 40, z + 40, () => true)) continue;
      let lo = 1e9, hi = -1e9;
      for (let dx = -24; dx <= 24; dx += 8)
        for (let dz = -24; dz <= 24; dz += 8) {
          const h = W.groundAt(x + dx, z + dz);
          lo = Math.min(lo, h);
          hi = Math.max(hi, h);
        }
      if (!best || hi - lo < best.s) best = { x, z, s: hi - lo };
    }
    if (best) {
      const { x, z } = best;
      W.clearVeg({ minX: x - 34, maxX: x + 34, minZ: z - 34, maxZ: z + 34 });
      const trailers = [[-14, -10, 8, 3], [12, -12, 3, 8], [-12, 13, 3, 8], [14, 11, 8, 3]].map(([dx, dz, w, d], i) => {
        solid(x + dx, z + dz, w, d, false, W.groundAt(x + dx, z + dz) + 3.6);
        return { x: x + dx, z: z + dz, w, d, y: W.groundAt(x + dx, z + dz), c: i };
      });
      const spots = [[-4, -4], [5, -3], [0, 6], [-8, 2], [8, 4], [3, -9]].map(([dx, dz]) => [x + dx, z + dz]);
      D.turf.push({ id: 'stepnye', name: 'Трейлерный парк', gang: 'Степные', col: '#f9a825', x, z, r: 40, spots, trailers, fire: { x, z, y: W.groundAt(x, z) } });
    }
  }
  for (const T of D.turf) D.blips.push({ x: T.x, z: T.z, ico: '🏴', n: `${T.name} — банда «${T.gang}»` });

  // ---------- «Форт Змеиный», the military base (as Fort Zancudo): a fenced flat with hangars, a jet, tanks, a helicopter ----------
  // Whoever gets inside the fence has 4 stars at once and soldiers on her (shared/gta/fort.js). The flattest site of the open lands
  // off the roads, with a road near one side: the gate is there. Laid out in the gate's frame: a along the gate side, b inwards.
  {
    const HA = 120, HB = 85;
    let best = null;
    for (let gx = -3300; gx <= 3300; gx += 100)
      for (let gz = -3300; gz <= 3300; gz += 100) {
        const land = W.biomeAt(gx, gz);
        if (land !== 'steppe' && land !== 'hills' && land !== 'fields') continue;
        if (W.inCity(gx, gz, 600) || W.villages.some(v => hyp(v.x - gx, v.z - gz) < 520)) continue;
        if (D.airfield && hyp(D.airfield.x - gx, D.airfield.z - gz) < 450) continue;
        if (W.camps.some(c => Math.abs(c.x - gx) < HA + 120 && Math.abs(c.z - gz) < HA + 120)) continue;
        if ((W.mesas || []).some(m => hyp(m.x - gx, m.z - gz) < m.reach + HA + 60)) continue;
        if (W.mountain && hyp(W.mountain.x - gx, W.mountain.z - gz) < W.mountain.R * 1.15 + HA) continue;
        if (D.ramps.some(r => Math.abs(r.x + r.ux * 70 - gx) < HA + 90 && Math.abs(r.z + r.uz * 70 - gz) < HA + 90)) continue;
        if (D.packages.some(p => Math.abs(p.x - gx) < HA + 10 && Math.abs(p.z - gz) < HA + 10)) continue;
        if (W.solids.near(gx - HA - 10, gz - HA - 10, gx + HA + 10, gz + HA + 10, b => !b.small)) continue; // (not over a farm)
        // five heights first (most sites are not flat), then the whole square
        const h5 = [[0, 0], [-HA, -HA], [HA, -HA], [-HA, HA], [HA, HA]].map(([a, b]) => W.groundAt(gx + a, gz + b));
        if (Math.max(...h5) - Math.min(...h5) > 6 || (best && Math.max(...h5) - Math.min(...h5) > best.score)) continue;
        let lo = 1e9, hi = -1e9, ok = true;
        for (let x = gx - HA; x <= gx + HA && ok; x += 20)
          for (let z = gz - HA; z <= gz + HA && ok; z += 20) {
            if (!W.roadClear(x, z, 10) || W.ponds.some(p => hyp(p.x - x, p.z - z) < p.wr + 30)) ok = false;
            const h = W.groundAt(x, z);
            lo = Math.min(lo, h);
            hi = Math.max(hi, h);
          }
        if (!ok) continue;
        // the side nearest a road: the gate
        let side = null, sd = 1e9;
        for (const [k, sx, sz, w] of [['n', 0, -1, HA], ['s', 0, 1, HA], ['w', -1, 0, HA], ['e', 1, 0, HA]]) {
          const mx = gx + sx * w, mz = gz + sz * w, r = W.roadNear(mx, mz, 400);
          if (r && r.edge < sd) {
            sd = r.edge;
            side = k;
          }
        }
        if (!side) continue;
        const score = hi - lo + sd / 60;
        if (!best || score < best.score) best = { x: gx, z: gz, score, side, sd, lo, hi };
      }
    if (best) {
      const { x: cx, z: cz, side } = best;
      // u: along the gate side, v: inwards from the gate; both along the axes, so the boxes stay square to them
      const [vx, vz] = { n: [0, 1], s: [0, -1], w: [1, 0], e: [-1, 0] }[side], ux = -vz, uz = vx;
      const gate = { x: cx - vx * HB, z: cz - vz * HB };
      const W2 = side === 'n' || side === 's'; // the gate side runs along x
      const at = (a, b) => ({ x: gate.x + ux * a + vx * b, z: gate.z + uz * a + vz * b });
      const box = (a, b, wa, wb, h, kind, small = false) => {
        const p = at(a, b), wx = W2 ? wa : wb, wz = W2 ? wb : wa;
        solid(p.x, p.z, wx, wz, small, W.groundAt(p.x, p.z) + h);
        return { ...p, wx, wz, h, kind, y: W.groundAt(p.x, p.z) };
      };
      const F = (D.fort = { name: 'Форт Змеиный', x: cx, z: cz, hx: W2 ? HA : HB, hz: W2 ? HB : HA, side, gate: { ...gate, ux, uz, vx, vz, w: 14 }, yaw: Math.atan2(vx, vz) });
      F.minX = cx - F.hx;
      F.maxX = cx + F.hx;
      F.minZ = cz - F.hz;
      F.maxZ = cz + F.hz;
      W.clearVeg({ minX: F.minX - 6, maxX: F.maxX + 6, minZ: F.minZ - 6, maxZ: F.maxZ + 6 });
      // the fence: segments along the four sides, a gap for the gate
      F.fence = [];
      const seg = (x0, z0, x1, z1) => {
        const l = hyp(x1 - x0, z1 - z0);
        if (l < 0.5) return;
        F.fence.push({ x0, z0, x1, z1 });
        solid((x0 + x1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0) + 0.4, Math.abs(z1 - z0) + 0.4, true, Math.max(W.groundAt(x0, z0), W.groundAt(x1, z1)) + 3.2);
      };
      const c = [[F.minX, F.minZ], [F.maxX, F.minZ], [F.maxX, F.maxZ], [F.minX, F.maxZ]];
      for (let i = 0; i < 4; i++) {
        const [x0, z0] = c[i], [x1, z1] = c[(i + 1) % 4];
        // the gate's side: two pieces, the gap in the middle
        const mid = { x: (x0 + x1) / 2, z: (z0 + z1) / 2 };
        if (hyp(mid.x - gate.x, mid.z - gate.z) < 1) {
          const l = hyp(x1 - x0, z1 - z0), dx = (x1 - x0) / l, dz = (z1 - z0) / l, g = F.gate.w / 2;
          seg(x0, z0, mid.x - dx * g, mid.z - dz * g);
          seg(mid.x + dx * g, mid.z + dz * g, x1, z1);
        } else seg(x0, z0, x1, z1);
      }
      F.hangars = [box(-60, 2 * HB - 25, 44, 34, 14, 'hangar'), box(0, 2 * HB - 25, 44, 34, 14, 'hangar')];
      F.tower = box(62, 2 * HB - 20, 7, 7, 22, 'tower');
      F.radar = box(92, 2 * HB - 20, 2, 2, 12, 'radar');
      F.barracks = [box(-88, 62, 12, 34, 5, 'barracks'), box(-66, 62, 12, 34, 5, 'barracks')];
      F.watch = [at(-HA + 6, 6), at(HA - 6, 6), at(-HA + 6, 2 * HB - 6), at(HA - 6, 2 * HB - 6)].map(p => {
        solid(p.x, p.z, 2.6, 2.6, false, W.groundAt(p.x, p.z) + 10);
        return { ...p, y: W.groundAt(p.x, p.z) };
      });
      F.booth = box(12, 5, 3, 3, 3, 'booth');
      // the helicopter on its pad and the jet at the start of the runway (along the gate side, behind the trucks, in front of the
      // hangars): both flyable (shared/gta/air.js) — not boxes
      const spot = (a, b) => {
        const p = at(a, b);
        return { ...p, y: W.groundAt(p.x, p.z) };
      };
      F.heli = { ...spot(72, 58), r: 9, yaw: Math.atan2(-vx, -vz) + 0.7 };
      F.runway = { a0: spot(-HA + 8, 2 * HB - 56), a1: spot(HA - 8, 2 * HB - 56), w: 16 };
      F.jet = { ...spot(-HA + 16, 2 * HB - 56), yaw: Math.atan2(ux, uz) };
      F.tanks = [box(18, 84, 4, 7, 2.6, 'tank'), box(34, 84, 4, 7, 2.6, 'tank')];
      F.trucks = [box(56, 100, 3, 7, 3, 'truck'), box(66, 100, 3, 7, 3, 'truck')];
      F.crate = { ...at(-22, 58) };
      F.crate.y = W.groundAt(F.crate.x, F.crate.z);
      // the armoured car to steal, facing the gate
      F.car = { ...at(8, 36), yaw: Math.atan2(-vx, -vz) };
      // a service road from the gate to the highway (drawn; trees cleared along it)
      const rn = W.roadNear(gate.x - vx * 3, gate.z - vz * 3, 400);
      if (rn) {
        F.access = { x0: gate.x + vx * 4, z0: gate.z + vz * 4, x1: rn.x, z1: rn.z, w: 7 };
        const l = hyp(rn.x - gate.x, rn.z - gate.z);
        for (let t = 0; t <= l; t += 8) {
          const x = gate.x + ((rn.x - gate.x) * t) / l, z = gate.z + ((rn.z - gate.z) * t) / l;
          W.clearVeg({ minX: x - 9, maxX: x + 9, minZ: z - 9, maxZ: z + 9 });
        }
      }
      F.spawns = [at(-HA + 10, 14), at(HA - 10, 14), at(-77, 40), at(-40, 30), at(40, 2 * HB - 50), at(-HA + 10, 2 * HB - 14)];
      D.blips.push({ x: cx, z: cz, ico: '⚠', n: 'Форт Змеиный — закрытая зона' });
    }
  }

  // ---------- the blips of the maps ----------
  if (D.signAt) D.blips.push({ x: D.signAt.x, z: D.signAt.z, ico: '🎬', n: 'Надпись «МИД-СИТИ»' });
  if (D.pier) D.blips.push({ x: D.pier.wheel.x, z: D.pier.wheel.z, ico: '🎡', n: 'Пирс' });
  if (D.airfield) D.blips.push({ x: D.airfield.x, z: D.airfield.z, ico: '✈', n: 'Аэродром' });
  if (D.hospital) D.blips.push({ x: D.hospital.x, z: D.hospital.z, ico: '✚', n: 'Больница' });
  if (D.police) D.blips.push({ x: D.police.x, z: D.police.z, ico: '🚓', n: 'Полиция' });
  if (D.spray) D.blips.push({ x: D.spray.car.x, z: D.spray.car.z, ico: '🎨', n: 'Покраска' });
  if (D.tower) D.blips.push({ x: D.tower.x, z: D.tower.z, ico: '📡', n: 'Телевышка' });
  W.decor = D;
  void P;
  return D;
}
