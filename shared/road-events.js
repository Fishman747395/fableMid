// Small happenings on the first zone's roads (config/road-events.js ROAD_EVENTS): now and then, as she travels a road
// of the first zone, something waits a little way ahead of her by its side:
//   wreck    a broken-down car, creatures at it; felled, its boot is hers (a chest's loot: chests.js give)
//   ambush   a cart beset by creatures, its carter hiding by it; felled, he shares his load
//   wounded  a survivor sitting by the road, the creature that tore him a little off; felled, he gives what he has
// One at a time, and only by her: it begins when she has travelled far enough along the zone's roads since the last,
// on the road ahead of her; it is won when its creatures are felled (its reward, told), and over unmet when she has
// left it far behind (its creatures gone, nothing told). Its creatures are loose ones (monsters.js add, as an
// invasion's), of her level in their tier's band, only of a tier open to her (progress.js sees).
//   on      it happens (the game alone: the page sets it, as drops.on). Online the creatures are the room's, and a
//           happening of hers would be the room's to make (shared/protocol.js): not yet
//   it      the happening that is on, or won and lingering, or null: {n, kind, x, y, z, yaw: the road's way there,
//           at: {x, z, yaw}: where the carter stands (an ambush's; the wounded man sits at x, z), mobs, won: s it has lingered
//           since it was won (-1: not yet), left: s it has to be met}; the page draws its thing (client/road-view.js)
// Its luck is its own stream (rng(seed ^ SALT)): no other system's numbers move. No clock, no Math.random.
import { ROAD_EVENTS as R } from './config/road-events.js';
import { TICK } from './config/core.js';
import { LANDS } from './config/worldgen.js';
import { SPECIES } from './config/bestiary.js';
import { CHESTS } from './config/chests.js';
import { LEAD } from './config/dungeon.js';
import { isFree, floorAt } from './map.js';
import { sees, levelIn } from './progress.js';
import { give } from './chests.js';
import { rng } from './noise.js';

const SALT = 0x40ade, STEP = Math.max(1, Math.round(R.look / TICK)), KINDS = Object.keys(R.kinds);
const between = (r, k) => r[0] + (r[1] - r[0]) * k;

export class RoadEvents {
  /** @param {import('./sim.js').Sim} sim */
  constructor(sim) {
    this.sim = sim;
    this.on = false;
    this.random = rng((sim.world.seed ^ SALT) >>> 0);
    /** @type {{n:number, kind:string, x:number, y:number, z:number, yaw:number, at:{x:number, z:number, yaw:number} | null, mobs:import('./monsters.js').Mon[], won:number, left:number} | null} */
    this.it = null;
    this.n = 0; // how many have begun (a happening's number: the page knows it by it)
    this.next = between(R.every, this.random()); // m of the zone's roads still to travel before the next one
    this.was = null; // where she was at the last look (the way she goes)
  }

  /** One step: now and then a look: the happening that is on is won or left behind; with none on, her way is counted. */
  step() {
    const sim = this.sim;
    if (!this.on || sim.tick % STEP) return;
    const h = sim.hero, it = this.it, dt = STEP * TICK;
    if (it) {
      if (it.won >= 0) return void ((it.won += dt) > R.linger && (this.it = null));
      if (it.mobs.every(m => m.dead || m.gone)) return this.win(it);
      if (Math.hypot(h.x - it.x, h.z - it.z) > R.far || (it.left -= dt) <= 0) return this.end(it);
      return;
    }
    const was = this.was, W = sim.world;
    this.was = { x: h.x, z: h.z };
    if (!was || h.dead) return;
    const dx = h.x - was.x, dz = h.z - was.z, d = Math.hypot(dx, dz);
    if (d < 0.5 || d > 200 || !this.zone(h.x, h.z)) return; // (standing; or put far off at once: a portal, a rising)
    const by = W.roadNear(h.x, h.z, R.near + 10);
    if (!by || by.edge > R.near || by.road.rail) return;
    if ((this.next -= d) > 0) return;
    if (!this.begin(by, dx / d, dz / d)) this.next = 40; // (no room ahead here: a little further on)
  }

  // is a place in the first zone's lands?
  zone(x, z) {
    const G = this.sim.world.island;
    if (!G) return false;
    const g = G.g, at = v => Math.max(0, Math.min(g.n - 1, Math.round((v + g.half) / g.cell)));
    const L = LANDS[G.land[at(x) + at(z) * g.n]];
    return !!L && R.lands.includes(L.key);
  }

