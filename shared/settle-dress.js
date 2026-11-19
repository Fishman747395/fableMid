// A settlement's own face (config/settlements.js SETTLEMENTS; its lot and its houses: island-places.js, its common
// dress: island-kit-places.js dressPlace, which calls dressFace last): what tells an inn from a woodcutters' village
// at a glance and gives a quest its places.
//   inn        the inn (its hall), stables (its barns), a trough, wagons and hay by them, tables and benches before its
//              door, barrels, lamps by the road, a paddock of horses
//   woodcut    log piles, a saw-pit, sawhorses, stumps (one with an axe in it), woodpiles, a felled trunk
//   abbey      a chapel and a bell on the lot's far side, a low wall round it all (open to the road), a garden of
//              rows and flowers, beehives, a bench
//   mine       a timbered mouth in the nearest rock face, rails from it to the lot, ore carts, spoil heaps, a lamp
//   outpost    a palisade round the lot (its gate to the road), a watchtower (its hall), weapons, dummies, banners,
//              a fire, tents
//   herb       a pond with reeds, beds of herbs and flowers, beehives, herbs drying, a cauldron
//   ferry      boats on the sand, nets, fish drying (its pier: island-kit-plans.js lays one by every place by the sea)
//   shepherds  sheep in two pens, hay, a haystack
//   smithy     anvils, a workbench, a rack of weapons, a forge's fire, wood for it, barrels
// The lot's frame here: u m along its road (its t), v m from the road into the lot (its n); a thing is tried at a few
// places and stands at the first with room (the kit's own walls, the map's, the roads, the square's middle, the way
// from the square to the road, the doors' fronts kept clear).
// Plain functions of the map: no DOM, no three.js, no Math.random, no clock; only + - * / and square roots (and the
// generator's own sin, cos) go into a place.
import { KITS } from './config/kits.js';
import { hypot, sin, cos, atan2, TAU } from './worldgen/det.js';
import { quarterTo } from './island-places.js';
import { pen } from './island-fences.js';

const C = KITS.clear, BEDS = new Set(['crop', 'tilled', 'wheat', 'rape', 'flax', 'hay', 'bloom']);

/** Dresses a settlement's lot `s` (a site with a face) with the kit `k` of its place: its face's things. */
export function dressFace(env, k, s) {
  const F = FACE[s.face];
  if (!F) return;
  // (what a face puts may stand out past its lot, up to OUT m: a paddock, a mine's mouth, a wall round it all)
  const own = k.place;
  k.place = { ...own, r: own.r + OUT };
  F(env, k, s, tools(env, k, s));
  k.place = own;
}
const OUT = 45;

