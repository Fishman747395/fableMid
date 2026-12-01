// Which kits are laid where, and what each is made of (island-kits.js lays them: its Kit is a kit being laid).
//   a town of KITS.gate.at      its gate across the road and its wall (island-gate.js)
//   every place of the island   its dress (island-kit-places.js): the trodden square, the flowers under the windows,
//                               what stands by the doors, the well, a market's stalls, gardens, trees among the houses
//   the plan's points (G.pois)  a farm at a `farm`; a hermit's cottage at a `quest`; a windmill, a watchtower or a
//                               ring of standing stones at a `mark`; a great ring at a `boss`; an empty hamlet at a
//                               `ghost`; banners and bales by the road at a `race`
//   the packs' homes (W.packs)  tents round a fire for the orcs, rocks and bones for the wolves, an arch and standing
//                               stones for the skeletons, stones in flowers for the wisps, flotsam for the krakens
//   the coast                   a pier with its boat by the places nearest the sea, a path to it
//   the hills by the Tract      a windmill or a watchtower on a height, seen from afar
//   the roads                   something every 150 - 290 m: a bench and a lamp, a wagon, a shrine, a well, a grove,
//                               a field with its haystacks, a homestead
//   the open land               a copse of the land's trees here and there: the meadow is not a lawn to the horizon
// Only in the lands of KITS.lands, but for the places' dress. A plan is a little story told in a kit's own frame
// (a: to its right, b: to its front, m): the farm's door looks at the road, the tents look at the fire.
// Plain functions of the map: no DOM, no three.js, no Math.random, no clock; only + - * / and square roots (and the
// generator's own sin, cos, atan2).
import { KITS } from './config/kits.js';
import { layMore } from './island-kit-more.js';
import { layQuests } from './settle-places.js';
import { ISLE } from './config/island.js';
import { atan2, hypot, sin, cos, PI, TAU } from './worldgen/det.js';
import { quarterTo } from './island-places.js';
import { dressPlace, landKey, treeOf, openTreeOf } from './island-kit-places.js';
import { layStops } from './island-stops.js';
import { layGlens } from './glen-kits.js';
import { townGates } from './island-gate.js';
import { roadFence, pen, beasts, beastOf } from './island-fences.js';

const R = KITS.road;
/** The quarter turn that looks at the nearest road within `far` m (none: by the kit's own number). */
function facing(env, x, z, far, n) {
  const by = env.W.roadNear(x, z, far);
  return by && by.d > 1 ? quarterTo(by.x - x, by.z - z) : n & 3;
}

// ---------------------------------------------------------------- the kits of the open land
// a field with a fence along some of its sides (f: its front, k: its back, l: its left, r: its right), a gateway in each
function field(k, kind, a0, b0, a1, b1, sides = '', o = {}) {
  if (!k.rect(kind, a0, b0, a1, b1, o)) return false;
  const gap = len => [[k.luck(0.25, 0.6) * len, k.luck(0.25, 0.6) * len + 3.2]];
  if (sides.includes('f')) k.fence(a0, b1 + 0.6, a1, b1 + 0.6, gap(a1 - a0));
  if (sides.includes('k')) k.fence(a0, b0 - 0.6, a1, b0 - 0.6, gap(a1 - a0));
  if (sides.includes('l')) k.fence(a0 - 0.6, b0, a0 - 0.6, b1, gap(b1 - b0));
  if (sides.includes('r')) k.fence(a1 + 0.6, b0, a1 + 0.6, b1, gap(b1 - b0));
  return true;
}
// a farm's fields and a patchwork's plots, in turn (their look: client/island-dress.js DRESS; what grows on them: island-flora.js)
const CROPS = ['wheat', 'crop', 'rape', 'tilled', 'wheat', 'hay', 'crop', 'flax'];

/** A farm: the house and the barn round a yard, fields about them with fences along their sides, haystacks, a wagon, a path to the road. */
function farm(k, env, slope = KITS.farm.field) {
  const m = k.R() < 0.5 ? 1 : -1; // (the barn to its right, or to its left)
  if (!k.put('farmhouse', 0, -6, { must: true, lit: 1, s: 1.08 })) return;
  k.put('barn', m * 16, k.luck(1.5, 5), { turn: m > 0 ? 1 : 3, s: 1.08 });
  if (k.R() < 0.45) k.put('cottage', -m * 15.5, k.luck(6, 10), { turn: m > 0 ? 3 : 1, lit: 1 }); // (a labourer's cottage across the yard)
  k.disc('earth', m * 3, 3.5, 9.5);
  k.put('well', -m * 7, 4.5);
  k.put('wagon', m * 8, 10.5, { turn: k.R() < 0.5 ? 0 : 1 });
  k.put('haystack', m * 25.5, 0.5);
  k.put('haystack', m * 26.5, 6.8, { s: 0.85 });
  k.put('barrel', 2.9, -2.2);
  k.put('crate', -1.2, -2.0);
  k.put('bench', -3.0, -2.3, { turn: 0, room: 0.4 });
  k.put('bag', m * 9.6, 1.2);
  k.put('bag', m * 9.9, 2.1);
  k.put('crate-apples', m * 6.2, 9.4);
  k.put('bucket', -m * 5.4, 5.6);
  k.put('hay-bale', m * 10.2, 7.6);
  let f = Math.floor(k.R() * CROPS.length);
  const crop = () => CROPS[f++ % CROPS.length];
  // (a farm without two fields is no farm: on hilly land it is tried at its other spots and turns, then on steeper ground)
  let fields = 0;
  if (field(k, crop(), Math.min(-m * 12, -m * 46), -4, Math.max(-m * 12, -m * 46), 26, m > 0 ? 'fl' : 'fr', { slope })) fields++;
  if (field(k, crop(), Math.min(-m * 12, -m * 42), -37, Math.max(-m * 12, -m * 42), -8, 'k', { slope })) fields++;
  if (field(k, crop(), Math.min(m * 6, m * 40), -42, Math.max(m * 6, m * 40), -14, m > 0 ? 'r' : 'l', { slope })) fields++;
  if (field(k, crop(), Math.min(m * 31, m * 62), -9, Math.max(m * 31, m * 62), 21, 'f', { slope })) fields++;
  if (fields < 2) return void (k.failed = true);
  k.put('haystack', -m * 9.5, 24);
  k.tree(treeOf(k, env), -6, -15.5, 0.8);
  k.tree(treeOf(k, env, 1), 6.5, -17);
  k.tree(treeOf(k, env, 2), m * 20, -5.5);
  // the pen before the barn, its gateway towards the yard's path; the dog by the door
  // (no room there: across the yard; none at all: the farm is laid elsewhere, as one without its fields)
  if (!pen(k, env, m > 0 ? 12 : -27, 13, m > 0 ? 27 : -12, 25, m > 0 ? 'l' : 'r', beastOf(k, KITS.animals.pen)) && !pen(k, env, m > 0 ? -27 : 12, 13, m > 0 ? -12 : 27, 25, m > 0 ? 'r' : 'l', beastOf(k, KITS.animals.pen))) return void (k.failed = true);
  if (k.R() < KITS.animals.pug) beasts(k, 'pug', 1.6, -1.6, 0.3, 0.2);
  // (its lane: straight to the road, or first out of the yard past its front fields, or round them on the far side)
  if ([[], [[m * 3, 34]], [[m * 3, 34], [-m * 52, 34]], [[m * 3, 34], [m * 68, 30]]].some(via => k.pathToRoad('earth', m * 3, 12, KITS.farm.lane, KITS.dress.path, via))) roadFence(k, env, m * 3, 12, KITS.farm.lane + 80);
  else k.path('earth', [[m * 3, 12], [m * 4, 30], [m * 2, 48]]);
}

/** A homestead by the road: a cottage, its garden behind a fence, a haystack, what stands by a door. */
function homestead(k, env) {
  const m = k.R() < 0.5 ? 1 : -1;
  if (!k.put('cottage', 0, -4, { must: true, lit: 1, s: 1.1 })) return;
  k.disc('earth', 0, 1.5, 5.5);
  k.put('barrel', 1.9, -1.25);
  k.put('bench', -2.4, -1.4, { turn: 0, room: 0.4 });
  k.put(k.R() < 0.5 ? 'crate' : 'hay-bale', m * 4.6, -0.6);
  k.put('bucket', 0.9, 0.2);
  field(k, k.R() < 0.5 ? 'crop' : 'wheat', Math.min(m * 6.5, m * 24), -12, Math.max(m * 6.5, m * 24), 5, m > 0 ? 'fr' : 'fl');
  k.put('haystack', -m * 7.5, -3);
  if (k.R() < 0.45) k.put('well', -m * 6.5, 5);
  k.tree(treeOf(k, env), -m * 10.5, -9);
  k.tree(treeOf(k, env, 1), m * 3, -11.5);
  if (k.pathToRoad('earth', 0, 5.5, 90)) roadFence(k, env, 0, 5.5, KITS.fence.near);
}
/** A pasture by the road: a paddock fenced round, its gateway towards the road, a shelter, a trough, beasts grazing; a path to the road. */
function pasture(k) {
  const a = k.luck(13, 19), d = k.luck(18, 26);
  if (!pen(k, k.env, -a, -2 - d, a, -2, 'f', beastOf(k, KITS.animals.pasture))) return void (k.failed = true);
  k.pathToRoad('trod', 0, -1.4, 40, 2.2);
  if (k.R() < 0.5) k.tree(openTreeOf(k, k.env), a + 4, -d * 0.6, k.luck(0.6, 1));
}

