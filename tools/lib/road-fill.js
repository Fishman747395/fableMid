// What the measure of the roads' fullness and the side roads' test share (tools/road-fill-bot.js, tools/side-roads-test.js;
// the task: tools/worldgen/ROAD-FILL-TASK.md): the places worth a look or a turn of the wheel, whether one is in sight
// from a point of the road (the land and the forest hide it), and a driver who presses the pedals of the Sim's own
// car along a line (never put from place to place). Deterministic: no clock, no luck.
import { Sim, NO_INPUT } from '../../shared/sim.js';
import { TICK } from '../../shared/config/core.js';
import { LANDS } from '../../shared/config/worldgen.js';

// The kinds of kits (W.kits.sets) that are a place and not a prop: BIG is seen from afar (a house, a tower, a mill, a
// ring of stones on a top), MID from nearer (a camp's tents, a den, a hut). Everything else by a road is a thing of
// the wayside (a bench, a cart, a stone): not what one turns the wheel for.
export const BIG = new Set(['windmill', 'watch', 'castle', 'lighthouse', 'hill-ruin', 'tower-ruin', 'henge', 'circle', 'farm', 'taken', 'hamlet', 'quest', 'gate', 'stop-inn', 'stop-keep', 'stop-tower', 'stop-shrine', 'stop-mill']);
export const MID = new Set(['orc-camp', 'wolf-den', 'ruin', 'wisp-stones', 'homestead', 'ghost', 'hermit', 'pier', 'wreck', 'hunter', 'woodcutter', 'lookout', 'shepherd', 'race']);
export const SIGHT = { big: 400, mid: 200, eye: 1.3, top: { big: 8, mid: 3 }, step: 10, wood: 40, cone: 1.92, road: 20 }; // m; cone: rad either side of her nose she looks (110 degrees)

/** The land's key at a point ('hope', 'meadows', ...). */
export function landOf(W, x, z) {
  const G = W.island, g = G.g, last = g.n - 1, c = Math.max(0, Math.min(last, Math.round((x + g.half) / g.cell))) + Math.max(0, Math.min(last, Math.round((z + g.half) / g.cell))) * g.n;
  return LANDS[G.land[c]].key;
}
/** Is a place reached by a road a car drives (no railway)? */
export const byRoad = (W, p) => {
  const by = W.roadNear(p.x, p.z, p.r + SIGHT.road);
  return !!by && !by.road.rail;
};
/** The places of the lands `lands`: {x, z, r, kind, name, tier: 'big' | 'mid', road: a car's road comes to it}. */
export function placesOf(W, lands = ['hope', 'meadows']) {
  const out = [], zone = p => lands.includes(landOf(W, p.x, p.z));
  for (const s of W.sites) if (zone(s)) out.push({ x: s.x, z: s.z, r: s.r, kind: 'site', name: s.name || s.key, tier: 'big' });
  for (const q of W.questPlaces || []) if (zone(q)) out.push({ x: q.x, z: q.z, r: q.r, kind: 'quest:' + q.kind, name: q.name, tier: 'mid' });
  for (const s of W.kits.sets) {
    if (!zone(s) || s.kind === 'place') continue;
    const tier = BIG.has(s.kind) ? 'big' : MID.has(s.kind) ? 'mid' : null;
    if (tier) out.push({ x: s.x, z: s.z, r: s.r, kind: s.kind, name: s.kind, tier });
  }
  for (const p of out) p.road = byRoad(W, p);
  // where a side road or a lane leaves another road: a fork with its signpost is itself a thing to turn to
  for (const rd of W.roads) {
    if (rd.rail || (rd.kind !== 'lane' && rd.kind !== 'side')) continue;
    for (const e of [rd.pts[0], rd.pts[rd.pts.length - 1]]) {
      const meets = W.roads.some(o => o !== rd && !o.rail && o.pts.some(q => Math.hypot(q[0] - e[0], q[1] - e[1]) < o.w / 2 + 8));
      if (meets && zone({ x: e[0], z: e[1] })) out.push({ x: e[0], z: e[1], r: 8, kind: 'fork:' + rd.kind, name: rd.id, tier: 'mid', road: true });
    }
  }
  return out;
}
/** Is the place seen from (x, z), her eye over the ground there? The land hides it, and the forest between. */
export function seen(W, x, z, p) {
  const d = Math.hypot(p.x - x, p.z - z), far = SIGHT[p.tier];
  if (d > far) return false;
  if (d < p.r + 15) return true;
  const y0 = W.groundAt(x, z) + SIGHT.eye, y1 = W.groundAt(p.x, p.z) + SIGHT.top[p.tier], n = Math.ceil(d / SIGHT.step);
  let wood = 0;
  for (let i = 1; i < n; i++) {
    const t = i / n, px = x + (p.x - x) * t, pz = z + (p.z - z) * t;
    if (W.groundAt(px, pz) > y0 + (y1 - y0) * t) return false;
    if (d * (1 - t) > p.r + 20 && W.forest.depth(px, pz) > 0) {
      if ((wood += d / n) > SIGHT.wood) return false;
    }
  }
  return true;
}

/** A road's points from where it is nearest `from` to where it is nearest `to` (or its end), with how far along. */
export function stretch(rd, from, to) {
  const near = p => rd.pts.reduce((b, q, i) => (Math.hypot(q[0] - p.x, q[1] - p.z) < Math.hypot(rd.pts[b][0] - p.x, rd.pts[b][1] - p.z) ? i : b), 0);
  const a = from ? near(from) : 0, b = to ? near(to) : rd.pts.length - 1, dir = b >= a ? 1 : -1, pts = [];
  for (let i = a; dir > 0 ? i <= b : i >= b; i += dir) pts.push(rd.pts[i]);
  return pts;
}