// what a face's dress is laid with: the lot's frame and the tries
function tools(env, k, s) {
  const hall = s.houses.find(b => b.hall) || s.houses[0];
  const map = (u, v) => [s.x + s.tx * u + s.nx * v, s.z + s.tz * u + s.nz * v];
  const onWay = (x, z, pad) => {
    const dx = s.qx - s.x, dz = s.qz - s.z, l = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - s.x) * dx + (z - s.z) * dz) / l));
    return hypot(x - s.x - dx * t, z - s.z - dz * t) <= 2.6 + pad;
  };
  const before = (x, z) => s.houses.some(b => hypot(b.door.x + b.door.nx * 2.5 - x, b.door.z + b.door.nz * 2.5 - z) < 3);
  /** A thing at the map's (x, z): null if there is no room, or it would stand on the way, before a door, on the middle. */
  // (a walled thing stands on no bed or field the place has laid: a crop does not grow under a wagon)
  const onBed = (x, z, pad) => k.patches.some(p => p.t === 'rect' && BEDS.has(p.kind) && x > p.x0 - pad && x < p.x1 + pad && z > p.z0 - pad && z < p.z1 + pad);
  const at = (kind, x, z, o = {}) => {
    const K = KITS.things[kind], pad = K.w ? hypot(K.w[0], K.w[1]) : 0.4;
    if (onWay(x, z, pad) || before(x, z) || hypot(x - s.x, z - s.z) < C.mid + 1 + pad || (K.w && onBed(x, z, pad))) return null;
    return k.put(kind, ...k.own(x, z), { room: 0.4, ...o });
  };
  /** A thing at the first of the lot's places (u, v) with room for it. */
  const first = (kind, places, o = {}) => {
    for (const [u, v] of places) {
      const [x, z] = map(u, v), p = at(kind, x, z, typeof o === 'function' ? o(x, z) : o);
      if (p) return p;
    }
    return null;
  };
  /** `n` things of a kind on a ring of r m round (cx, cz), from the angle a0 on, each the first that has room. */
  const ring = (kind, n, cx, cz, r, a0 = 0, o = {}) => {
    const out = [];
    for (let i = 0; i < 16 && out.length < n; i++) {
      const a = a0 + (i * TAU) / 16, x = cx + sin(a) * r, z = cz + cos(a) * r, p = at(kind, x, z, typeof o === 'function' ? o(x, z, a) : o);
      if (p) out.push(p);
    }
    return out;
  };
  /** Places (u, v) about the lot's far side and its two ends, from near its edge inwards. */
  const rim = (from, to, n = 9) => {
    const out = [];
    for (let r = from; r >= to; r -= 3) for (let i = 0; i < n; i++) out.push([sin(((i - (n - 1) / 2) / n) * 3.6) * r, cos(((i - (n - 1) / 2) / n) * 3.6) * r]);
    return out;
  };
  /** A rectangle of ground (a field, a bed) round the map's (x, z), hx by hz m: false if the land is not fit. */
  const bed = (kind, x, z, hx, hz) => {
    const [a0, b0] = k.own(x - hx, z - hz), [a1, b1] = k.own(x + hx, z + hz);
    return k.rect(kind, Math.min(a0, a1), Math.min(b0, b1), Math.max(a0, a1), Math.max(b0, b1), { slope: 0.25 });
  };
  /** A fence of the map's points (x0, z0)–(x1, z1) along an axis. */
  const fence = (x0, z0, x1, z1) => {
    const [a0, b0] = k.own(x0, z0), [a1, b1] = k.own(x1, z1);
    k.fence(a0, b0, a1, b1);
  };
  // the way a door looks, its side
  const door = b => ({ x: b.door.x, z: b.door.z, nx: b.door.nx, nz: b.door.nz, tx: -b.door.nz, tz: b.door.nx });
  return { hall, map, at, first, ring, rim, bed, fence, door, face: (x, z) => ({ face: k.own(x, z) }) };
}