  /** A happening begins on the road ahead of her (by: the road's nearest point to her; dx, dz: the way she goes). False: no room. */
  begin(by, dx, dz) {
    const sim = this.sim, W = sim.world, luck = this.random;
    // ---- along the road the way she goes, step by step onto the road again, `ahead` m on
    let x = by.x, z = by.z, tx = by.tx, tz = by.tz;
    if (tx * dx + tz * dz < 0) (tx = -tx), (tz = -tz);
    for (let far = 0, want = between(R.ahead, luck()); far < want; far += 15) {
      const on = W.roadNear(x + tx * 15, z + tz * 15, 20);
      if (!on || on.road !== by.road) return false;
      const k = on.tx * tx + on.tz * tz < 0 ? -1 : 1;
      (x = on.x), (z = on.z), (tx = on.tx * k), (tz = on.tz * k);
    }
    // ---- off its edge on one side (or the other), on dry free ground out of every place
    const kind = this.pick(luck()), K = R.kinds[kind], side0 = luck() < 0.5 ? 1 : -1, off = by.road.w / 2 + between(R.off, luck());
    for (const side of [side0, -side0]) {
      const px = x - tz * side * off, pz = z + tx * side * off, y = W.surfaceAt(px, pz);
      if (!this.zone(px, pz) || W.seaAt(px, pz) || W.waterAt(px, pz) > y - 0.3 || W.zoneAt(px, pz) === 'village' || !isFree(W, px, pz, 3, y) || !W.roadClear(px, pz, 4)) continue;
      if (W.hopeWall && Math.hypot(px - W.hopeWall.x, pz - W.hopeWall.z) < W.hopeWall.out + R.gate) continue; // (not before a walled town's gate, nor under its wall: the way to it is the safe one)
      if (W.packs && W.packs.some(p => Math.abs(p.x - px) < R.apart && Math.abs(p.z - pz) < R.apart && Math.hypot(p.x - px, p.z - pz) < R.apart)) continue;
      const kinds = this.kinds(px, pz);
      if (!kinds.length) return false;
      const yaw = Math.atan2(tx, tz), it = { n: ++this.n, kind, x: px, y: floorAt(W, px, pz, y), z: pz, yaw, at: null, mobs: [], won: -1, left: R.life };
      // (the carter: by his cart, on the road's side of it, looking at the road; the wounded man sits at the place itself)
      if (kind === 'ambush') it.at = { x: px + tz * side * 2.2, z: pz - tx * side * 2.2, yaw: Math.atan2(tz * side, -tx * side) };
      // (its creatures round it: a wounded man's one further off the road, the others all round the thing)
      const n = Math.round(between(K.n, luck()));
      for (let i = 0; i < n; i++) {
        const a = kind === 'wounded' ? Math.atan2(-tz * side, tx * side) + (luck() - 0.5) : (i / n) * Math.PI * 2 + luck(), d = between(K.ring, luck());
        const mx = px + Math.sin(a) * d, mz = pz + Math.cos(a) * d, mk = kinds[Math.floor(luck() * kinds.length)], tier = SPECIES[mk].tier;
        it.mobs.push(sim.monsters.add(mk, mx, mz, { home: { x: mx, z: mz }, grade: i < K.lead ? LEAD : 0, lv: sim.levels ? levelIn(tier, sim.hero.lvl) : undefined }));
      }
      this.it = it;
      sim.tell('road', { what: 'begin', of: kind, x: px, z: pz });
      return true;
    }
    return false;
  }

  // a kind of happening by the kinds' shares
  pick(r) {
    let roll = r * KINDS.reduce((a, k) => a + R.kinds[k].share, 0);
    return KINDS.find(k => (roll -= R.kinds[k].share) < 0) || KINDS[0];
  }

  // the kinds of creature of the land at a place that are there for her (not by the coast nor in the foothills)
  kinds(x, z) {
    const G = this.sim.world.island, g = G.g, at = v => Math.max(0, Math.min(g.n - 1, Math.round((v + g.half) / g.cell)));
    return LANDS[G.land[at(x) + at(z) * g.n]].kinds.filter(([k, where]) => !where && sees(this.sim, SPECIES[k].tier)).map(([k]) => k);
  }

  /** Its creatures are felled: its reward is hers (a chest's loot, rolled by its own stream), told; it lingers a while. */
  win(it) {
    const sim = this.sim, K = R.kinds[it.kind], m = it.mobs[0], tier = SPECIES[m.kind].tier, row = CHESTS.rare[['D', 'C', 'B', 'A', 'S'].indexOf(tier)];
    let roll = this.random(), rare = 0;
    while (rare < row.length - 1 && (roll -= row[rare]) >= 0) rare++;
    rare = Math.min(row.length - 1, rare + K.up);
    it.won = 0;
    it.mobs = [];
    sim.tell('road', { what: 'won', of: it.kind, x: it.x, z: it.z });
    // (the reward as a chest's, by the thing: its number below every chest's, its own for each happening)
    give(sim, { x: it.x, y: it.y, z: it.z, yaw: it.yaw, by: 'road', lv: m.lv, tier, id: -it.n, key: -1, g: 0, rare }, 0);
    this.next = between(R.every, this.random());
  }

  // over unmet: its creatures are gone, nothing is told
  end(it) {
    for (const m of it.mobs) if (!m.dead) m.gone = true;
    this.it = null;
    this.next = between(R.every, this.random());
  }
}
