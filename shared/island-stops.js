// What stands at the first zone's stops (the generator set them, each at the end of a lane of its own that a car
// drives: worldgen/stops.js; numbers and names: config/stops.js): places worth turning off the road for.
//   inn     a roadside inn: its house, a stable, a cottage, the yard with a well, tables, a wagon; a host stands there
//   camp    a camp behind a rise: a pack of the land's level, and what such a pack lives in, laid at its home as every
//           pack's is (island-kit-plans.js): the orcs' camp with its fire and chest; in Берег Надежды a wolves' den
//   keep    the ruin of a keep on a rise: a tower, broken walls, an arch, a chest among the stones
//   tower   a watchtower on a height: the land round it is seen from its foot
//   shrine  a ring of standing stones round a shrine
//   mill    a windmill with its cottage, a field, a pen with beasts
// Three steps of island.js buildIsland: stopPacks (the camps' packs: before the zone's dress, which lays a camp at a
// pack's home), layStops (the kits: in island-kit-plans.js layKits after the places' dress, before everything by rule:
// a stop takes its ground first), stopData (last: W.stops as the quests name them, W.stopLinks).
//   W.stops      [{key: 'inn-1' | 'camp-2' | 'den-1' (a camp whose pack is wolves) | 'keep-1' | 'tower-1' | 'shrine-1' | 'mill-1' (its kind's number along
//                the roads, from the start), kind, name, x, z, y, r, land, lv, way: its lane's id (W.roads), spots:
//                [{name, x, z, y}]: a camp's and a keep's 'item' first (their chest), the others' 'giver'}]
//   W.stopLinks  {'inn-1.camp': 'camp-2', ...}: the stop of each other kind a host's tasks send her to (quest-places.js placeOf reads both)
// Plain functions of the map: no DOM, no three.js, no Math.random, no clock; a kit's luck is its own stream.
import { KITS } from './config/kits.js';
import { STOP } from './config/stops.js';
import { LANDS } from './config/worldgen.js';
import { SPECIES } from './config/bestiary.js';
import { quarterTo } from './island-places.js';
import { pen, beastOf } from './island-fences.js';
import { treeOf } from './island-kit-places.js';
import { levelsOf } from './island-packs.js';
import { freeSpot } from './map.js';
import { sin, cos, hypot, PI, TAU } from './worldgen/det.js';

/** Where a stop's lane ends and which way it comes in: {x, z, dx, dz} (null: the island has no such lane). */
function endOf(W, stop) {
  const rd = W.roads.find(r => r.id === stop.way);
  if (!rd || rd.pts.length < 3) return null;
  const n = rd.pts.length, first = hypot(rd.pts[0][0] - stop.x, rd.pts[0][1] - stop.z) < hypot(rd.pts[n - 1][0] - stop.x, rd.pts[n - 1][1] - stop.z);
  const e = rd.pts[first ? 0 : n - 1], b = rd.pts[first ? Math.min(3, n - 1) : Math.max(0, n - 4)], l = hypot(e[0] - b[0], e[1] - b[1]) || 1;
  return { x: e[0], z: e[1], dx: (e[0] - b[0]) / l, dz: (e[1] - b[1]) / l };
}
const stopsOf = W => (W.island.stops || []);

/** The camps' packs (W.packs, layer 'stop'): at each camp stop, past its lane's end. After the generator's packs, before the zone's dress. */
export function stopPacks(W, G) {
  const levelOf = levelsOf(W, G), C = STOP.camp;
  for (const s of stopsOf(W)) {
    const e = s.kind === 'camp' && endOf(W, s);
    if (!e) continue;
    const x = e.x + e.dx * C.off, z = e.z + e.dz * C.off;
    if (W.waterAt(x, z) > W.heightAt(x, z) || W.zoneAt(x, z) === 'village' || !W.roadClear(x, z, 12)) continue;
    const kind = C.kinds[LANDS[s.land].key] || C.kind, tier = SPECIES[kind].tier;
    W.packs.push({ x, z, out: 0, city: LANDS[s.land].key, tier, kind, lv: levelOf(s.land, x, z, tier), layer: 'stop', stop: s.key });
  }
}