/**
 * Her car driven along a line by its pedals and wheel (a pure pursuit of a point ahead; slower into a bend), from the
 * line's first point. each(sec, car, sim, at): once a second of the game. Returns {arrived, secs, far, stuck: where it
 * hung {x, z, i} or null, off: the furthest it was from the line, m, hits: how many times it lost most of its speed at once}.
 * o: {cruise: m/s, most: s of game, near: m from the last point that is «arrived», sim}
 */
export function driveLine(W, line, o = {}) {
  const cruise = o.cruise || 30, sim = o.sim || quiet(W), c = sim.car, h = sim.hero, far = [0];
  for (let i = 1; i < line.length; i++) far.push(far[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const yaw = Math.atan2(line[1][0] - line[0][0], line[1][1] - line[0][1]);
  Object.assign(c, { x: line[0][0], z: line[0][1], yaw, y: W.floorAt(line[0][0], line[0][1], W.groundAt(line[0][0], line[0][1]) + 1), vx: 0, vz: 0, vy: 0, steer: 0, spin: 0, air: false });
  Object.assign(h, { inCar: true, x: c.x, z: c.z, y: c.y });
  const out = { arrived: false, secs: 0, far: 0, total: far[far.length - 1], stuck: null, off: 0, hits: 0 };
  let at = 0, mark = 0, markFar = 0, pv = 0;
  const most = (o.most || out.total / 4 + 60) / TICK;
  for (let step = 0; step < most; step++) {
    while (at < line.length - 1 && Math.hypot(line[at + 1][0] - c.x, line[at + 1][1] - c.z) <= Math.hypot(line[at][0] - c.x, line[at][1] - c.z)) at++;
    const v = Math.hypot(c.vx, c.vz), ahead = Math.max(9, Math.min(45, v * 0.8));
    let g = at;
    while (g < line.length - 1 && far[g] - far[at] < ahead) g++;
    // the bend ahead: the turn of the line over the next stretch she will cover in 2.5 s asks for a speed the tyres hold
    let k = g, turn = 0;
    while (k < line.length - 1 && far[k] - far[at] < Math.max(30, v * 2.5)) k++;
    if (k > at + 1) {
      const a0 = Math.atan2(line[at + 1][0] - line[at][0], line[at + 1][1] - line[at][1]), a1 = Math.atan2(line[k][0] - line[k - 1][0], line[k][1] - line[k - 1][1]);
      turn = Math.abs(Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0)));
    }
    const radius = turn > 0.02 ? (far[k] - far[at]) / turn : Infinity, want = Math.min(cruise, Math.max(7, Math.sqrt(7 * radius)), at >= line.length - 3 ? 6 : Infinity);
    const to = Math.atan2(line[g][0] - c.x, line[g][1] - c.z), err = Math.atan2(Math.sin(to - c.yaw), Math.cos(to - c.yaw));
    sim.step({ ...NO_INPUT, throttle: v < want - 0.5 ? 1 : v > want + 2 ? -0.6 : 0.15, steer: Math.max(-1, Math.min(1, err * 2.2)) });
    const v1 = Math.hypot(c.vx, c.vz);
    if (pv > 6 && v1 < pv * 0.5) (out.hits++, (out.hitAt ||= { x: c.x, z: c.z }));
    pv = v1;
    out.far = far[at];
    out.off = Math.max(out.off, Math.hypot(line[at][0] - c.x, line[at][1] - c.z));
    if (step % 60 === 59) (out.secs++, o.each && o.each(out.secs, c, sim, at));
    if (step - mark >= 5 / TICK) {
      if (out.far - markFar < 2 && at < line.length - 2) {
        out.stuck = { x: c.x, z: c.z, i: at };
        break;
      }
      (mark = step), (markFar = out.far);
    }
    if (Math.hypot(line[line.length - 1][0] - c.x, line[line.length - 1][1] - c.z) < (o.near || 8)) {
      out.arrived = true;
      break;
    }
  }
  return out;
}
/** A game with nobody about: no creatures, no invasions, no street life, no car but hers. */
export function quiet(W) {
  const sim = new Sim(W);
  sim.monsters.packs = [];
  sim.raid.next = Infinity;
  sim.life = Infinity;
  sim.cars = [sim.car];
  return sim;
}
/** Why a car hung at a place: what stands there. */
export function whyAt(W, x, z) {
  const why = [];
  for (const [dx, dz] of [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2], [3, 3], [-3, 3], [3, -3], [-3, -3]]) if (W.col.blocked(x + dx, z + dz, false, -Infinity)) { why.push('a wall'); break; }
  const near = (W.kits.list || []).filter(p => Math.hypot(p.x - x, p.z - z) < 6).map(p => p.kind);
  if (near.length) why.push('by ' + [...new Set(near)].join(', '));
  const tr = W.trees.cell(Math.floor(x / 64), Math.floor(z / 64)).trees.filter(t => Math.hypot(t.x - x, t.z - z) < 5);
  if (tr.length) why.push('a tree');
  const sl = W.slopeAt ? W.slopeAt(x, z) : 0;
  if (sl > 0.5) why.push('a slope of ' + sl.toFixed(2));
  if (W.waterAt(x, z) > W.groundAt(x, z)) why.push('water');
  return why.join('; ') || 'nothing found';
}
