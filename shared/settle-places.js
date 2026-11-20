// The zone's quest places and its taken village (config/settlements.js QUEST_PLACES, TAKEN): where a side quest sends
// her, laid as kits of their own (island-kit-plans.js layKits calls layQuests once, before the second filling: the
// zone's small stories keep off these), and the data the quests name (settleData, once the kits are laid):
// W.settlements, W.questPlaces (their shape: the note at the top of config/settlements.js).
//   the taken village  the zone's hamlet the orcs hold: houses burnt to their walls round its square, ash, the orcs'
//                      tents, banners and fire among them, heads on stakes, a chest of what they took; a pack of orcs
//                      lives at its middle (W.packs, layer 'taken': a quest frees it)
//   a cave         a rock with a cave's mouth at the foot of a slope, bones before it, an old fire
//   a well         a ruined homestead: a well, broken walls, a rope and a bucket (something lies at its bottom)
//   a grave        a hero's tomb with his sword on it, standing stones round it, flowers
//   a lair         a bandit chief's camp in the forest: tents round a fire, his own tent, a palisade, a lookout, a chest
//   a tower        a mage's tower in a ring of standing stones, an arch before it
//   a convoy       a wrecked convoy by a road: a broken cart and a wagon, their load strewn, bones
//   a shrine       a stone idol in a ring of standing stones, flowers, cairns
//   an adit        an abandoned mine's mouth, rails, an overturned cart, spoil
//   a witch's hut  a hut in the forest, a cauldron on a fire, totems, toadstools, herbs drying
//   a cove         smugglers' boats on a beach, crates and barrels, a tent, a fire
//   a battlefield  bones, weapons, shields, banners, cairns over the dead, stakes
//   a barrow       a chieftain's mound with a stone door, standing stones round it
//   a chapel       a ruined chapel: broken walls, an arch, an altar, graves
//   a watch        a burnt watchtower's stump, a cold fire, crates
//   a hermit's cell  a hut by the forest's edge, a fire, beehives, a bench
// Each where its want finds its ground near its plan point (QUEST): at the foot of a slope, in the forest, on a rise,
// in the open, on a beach, by a road; apart from each other, off the places, off every other kit. Plain functions of
// the map: no DOM, no three.js, no Math.random, no clock; only + - * / and square roots (and the generator's own sin,
// cos, atan2) go into a place.
import { KITS } from './config/kits.js';
import { LAND, LANDS } from './config/worldgen.js';
import { SPECIES } from './config/bestiary.js';
import { QUEST_PLACES, QUEST, SETTLEMENTS, TAKEN } from './config/settlements.js';
import { hypot, sin, cos, atan2, TAU } from './worldgen/det.js';
import { quarterTo } from './island-places.js';
import { reachOf } from './island-kits.js';
import { freeSpot } from './map.js';

const N = { quest: 520000, taken: 540000 }; // the kits' own numbers (far above the others': a kit's luck is its number's)