// ---- the plans. A kit's frame: its front (+b) looks back down the lane, which ends about `d` m before its middle.
function inn(k, env) {
  const m = k.R() < 0.5 ? 1 : -1;
  if (!k.put('farmhouse', 0, -8, { must: true, lit: 1, s: 1.18 })) return;
  k.put('barn', m * 18, 2, { turn: m > 0 ? 1 : 3, s: 1.1 });
  k.put('cottage', -m * 17, 4, { turn: m > 0 ? 3 : 1, lit: 1 });
  k.disc('earth', 0, 6, 14);
  k.put('well', -m * 7, 7);
  k.put('table', m * 5, 1.5, { turn: 1 });
  k.put('bench', m * 3.4, 1.5, { turn: 1, room: 0.3 });
  k.put('bench', m * 6.6, 1.5, { turn: 1, room: 0.3 });
  k.put('table', -m * 3.5, -1.2, { turn: 0 });
  k.put('bench', -m * 3.5, 0.2, { turn: 0, room: 0.3 });
  k.put('barrel', 2.6, -3.4);
  k.put('barrel', 3.3, -3.0);
  k.put('barrel-apples', -2.7, -3.3);
  k.put('crate', m * 9.5, -3.2);
  k.put('crate-farm', m * 10.4, -2.4);
  k.put('wagon', m * 10, 12, { turn: 1 });
  k.put('stall', -m * 10, 13.5, { turn: 0 });
  k.put('trough', m * 13.5, 7.5, { turn: 1 });
  k.put('hay-bale', m * 13, 4.6);
  k.put('haystack', m * 27, -2);
  k.put('banner', -1.9, -3.6, { yaw: 0 });
  k.put('lamp-post', 5.5, 15.5, { yaw: PI });
  k.put('lamp-post', -5.5, 15.5, { yaw: PI });
  k.put('signpost', 4.4, 18.5);
  k.put('bag', m * 8.6, 10.2);
  k.put('bucket', -m * 5.6, 8.6);
  k.put('cauldron', -m * 6, 1.5);
  k.tree(treeOf(k, env), -7, -19, 0.85);
  k.tree(treeOf(k, env, 1), 8, -20);
  k.tree(treeOf(k, env, 2), -m * 25, -6);
}
function keep(k) {
  const h = 11;
  if (!k.put('tower', -m3(k) * 6, -7, { must: true, s: 1.15 })) return;
  k.disc('trod', 0, 0, h + 6);
  k.disc('glade', 0, 0, h - 2);
  let stood = k.put('arch', 0, h, { turn: 0, s: 1.25 }) ? 1 : 0;
  for (const [a, b, turn] of [[-h, 0, 1], [h, 0, 1], [0, -h - 4, 0]])
    for (const off of [-5.8, 0, 5.8]) if (k.R() < 0.75 && k.put('wall-ruin', a + (turn ? 0 : off), b + (turn ? off : 0), { turn, s: k.luck(0.9, 1.15) })) stood++;
  for (const s of [-1, 1]) if (k.put('wall-ruin', s * 6, h, { turn: 0, s: k.luck(0.7, 0.9) })) stood++;
  if (stood < 4) return void (k.failed = true);
  k.put('chest', 3.5, -2.5, { turn: 0, near: true });
  k.put('slab', -2, 3, { turn: 1 });
  k.put('slab', 6, 4.5, { turn: 0, s: 0.8 });
  k.put('menhir-b', 7.5, -6.5, { s: 0.9 });
  k.put('menhir', -8, 5.5, { s: 0.8 });
  k.put('bones', 1, 1.5, { near: true });
  k.put('bones', -4, -2, { near: true, s: 0.8 });
  k.put('cairn', 4.5, h + 5);
  k.put('rock', -h - 5, 6, { s: 0.9, slope: 0.5 });
  k.put('boulder', h + 5, -5, { s: 1.4, slope: 0.5 });
  k.tree('dead', -h - 6, -8);
  k.tree('dead', h + 7, 9);
}
const m3 = k => (k.R() < 0.5 ? 1 : -1);
function tower(k) {
  if (!k.put('tower', 0, -5, { must: true, s: 1.3 })) return;
  k.disc('earth', 0, 4, 10);
  k.put('banner', 4.2, 0.5, { yaw: 0 });
  k.put('banner', -4.2, 0.5, { yaw: 0 });
  k.put('campfire', -5, 6, { lit: 1 });
  k.put('bench', -5, 8.8, { turn: 2 });
  k.put('log', -7.6, 5.5);
  k.put('crate', 5.4, 4.2);
  k.put('crate', 6.3, 3.4, { s: 0.8 });
  k.put('barrel', 6.4, 5.0);
  k.put('weapons', 7.5, 0.6, { yaw: 0.4 });
  k.put('dummy', 9, 7);
  k.put('signpost', 3.4, 11.5);
  k.put('lamp-post', -3.4, 11.5, { yaw: PI });
  k.put('woodpile', -7.4, -2, { turn: 1 });
  for (let a = 1.9; a < 4.5; a += 0.33) if (k.R() > 0.2) k.put('stakes', sin(a) * 13.5, cos(a) * 13.5 - 3, { face: [0, 0] });
}
function shrine(k, env) {
  const n = 9, r = 9.5, turn = PI / n;
  k.disc('trod', 0, 0, r + 4);
  k.disc('bloom', 0, 0, r - 2);
  let stood = 0;
  for (let i = 0; i < n; i++) {
    const a = turn + (i / n) * TAU;
    if (k.put(i % 3 ? 'menhir' : 'menhir-b', sin(a) * r, cos(a) * r, { s: k.luck(1, 1.3), slope: 0.45, face: [0, 0] })) stood++;
  }
  if (stood < 5 || !k.put('wayside-shrine', 0, 0, { yaw: 0, s: 1.7, must: true, near: true })) return void (k.failed = true);
  k.put('slab', 0, 3.2, { turn: 1, s: 0.9 });
  k.put('lamp-post', 3.2, r + 3.5, { yaw: PI });
  k.put('lamp-post', -3.2, r + 3.5, { yaw: PI });
  k.put('bench', 6.5, r + 5, { turn: 0 });
  k.put('cairn', -r - 5, 4, { s: 0.9 });
  k.put('cairn', r + 5, -3, { s: 0.7 });
  k.put('vase', 1.2, 1.4);
  k.put('pot', -1.3, 1.2);
  k.tree(treeOf(k, env), -r - 7, -8, 0.9);
  k.tree(treeOf(k, env, 1), r + 8, -7);
  k.tree(treeOf(k, env, 2), 0, -r - 9);
}
function mill(k, env) {
  const m = k.R() < 0.5 ? 1 : -1;
  if (!k.put('windmill', 0, -7, { yaw: 0, must: true, s: 1.15 })) return;
  k.disc('earth', 0, 4, 11);
  k.put('cottage', m * 16, -1, { turn: m > 0 ? 1 : 3, lit: 1, s: 1.1 });
  k.put('bag', 1.8, -1.2);
  k.put('bag', 2.6, -0.6);
  k.put('bag', 2.1, 0.2);
  k.put('crate', -2.8, -1);
  k.put('barrel', -3.6, -0.2);
  k.put('wagon', -m * 6.5, 6, { turn: 1 });
  k.put('well', m * 7, 8);
  k.put('haystack', -m * 11, -4);
  k.put('haystack', -m * 13.5, 1.5, { s: 0.8 });
  k.put('hay-bale', -m * 9.5, 2.8);
  k.put('bench', m * 11.5, 3.6, { turn: m > 0 ? 3 : 1, room: 0.3 });
  k.put('signpost', 4.2, 16.5);
  k.put('scarecrow', -m * 28, -18);
  k.rect('wheat', Math.min(-m * 17, -m * 44), -30, Math.max(-m * 17, -m * 44), -6, { slope: KITS.farm.mill });
  k.rect('crop', Math.min(m * 4, m * 30), -36, Math.max(m * 4, m * 30), -17, { slope: KITS.farm.mill });
  pen(k, env, m > 0 ? -30 : 16, 5, m > 0 ? -16 : 30, 17, m > 0 ? 'r' : 'l', beastOf(k, KITS.animals.pen));
  k.tree(treeOf(k, env), m * 9, -17);
  k.tree(treeOf(k, env, 1), m * 24, -9, 0.8);
}
const PLANS = { inn, ruin: keep, tower, shrine, mill };