/**
 * A patchwork of fields (the concept's): plots of different crops side by side on a gentle slope, a grass strip
 * between two plots, a hedgerow along one line between them, a fence along the side that looks at the road with a
 * gateway in it, haystacks at the corners, bales on the mown plot, a scarecrow in a crop, a wagon by the gate.
 */
function fields(k, env) {
  const cols = 2 + Math.floor(k.R() * 2), rows = 1 + (k.R() < 0.75 ? 1 : 0), gap = 3.4;
  const ws = Array.from({ length: cols }, () => k.luck(22, 40)), ds = Array.from({ length: rows }, () => k.luck(18, 32));
  const wide = ws.reduce((a, b) => a + b, 0) + gap * (cols - 1), across = k.R() < 0.5;
  let f = Math.floor(k.R() * CROPS.length), laid = 0, b1 = -4;
  const plots = [];
  for (let j = 0; j < rows; j++) {
    const b0 = b1 - ds[j];
    let a0 = -wide / 2;
    for (let i = 0; i < cols; i++) {
      const crop = CROPS[f++ % CROPS.length], a1 = a0 + ws[i];
      if (k.rect(crop, a0, b0, a1, b1, { slope: KITS.farm.patch, across: across !== (i % 2 === 1) })) plots.push({ crop, a0, b0, a1, b1 }), laid++;
      a0 = a1 + gap;
    }
    b1 = b0 - gap;
  }
  if (laid < 2) return void (k.failed = true);
  // the fence along the front, a gateway in it; the wagon by the gateway
  const gate = k.luck(-wide / 4, wide / 4);
  k.fence(-wide / 2, -2.6, wide / 2, -2.6, [[gate + wide / 2 - 1.8, gate + wide / 2 + 1.8]]);
  k.put('wagon', gate + k.luck(3.5, 5), k.luck(-0.5, 0.8), { turn: 1 });
  // a hedgerow along the line between two rows of plots (or two plots), the other lines grass strips
  const hedge = rows > 1 ? [[-wide / 2 - 2, -4 - ds[0] - gap / 2], [wide / 2 + 2, -4 - ds[0] - gap / 2]] : [[-wide / 2 + ws[0] + gap / 2, -2], [-wide / 2 + ws[0] + gap / 2, -4 - ds[0] - 2]];
  const [h0, h1] = hedge, hl = hypot(h1[0] - h0[0], h1[1] - h0[1]), kind = openTreeOf(k, env);
  for (let t = k.luck(3, 9); t < hl; t += k.luck(13, 22)) k.tree(k.R() < 0.85 ? kind : openTreeOf(k, env, 1), h0[0] + ((h1[0] - h0[0]) * t) / hl + k.luck(-0.6, 0.6), h0[1] + ((h1[1] - h0[1]) * t) / hl + k.luck(-0.6, 0.6), k.luck(0.1, 0.55));
  k.path('scrub', hedge, 4.2); // (the hedge's bushes, its trees standing out of it here and there)
  // haystacks in the corners (a haystack is a wall: none in a plot), bales on a mown plot, a scarecrow in a crop
  for (const [a, b] of [[-wide / 2 - 3.2, -6], [wide / 2 + 3.4, -8], [-wide / 2 - 3.6, b1 + gap + 4]]) if (k.R() < 0.7) k.put('haystack', a, b, { s: k.luck(0.75, 1) });
  for (const p of plots) {
    const ma = (p.a0 + p.a1) / 2, mb = (p.b0 + p.b1) / 2;
    // (a mown plot: bales on it, or beasts grazing it)
    if (p.crop === 'hay' && k.R() < 0.5) beasts(k, beastOf(k, KITS.animals.pasture), ma, mb, (p.a1 - p.a0) / 2 - 2, (p.b1 - p.b0) / 2 - 2);
    else if (p.crop === 'hay') for (let i = 0; i < 5; i++) k.put('hay-bale', k.luck(p.a0 + 2, p.a1 - 2), k.luck(p.b0 + 2, p.b1 - 2), { room: 0.3 });
    else if ((p.crop === 'crop' || p.crop === 'wheat') && k.R() < 0.6) k.put('scarecrow', ma + k.luck(-4, 4), mb + k.luck(-4, 4), { yaw: k.luck(-0.6, 0.6) });
  }
  if (k.R() < 0.5) k.tree(openTreeOf(k, env), wide / 2 + 7, k.luck(-14, -6));
}

/**
 * An orc camp, as the concept's: four to six tents round a fire, looking at it (the chief's round one of hide across
 * from the way in, canvas ones with a ridge about it), as near it as a wall may stand by a pack's home; by the fire
 * what does not stop a creature (logs to sit on, the cauldron, the loot, racks of weapons); banner poles either side
 * of the way in and by the chief's tent; a woodpile by a tent; a palisade of stakes in broken stretches; a path to
 * the road from the way in.
 */
function orcCamp(k) {
  k.disc('trod', 0, 0, 16.5);
  k.disc('ash', 0, 0, 2.3);
  k.put('campfire', 0, 0, { near: true, lit: 1, s: 1.5 });
  // (the way in looks at the nearest road: the path to it never crosses the camp)
  const road = k.env.W.roadNear(k.x, k.z, 420), [ra, rb] = road ? k.own(road.x, road.z) : [0, 1];
  const n = 4 + Math.floor(k.R() * 3), gate = atan2(ra, rb) + k.luck(-0.25, 0.25), turn = gate - PI / n, chief = Math.floor(n / 2);
  let stood = 0;
  for (let i = 0; i < n; i++) {
    const a = turn + (i / n) * TAU + k.luck(-0.15, 0.15), kind = i === chief ? 'tent-bell' : 'tent-a', s = i === chief ? k.luck(1.1, 1.24) : k.luck(1.05, 1.3), half = KITS.things[kind].w[0] * s;
    let r = i === chief ? 11.5 : 10;
    while (r < 17 && hypot(Math.max(Math.abs(sin(a) * r) - half, 0), Math.max(Math.abs(cos(a) * r) - half, 0)) < KITS.clear.pack + 0.3) r += 0.25;
    if (k.put(kind, sin(a) * r, cos(a) * r, { face: [k.luck(-1.5, 1.5), k.luck(-1.5, 1.5)], s })) stood++;
    // a woodpile behind one of them, a banner pole by the chief's
    if (i === (chief + 2) % n) k.put('woodpile', sin(a + 0.32) * (r + 2.6), cos(a + 0.32) * (r + 2.6), { face: [0, 0] });
    if (i === chief) k.put('totem', sin(a + 0.36) * (r - 1.2), cos(a + 0.36) * (r - 1.2), { face: [0, 0], s: k.luck(0.95, 1.1) });
  }
  if (stood < 3) return void (k.failed = true);
  // by the fire: nothing here is a wall to a creature
  const by = (kind, a, r, o = {}) => {
    const [x, z] = k.at(sin(a) * r, cos(a) * r);
    return k.put(kind, sin(a) * r, cos(a) * r, { near: true, room: 0.2, ...(KITS.things[kind].sq || !KITS.things[kind].w ? { face: [0, 0] } : { q: quarterTo(k.x - x, k.z - z) }), ...o });
  };
  const logs = 3 + (k.R() < 0.5 ? 1 : 0), l0 = k.luck(0, TAU);
  for (let i = 0; i < logs; i++) by('log', l0 + (i / logs) * TAU + k.luck(-0.2, 0.2), k.luck(3.2, 3.8), { s: k.luck(0.85, 1.1) });
  by('cauldron', l0 + PI / logs, 2.3, { s: 1.1 });
  by('banner', gate + 0.9, 8.2);
  by('weapons', gate + TAU / n + 0.3, 7.4);
  by('weapons', gate - TAU / n - 0.1, 8);
  by('crate', gate - 0.6, 8.3);
  by('crate', gate - 0.75, 9.4, { s: 0.8 });
  by('barrel', gate - 0.9, 8.5);
  by('barrel', gate + 0.6, 8.6);
  by('chest', gate + 2 * (TAU / n) + 0.2, 7.6);
  by('bones', gate + 2.2, 6.2);
  by('bones', gate - 2.4, 5.4, { s: 0.8 });
  by('bag', gate - 0.42, 7.3);
  by('bag', gate + 0.45, 7.6);
  by('shield', gate + TAU / n - 0.25, 7.0);
  by('shield', gate - 1.4, 6.6);
  // the way in: a banner pole either side of it; the palisade in broken stretches, none across the way in
  for (const e of [-1, 1]) k.put('totem', sin(gate + e * 0.2) * 17, cos(gate + e * 0.2) * 17, { face: [0, 0], s: k.luck(0.9, 1.05) });
  for (let a = gate + 0.45; a < gate + TAU - 0.45; a += 0.3) if (sin((a - gate) * 2.3 + turn) > -0.35 && k.R() > 0.15) k.put('stakes', sin(a) * 19.5, cos(a) * 19.5, { face: [0, 0], s: k.luck(0.9, 1.25) });
  k.pathToRoad('trod', sin(gate) * 17, cos(gate) * 17, 420, 2.4);
}