// ---------------------------------------------------------------- the faces
const FACE = {
  inn(env, k, s, T) {
    const d = T.door(T.hall);
    // tables and benches before the inn's door, barrels along its wall
    let tables = 0;
    for (const [a, o] of [[-4.2, 3.6], [4.2, 3.6], [-5.5, 5.5], [5.5, 5.5], [-3.6, 7], [3.6, 7], [0, 9]]) {
      const x = d.x + d.tx * a + d.nx * o, z = d.z + d.tz * a + d.nz * o;
      if (tables < 2 && T.at('table', x, z, { q: quarterTo(d.tx, d.tz) })) {
        tables++;
        T.at('bench', x + d.nx * 1.15, z + d.nz * 1.15, { q: quarterTo(d.tx, d.tz), room: 0.1 });
        T.at('bench', x - d.nx * 1.15, z - d.nz * 1.15, { q: quarterTo(d.tx, d.tz), room: 0.1 });
      }
    }
    if (!tables) T.first('table', T.rim(s.r - 6, 9), { q: quarterTo(s.tx, s.tz) });
    for (const e of [-6.2, 6.2]) T.at('barrel', d.x + d.tx * e + d.nx * 0.6, d.z + d.tz * e + d.nz * 0.6, { room: 0.1 });
    // by the stables: a trough, a wagon, hay
    let troughs = 0;
    for (const b of s.houses.filter(q => q.kind === 'barn')) {
      const e = T.door(b);
      for (const [a, o] of [[3.6, 1.4], [-3.6, 1.4], [4.4, 2.6], [-4.4, 2.6]]) if (T.at('trough', e.x + e.tx * a + e.nx * o, e.z + e.tz * a + e.nz * o, { q: quarterTo(e.tx, e.tz), room: 0.1 }) && ++troughs) break;
      T.at('hay-bale', e.x - e.tx * 3.2 + e.nx * 1.2, e.z - e.tz * 3.2 + e.nz * 1.2, { room: 0.1 });
    }
    if (!troughs) T.first('trough', T.rim(s.r - 4, 10), { q: quarterTo(s.tx, s.tz) });
    T.first('wagon', [[-14, 8], [14, 8], [-17, 2], [17, 2], [-12, 22], [12, 22]], { q: quarterTo(s.nx, s.nz) });
    T.first('wagon', [[17, 14], [-17, 14], [8, 26], [-8, 26]], { q: quarterTo(s.tx, s.tz) });
    T.first('haystack', T.rim(s.r - 3, s.r - 12), { out: 6 });
    for (const e of [-1, 1]) {
      const x = s.qx + s.nx * (s.half + 3.4) + s.tx * e * 9, z = s.qz + s.nz * (s.half + 3.4) + s.tz * e * 9;
      T.at('lamp-post', x, z, { road: 2, face: k.own(s.x, s.z) });
    }
    // a paddock of horses beside the lot, away from the road
    paddock(env, k, s, T, 'horse');
  },
  woodcut(env, k, s, T) {
    T.first('sawpit', T.rim(s.r - 6, 12), { q: quarterTo(s.tx, s.tz) });
    for (let i = 0; i < 3; i++) T.first('log-pile', T.rim(s.r - 3, 12, 11), { q: quarterTo(s.tx, s.tz), out: 4 });
    for (let i = 0; i < 2; i++) T.first('sawhorse', T.rim(s.r - 5, 10), { q: quarterTo(s.nx, s.nz) });
    for (let i = 0; i < 2; i++) T.first('woodpile', T.rim(s.r - 2, 11), { q: quarterTo(s.tx, s.tz), out: 3 });
    T.first('stump-axe', T.rim(s.r - 8, 9));
    T.ring('stump', 5, s.x, s.z, s.r + 4, 0.3, { out: 9 });
    T.first('trunk', T.rim(s.r + 6, s.r - 3, 7), { q: quarterTo(s.tx, s.tz), out: 12 });
    T.first('workbench', T.rim(s.r - 7, 10), { q: quarterTo(-s.nx, -s.nz) });
  },
  abbey(env, k, s, T) {
    // the chapel on the far side (out of the lot if it must), its door towards the square; its bell beside it
    const chapel = T.first('chapel', [[0, s.r - 2], [7, s.r - 2], [-7, s.r - 2], [0, s.r + 3], [10, s.r + 2], [-10, s.r + 2], [14, s.r - 6], [-14, s.r - 6]], (x, z) => ({ q: quarterTo(s.x - x, s.z - z), out: 10 }));
    if (chapel) {
      const [fx, fz] = [s.x - chapel.x, s.z - chapel.z], l = hypot(fx, fz) || 1, ax = -fz / l, az = fx / l;
      T.at('bell', chapel.x + ax * 5.2 + (fx / l) * 2, chapel.z + az * 5.2 + (fz / l) * 2, { q: quarterTo(fx, fz), out: 10 }) ||
        T.at('bell', chapel.x - ax * 5.2 + (fx / l) * 2, chapel.z - az * 5.2 + (fz / l) * 2, { q: quarterTo(fx, fz), out: 10 });
    }
    // the garden: rows and herbs, beehives by them
    let beds = 0;
    for (const [u, v] of [[-16, 10], [16, 10], [-18, 20], [18, 20], [-12, 26], [12, 26]]) {
      const [x, z] = T.map(u, v);
      if (beds < 3 && T.bed(beds % 2 ? 'bloom' : 'crop', x, z, 3.2, 2.4)) beds++;
    }
    for (let i = 0; i < 4; i++) T.first('beehive', T.rim(s.r - 4, 14, 13), { out: 3 });
    T.first('bench', T.rim(s.r - 10, 9), { q: quarterTo(-s.nx, -s.nz) });
    // the low wall round it all, open to the road: pieces along the map's axes on a square round the lot
    walls(T, s, 'low-wall', s.r + 4, 4);
  },
  mine(env, k, s, T) {
    // the mouth: in the steepest rise round the lot, 22..70 m from its middle, looking back at the lot
    const W = env.W;
    let best = null;
    for (let i = 0; i < 24; i++)
      for (let r = s.r - 6; r <= s.r + 36; r += 6) {
        const a = (i * TAU) / 24, x = s.x + sin(a) * r, z = s.z + cos(a) * r, h = W.heightAt(x, z), up = W.heightAt(x + sin(a) * 6, z + cos(a) * 6) - h;
        if (up > 1.2 && (!best || up > best.up)) best = { x, z, up, a };
      }
    let mouth = null;
    if (best) mouth = T.at('mine-mouth', best.x, best.z, { q: quarterTo(-sin(best.a), -cos(best.a)), out: 40, slope: 0.9, room: 0.2 });
    if (!mouth) mouth = T.first('mine-mouth', T.rim(s.r + 4, s.r - 4, 7), (x, z) => ({ q: quarterTo(s.x - x, s.z - z), out: 10, slope: 0.9 }));
    if (mouth) {
      // the rails from its mouth towards the lot; a cart on them, another by the mouth; spoil heaps beside it
      const ux = [0, 1, 0, -1][mouth.q], uz = [1, 0, -1, 0][mouth.q], tx = uz, tz = -ux;
      for (let i = 0; i < 5; i++) {
        const x = mouth.x + ux * (2.6 + i * 4), z = mouth.z + uz * (2.6 + i * 4);
        if (!T.at('rails', x, z, { yaw: atan2(ux, uz) - k.yaw, out: 40, room: 0 })) break;
        if (i === 1) T.at('ore-cart', x, z, { q: quarterTo(ux, uz), out: 40, room: 0 });
      }
      for (const e of [-1, 1]) T.at('spoil', mouth.x + tx * e * 6.5 + ux * 4, mouth.z + tz * e * 6.5 + uz * 4, { out: 40, slope: 0.6 });
      T.at('lamp-post', mouth.x + tx * 3.2 + ux * 1.6, mouth.z + tz * 3.2 + uz * 1.6, { out: 40 });
      T.at('crate', mouth.x - tx * 3.4 + ux * 2.2, mouth.z - tz * 3.4 + uz * 2.2, { out: 40 });
      k.path('earth', [k.own(mouth.x + ux * 2, mouth.z + uz * 2), k.own(s.x, s.z)], 3.2);
    }
    T.first('spoil', T.rim(s.r + 2, s.r - 6), { out: 8 });
    T.first('ore-cart', T.rim(s.r - 6, 10), { q: quarterTo(s.tx, s.tz) });
    T.first('anvil', T.rim(s.r - 8, 10));
  },
  outpost(env, k, s, T) {
    walls(T, s, 'palisade', s.r + 2, 4);
    for (let i = 0; i < 2; i++) T.first('tent-a', T.rim(s.r - 4, 10), (x, z) => ({ face: k.own(s.x, s.z) }));
    for (let i = 0; i < 2; i++) T.first('weapons', T.rim(s.r - 8, 9));
    for (let i = 0; i < 2; i++) T.first('dummy', T.rim(s.r - 6, 9, 13), { face: k.own(s.x, s.z) });
    T.first('campfire', T.rim(s.r - 10, 8), { lit: 1 });
    for (const e of [-1, 1]) T.at('banner', ...T.map(e * 6, -s.r + 4), { yaw: 0, out: 4 });
  },
  herb(env, k, s, T) {
    const pond = T.first('pond', [[0, s.r - 4], [8, s.r - 2], [-8, s.r - 2], [0, s.r + 4], [14, s.r - 6], [-14, s.r - 6], [18, 6], [-18, 6]], { q: quarterTo(s.tx, s.tz), out: 10 });
    if (pond) T.ring('reeds', 5, pond.x, pond.z, 4.6, 0.4, { out: 16 });
    let beds = 0;
    for (const [u, v] of [[-14, 6], [14, 6], [-12, 16], [12, 16], [-6, 22], [6, 22]]) {
      const [x, z] = T.map(u, v);
      if (beds < 4 && T.bed(beds % 3 ? 'bloom' : 'crop', x, z, 2.8, 2)) beds++;
    }
    for (let i = 0; i < 3; i++) T.first('beehive', T.rim(s.r - 3, 12, 13), { out: 4 });
    for (let i = 0; i < 2; i++) T.first('herb-rack', T.rim(s.r - 6, 9), { q: quarterTo(s.tx, s.tz) });
    T.first('cauldron', T.rim(s.r - 9, 9));
  },
  ferry(env, k, s, T) {
    for (let i = 0; i < 2; i++) T.first('rowboat', T.rim(s.r + 6, s.r - 6), { q: quarterTo(s.nx, s.nz), out: 14, low: 0.1 });
    for (let i = 0; i < 2; i++) T.first('net-rack', T.rim(s.r - 2, 10), { q: quarterTo(s.tx, s.tz), out: 4 });
    T.first('fish-rack', T.rim(s.r - 5, 10), { q: quarterTo(s.tx, s.tz) });
    T.first('crate', T.rim(s.r - 8, 9));
    T.first('barrel', T.rim(s.r - 8, 9));
  },
  shepherds(env, k, s, T) {
    paddock(env, k, s, T, 'sheep');
    paddock(env, k, s, T, 'sheep', true);
    T.first('haystack', T.rim(s.r - 3, 12), { out: 6 });
    for (let i = 0; i < 2; i++) T.first('hay-bale', T.rim(s.r - 6, 10));
  },
  smithy(env, k, s, T) {
    const d = T.door(T.hall);
    T.at('anvil', d.x + d.tx * 3.8 + d.nx * 3.2, d.z + d.tz * 3.8 + d.nz * 3.2) || T.first('anvil', T.rim(s.r - 8, 9));
    T.first('campfire', T.rim(s.r - 9, 9), { lit: 1 });
    T.first('anvil', T.rim(s.r - 7, 9));
    T.first('workbench', T.rim(s.r - 6, 9), { q: quarterTo(-s.nx, -s.nz) });
    T.first('weapons', T.rim(s.r - 6, 9));
    T.first('woodpile', T.rim(s.r - 3, 10), { q: quarterTo(s.tx, s.tz), out: 3 });
    for (let i = 0; i < 2; i++) T.first('barrel', T.rim(s.r - 5, 9));
  },
};

