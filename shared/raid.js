// The invasions. Now and then a crowd of creatures of every tier comes into the city she is in, on a street not far
// from her, with a leader: a creature of a random kind grown to several times her height, with many times its
// kind's health, a harder blow, and a blow on a circle that is seen coming. The crowd knows where she is.
// The leader felled, the invasion is won (its thing and its card drop: loot.js); not felled in time, the crowd leaves.
import { rng } from './noise.js';
import { HERO } from './config/core.js';
import { RAID, SPECIES } from './config/bestiary.js';
import { roadsOf } from './roads.js';
import { kindsOf } from './monsters.js';
import { sees, levelIn } from './progress.js';

// the city a place is in: one of the old world's, or a real one (Warsaw, where the game is played); null: none
const cityAt = (W, x, z) => W.cityAt(x, z) || W.realCityAt(x, z);

export class Raid {
  /** @param {import('./sim.js').Sim} sim */
  constructor(sim) {
    this.sim = sim;
    this.random = rng(sim.world.seed ^ 0x4a1d);
    this.next = RAID.first; // s until the next invasion (Infinity: none will come)
    /** The invasion that is on, or null. left: s until the crowd leaves. @type {{city:string, boss:import('./monsters.js').Mon, mob:import('./monsters.js').Mon[], left:number} | null} */
    this.on = null;
    /** What is left of the last invasion, and for how long. @type {{mob:import('./monsters.js').Mon[], left:number} | null} */
    this.rest = null;
  }

  // a kind of a tier taken by the tiers' weights: of the tiers that are there for her (progress.js)
  kind(weights) {
    const open = Object.keys(weights).filter(t => sees(this.sim, t));
    let roll = this.random() * open.reduce((a, t) => a + weights[t], 0);
    const tier = open.find(t => (roll -= weights[t]) < 0) || 'D', kinds = kindsOf(tier);
    return kinds[Math.floor(this.random() * kinds.length)];
  }

  // a place on a street of her city, a little away from her; null: none found this time
  street(city) {
    const sim = this.sim, W = sim.world, h = sim.hero, X = roadsOf(W);
    for (let tries = 0; tries < 10; tries++) {
      const a = this.random() * Math.PI * 2, r = RAID.from[0] + this.random() * (RAID.from[1] - RAID.from[0]);
      const near = X.nearest(h.x + Math.cos(a) * r, h.z + Math.sin(a) * r, 40);
      if (!near) continue;
      const rd = W.roads[near[0]], [x, z] = rd.pts[near[1]];
      if ((rd.deck && rd.deck[near[1]]) || cityAt(W, x, z) !== city || W.col.blocked(x, z) || Math.hypot(x - h.x, z - h.z) < RAID.from[0] * 0.6) continue;
      return { x, z };
    }
    return null;
  }

  /** An invasion begins in the city she is in. False: she is in no city, or no street was found. */
  start() {
    const sim = this.sim, h = sim.hero, city = h.dead ? null : cityAt(sim.world, h.x, h.z), at = city && this.street(city);
    if (!at) return false;
    // (each of her level, as far as its tier's band allows; a game without levels: its tier's first)
    const lv = kind => (sim.levels ? levelIn(SPECIES[kind].tier, h.lvl) : undefined);
    const lead = this.kind(RAID.leader), S = SPECIES[lead];
    const boss = sim.monsters.add(lead, at.x, at.z, { raid: true, boss: true, k: (RAID.tall * HERO.h) / S.h, hp: RAID.hp, dmg: RAID.dmg, lv: lv(lead) });
    const mob = [];
    for (let n = Math.round(RAID.mob[0] + this.random() * (RAID.mob[1] - RAID.mob[0])); n > 0; n--) {
      const a = this.random() * Math.PI * 2, d = boss.r + 2 + this.random() * 10;
      const kind = this.kind(RAID.tiers);
      mob.push(sim.monsters.add(kind, at.x + Math.cos(a) * d, at.z + Math.sin(a) * d, { raid: true, lv: lv(kind) }));
    }
    this.on = { city: city.name, boss, mob, left: RAID.lasts };
    sim.tell('raid', { city: city.name, name: S.name });
    return true;
  }

  // it is over: the creatures left stay where they are, ordinary ones now, and are gone in a moment; the next
  // invasion is some way off
  end(kind) {
    const R = this.on, rest = [R.boss, ...R.mob].filter(m => !m.dead && !m.gone);
    for (const m of rest) Object.assign(m, { raid: false, home: { x: m.x, z: m.z }, foe: null });
    this.rest = { mob: rest, left: RAID.leave };
    this.sim.tell(kind, { city: R.city, name: SPECIES[R.boss.kind].name });
    this.on = null;
    this.next = RAID.every[0] + this.random() * (RAID.every[1] - RAID.every[0]);
  }

  /** A creature fell (monsters.js): the leader's fall wins the invasion. */
  fell(m) {
    if (this.on && m === this.on.boss) this.end('raidWon');
  }

  /** One step: the time to the next invasion runs; one that is on runs out. */
  step(dt) {
    if (this.rest && (this.rest.left -= dt) <= 0) {
      for (const m of this.rest.mob) m.gone = true;
      this.rest = null;
    }
    if (this.on) {
      if ((this.on.left -= dt) <= 0) this.end('raidGone');
    } else if ((this.next -= dt) <= 0 && !this.start()) this.next = RAID.retry;
  }
}