/** Lays the taken village and the quest places (island-kit-plans.js layKits: `kit` makes a Kit). */
export function layQuests(env, kit) {
  const { W, G } = env;
  W.questKits = { taken: null, places: [] }; // (what was laid where, for settleData: the sets and their packs)
  // ---- the taken village, at the generator's hamlet, its pack at its middle
  const h = (G.hamlets || []).find(q => q.taken);
  if (h) {
    // (by the end of its road, not on it: round it, from the side away from the road's way in)
    const spots = [];
    for (const r of [TAKEN.road, TAKEN.road + 15, TAKEN.road + 30]) for (let a = 0; a < 12; a++) spots.push([sin((a * TAU) / 12) * r, cos((a * TAU) / 12) * r]);
    for (const [dx, dz] of spots) {
      const x = h.x + dx, z = h.z + dz;
      if (!env.dry(x, z) || !W.roadClear(x, z, TAKEN.road - 8) || W.placeBy(x, z) < TAKEN.r + 120 || env.taken(x, z, 40, TAKEN.r) || W.packs.some(p => hypot(p.x - x, p.z - z) < 110) || W.col.blocked(x, z, true)) continue;
      const k = kit('taken', x, z, quarterTo(...towardRoad(W, x, z)), N.taken);
      taken(k, env);
      const set = k.commit();
      if (!set) continue;
      W.questKits.taken = { set, key: h.key, x, z };
      takenPack(W, env);
      break;
    }
  }
  // ---- the quest places
  const laid = [];
  if (W.questKits.taken) laid.push(W.questKits.taken);
  QUEST_PLACES.forEach((Q, i) => {
    const land = LAND[Q.land], pts = candidates(env, Q, land, laid);
    for (let t = 0; t < Math.min(QUEST.tries, pts.length); t++) {
      const c = pts[t], k = kit('quest', c.x, c.z, c.q, N.quest + i * 64 + t, { at: 'quest:' + Q.key });
      PLAN[Q.kind](k, env);
      if (!k.failed && QUEST.lane && Q.want !== 'way' && Q.want !== 'beach') k.pathToRoad('trod', 0, 3, QUEST.lane, 2);
      const set = k.commit();
      if (!set) continue;
      laid.push({ set, key: Q.key, x: c.x, z: c.z });
      W.questKits.places.push({ set, key: Q.key, i });
      break;
    }
  });
}

// the way from a point to the nearest road (a kit there looks at it), or south
function towardRoad(W, x, z) {
  const by = W.roadNear(x, z, 900);
  return by ? [by.x - x, by.z - z] : [0, 1];
}

// The points a quest place is tried at, the best first: on its land, dry, out of the places, off the roads (or by one,
// a 'way'), no other kit near, apart from the quest places laid; its want's cost plus how far from its plan point
function candidates(env, Q, land, laid) {
  const { W } = env, out = [], step = QUEST.grid, R = QUEST.look, [ax, az] = Q.at;
  const landAt = (x, z) => env.landAt(x, z);
  for (let dz = -R; dz <= R; dz += step)
    for (let dx = -R; dx <= R; dx += step) {
      const far = hypot(dx, dz), x = ax + dx, z = az + dz;
      if (far > R || landAt(x, z) !== land || !env.dry(x, z) || W.placeBy(x, z) < QUEST.place) continue;
      if (laid.some(q => hypot(q.x - x, q.z - z) < QUEST.apart)) continue;
      const by = W.roadNear(x, z, QUEST.way[1] + 20), edge = by ? by.edge : Infinity;
      if (Q.want === 'way' ? edge < QUEST.way[0] || edge > QUEST.way[1] : edge < QUEST.road) continue;
      const want = WANT[Q.want](W, x, z, by);
      if (want === null) continue;
      out.push({ x, z, q: want.q, cost: want.cost + far / R });
    }
  out.sort((a, b) => a.cost - b.cost);
  // (kept apart from each other: two tries of one place are not three metres apart)
  const picked = [];
  for (const c of out) {
    if (picked.length >= QUEST.tries) break;
    if (picked.every(p => hypot(p.x - c.x, p.z - c.z) > 45) && !env.taken(c.x, c.z, 70, QUEST.place)) picked.push(c);
  }
  return picked;
}