/** A wolves' den: rocks on one side, bones on the trodden grass, a dead tree. */
function wolfDen(k) {
  k.disc('trod', 0, 0, 9.5);
  const turn = k.luck(0, TAU), n = 3 + Math.floor(k.R() * 3);
  let stood = 0;
  for (let i = 0; i < n; i++) {
    const a = turn + (i - (n - 1) / 2) * 0.42 + k.luck(-0.08, 0.08), r = k.luck(10.4, 12.6);
    if (k.put(i % 2 ? 'boulder' : 'rock', sin(a) * r, cos(a) * r, { s: i % 2 ? k.luck(1.6, 2.4) : k.luck(0.8, 1.45), slope: 0.5 })) stood++;
  }
  if (!stood) return void (k.failed = true);
  for (let i = 0; i < 3; i++) k.put('bones', k.luck(-6, 6), k.luck(-6, 6), { near: true, s: k.luck(0.7, 1.1) });
  k.tree('dead', sin(turn + 2.6) * 13.5, cos(turn + 2.6) * 13.5);
  if (k.R() < 0.5) k.tree('dead', sin(turn - 2.2) * 15, cos(turn - 2.2) * 15);
}

/** A ruin: an arch, standing stones in a ring, a fallen slab, bones. */
function ruin(k) {
  k.disc('trod', 0, 0, 12.5);
  const turn = Math.floor(k.R() * 4);
  const arch = k.put('arch', [0, 11.5, 0, -11.5][turn], [11.5, 0, -11.5, 0][turn], { turn: (turn + 2) & 3, s: k.luck(0.9, 1.1) });
  let stood = arch ? 1 : 0;
  for (let i = 1; i < 8; i++) {
    if (k.R() < 0.3) continue;
    const a = (turn * PI) / 2 + (i / 8) * TAU + k.luck(-0.1, 0.1), r = k.luck(10.6, 12.4);
    if (k.put(k.R() < 0.6 ? 'menhir' : 'menhir-b', sin(a) * r, cos(a) * r, { s: k.luck(0.7, 1.1) })) stood++;
  }
  if (!stood) return void (k.failed = true);
  k.put('slab', [9.8, -3, -9.8, 3][turn], [-3, 9.8, 3, -9.8][turn], { turn: turn + 1 });
  k.put('bones', k.luck(-5, 5), k.luck(-5, 5), { near: true });
  k.put('bones', k.luck(-6, 6), k.luck(-6, 6), { near: true, s: 0.8 });
  k.put('cairn', sin(turn + 0.6) * 14.2, cos(turn + 0.6) * 14.2);
  k.tree('dead', sin(turn + 3.6) * 15, cos(turn + 3.6) * 15);
}

/** The wisps' stones: three standing stones in flowers. */
function wispStones(k) {
  k.disc('glade', 0, 0, 10.5);
  const turn = k.luck(0, TAU);
  let stood = 0;
  for (let i = 0; i < 3; i++) if (k.put(i ? 'menhir-b' : 'menhir', sin(turn + (i * TAU) / 3) * 10, cos(turn + (i * TAU) / 3) * 10, { s: k.luck(0.55, 0.85) })) stood++;
  if (!stood) k.failed = true;
  k.put('cairn', sin(turn + 1) * 11.5, cos(turn + 1) * 11.5);
}

/** Flotsam on a beach: a wrecked boat, barrels, a crate, a coil of rope. */
function wreck(k) {
  const a = k.luck(0, TAU);
  if (!k.put('boat-wreck', sin(a) * 12, cos(a) * 12, { turn: Math.floor(k.R() * 4), s: k.luck(0.9, 1.2), slope: 0.4 })) return void (k.failed = true);
  k.put('barrel', sin(a + 0.4) * 10, cos(a + 0.4) * 10);
  k.put('crate', sin(a - 0.5) * 10.5, cos(a - 0.5) * 10.5);
  k.put('rope', sin(a + 0.2) * 9.4, cos(a + 0.2) * 9.4);
  k.put('barrel', sin(a - 0.3) * 13.6, cos(a - 0.3) * 13.6);
}

