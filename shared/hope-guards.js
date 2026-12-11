// The gate's defenders of Город Надежды (config/hope-guards.js; their posts: W.hopeWall.guards, hope-wall.js; drawn by
// client/hope-guards-view.js): heroes of the town at their posts before the gate. A creature that comes within their
// reach of the gate, or inside the wall, is theirs: one with a blade walks up to it and strikes, one with a bow or a
// spell sends it from the post; a blow takes a share of the creature's full health. Nobody goes for them, nothing
// hurts them. What they fell is hers (its things, its experience, a task's kill) only if she dealt most of it: they
// finish her fight, they do not farm for her.
// The game alone has them: the page fetches this after the game has begun and gives it to her game (sim.guards, `on`),
// as the field bosses. Online the creatures are the room's and the defenders only stand at their posts (PLAN.md).
//   sim.guards.list   [{cls, x, y, z, yaw, r, px, py, pz, pyaw: the post; up: it stands on a ledge (it never walks);
//                     foe: the creature's number it is after (0: none); swing: s into its blow, -1: none; cd; moving}]
//   sim.guards.shots  [{cls, x, y, z: where it left; id: the creature it flies to; t, T: s it has flown, of all}]
//   sim.guards.hits   the blows that landed of late, for the page: {n, tick, cls, x, y, z, dmg, fell}
// No luck at all: the same inputs give the same fight. No clock, no Math.random.
import { HOPE_GUARDS as G } from './config/hope-guards.js';
import { HERO, TICK } from './config/core.js';
import { MON } from './config/bestiary.js';
import { inWall } from './hope-wall.js';
import { goTo } from './monster-walk.js';
import { turnTo } from './hero.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const HITS = 12; // the blows kept for the page
const FAR = 160; // m from the gate: further, with every defender at the post, nothing is worked out

export class Guards {
  /** @param {import('./sim.js').Sim} sim */
  constructor(sim) {
    this.sim = sim;
    this.on = false; // they fight (the page's game alone sets it)
    const H = sim.world.hopeWall;
    /** @type {any[]} */
    this.list = (H ? H.guards : []).map(p => ({ cls: p.cls, x: p.x, y: p.y, z: p.z, yaw: p.yaw, r: HERO.r, px: p.x, py: p.y, pz: p.z, pyaw: p.yaw, up: p.up > 0, foe: 0, swing: -1, cd: 0, moving: false, stuck: 0, gain: Infinity, detour: 0, side: 1 }));
    /** @type {{cls:string, x:number, y:number, z:number, id:number, t:number, T:number}[]} */
    this.shots = [];
    /** @type {{n:number, tick:number, cls:string, x:number, y:number, z:number, dmg:number, fell:boolean}[]} */
    this.hits = [];
    this.struck = 0; // how many of their blows have landed in all
    /** What the defenders have dealt each creature they fight, by its number. @type {Record<number, number>} */
    this.took = {};
  }

  /** s a class's blow is wound up (the page lays its clip over it). */
  windOf(cls) {
    return G.blows[cls].wind;
  }

  /** One step of the defenders' fight. Before the creatures' step. */
  step(dt) {
    const sim = this.sim, W = sim.world, H = W.hopeWall, h = sim.hero;
    if (!H || !this.on || !this.list.length) return;
    const gate = H.gate.out, busy = this.shots.length > 0 || this.list.some(g => g.foe || g.swing >= 0 || g.moving);
    if (!busy && flat(h, gate) > FAR) return; // (the creatures live only round her: nobody is at the gate)
    // ---- whom they may fight: what lives, within their reach of the gate or inside the wall
    const foes = [];
    for (const m of sim.monsters.near) {
      if (m.dead || m.gone || m.dummy || m.shared || m.stand !== null) continue;
      const inside = inWall(W, m.x, m.z);
      if (inside || flat(m, gate) <= G.reach) foes.push({ m, inside });
    }
    for (const g of this.list) this.stepOne(g, foes, dt);
    // ---- what flies: it lands on the creature it was sent to, wherever that one has got to
    for (const s of this.shots) {
      if ((s.t += dt) < s.T) continue;
      const f = foes.find(q => q.m.id === s.id);
      if (f) this.strike(s.cls, f.m);
    }
    if (this.shots.some(s => s.t >= s.T)) this.shots = this.shots.filter(s => s.t < s.T);
    for (const id in this.took) if (!sim.monsters.near.some(m => m.id === +id && !m.dead)) delete this.took[id]; // (fallen, gone, or far away and whole again)
  }

  /** @param {any} g  a defender @param {{m:import('./monsters.js').Mon, inside:boolean}[]} foes */
  stepOne(g, foes, dt) {
    const W = this.sim.world, B = G.blows[g.cls], post = { x: g.px, z: g.pz };
    g.cd = Math.max(0, g.cd - dt);
    g.moving = false;
    // its foe: the one it has while that one may be fought, else the nearest it can come to (a blade within its
    // leash of the post; inside the wall anywhere) or reach from where it stands (a bow, a spell)
    const can = f => (B.speed ? flat(g, f.m) <= B.range + f.m.r : !g.up && (f.inside || flat(post, f.m) <= G.leash));
    let f = foes.find(q => q.m.id === g.foe && can(q));
    if (!f) {
      for (const q of foes) if (can(q) && (!f || flat(g, q.m) < flat(g, f.m))) f = q;
      g.foe = f ? f.m.id : 0;
      if (!f) g.swing = -1;
    }
    if (!f) {
      // (back to the post, and looking out again)
      if (!g.up && flat(g, post) > 0.3) goTo(W, g, g.px, g.pz, G.run, dt);
      else g.yaw += Math.max(-MON.turn * dt, Math.min(MON.turn * dt, turnTo(g.yaw, g.pyaw)));
      return;
    }
    const m = f.m, d = flat(g, m), reach = B.range + m.r + (B.speed ? 0 : g.r);
    const face = () => (g.yaw += Math.max(-MON.turn * 2 * dt, Math.min(MON.turn * 2 * dt, turnTo(g.yaw, Math.atan2(m.x - g.x, m.z - g.z)))));
    if (g.swing >= 0) {
      face();
      if ((g.swing += dt) < B.wind) return;
      g.swing = -1;
      g.cd = B.every;
      if (B.speed) this.shots.push({ cls: g.cls, x: g.x, y: g.y + HERO.h * 0.75, z: g.z, id: m.id, t: 0, T: Math.max(TICK, d / B.speed) });
      else if (d <= reach + MON.reach) this.strike(g.cls, m);
      return;
    }
    if (d <= reach) {
      face();
      if (g.cd <= 0) g.swing = 0;
    } else if (!g.up && !B.speed) goTo(W, g, m.x, m.z, G.run, dt);
    else face();
  }

  /** A defender's blow lands: a share of the creature's full health; felled, it is hers only if she dealt most of it. */
  strike(cls, m) {
    const sim = this.sim, lead = m.boss || m.field || m.grade >= 3, took = Math.min(m.hp, m.max * (lead ? G.boss : G.dmg));
    if (m.dead || took <= 0) return;
    m.hp -= took;
    m.hit = MON.flash;
    m.ail.sleep = 0;
    this.took[m.id] = (this.took[m.id] || 0) + took;
    this.hits.push({ n: ++this.struck, tick: sim.tick, cls, x: m.x, y: m.y + (m.lift || 0) + m.h * 0.6, z: m.z, dmg: took, fell: m.hp <= 0 });
    if (this.hits.length > HITS) this.hits.shift();
    if (m.hp <= 0) sim.monsters.fall(m, this.took[m.id] <= m.max * G.hers);
  }
}