// What a point costs for a want (0 best), and the quarter turn the kit looks along there; null: never there
const h0 = (W, x, z) => W.heightAt(x, z);
const forestNear = (W, x, z, r) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => W.forest.depth(x + a * r, z + b * r) > 0);
const WANT = {
  // at the foot of a slope: the ground rises steeply behind it within 10 m; the kit looks away from the rise
  steep(W, x, z) {
    if (W.forest.depth(x, z) > 0) return null;
    const h = h0(W, x, z);
    let up = 0, ux = 0, uz = 1;
    for (let k = 0; k < 8; k++) {
      const sx = sin((k * TAU) / 8), sz = cos((k * TAU) / 8), rise = (h0(W, x + sx * 9, z + sz * 9) - h) / 9;
      if (rise > up) (up = rise), (ux = sx), (uz = sz);
    }
    const flat = Math.abs(h0(W, x - ux * 5, z - uz * 5) - h) / 5; // (before it: level enough to stand at its mouth)
    if (up < QUEST.steep * 0.6 || flat > 0.3) return null;
    return { cost: Math.max(0, 0.9 - up) * 2 + flat * 2, q: quarterTo(-ux, -uz) };
  },
  // inside the forest
  wood(W, x, z) {
    const d = W.forest.depth(x, z);
    if (d < QUEST.wood) return null;
    return { cost: Math.abs(d - 0.5), q: 0 };
  },
  // on a rise: higher than the land round it
  hill(W, x, z) {
    if (forestNear(W, x, z, 20)) return null;
    const h = h0(W, x, z);
    let sum = 0;
    for (let k = 0; k < 8; k++) sum += h0(W, x + sin((k * TAU) / 8) * 120, z + cos((k * TAU) / 8) * 120);
    return { cost: Math.max(-3, -(h - sum / 8) / 6) + 3, q: 0 };
  },
  // in the open meadow
  open(W, x, z) {
    if (forestNear(W, x, z, 35)) return null;
    const h = h0(W, x, z), s = Math.max(Math.abs(h0(W, x + 8, z) - h), Math.abs(h0(W, x, z + 8) - h)) / 8;
    return s > 0.2 ? null : { cost: s * 4, q: 0 };
  },
  // by a road: the kit looks at it
  way(W, x, z, by) {
    if (!by || W.forest.depth(x, z) > 0.3) return null;
    return { cost: 0, q: quarterTo(by.x - x, by.z - z) };
  },
  // on the sand by the sea: the kit looks at the sea
  beach(W, x, z) {
    const over = h0(W, x, z) - W.sea;
    if (over < QUEST.beach[0] || over > QUEST.beach[1]) return null;
    for (let k = 0; k < 8; k++) {
      const sx = sin((k * TAU) / 8), sz = cos((k * TAU) / 8);
      if (W.seaAt(x + sx * 40, z + sz * 40)) return { cost: over / 2, q: quarterTo(sx, sz) };
    }
    return null;
  },
};

// ---------------------------------------------------------------- the plans (a kit's frame: a to its right, b to its front, m)
// a few of a kind about (a, b), each at the first of some tries round it with room
const strew = (k, kind, n, a, b, r, o = {}) => {
  let done = 0;
  for (let t = 0; t < n * 5 && done < n; t++) {
    const ang = k.luck(0, TAU), d = k.luck(r * 0.3, r);
    if (k.put(kind, a + sin(ang) * d, b + cos(ang) * d, { room: 0.3, ...o })) done++;
  }
  return done;
};
// on a ring of r round (a, b), n of them, from the angle a0 on
const circle = (k, kind, n, a, b, r, a0 = 0, o = {}) => {
  for (let i = 0; i < n; i++) {
    const ang = a0 + (i * TAU) / n;
    k.put(kind, a + sin(ang) * r, b + cos(ang) * r, { face: [a, b], room: 0.2, ...o });
  }
};
// the taken village: burnt houses round its square looking at its middle, the orcs' camp in it (its middle kept free:
// its pack's home)
function taken(k, env) {
  k.disc('ash', 0, 0, 9);
  const T = TAKEN;
  let houses = 0;
  for (let i = 0; i < 12 && houses < T.houses; i++) {
    const ang = (i * TAU) / 12 + 0.15, r = k.luck(T.ring[0], T.ring[1]), a = sin(ang) * r, b = cos(ang) * r;
    const [x, z] = k.at(a, b), [mx, mz] = k.at(0, 0);
    if (k.put('house-burnt', a, b, { q: quarterTo(mx - x, mz - z), room: 1.2 })) {
      houses++;
      k.disc('ash', a, b, 4.5);
    }
  }
  if (houses < 3) k.failed = true;
  circle(k, 'tent-a', T.tents, 0, 0, 11, 0.6);
  circle(k, 'totem', 3, 0, 0, 8.5, 0.25, { room: 0.1 });
  k.put('campfire', 0, -9.5, { lit: 1 });
  for (const ang of [0.6, 2.7, 4.8]) k.put('log', sin(ang) * 1.9, -9.5 + cos(ang) * 1.9, { face: [sin(ang + 1.6) * 4, -9.5 + cos(ang + 1.6) * 4], s: 0.85, room: 0.1 });
  strew(k, 'stakes', 3, 0, 0, 12, { near: true });
  strew(k, 'bones', 4, 0, 0, 14);
  k.put('chest', 3.5, -11.5, { room: 0.2 }) || k.put('chest', -3.5, -11.5, { room: 0.2 });
  k.put('weapons', -6.5, 6.5, { room: 0.2 });
  k.put('cart-broken', 10, 8, { turn: 1 });
  k.put('well', 0, 12, { s: 1 }) || k.put('well', -11, -2, { s: 1 }); // (no wall that stops a creature within a pack's room of its home)
  k.pathToRoad('earth', 0, 0, 700, 3);
}