/** By the wayside: a lamp, a bench that looks at the road, a barrel, a crate. */
function wayside(k) {
  if (!k.put('bench', 0, 0, { turn: 0, must: true })) return;
  k.disc('earth', 0, 0.8, 3.4);
  k.put('lamp-post', -2.4, 0.5, { yaw: 0 });
  k.put('barrel', 2.1, -0.2);
  k.put(k.R() < 0.5 ? 'crate' : 'bag', 2.9, 0.7);
  if (k.R() < 0.35) k.put('signpost', -3.4, 1.6);
}
/** A wagon left by the road, its load beside it, a cold fire. */
function cart(k) {
  if (!k.put('wagon', 0, 0, { turn: Math.floor(k.R() * 4), must: true })) return;
  k.disc('earth', 1, 1, 4.5);
  k.put('crate', 2.4, 1.2);
  k.put('crate', 2.9, -0.3, { s: 0.8 });
  k.put('bag', -1.9, 1.5);
  k.put('bag', -2.3, 0.6);
  k.put('hay-bale', -2.6, -1.8);
  k.put('campfire', 4.6, 3.2, { s: 0.8 });
  k.put('barrel', 1.7, -2.6);
}
/** A little shrine: a roofed one on its post in flowers (a bench before it, a short fence behind it), or a cairn of stones. */
function shrine(k) {
  if (k.R() < 0.55) {
    if (!k.put('wayside-shrine', 0, -1, { must: true, yaw: 0, s: k.luck(0.95, 1.15) })) return;
    k.disc('bloom', 0, -0.4, 3.2);
    k.disc('glade', 0, 0, 7);
    k.put('pot', 0.7, -0.2);
    if (k.R() < 0.6) k.put('bench', 0, 3.4, { turn: 2 });
    if (k.R() < 0.5) k.fence(-3, -3.4, 3, -3.4);
    if (k.R() < 0.5) k.tree(treeOf(k, k.env), k.luck(-6, 6), -7);
    return;
  }
  if (!k.put('cairn', 0, -1, { must: true, s: k.luck(1, 1.5) })) return;
  k.disc('glade', 0, 0, 7);
  k.put('menhir-b', -3.3, -3, { s: 0.5 });
  k.put('menhir-b', 3.4, -2.6, { s: 0.42 });
  k.put('bench', 0, 3.6, { turn: 2 });
  k.put('pot', 0.9, -0.2);
  k.put('vase', -0.9, -0.1, { s: 0.7 });
}
/** A well by the road: a bench, a bucket, a lamp. */
function wellKit(k) {
  if (!k.put('well', 0, 0, { must: true })) return;
  k.disc('earth', 0, 1, 4.6);
  k.put('bucket', 1.6, 1.0);
  k.put('bench', 3.9, 0.5, { turn: 3 });
  k.put('lamp-post', -2.6, 1.4, { yaw: 0 });
  k.put('barrel', -1.9, -1.5);
  k.pathToRoad('earth', 0, 4, 40);
}
/** A grove: a few of the land's trees, a bench under them, flowers. */
function grove(k, env) {
  let n = 0;
  for (let i = 0; i < 6; i++) if (k.tree(openTreeOf(k, env, i), k.luck(-13, 13), k.luck(-13, 9))) n++;
  if (n < 2) return void (k.failed = true);
  k.disc(k.R() < 0.5 ? 'glade' : 'shroom', 0, -2, 11);
  k.put('bench', k.luck(-2, 2), 3.5, { turn: 0 });
  if (k.R() < 0.5) k.put('rock', k.luck(-8, 8), -6, { s: k.luck(0.5, 0.9) });
}
/** A copse on the open meadow: a few of the land's trees close together, wild flowers or mushrooms under them, a rock. */
function copse(k, env) {
  const kinds = [openTreeOf(k, env), openTreeOf(k, env, 1)], n = 4 + Math.floor(k.R() * 6);
  let stood = 0;
  for (let i = 0; i < n; i++) {
    const a = k.luck(0, TAU), r = Math.sqrt(k.R()) * 15;
    if (k.tree(kinds[k.R() < 0.75 ? 0 : 1], sin(a) * r, cos(a) * r, k.luck(0.3, 1))) stood++;
  }
  if (stood < 2) return void (k.failed = true);
  k.disc('scrub', 0, 0, 15.5); // (bushes and ferns round its edge: a copse is not trees on a lawn)
  k.disc(k.R() < 0.65 ? 'glade' : 'shroom', 0, 0, 9);
  if (k.R() < 0.4) k.put('rock', k.luck(-7, 7), k.luck(-7, 7), { s: k.luck(0.5, 1) });
}
/** A lone tree on the open meadow, a big one, flowers in its shade; now and then a bench under it. */
function lone(k, env) {
  if (!k.tree(openTreeOf(k, env), 0, 0, k.luck(0.7, 1))) return void (k.failed = true);
  k.disc(k.R() < 0.7 ? 'bloom' : 'glade', 0, 0, 6);
  if (k.R() < 0.25) k.put('bench', 0, 3.6, { yaw: 0 });
}
/** A hedgerow: a line of the land's trees, smaller and close, as between two fields; it breaks a long view. */
function hedge(k, env) {
  const kind = openTreeOf(k, env), n = 5 + Math.floor(k.R() * 5), step = k.luck(6, 8.5), a = k.luck(0, PI), ca = cos(a), sa = sin(a);
  let stood = 0;
  for (let i = 0; i < n; i++) {
    const t = (i - (n - 1) / 2) * step, off = k.luck(-1.4, 1.4);
    if (k.tree(k.R() < 0.8 ? kind : openTreeOf(k, env, 1), t * ca - off * sa, t * sa + off * ca, k.luck(0.12, 0.5))) stood++;
  }
  if (stood < 3) return void (k.failed = true);
  const end = ((n - 1) / 2) * step + 4;
  k.path('scrub', [[-end * ca, -end * sa], [end * ca, end * sa]], 4.5); // (the hedge's own bushes under its trees)
}
/** A few standing stones by the road. */
function stones(k) {
  if (!k.put('menhir', 0, -2, { must: true, s: k.luck(0.6, 1) })) return;
  k.put('menhir-b', 3.6, -0.5, { s: k.luck(0.5, 0.8) });
  k.put('slab', -4.2, 0.8, { turn: Math.floor(k.R() * 4), s: 0.8 });
  k.put('cairn', 1.2, 2.6, { s: 0.8 });
  k.disc('bloom', 0, 0, 7.5);
}
/** A windmill on its height: bags at its door, a cottage, hay, a path down to the road. */
function windmill(k, env) {
  if (!k.put('windmill', 0, 0, { yaw: 0, must: true, s: k.luck(0.95, 1.1) })) return;
  k.disc('earth', 0, 5, 6);
  k.put('bag', 1.6, 4.4);
  k.put('bag', 2.3, 4.9);
  k.put('bag', 1.9, 5.6);
  k.put('crate', -2.4, 4.6);
  k.put('wagon', -5.5, 7.5, { turn: 1 });
  const m = k.R() < 0.5 ? 1 : -1;
  k.put('cottage', m * 15, -2, { turn: m > 0 ? 1 : 3, lit: 1 });
  k.put('haystack', -m * 9, -3);
  k.put('haystack', -m * 11.5, 2.5, { s: 0.8 });
  field(k, 'wheat', Math.min(-m * 14, -m * 40), -22, Math.max(-m * 14, -m * 40), 8, 'f', { slope: KITS.farm.mill });
  k.tree(treeOf(k, env), m * 7, -11);
  k.pathToRoad('earth', 0, 9, KITS.hill.far + 80);
}
/** A watchtower: stakes about it, a banner, a fire, what its watch keeps by it. */
function watch(k) {
  if (!k.put('tower', 0, 0, { must: true, s: k.luck(1, 1.12) })) return;
  k.disc('earth', 0, 4, 7);
  k.put('banner', 3.6, 3.2, { yaw: 0 });
  k.put('campfire', -3.5, 6, { lit: 1 });
  k.put('bench', -3.5, 8.6, { turn: 2 });
  k.put('crate', 4.4, 5.2);
  k.put('barrel', 5.2, 4.2);
  k.put('weapons', -6, 3.4, { yaw: 0.4 });
  for (let a = 2.0; a < 4.4; a += 0.4) if (k.R() > 0.25) k.put('stakes', sin(a) * 10.5, cos(a) * 10.5, { face: [0, 0] });
  k.pathToRoad('earth', 0, 8, 260);
}
/** A great ring of standing stones: two arches, a ring of stones, a slab in its middle. */
function henge(k) {
  k.disc('trod', 0, 0, 16);
  let stood = 0;
  if (k.put('arch', 0, 13.5, { turn: 2 })) stood++;
  if (k.put('arch', 0, -13.5, { turn: 0 })) stood++;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + 0.26;
    if (Math.abs(sin(a)) < 0.35) continue; // (where the arches stand)
    if (k.put(i % 3 ? 'menhir' : 'menhir-b', sin(a) * 13.5, cos(a) * 13.5, { s: k.luck(0.8, 1.15), slope: 0.45 })) stood++;
  }
  if (stood < 4) return void (k.failed = true);
  k.put('slab', 0, 0, { turn: 1, s: 1.2 });
  k.put('bones', 3.5, 2.5);
  k.put('cairn', -17.5, 3);
  k.pathToRoad('trod', 0, 16, 420, 2.2);
}
/** A hamlet nobody lives in: cold houses, dead trees, a broken fence, bones. */
function ghost(k) {
  if (!k.put('cottage', -9, -6, { must: true, s: 1.05 })) return;
  k.put('cottage', 10, -3, { turn: 3 });
  k.put('barn', 0, 12, { turn: 2 });
  k.disc('trod', 0, 2, 11);
  k.fence(-16, 4, -16, 18, [[5, 9]]);
  k.fence(14, 6, 26, 6, [[3, 7]]);
  k.put('bones', 2, 1);
  k.put('wagon', -4, 4, { turn: 1 });
  for (const [a, b] of [[-15, -12], [16, -11], [-3, -15], [18, 12]]) k.tree('dead', a, b);
  k.pathToRoad('trod', 0, -2, 420, 2.2);
}
/** A hermit's cottage: a well, a garden in flowers, a lamp, a bench. */
function hermit(k, env) {
  if (!k.put('cottage', 0, -4, { must: true, lit: 1 })) return;
  k.disc('earth', 0, 1.5, 5);
  k.disc('bloom', 7, -2, 6);
  k.put('well', -6, 2.5);
  k.put('bench', 2.4, -1.4, { turn: 0, room: 0.4 });
  k.put('lamp-post', -2.3, -0.9, { yaw: 0 });
  k.put('barrel-apples', 3.9, -1.2);
  k.put('cairn', 8, 4.5, { s: 0.7 });
  k.tree(treeOf(k, env), -8, -8, 0.9);
  k.tree(treeOf(k, env, 1), 5, -11);
  k.pathToRoad('earth', 0, 5, 620);
}
/** Where a race begins: a banner each side of the road, bales and barrels along it. */
function race(k, env) {
  const by = env.W.roadNear(k.x, k.z, 30);
  if (!by) return void (k.failed = true);
  const nx = -by.tz, nz = by.tx, off = by.road.w / 2 + 3.2;
  for (const e of [-1, 1]) {
    const at = (along, out) => k.own(by.x + nx * e * (off + out) + by.tx * along, by.z + nz * e * (off + out) + by.tz * along);
    k.put('banner', ...at(0, 0), { yaw: 0, road: 2 });
    for (const d of [-7, -3.5, 3.5, 7]) k.put(d % 7 ? 'hay-bale' : 'barrel', ...at(d, 0.4), { road: 2 });
  }
}