// A paddock of a kind of beasts beside the lot (round it, the far side first; a smaller one where a big one has no
// room), a pen of the farms' kind (island-fences.js pen): a fence round it, its gate towards the lot, a shelter, a
// trough, hay
function paddock(env, k, s, T, kind, second = false) {
  for (const [ha, hb] of [[9, 7], [7, 5]])
    for (const far of [s.r + 12, s.r + 22, s.r + 4])
      for (let i = 0; i < 12; i++) {
        const a = ((second ? i + 6 : i) % 12) * (TAU / 12) * (i % 2 ? -1 : 1) / 2 + (second ? Math.PI / 2 : 0), [x, z] = T.map(sin(a) * far, cos(a) * far);
        const [pa, pb] = k.own(x, z), [ga, gb] = k.own(s.x, s.z), gate = Math.abs(ga - pa) > Math.abs(gb - pb) ? (ga > pa ? 'r' : 'l') : gb > pb ? 'f' : 'k';
        const was = [k.parts.length, k.walls.length, k.patches.length, k.animals.length];
        if (pen(k, env, pa - ha, pb - hb, pa + ha, pb + hb, gate, kind)) return true;
        // (a pen with no room for its shelter: what it laid, its fence, is taken back)
        k.parts.splice(was[0]);
        k.walls.splice(was[1]);
        k.patches.splice(was[2]);
        k.animals.splice(was[3]);
      }
  return false;
}

// Pieces of a wall (a low stone one, a palisade) on a square of `half` m round the lot's middle, along the map's
// axes, `piece` m each, none across the road's side of it (the gate): from where the way leaves, past the lot's edge
function walls(T, s, kind, half, piece) {
  const gx = s.qx - s.x, gz = s.qz - s.z, gl = hypot(gx, gz) || 1;
  for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    // (a side along x at z = ±half, or along z at x = ±half)
    for (let t = -half + piece / 2; t <= half - piece / 2 + 0.01; t += piece) {
      const x = s.x + (az ? t : ax * half), z = s.z + (az ? az * half : t), dx = x - s.x, dz = z - s.z;
      if ((dx * gx + dz * gz) / (gl * (hypot(dx, dz) || 1)) > 0.82) continue; // (the gate: towards the road)
      T.at(kind, x, z, { q: az ? 0 : 1, out: half * 1.45 - s.r + 4, room: 0.05 });
    }
  }
}