/** The quest places' plans, by kind. */
const PLAN = {
  cave(k) {
    k.put('cave-mouth', 0, 0, { turn: 0, slope: 1.2, room: 0.4, s: 1.5 }) || k.put('cave-mouth', 0, 0, { turn: 0, must: true, slope: 1.2, room: 0.4, s: 1.1 }); // (a big rock, or a smaller one)
    k.disc('earth', 0, 5.5, 3.5);
    strew(k, 'boulder', 2, 0, -1, 9, { slope: 0.9 });
    k.put('bones', 1.2, 5);
    k.put('campfire', -2.4, 7.5);
    strew(k, 'rock', 2, 0, 2, 7, { slope: 0.9 });
    k.put('bones', -1.5, 6.2);
  },
  well(k) {
    k.disc('earth', 0, 0, 6);
    k.put('well', 0, 0, { s: 1, must: true });
    k.put('bucket', 1.6, 0.6);
    k.put('rope', -1.4, 0.8);
    k.put('wall-ruin', 7, -5, { turn: 1 });
    k.put('wall-ruin', -6, -7, { turn: 0 });
    k.put('wall-ruin', 2, -9, { turn: 0 });
    k.put('crate', -3.5, 3);
    strew(k, 'bush', 3, 0, 0, 10);
  },
  grave(k) {
    k.put('tomb', 0, 0, { turn: 0, must: true });
    circle(k, 'menhir', 5, 0, 0, 6.5, 0.3, { slope: 0.5 });
    k.put('bed-red', -1.4, 1.8);
    k.put('bed-gold', 1.4, 1.8);
    k.put('shield', 0.6, 2.4);
    k.disc('bloom', 0, 0, 3.4);
  },
  lair(k) {
    k.disc('trod', 0, 0, 7);
    k.put('tent-bell', 0, -7.5, { must: true, face: [0, 0] });
    circle(k, 'tent-a', 2, 0, 0, 7.5, 1.9);
    k.put('campfire', 0, 0, { lit: 1 });
    for (const ang of [0.6, 2.7, 4.8]) k.put('log', sin(ang) * 2, cos(ang) * 2, { face: [sin(ang + 1.6) * 4, cos(ang + 1.6) * 4], s: 0.85, room: 0.1 });
    k.put('chest', 2.6, -5, { room: 0.2 });
    k.put('weapons', -3, -4.4);
    k.put('lookout', 9, -2);
    for (const [a, b, q] of [[-10, -6, 1], [-10, -2, 1], [-8, -10, 0], [10, -9, 1], [6, -12, 0]]) k.put('palisade', a, b, { turn: q, room: 0.1 });
    strew(k, 'crate', 2, 0, 0, 7);
    k.put('barrel', 4.5, -3.2);
  },
  tower(k) {
    k.disc('trod', 0, 3, 6);
    k.put('tower', 0, 0, { turn: 0, must: true, s: 1.1 });
    circle(k, 'menhir', 6, 0, 0, 10, 0.26, { slope: 0.5 });
    k.put('arch', 0, 8.5, { turn: 0 });
    k.put('cauldron', 4, 4);
    k.put('bed-blue', -3.5, 4);
  },
  convoy(k) {
    k.disc('ash', 0, 0, 5);
    k.put('cart-broken', 0, 0, { turn: 1, must: true });
    k.put('wagon', 6, -2, { turn: 0 });
    strew(k, 'crate', 3, 2, 0, 7);
    strew(k, 'barrel', 2, 2, 0, 7);
    strew(k, 'bag', 3, 2, 0, 7);
    strew(k, 'bones', 2, 2, -1, 6);
    k.put('chest', -3, 2.5, { room: 0.2 });
  },
  shrine(k) {
    k.disc('bloom', 0, 0, 3);
    k.put('idol', 0, 0, { must: true, face: [0, 6] });
    circle(k, 'menhir', 6, 0, 0, 6.5, 0.25, { slope: 0.5 });
    k.put('cairn', -3, 4.5);
    k.put('cairn', 3, 4.5);
    k.put('bed-gold', 1.2, 1.6);
    k.put('bed-red', -1.2, 1.6);
  },
  adit(k) {
    k.put('mine-mouth', 0, 0, { turn: 0, must: true, slope: 1.2 });
    for (let i = 0; i < 3; i++) k.put('rails', 0, 2.6 + i * 4, { yaw: 0, room: 0 });
    k.put('ore-cart', 2.2, 6, { turn: 1 });
    k.put('spoil', -6.5, 4, { slope: 0.6 });
    k.put('spoil', 6.5, 5, { slope: 0.6 });
    k.put('crate', -3, 7);
    k.put('bones', 1, 3.2);
  },
  witch(k) {
    k.disc('trod', 0, 3, 5);
    k.put('hut', 0, 0, { turn: 0, must: true });
    k.put('campfire', 2.8, 5, { lit: 1 });
    k.put('cauldron', 2.8, 5, { room: 0 }); // (by the door, not before it: the way in is free)
    k.put('totem', -3.6, 3, { room: 0.1 });
    k.put('totem', 3.6, 3, { room: 0.1 });
    k.put('herb-rack', 3.6, -0.4, { turn: 1 });
    circle(k, 'toadstool', 6, 0, 2, 7.5, 0.3);
    k.put('bones', -2, 6.5);
  },
  cove(k) {
    k.put('rowboat', 0, 4, { turn: 0, low: 0.05, must: true });
    k.put('rowboat', 4, 3, { turn: 0, low: 0.05 });
    k.put('tent-a', -4, -5, { face: [0, 0], low: 0.1 });
    k.put('campfire', 0, -2, { lit: 1, low: 0.1 });
    strew(k, 'crate', 4, 0, -3, 6, { low: 0.1 });
    strew(k, 'barrel', 3, 0, -3, 6, { low: 0.1 });
    k.put('chest', 3, -4, { room: 0.2, low: 0.1 });
    k.put('net-rack', -5, 1, { turn: 1, low: 0.1 });
  },
  battle(k) {
    k.disc('trod', 0, 0, 9);
    strew(k, 'bones', 8, 0, 0, 14);
    strew(k, 'shield', 4, 0, 0, 12);
    k.put('weapons', 0, 0, { must: true });
    strew(k, 'weapons', 1, 0, 0, 10);
    strew(k, 'banner', 2, 0, 0, 10, { yaw: 0 });
    circle(k, 'cairn', 3, 0, 0, 16, 0.4);
    strew(k, 'stakes', 4, 0, 0, 14);
    k.put('cart-broken', -9, 8, { turn: 1 });
  },
  barrow(k) {
    k.put('barrow', 0, 0, { must: true });
    circle(k, 'menhir', 4, 0, 0, 8.5, TAU / 8, { slope: 0.5 });
    k.put('slab', 0, 6.4, { turn: 0 });
    k.disc('trod', 0, 6.5, 2.4);
  },
  chapel(k) {
    k.disc('earth', 0, 0, 6);
    k.put('wall-ruin', -4, 0, { turn: 1, must: true });
    k.put('wall-ruin', 4, -1, { turn: 1 });
    k.put('wall-ruin', 0, -5, { turn: 0 });
    k.put('arch', 0, 5.5, { turn: 0 });
    k.put('slab', 0, -2.6, { turn: 0 });
    k.put('grave', -6, 7, { turn: 0 });
    k.put('grave', 6, 7, { turn: 0 });
    strew(k, 'bush', 3, 0, 0, 9);
  },
  watch(k) {
    k.put('tower-ruin', 0, 0, { must: true });
    k.disc('ash', 0, 0, 6);
    k.put('campfire', 4.5, 4.5);
    k.put('crate', -4, 4);
    k.put('crate', -5, 2.5);
    k.put('bones', 2, 5.5);
    k.put('log', 6, 2.5, { face: [4.5, 4.5] });
  },
  hermit(k) {
    k.disc('trod', 0, 3.5, 4.5);
    k.put('hut', 0, 0, { turn: 0, must: true });
    k.put('campfire', 2.5, 5, { lit: 1 });
    k.put('bench', -2.6, 3.4, { turn: 0 });
    k.put('woodpile', 3.6, 0.6, { turn: 1 });
    k.put('beehive', -4, 6.5);
    k.put('beehive', -5.2, 5.4);
    k.put('bed-gold', -1.6, 6.5);
  },
};