/** A woodcutter's spot by the road: woodpiles, the log he splits on, a barrel, a tree he has not felled yet. */
function woodcut(k, env) {
  if (!k.put('woodpile', 0, -1, { must: true, turn: 0 })) return;
  k.disc('earth', 0.5, 0.6, 4.2);
  if (k.R() < 0.6) k.put('woodpile', k.luck(2.6, 3.2), -1.6, { turn: 1, s: 0.85 });
  k.put('log', -2.4, 1.2, { yaw: k.luck(-0.5, 0.5), s: 0.6 });
  k.put('log', k.luck(1.5, 3), 2.4, { yaw: k.luck(-1, 1), s: k.luck(0.8, 1.1) });
  if (k.R() < 0.5) k.put('barrel', -2.8, -1.2);
  k.tree(treeOf(k, env), k.luck(-8, -5), k.luck(-8, -4), k.luck(0.5, 1));
}
/** Boulders by the road, a couple of them big, flowers between them. */
function rocks(k) {
  const n = 2 + Math.floor(k.R() * 3), turn = k.luck(0, TAU);
  let stood = 0;
  for (let i = 0; i < n; i++) {
    const a = turn + i * 1.9 + k.luck(-0.4, 0.4), r = i ? k.luck(2.6, 4.2) : 0;
    if (k.put('rock', sin(a) * r, cos(a) * r - 2, { s: i ? k.luck(0.35, 0.7) : k.luck(0.7, 1.05), slope: 0.5 })) stood++;
  }
  if (!stood) return void (k.failed = true);
  k.disc(k.R() < 0.5 ? 'bloom' : 'glade', 0, -2, 6);
}
/** A big tree by the road, alone, a bench in its shade looking at the road, flowers under it. */
function resting(k, env) {
  if (!k.tree(openTreeOf(k, env), 0, -3, k.luck(0.75, 1))) return void (k.failed = true);
  k.disc(k.R() < 0.6 ? 'bloom' : 'glade', 0, -2, 6.5);
  k.put('bench', k.luck(-1, 1), 0.6, { turn: 0 });
  if (k.R() < 0.4) k.put('rock', k.luck(3, 4), -4, { s: k.luck(0.4, 0.6) });
}
/** Where two roads meet: a signpost looking at the meeting, now and then a wayside shrine, a bench, a tree, flowers. */
function crossing(k, env) {
  if (!k.put('signpost', 0, 0, { must: true, face: [0, 6], road: 1.5 })) return;
  k.disc('earth', 0, -0.5, 3);
  k.disc('bloom', k.luck(-2, 2), -3.2, 3.6);
  if (k.R() < 0.55) k.put('wayside-shrine', 2.6, -1.6, { yaw: 0 });
  if (k.R() < 0.35) k.put('bench', -2.6, -1.0, { turn: 0 });
  if (k.R() < 0.6) k.tree(treeOf(k, env), k.luck(-7, -4), k.luck(-8, -5), k.luck(0.6, 1));
}
/** A ring of standing stones on a rise: a slab in its middle, two of its stones fallen, flowers inside it, a path down to the road. */
function circle(k) {
  const n = 7 + Math.floor(k.R() * 4), r = k.luck(8.5, 11), turn = k.luck(0, TAU), fell = Math.floor(k.R() * n);
  k.disc('trod', 0, 0, r + 3);
  k.disc('glade', 0, 0, r - 1.5);
  let stood = 0;
  for (let i = 0; i < n; i++) {
    const a = turn + (i / n) * TAU + k.luck(-0.06, 0.06), x = sin(a) * r, z = cos(a) * r;
    if (i === fell || i === (fell + 3) % n) k.put('slab', x * 1.08, z * 1.08, { turn: Math.floor(k.R() * 4), s: k.luck(0.8, 1) });
    else if (k.put(k.R() < 0.65 ? 'menhir' : 'menhir-b', x, z, { s: k.luck(0.75, 1.05), slope: 0.45, face: [0, 0] })) stood++;
  }
  if (stood < 4) return void (k.failed = true);
  k.put('slab', 0, 0, { turn: Math.floor(k.R() * 4), s: 1.1 });
  k.put('cairn', sin(turn + 0.4) * (r + 4.5), cos(turn + 0.4) * (r + 4.5), { s: 0.8 });
  k.pathToRoad('trod', 0, r + 2.5, 480, 2.2);
}
/** The ruin of a keep on a rise: stretches of a broken wall round a square, its gate an arch, fallen stones, a dead tree, a path down to the road. */
function hillRuin(k) {
  const h = k.luck(6.5, 8.5);
  k.disc('trod', 0, 0, h + 4);
  k.disc('glade', 0, 0, h - 1);
  let stood = k.put('arch', 0, h, { turn: 0, s: k.luck(0.95, 1.1) }) ? 1 : 0;
  // the walls: along each of the other three sides, one or two stretches (some side broken away)
  for (const [a, b, turn] of [[-h, 0, 1], [h, 0, 1], [0, -h, 0]])
    for (const off of [-2.9, 2.9]) if (k.R() < 0.72 && k.put('wall-ruin', a + (turn ? 0 : off), b + (turn ? off : 0), { turn, s: k.luck(0.85, 1.05) })) stood++;
  if (stood < 3) return void (k.failed = true);
  for (const s of [-1, 1]) if (k.R() < 0.6) k.put('wall-ruin', s * (h - 3.2), h, { turn: 0, s: k.luck(0.55, 0.7) });
  k.put(k.R() < 0.5 ? 'menhir-b' : 'rock', k.luck(-3, 3), k.luck(-3, 2), { s: k.luck(0.5, 0.8) });
  k.put('slab', k.luck(-h + 2, h - 2), k.luck(-h + 2, -1), { turn: Math.floor(k.R() * 4), s: 0.8 });
  k.put('bones', k.luck(-2, 2), k.luck(-2, 2));
  k.tree('dead', k.luck(-h - 7, -h - 4), k.luck(-h - 6, h));
  k.pathToRoad('trod', 0, h + 3, 480, 2.2);
}
/** A strand of the beach: driftwood, an old rowboat pulled up, a net drying, a barrel the sea brought. */
function strand(k) {
  const sand = { low: 0.08 }, a = k.luck(0, TAU);
  let stood = 0;
  for (let i = 0; i < 2 + Math.floor(k.R() * 2); i++) if (k.put('driftwood', sin(a + i * 2.1) * k.luck(2, 7), cos(a + i * 2.1) * k.luck(2, 7), { s: k.luck(0.8, 1.3), ...sand })) stood++;
  if (k.R() < 0.45 && k.put('rowboat', sin(a + 1) * 4, cos(a + 1) * 4, { turn: Math.floor(k.R() * 4), ...sand })) stood++;
  if (k.R() < 0.35 && k.put('net-rack', sin(a - 1.2) * 5, cos(a - 1.2) * 5, { turn: Math.floor(k.R() * 2), ...sand })) stood++;
  if (k.R() < 0.4) k.put('barrel', sin(a + 2.6) * 3, cos(a + 2.6) * 3, sand);
  if (k.R() < 0.3) k.put('rope', sin(a - 2.4) * 3.5, cos(a - 2.4) * 3.5, sand);
  if (!stood) k.failed = true;
}
/**
 * A trail: a trodden path winding from one kit to its neighbour across the open land (none crosses a road, a field,
 * a wall or water), a few mossy stones along it, now and then a cairn to mark the way. Returns its record, or null.
 */
function trail(env, kit, s, t, n) {
  const W = env.W, d = hypot(t.x - s.x, t.z - s.z), ux = (t.x - s.x) / d, uz = (t.z - s.z) / d;
  const r0 = Math.min(s.r, 17) * 0.9, r1 = Math.min(t.r, 17) * 0.9, len = d - r0 - r1;
  if (len < 30) return null;
  const k = kit('trail', (s.x + t.x) / 2, (s.z + t.z) / 2, 0, n);
  const A = Math.min(0.13 * len, 28) * (k.R() < 0.5 ? 1 : -1), B = Math.min(0.045 * len, 7), ph = k.luck(0, TAU);
  for (const sign of [1, -1]) {
    const pts = [], m = Math.ceil(len / 7);
    let ok = true;
    for (let i = 0; i <= m && ok; i++) {
      const f = i / m, off = sign * A * sin(f * PI) + B * sin(f * 3 * PI + ph) * sin(f * PI), along = r0 + len * f;
      const x = s.x + ux * along - uz * off, z = s.z + uz * along + ux * off;
      ok = env.dry(x, z) && W.roadClear(x, z, 2.5) && !env.inField(x, z) && !env.walled(x, z, 1.4);
      pts.push([x, z]);
    }
    if (!ok) continue;
    k.patches.push({ t: 'path', kind: 'trod', pts, w: 2.1 });
    // stones along it, a cairn now and then (on its side: never on the path)
    for (let j = 0; j < 1 + Math.floor(k.R() * 3); j++) {
      const i = 1 + Math.floor(k.R() * (pts.length - 2)), [x, z] = pts[i], [px, pz] = pts[i - 1], l = hypot(x - px, z - pz) || 1, side = k.R() < 0.5 ? 1 : -1, out = k.luck(2.6, 4);
      const [a, b] = k.own(x - ((z - pz) / l) * side * out, z + ((x - px) / l) * side * out);
      k.put(k.R() < 0.25 ? 'cairn' : 'rock', a, b, { s: k.luck(0.3, 0.6), slope: 0.5 });
    }
    return k.commit();
  }
  return null;
}