/** Lays the stops' kits (all but the camps: those are their packs' camps). kit(kind, x, z, q, n, o): a kit to be laid (island-kits.js). */
export function layStops(env, kit) {
  const W = env.W;
  stopsOf(W).forEach((s, i) => {
    const plan = PLANS[s.kind], e = plan && endOf(W, s);
    if (!e) return;
    const d = STOP.d[STOP.as[s.kind]];
    let t = 0;
    for (const more of [0, 5, 10])
      for (const side of [0, 6, -6, 12, -12]) {
        const x = e.x + e.dx * (d + more) - e.dz * side, z = e.z + e.dz * (d + more) + e.dx * side;
        const k = kit(STOP.kit[s.kind], x, z, quarterTo(e.x - x, e.z - z), 110000 + i * 64 + t++, { at: s.key });
        plan(k, env);
        if (k.commit()) return;
      }
  });
}

/** W.stops, W.stopLinks: the stops that stand, as the quests name them. Last in buildIsland (the packs' levels known). */
export function stopData(W) {
  const out = (W.stops = []), links = (W.stopLinks = {}), nth = {}, ground = (x, z) => W.groundAt(x, z);
  const spot = (name, x, z) => {
    const f = freeSpot(W, x, z, 0.7, ground(x, z) + 0.5, 10) || { x, z };
    return { name, x: f.x, z: f.z, y: ground(f.x, f.z) };
  };
  const lvAt = (x, z) => W.packs.reduce((b, p) => (!b || hypot(p.x - x, p.z - z) < hypot(b.x - x, b.z - z) ? p : b), null)?.lv || 1;
  for (const s of stopsOf(W)) {
    const pack = s.kind === 'camp' ? W.packs.findIndex(p => p.stop === s.key) : -1, as = pack >= 0 && W.packs[pack].kind === 'wolf' ? 'den' : STOP.as[s.kind];
    const set = s.kind === 'camp' ? pack >= 0 && W.kits.sets.find(q => q.at === 'pack' + pack) : W.kits.sets.find(q => q.at === s.key && q.kind === STOP.kit[s.kind]);
    if (!set) continue; // (no room for it by its lane's end on this island: the lane leads to open ground)
    const n = (nth[as] = (nth[as] || 0) + 1), mine = W.kits.list.filter(p => W.kits.sets[p.set] === set), chest = mine.find(p => p.kind === 'chest');
    const front = [set.x + [0, 1, 0, -1][set.q] * 5, set.z + [1, 0, -1, 0][set.q] * 5];
    const spots = as === 'camp' || as === 'den' || as === 'keep' ? [chest ? spot('item', chest.x + (set.x - chest.x) * 0.25, chest.z + (set.z - chest.z) * 0.25) : spot('item', set.x, set.z)] : [spot('giver', front[0], front[1])];
    out.push({ key: `${as}-${n}`, kind: as, name: STOP.names[as][(n - 1) % STOP.names[as].length], x: set.x, z: set.z, y: ground(set.x, set.z), r: set.r, land: LANDS[s.land].key, lv: pack >= 0 ? W.packs[pack].lv : lvAt(set.x, set.z), way: s.way, spots });
  }
  // a host's tasks: the nearest stop of each other kind, one no host before him sends her to if there is such a one
  const used = new Set();
  for (const host of out.filter(s => s.kind === 'inn'))
    for (const kind of ['camp', 'keep', 'tower', 'shrine', 'mill']) {
      const near = out.filter(s => (s.kind === kind || (kind === 'camp' && s.kind === 'den')) && hypot(s.x - host.x, s.z - host.z) < STOP.link).sort((a, b) => hypot(a.x - host.x, a.z - host.z) - hypot(b.x - host.x, b.z - host.z));
      const to = near.find(s => !used.has(s.key)) || near[0];
      if (to) (links[`${host.key}.${kind}`] = to.key), used.add(to.key);
    }
}