// ---------------------------------------------------------------- the data the quests name
/** W.settlements and W.questPlaces (config/settlements.js says their shape). After the kits (island.js). */
export function settleData(W) {
  const things = set => W.kits.list.filter(p => W.kits.sets[p.set] === set);
  const ground = (x, z) => W.groundAt(x, z);
  // a spot: free ground at (x, z), or the nearest within 8 m; yaw: where one standing there looks
  const spot = (x, z, yaw) => {
    const f = freeSpot(W, x, z, 0.6, ground(x, z) + 0.5, 8) || { x, z };
    return { x: f.x, z: f.z, y: ground(f.x, f.z), ...(yaw === undefined ? {} : { yaw }) };
  };
  // before a thing: `out` m from its middle towards (tx, tz)
  const before = (p, tx, tz, out) => {
    const d = hypot(tx - p.x, tz - p.z) || 1, r = reachOf(p) + out;
    return spot(p.x + ((tx - p.x) / d) * r, p.z + ((tz - p.z) / d) * r, atan2(tx - p.x, tz - p.z));
  };
  const lvAt = (x, z, land) => {
    let best = null, bd = Infinity;
    for (const p of W.packs) {
      const d = hypot(p.x - x, p.z - z);
      if (d < bd && (land === undefined || p.city === land)) (bd = d), (best = p);
    }
    return best ? best.lv : 1;
  };
  const landOf = (x, z) => {
    const G = W.island, g = G.g, c = Math.max(0, Math.min(g.n - 1, Math.round((x + g.half) / g.cell))) + Math.max(0, Math.min(g.n - 1, Math.round((z + g.half) / g.cell))) * g.n;
    return LANDS[G.land[c]].key;
  };
  W.settlements = [];
  let taken = null;
  for (const S of SETTLEMENTS) {
    const s = W.sites.find(q => q.key === S.key && q.face);
    if (s) {
      const set = W.kits.sets.find(q => q.dress && q.at === s.key), mine = set ? things(set) : [], hall = s.houses.find(b => b.hall) || s.houses[0];
      const d = hall.door, spots = { giver: spot(d.x + d.nx * 2.2, d.z + d.nz * 2.2, atan2(d.nx, d.nz)) };
      const by = (kind, out = 1.4) => {
        const p = mine.find(q => q.kind === kind);
        return p ? before(p, s.x, s.z, out) : null;
      };
      const more = {
        inn: () => {
          const barn = s.houses.find(b => b.kind === 'barn' && !b.hall);
          return { stable: barn ? spot(barn.door.x + barn.door.nx * 2, barn.door.z + barn.door.nz * 2, atan2(barn.door.nx, barn.door.nz)) : null };
        },
        woodcut: () => ({ saw: by('sawpit') || by('log-pile') }),
        abbey: () => ({ bell: by('bell', 1), chapel: by('chapel', 1.2) }),
        mine: () => {
          const p = mine.find(q => q.kind === 'mine-mouth'), ux = p ? [0, 1, 0, -1][p.q] : 0, uz = p ? [1, 0, -1, 0][p.q] : 1;
          return { mouth: p ? spot(p.x + ux * 3.4, p.z + uz * 3.4, atan2(-ux, -uz)) : null };
        },
        outpost: () => ({ tower: spot(d.x + d.nx * 1.6, d.z + d.nz * 1.6, atan2(-d.nx, -d.nz)) }),
        herb: () => ({ pond: by('pond', 1.2) }),
        ferry: () => ({ pier: pierBy(W, s, spot) }),
        shepherds: () => ({ pen: by('shelter', 2) || by('hay-bale') }),
        smithy: () => ({ anvil: by('anvil', 1) }),
      }[S.face];
      Object.assign(spots, more ? more() : {});
      const land = landOf(s.x, s.z);
      W.settlements.push({ key: S.key, name: S.name, face: S.face, land, lv: lvAt(s.x, s.z, land), x: s.x, z: s.z, y: s.y, r: s.r, site: s.key, taken: false, pack: -1, spots: listOf(spots) });
    } else if (S.taken && W.questKits && W.questKits.taken && W.questKits.taken.key === S.key) {
      const T = W.questKits.taken, set = T.set, mine = things(set), pack = W.packs.findIndex(p => p.layer === 'taken');
      const chest = mine.find(q => q.kind === 'chest'), tent = mine.find(q => q.kind === 'tent-a'), land = landOf(set.x, set.z);
      const spots = { chief: spot(set.x, set.z) };
      if (chest) spots.item = before(chest, set.x, set.z, 0.9);
      if (tent) spots.cage = before(tent, set.x, set.z, 1.8);
      const q = { key: S.key, name: S.name, land, lv: pack >= 0 ? W.packs[pack].lv : lvAt(set.x, set.z, land), x: set.x, z: set.z, y: ground(set.x, set.z), r: set.r };
      W.settlements.push({ ...q, face: S.face, site: null, taken: true, pack, spots: listOf(spots, ['item', 'chief', 'cage']) });
      taken = { ...q, kind: 'taken', spots: listOf(spots, ['item', 'chief', 'cage']) }; // (a quest's place too: placeOf finds it by its key)
    }
  }
  // the quest places
  const sitesNear = (x, z) => {
    let best = null, bd = Infinity;
    for (const s of [...W.sites, ...W.settlements.filter(q => !q.site)]) {
      const d = hypot(s.x - x, s.z - z);
      if (d < bd) (bd = d), (best = s);
    }
    return best ? best.key : null;
  };
  W.questPlaces = [];
  for (const { set, key, i } of (W.questKits && W.questKits.places) || []) {
    const Q = QUEST_PLACES[i], mine = things(set), main = mine[0], land = landOf(set.x, set.z), [fx, fz] = [set.x + [0, 1, 0, -1][set.q] * 9, set.z + [1, 0, -1, 0][set.q] * 9];
    const item = ITEM[Q.kind] ? mine.find(q => q.kind === ITEM[Q.kind]) : null, spots = {};
    spots.item = item ? before(item, fx, fz, 0.8) : main ? before(main, fx, fz, 1.2) : spot(set.x, set.z);
    spots.foe = spot(fx + (fx - set.x) * 0.4, fz + (fz - set.z) * 0.4);
    if (Q.kind === 'grave' || Q.kind === 'shrine' || Q.kind === 'hermit' || Q.kind === 'witch') spots.giver = main ? before(main, fx, fz, 2.4) : spot(fx, fz);
    if (Q.kind === 'tower') {
      const t = mine.find(q => q.kind === 'tower');
      if (t) spots.door = spot(t.x + [0, 1, 0, -1][t.q] * 3.8 * t.s, t.z + [1, 0, -1, 0][t.q] * 3.8 * t.s);
    }
    W.questPlaces.push({ key, name: Q.name, kind: Q.kind, land, lv: lvAt(set.x, set.z, land), x: set.x, z: set.z, y: ground(set.x, set.z), r: set.r, near: sitesNear(set.x, set.z), spots: listOf(spots, ['item', 'foe', 'giver', 'door']) });
  }
  if (taken) W.questPlaces.push({ ...taken, near: W.sites.reduce((b, c) => (!b || hypot(c.x - taken.x, c.z - taken.z) < hypot(b.x - taken.x, b.z - taken.z) ? c : b), null).key });
}
/** Named spots as a list, those of `first` first in that order (a quest's thing lies at spots[0]), the empty left out: [{name, x, y, z, yaw?}]. */
function listOf(spots, first = ['giver']) {
  const names = [...first.filter(n => n in spots), ...Object.keys(spots).filter(n => !first.includes(n))];
  return names.filter(n => spots[n]).map(n => ({ name: n, ...spots[n] }));
}
// what a quest's thing lies by, by the place's kind (none: before its main thing)
const ITEM = { well: 'well', grave: 'tomb', lair: 'chest', convoy: 'chest', shrine: 'idol', adit: 'mine-mouth', cave: 'cave-mouth', witch: 'cauldron', cove: 'chest', battle: 'weapons', barrow: 'slab', chapel: 'slab', watch: 'crate', hermit: 'beehive', tower: 'cauldron' };
// the end of the pier nearest a place (its deck's far end), or null
function pierBy(W, s, spot) {
  let best = null, bd = 200;
  for (const p of W.kits.list) {
    if (p.kind !== 'pier') continue;
    const d = hypot(p.x - s.x, p.z - s.z);
    if (d < bd) (bd = d), (best = p);
  }
  if (!best) return null;
  // (its landward end, on the beach: of its two ends along its length the one over higher ground, a step past it)
  const ux = [0, 1, 0, -1][best.q], uz = [1, 0, -1, 0][best.q], L = KITS.things.pier.w[1] * best.s + 1.5;
  const [e, o] = W.groundAt(best.x + ux * L, best.z + uz * L) > W.groundAt(best.x - ux * L, best.z - uz * L) ? [1, -1] : [-1, 1];
  // (the first step inland that is no cell of the sea: a pier's foot may stand on the last sand of one)
  let far = L;
  const wet = d => [-1, 0, 1].some(k => W.seaAt(best.x + ux * d * e + uz * k, best.z + uz * d * e + ux * k)); // (the spot is looked for a step round: none of that in the sea)
  while (far < L + 15 && (wet(far) || wet(far + 1.5))) far += 1.5;
  return spot(best.x + ux * far * e, best.z + uz * far * e, atan2(ux * o, uz * o));
}

/** The taken village's pack: orcs living at its middle (W.packs, layer 'taken'), TAKEN.size of them, of the level of the orcs nearest it in its land. */
function takenPack(W, env) {
  const T = W.questKits.taken, land = env.landAt(T.x, T.z), L = LANDS[land], kind = 'orc';
  if (!L.kinds || !L.kinds.some(q => q[0] === kind)) return;
  let lv = 0, bd = Infinity;
  for (const p of W.packs) {
    const d = hypot(p.x - T.x, p.z - T.z);
    if (p.kind === kind && p.city === L.key && d < bd) (bd = d), (lv = p.lv);
  }
  if (lv) W.packs.push({ x: T.x, z: T.z, out: 0, city: L.key, tier: SPECIES[kind].tier, kind, lv, layer: 'taken', size: TAKEN.size });
}