/** A pier on the coast by a place: its deck out over the shallows, a boat on the sand, barrels, a lamp, a path towards the place. */
export function pier(env, kit, s, n) {
  const W = env.W, P = KITS.pier;
  // the nearest shore: looked for round the place, then the pier lies along the axis that looks most out to sea
  let best = null;
  for (let a = 0; a < 32; a++) {
    const dx = sin((a / 32) * TAU), dz = cos((a / 32) * TAU);
    for (let d = 20; d < 2200 && (!best || d < best.d); d += 10)
      if (W.seaAt(s.x + dx * d, s.z + dz * d)) {
        best = { d, x: s.x + dx * d, z: s.z + dz * d, dx, dz };
        break;
      }
  }
  if (!best) return null;
  for (const side of [0, 40, -40, 80, -80, 130, -130]) {
    const q = quarterTo(best.dx, best.dz), fx = [0, 1, 0, -1][q], fz = [1, 0, -1, 0][q], sx = best.x - fz * side, sz = best.z + fx * side;
    // (the water's edge on this line, then `reach` m inland of it: the deck's landward end)
    let e = -60;
    while (e < 60 && W.heightAt(sx + fx * e, sz + fz * e) > W.sea + 0.02) e += 0.5;
    if (e <= -60 || e >= 60) continue;
    const half = KITS.things.pier.w[1], mid = e - P.reach + half, x = sx + fx * mid, z = sz + fz * mid;
    const end = W.sea - W.heightAt(sx + fx * (mid + half), sz + fz * (mid + half)), land = W.heightAt(sx + fx * (e - P.reach), sz + fz * (e - P.reach)) - W.sea;
    if (end > ISLE.wade - 0.25 || end < 0.15 || land < P.over - 0.42 || land > P.over + 0.3) continue;
    const k = kit('pier', x, z, q, n, { at: s.key });
    if (!k.put('pier', 0, 0, { turn: 0, s: 1, must: true, road: 0 })) continue;
    const b0 = -half - 3; // (on the sand before it)
    const sand = { low: 0.08 }; // (on the beach: nearer the water than a kit's thing stands elsewhere)
    k.put('rowboat', -8.5, b0 - 3.5, { turn: 1, ...sand });
    k.put('rowboat', -11.5, b0 - 6, { turn: 0, ...sand });
    k.put('net-rack', 8.2, b0 - 2.5, { turn: 0, ...sand });
    k.put('net-rack', 8.6, b0 - 7, { turn: 0, ...sand });
    k.put('driftwood', -6, b0 - 9);
    k.put('barrel', 3.6, b0, sand);
    k.put('barrel', 4.4, b0 - 0.6, sand);
    k.put('barrel-apples', 3.9, b0 - 1.5, sand);
    k.put('crate', -3.8, b0 + 0.4, sand);
    k.put('crate', -4.3, b0 - 0.9, { s: 0.8, ...sand });
    k.put('rope', 2.2, b0 + 1.2, sand);
    k.put('lamp-post', -2.9, b0 + 2.2, { yaw: PI, ...sand });
    k.put('lamp-post', 2.9, b0 + 2.4, { yaw: PI, ...sand });
    k.put('crate-farm', 3.0, b0 + 1.6, sand);
    k.put('bag', -4.6, b0 - 2.0, sand);
    k.put('bucket', 1.4, b0 + 0.6, sand);
    k.put('bench', 0.4, b0 - 3.2, { turn: 0, ...sand });
    k.put('signpost', -1.8, b0 - 4.4, sand);
    // the way to the place: straight, where the land lets a path lie (not over the wet sand at the pier's foot, a
    // pond or a road's carriageway: it stops there and goes on past it)
    const [px, pz] = k.at(0, b0 - 1), far = hypot(s.x - px, s.z - pz);
    let pts = [];
    const cut = () => {
      if (pts.length > 1) k.patches.push({ t: 'path', kind: 'earth', pts, w: KITS.dress.path });
      pts = [];
    };
    for (let i = 0, m = Math.ceil(far / 16); i <= m; i++) {
      const t = i / m, bend = sin(t * PI) * (far / 14) * ((n & 1) * 2 - 1), x1 = px + (s.x - px) * t - ((s.z - pz) / far) * bend, z1 = pz + (s.z - pz) * t + ((s.x - px) / far) * bend;
      if (hypot(x1 - s.x, z1 - s.z) < s.r + 6) break;
      if (env.dry(x1, z1) && W.roadClear(x1, z1, 9)) pts.push([x1, z1]);
      else cut();
    }
    cut();
    return k.commit();
  }
  return null;
}

// what is laid at a point of the plan, by its kind and its number among its kind; at a pack's home, by its creatures
const AT_POI = { farm: () => ['farm', farm], quest: () => ['hermit', hermit], ghost: () => ['ghost', ghost], boss: () => ['henge', henge], race: () => ['race', race], mark: i => [['windmill', windmill], ['watch', watch], ['henge', henge]][i % 3] };
const AT_PACK = { orc: ['orc-camp', orcCamp], wolf: ['wolf-den', wolfDen], skeleton: ['ruin', ruin], wispBlue: ['wisp-stones', wispStones], wispRed: ['wisp-stones', wispStones], kraken: ['wreck', wreck] };
const OPEN = { farm: 58, windmill: 34, watch: 20 }; // m: these want open land this far round them
// what stands by a road: [the kit, how likely] by the land; off: m from the carriageway to the kit's middle
const BY_ROAD = {
  hope: [['wayside', 2], ['cart', 1.5], ['shrine', 1.5], ['well', 1], ['grove', 2], ['homestead', 3], ['fields', 3], ['stones', 1], ['woodcut', 1.5], ['rocks', 2], ['resting', 2], ['pasture', 1.6]],
  meadows: [['wayside', 2], ['cart', 1.5], ['shrine', 1.5], ['well', 1], ['grove', 1.5], ['homestead', 2.5], ['fields', 5], ['stones', 1], ['woodcut', 1.2], ['rocks', 2], ['resting', 2], ['pasture', 2.2]],
  woods: [['wayside', 2], ['cart', 1.5], ['shrine', 1.5], ['well', 0.7], ['grove', 1], ['homestead', 1.5], ['fields', 1], ['stones', 2], ['woodcut', 2.5], ['rocks', 2.5], ['resting', 1.5], ['pasture', 0.8]],
  wood: [['wayside', 2], ['cart', 2], ['shrine', 2], ['stones', 2], ['well', 1], ['homestead', 1.5], ['woodcut', 3], ['rocks', 2]], // (under the forest, whatever the land)
};
const ROADSIDE = {
  wayside: [wayside, 4.2, 5.5], cart: [cart, 6.5, 9], shrine: [shrine, 8, 12], well: [wellKit, 7, 10], grove: [grove, 16, 24], homestead: [homestead, 15, 26], fields: [fields, 10, 14], stones: [stones, 9, 14],
  woodcut: [woodcut, 6, 10], rocks: [rocks, 7, 12], resting: [resting, 6.5, 9], pasture: [pasture, 9, 14],
};
// the kits a trail leads between (island-kit-plans.js trail): what is worth walking to across the meadow
const TRAILS = new Set(['farm', 'homestead', 'fields', 'pasture', 'orc-camp', 'wolf-den', 'ruin', 'wisp-stones', 'windmill', 'watch', 'henge', 'hermit', 'ghost', 'circle', 'hill-ruin', 'shrine', 'well', 'grove', 'stones', 'woodcut', 'resting', 'rocks']);

/** Lays every kit of the map. kit(kind, x, z, q, n, o): a kit to be laid (island-kits.js), n: its own number (its luck's). */
export function layKits(env, kit) {
  const { W, G } = env, zone = (x, z) => env.dressed.has(env.landAt(x, z));
  // a plan tried at a place and a little off it, turned to the road first and then the other ways, until it is laid
  const lay = (name, plan, x, z, n, o = {}) => {
    const q0 = facing(env, x, z, 620, n);
    let t = 0;
    for (const [dx, dz] of o.spots || [[0, 0], [16, 0], [-16, 0], [0, 16], [0, -16], [26, 26], [-26, -26], [26, -26], [-26, 26]])
      for (const turn of o.turns || [0, 1, 3, 2]) {
        const k = kit(name, x + dx, z + dz, q0 + turn, n * 64 + t++, o);
        plan(k, env);
        const set = k.commit();
        if (set) return set;
      }
    return null;
  };

  // the open place nearest a point: no forest within r m of it, dry; looked for in rings out to `far` m (null: none)
  const openBy = (x, z, r, far = 520) => {
    const open = (px, pz) => env.dry(px, pz) && W.placeBy(px, pz) > r && [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]].every(([a, b]) => W.forest.depth(px + a * r, pz + b * r) <= 0);
    if (open(x, z)) return { x, z };
    for (let d = 40; d <= far; d += 40)
      for (let a = 0; a < 12; a++) {
        const px = x + sin((a / 12) * TAU) * d, pz = z + cos((a / 12) * TAU) * d;
        if (zone(px, pz) && open(px, pz) && !env.taken(px, pz, 90, 60)) return { x: px, z: pz };
      }
    return null;
  };

  // ---- 0. the meadow's own ground, under every kit: swards of a deeper and of a sunnier green, drifts of buttercups
  // and of daisies (the open meadow is not one lawn; no kit, nothing that stands)
  const M = KITS.meadow;
  for (let gi = -Math.ceil(W.edge / M.every); gi < W.edge / M.every; gi++)
    for (let gj = -Math.ceil(W.edge / M.every); gj < W.edge / M.every; gj++) {
      const luck = kit('meadow', 0, 0, 0, 90000 + ((gi * 977 + gj) & 0xfffff)).R, x = (gi + luck()) * M.every, z = (gj + luck()) * M.every, roll = luck(), r = M.r[0] + (M.r[1] - M.r[0]) * luck();
      if (roll > M.share || !zone(x, z) || !env.dry(x, z, 0.6) || [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => W.forest.depth(x + a * r, z + b * r) > 0) || !W.roadClear(x, z, r + 2) || W.placeBy(x, z) < r + 4) continue;
      let kind = M.kinds[0][0];
      for (let pick = luck() * M.kinds.reduce((m, q) => m + Number(q[1]), 0), i = 0; i < M.kinds.length; i++) if ((pick -= Number(M.kinds[i][1])) < 0) { kind = M.kinds[i][0]; break; }
      env.ground({ t: 'disc', kind, x, z, r: kind === 'buttercups' || kind === 'daisies' ? r * 0.55 : r });
    }
  // ---- 0b. a town's gate and its wall (before its dress: what the place puts round its lot keeps clear of them)
  townGates(env, kit);
  // ---- 1. the places' dress, all over the island
  W.sites.forEach((s, i) => {
    if (s.town) return; // (a lot Город Надежды has taken: the town's own dress, hope-town.js)
    const k = kit('place', s.x, s.z, quarterTo(s.nx, s.nz), 1000 + i, { place: s });
    dressPlace(env, k, s);
    k.commit();
  });
  layStops(env, kit); // ---- 1b. the first zone's stops at their lanes' ends (island-stops.js): before everything laid by rule
  layGlens(env, kit); // ---- 1c. the glens and the quiet nooks by the start's place (glen-kits.js): the same
  // ---- 2. the plan's points
  const nth = {};
  G.pois.forEach((p, i) => {
    const plan = AT_POI[p.kind];
    if (!plan || !zone(p.x, p.z)) return;
    const [name, fn] = plan((nth[p.kind] = (nth[p.kind] || 0) + 1) - 1);
    const at = OPEN[name] ? openBy(p.x, p.z, OPEN[name]) || p : p; // (a farm, a mill: on open land by its point)
    const set = lay(name, fn, at.x, at.z, 2000 + i, p.kind === 'race' ? { spots: [[0, 0]], turns: [0], at: 'poi' + i } : { at: 'poi' + i }) ||
      (name === 'farm' ? lay(name, (k, e) => farm(k, e, KITS.farm.steep), at.x, at.z, 2000 + i, { at: 'poi' + i }) : null);
    // a farm's patchwork of fields beyond its own, on the side away from the road
    if (set && name === 'farm') {
      const by = W.roadNear(set.x, set.z, 620), ax = by ? (set.x - by.x) / (by.d || 1) : 0, az = by ? (set.z - by.z) / (by.d || 1) : 1;
      for (const turn of [0, 0.9, -0.9]) {
        const c = cos(turn), g = sin(turn), x = set.x + (ax * c - az * g) * (set.r + 45), z = set.z + (az * c + ax * g) * (set.r + 45);
        if (zone(x, z) && !env.taken(x, z, 70, 40) && lay('fields', fields, x, z, 2500 + i * 4 + (turn > 0 ? 1 : turn < 0 ? 2 : 0), { spots: [[0, 0], [20, 0], [-20, 0], [0, 20], [0, -20]] })) break;
      }
      // and a windmill on the highest open ground near it, if none stands within sight of it yet
      if (!env.sets.some(q => q.kind === 'windmill' && hypot(q.x - set.x, q.z - set.z) < KITS.farm.far)) {
        let best = null;
        for (let a = 0; a < 16; a++)
          for (const far of [set.r + 60, set.r + 110, set.r + 160]) {
            const x = set.x + sin((a / 16) * TAU) * far, z = set.z + cos((a / 16) * TAU) * far;
            if (!zone(x, z) || !env.dry(x, z) || W.forest.depth(x, z) > 0 || !W.roadClear(x, z, 40) || env.taken(x, z, 90, 60)) continue;
            const h = W.heightAt(x, z);
            if (!best || h > best.h) best = { x, z, h };
          }
        if (best) lay('windmill', windmill, best.x, best.z, 2600 + i, { spots: [[0, 0], [12, 0], [-12, 0], [0, 12], [0, -12]] });
      }
    }
  });
  // ---- 3. the packs' homes
  W.packs.forEach((p, i) => {
    const plan = AT_PACK[p.kind];
    if (plan && zone(p.x, p.z)) lay(plan[0], plan[1], p.x, p.z, 4000 + i, { spots: [[0, 0]], turns: [0, 1, 2, 3], at: 'pack' + i });
  });
  // ---- 4. the coast: a pier by each place of the dressed lands within reach of the sea
  W.sites.forEach((s, i) => zone(s.x, s.z) && pier(env, kit, s, 9000 + i));
  // ---- 5. the heights by the Tract: a windmill, a watchtower, in turn
  const H = KITS.hill, tract = W.roads.find(r => r.id === 'tract');
  for (let s = H.every / 2, n = 0; tract && s < tract.len[tract.len.length - 1]; s += H.every, n++) {
    let i = 0;
    while (i < tract.len.length - 1 && tract.len[i] < s) i++;
    const [rx, rz] = tract.pts[i];
    let best = null, flat = null; // (the best top; the best open ground if there is no top)
    for (let dx = -H.far; dx <= H.far; dx += 40)
      for (let dz = -H.far; dz <= H.far; dz += 40) {
        const x = rx + dx, z = rz + dz, by = W.roadNear(x, z, H.far);
        if (!by || by.d < H.near || !zone(x, z) || !env.dry(x, z) || W.forest.depth(x, z) > 0 || env.taken(x, z, 260, 120)) continue;
        const h = W.heightAt(x, z), top = [[30, 0], [-30, 0], [0, 30], [0, -30]].every(([a, b]) => W.heightAt(x + a, z + b) <= h + 0.5);
        if (top && h - tract.hs[i] >= H.rise && (!best || h > best.h)) best = { x, z, h };
        if (!flat || h > flat.h) flat = { x, z, h };
      }
    best = best || flat;
    if (best) lay(n % 2 ? 'watch' : 'windmill', n % 2 ? watch : windmill, best.x, best.z, 8000 + n, { spots: [[0, 0], [10, 0], [-10, 0], [0, 10], [0, -10]] });
  }
  // ---- 5b. the rises of the zone: a ring of standing stones or the ruin of a keep on each top that stands clear of the land round it
  const T = KITS.tops;
  for (let gi = -Math.ceil(W.edge / T.every), n = 0; gi < W.edge / T.every; gi++)
    for (let gj = -Math.ceil(W.edge / T.every); gj < W.edge / T.every; gj++) {
      const cx = (gi + 0.5) * T.every, cz = (gj + 0.5) * T.every;
      if (!zone(cx, cz)) continue;
      let top = null;
      for (let a = -2; a <= 2; a++)
        for (let b = -2; b <= 2; b++) {
          const x = cx + a * T.every * 0.2, z = cz + b * T.every * 0.2, h = W.heightAt(x, z);
          if (!top || h > top.h) top = { x, z, h };
        }
      const { x, z, h } = top;
      if (!zone(x, z) || !env.dry(x, z) || W.forest.depth(x, z) > 0 || !W.roadClear(x, z, T.road) || env.taken(x, z, T.apart, 60)) continue;
      let low = Infinity;
      for (let a = 0; a < 8; a++) low = Math.min(low, h - W.heightAt(x + sin((a / 8) * TAU) * T.round, z + cos((a / 8) * TAU) * T.round));
      if (low < T.rise) continue;
      const ruin = n++ % 3 === 1;
      lay(ruin ? 'hill-ruin' : 'circle', ruin ? hillRuin : circle, x, z, 7000 + gi * 211 + gj, { spots: [[0, 0], [8, 0], [-8, 0], [0, 8], [0, -8]] });
    }
  // ---- 7 (laid last, below). the open land: a copse here and there
  const copses = () => {
    const O = KITS.open, luck = kit('open', 0, 0, 0, 59999).R, n = Math.floor(W.edge / O.every);
    let c = 0;
    for (let gi = -n; gi < n; gi++)
      for (let gj = -n; gj < n; gj++) {
        const x = (gi + 0.15 + 0.7 * luck()) * O.every, z = (gj + 0.15 + 0.7 * luck()) * O.every, roll = luck();
        c++;
        if (roll > O.share || !zone(x, z) || !env.dry(x, z, O.over) || W.forest.depth(x, z) > 0 || !W.roadClear(x, z, O.off) || env.taken(x, z, O.apart, O.place)) continue;
        if (Math.abs(W.heightAt(x + 8, z) - W.heightAt(x - 8, z)) > O.slope * 16 || Math.abs(W.heightAt(x, z + 8) - W.heightAt(x, z - 8)) > O.slope * 16) continue;
        // a copse, a lone tree or a hedgerow, by the shares of KITS.open.mix
        const t = luck(), kind = t < O.mix[0] ? 'copse' : t < O.mix[0] + O.mix[1] ? 'lone' : 'hedge';
        const k = kit(kind, x, z, Math.floor(luck() * 4), 60000 + c);
        (kind === 'copse' ? copse : kind === 'lone' ? lone : hedge)(k, env);
        k.commit();
      }
  };
  // ---- 6. the roads: something every so far, on one side or the other
  W.roads.forEach((rd, ri) => {
    if (rd.rail) return;
    const luck = kit('road', 0, 0, 0, 20000 + ri).R, total = rd.len[rd.len.length - 1];
    for (let s = 40 + luck() * 120, n = 0; s < total - 30; s += R.every[0] + luck() * (R.every[1] - R.every[0]), n++) {
      let i = 0;
      while (i < rd.len.length - 1 && rd.len[i] < s) i++;
      const [x, z] = rd.pts[i], [tx, tz] = rd.tan[i], roll = luck(), first = luck() < 0.5 ? 1 : -1;
      if (rd.deck[i] || !zone(x, z)) continue;
      const mix = BY_ROAD[W.forest.depth(x - tz * first * 20, z + tx * first * 20) > 0 ? 'wood' : landKey(env, x, z)], sum = mix.reduce((m, q) => m + q[1], 0);
      let pick = roll * sum, name = mix[0][0];
      for (const [key, share] of mix) if ((pick -= share) < 0) { name = key; break; }
      const [fn, lo, hi] = ROADSIDE[name];
      for (let t = 0, done = false; t < R.tries && !done; t++) {
        const side = t % 2 ? -first : first, off = rd.w / 2 + lo + (hi - lo) * (t / R.tries), along = (t >> 1) * 22 * (t % 4 < 2 ? 1 : -1);
        const px = x + tx * along - tz * side * off, pz = z + tz * along + tx * side * off;
        if (!zone(px, pz) || env.taken(px, pz)) continue;
        const q = quarterTo(x + tx * along - px, z + tz * along - pz), k = kit(name, px, pz, q, 30000 + ri * 2000 + n * 8 + t);
        fn(k, env);
        done = !!k.commit();
      }
    }
  });
  // ---- 6a. the roads again: where a stretch of `gap` m has nothing within sight of it, something small by its middle
  /** @type {[string, (k: any, env: any) => any][]} */
  const FILL = [['rocks', rocks], ['resting', resting], ['woodcut', woodcut], ['shrine', shrine], ['stones', stones], ['wayside', wayside]];
  W.roads.forEach((rd, ri) => {
    if (rd.rail) return;
    const luck = kit('gap', 0, 0, 0, 24000 + ri).R, total = rd.len[rd.len.length - 1];
    let last = 0, n = 0;
    for (let i = 0; i < rd.pts.length; i++) {
      const [x, z] = rd.pts[i];
      if (!zone(x, z) || rd.deck[i] || env.near(x, z, R.sight) || W.placeBy(x, z) < R.sight) {
        last = rd.len[i];
        continue;
      }
      if (rd.len[i] - last < R.gap || rd.len[i] > total - 40) continue;
      // (the middle of the bare stretch so far, on one side or the other)
      const [tx, tz] = rd.tan[i], pick = FILL[Math.floor(luck() * FILL.length)], back = R.gap / 2;
      let done = false;
      for (let t = 0; t < 12 && !done; t++) {
        // (the kit drawn first, then the boulders, which stand on any slope the land has)
        const side = t % 2 ? -1 : 1, along = -back + ((t >> 1) % 3) * 22, off = rd.w / 2 + 8 + (t >> 2) * 7, px = x + tx * along - tz * side * off, pz = z + tz * along + tx * side * off, [name, fn] = t < 6 ? pick : FILL[0];
        if (!zone(px, pz) || env.taken(px, pz, 45, 40)) continue;
        const k = kit(name, px, pz, quarterTo(x + tx * along - px, z + tz * along - pz), 25000 + ri * 400 + n++);
        fn(k, env);
        done = !!k.commit();
      }
      last = rd.len[i]; // (tried once: the next stretch is measured from here)
    }
  });
  // ---- 6b. where two roads meet: a signpost in a corner between them
  W.roads.forEach((rd, ri) => {
    if (rd.rail) return;
    for (const e of [0, rd.pts.length - 1]) {
      const [jx, jz] = rd.pts[e];
      if (!zone(jx, jz)) continue;
      for (const other of W.roads) {
        if (other === rd || other.rail) continue;
        let best = Infinity, bi = 0;
        for (let i = 0; i < other.pts.length; i++) {
          const d = hypot(other.pts[i][0] - jx, other.pts[i][1] - jz);
          if (d < best) (best = d), (bi = i);
        }
        if (best > other.w / 2 + 10) continue;
        // the arms that leave the meeting: this road, and the other each way; a corner between two of them, the widest first
        const [ix, iz] = e ? rd.tan[e] : rd.tan[0], into = e ? [-ix, -iz] : [ix, iz], [ox, oz] = other.tan[bi];
        const arms = [into, [ox, oz], [-ox, -oz]].map(([x, z]) => atan2(x, z)).sort((p, q) => p - q), corners = [];
        for (let a = 0; a < 3; a++) {
          const lo = arms[a], hi = a < 2 ? arms[a + 1] : arms[0] + TAU;
          corners.push([(lo + hi) / 2, hi - lo]);
        }
        corners.sort((p, q) => q[1] - p[1]);
        for (const [mid, wide] of corners) {
          const far = Math.max(rd.w, other.w) / 2 + 5.5 + 4 / Math.max(0.3, sin(wide / 2)), x = jx + sin(mid) * far, z = jz + cos(mid) * far;
          if (env.taken(x, z, 30, 20)) continue;
          if (lay('crossing', crossing, x, z, 50000 + ri * 4 + (e ? 1 : 0), { spots: [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]], turns: [0] })) break;
        }
        break;
      }
    }
  });
  // ---- 6c. the beaches of the zone: a strand of driftwood, a boat, nets, every so far
  const B = KITS.strand;
  for (let gi = -Math.ceil(W.edge / B.every); gi < W.edge / B.every; gi++)
    for (let gj = -Math.ceil(W.edge / B.every); gj < W.edge / B.every; gj++) {
      const luck = kit('strand', 0, 0, 0, 70000 + gi * 307 + gj).R, cx = (gi + 0.2 + 0.6 * luck()) * B.every, cz = (gj + 0.2 + 0.6 * luck()) * B.every;
      if (!zone(cx, cz) || luck() > B.share) continue;
      // (the sand here: dry, a little over the sea, the sea within reach)
      let at = null;
      for (let t = 0; t < 12 && !at; t++) {
        const x = cx + (luck() - 0.5) * B.every * 0.8, z = cz + (luck() - 0.5) * B.every * 0.8, h = W.heightAt(x, z);
        if (h > W.sea + 0.25 && h < W.sea + 1.6 && env.dry(x, z, 0.1) && W.roadClear(x, z, 8) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => W.seaAt(x + a * 40, z + b * 40))) at = { x, z };
      }
      if (at && !env.taken(at.x, at.z, 90, 40)) lay('strand', strand, at.x, at.z, 71000 + gi * 307 + gj, { spots: [[0, 0], [6, 0], [-6, 0]], turns: [0] });
    }
  layQuests(env, kit); // ---- 6c°. the taken village and the quest places (settle-places.js): before the second filling, which keeps off them
  layMore(env, kit); // ---- 6c'. the second filling: the forest's inside, the shores, the meadows' stories, the crests (island-kit-more.js)
  // ---- 6d. trails across the open land: from each kit worth walking to, to its nearest such neighbour
  const ends = env.sets.filter(q => !q.dress && TRAILS.has(q.kind) && zone(q.x, q.z)), paired = new Set();
  ends.forEach((q, i) => {
    let best = -1, bd = KITS.trail.far;
    ends.forEach((o, j) => {
      const d = hypot(o.x - q.x, o.z - q.z);
      if (j !== i && d < bd && d > KITS.trail.near) (bd = d), (best = j);
    });
    if (best < 0) return;
    const key = Math.min(i, best) * 100000 + Math.max(i, best);
    if (paired.has(key)) return;
    paired.add(key);
    trail(env, kit, q, ends[best], 80000 + i);
  });
  copses();
}
