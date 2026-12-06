// How a player that is a program runs and fights, by the Sim's inputs only, as the keys would (the pace-bot that
// measures the first zone, tools/lib/pace-bot.js; the autopilot that plays on the stream, shared/autopilot.js): it
// runs along a way found on the map (bot-ways.js), looks for it anew and jumps when it gets nowhere; in a fight it
// strikes the nearest that is after it (the archer from afar, her arrows led to where the creature will be; the
// blade close), casts its class's spells when they pay, rolls out of a trick wound up at it, and runs from a fight it
// is losing. What to go for, when to rest and what to do between fights is the player's own (the subclass).
// No luck and no clock: the same game and the same choices give the same keys, step for step.
import { NO_INPUT } from './sim.js';
import { TICK, SPELLS } from './config/core.js';
import { SPECIES, FEATS } from './config/bestiary.js';
import { ARCHER } from './config/classes.js';
import { BOT } from './config/bot.js';
import { spellOpen } from './progress.js';
import { reach } from './archer.js';
import { Ways } from './bot-ways.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const yawTo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);

export class Player {
  /** @param {import('./sim.js').Sim} sim  her game */
  constructor(sim) {
    this.sim = sim;
    this.ways = new Ways(sim.world);
    this.mode = 'go'; // what she does now (the subclass's words; 'fight' and 'flee' are this class's)
    /** @type {any} where she goes: {x, z} */
    this.goal = null;
    /** @type {{x:number, z:number}[] | null} the points of her way to the goal */
    this.way = null;
    this.at = 0; // the point of it she runs to
    /** @type {import('./sim.js').Input} her keys of the step */
    this.inp = NO_INPUT;
    this.n = 0; // steps played
    this.check = { x: sim.hero.x, z: sim.hero.z, t: 0 }; // where she was when it was last looked whether she gets on
    this.lastPos = new Map(); // a creature's number → where it was at the last decision (to lead her arrows)
    this.side = 1; // which way she rolls out of a trick
  }

  /**
   * Is this creature after her? Alone a creature names whom it goes for; online the room's creature says only that it
   * goes for somebody (protocol.js readMon: `shared`), and near her that is taken to be her.
   * @param {any} m
   */
  after(m) {
    return m.foe === 'hero' || (!!m.shared && !!m.foe && flat(m, this.sim.hero) < BOT.after);
  }

  // she runs along her way to a goal (found anew when she gets nowhere)
  toward(goal, near, run = true) {
    const sim = this.sim, h = sim.hero;
    if (flat(h, goal) < near) return void (this.inp = NO_INPUT);
    if (!this.way) {
      this.way = this.ways.find(h, goal) || [{ x: goal.x, z: goal.z }];
      this.at = 0;
      this.check = { x: h.x, z: h.z, t: this.n };
    }
    while (this.at < this.way.length - 1 && flat(h, this.way[this.at]) < 2.5) this.at++;
    const p = this.way[this.at];
    let dx = p.x - h.x, dz = p.z - h.z;
    if (this.n - this.check.t > BOT.stuck / TICK) {
      if (Math.hypot(h.x - this.check.x, h.z - this.check.z) < 3) {
        // (she got nowhere: a jump and the way looked for again)
        this.way = null;
        this.side = -this.side;
        this.inp = { ...NO_INPUT, mx: dz * this.side, mz: -dx * this.side, run, jump: true, aim: h.yaw };
        this.check = { x: h.x, z: h.z, t: this.n };
        return;
      }
      this.check = { x: h.x, z: h.z, t: this.n };
    }
    this.inp = { ...NO_INPUT, mx: dx, mz: dz, run, aim: Math.atan2(dx, dz) };
  }

  // ---- running from a fight she is losing: away from them, past their leash, then rest
  flee(foes) {
    const sim = this.sim, h = sim.hero;
    this.mode = 'flee';
    let cx = 0, cz = 0;
    for (const m of foes) (cx += m.x), (cz += m.z);
    cx /= foes.length;
    cz /= foes.length;
    let dx = h.x - cx, dz = h.z - cz;
    const d = Math.hypot(dx, dz) || 1;
    dx /= d;
    dz /= d;
    // (where she runs to: 40 m on, the way there free)
    const to = { x: h.x + dx * 40, z: h.z + dz * 40 };
    if (!this.goal || flat(this.goal, to) > 25 || this.goal.flee !== true) (this.goal = { ...to, flee: true }), (this.way = null);
    this.toward(this.goal, 2);
    if (h.dashCd === 0) this.inp = { ...this.inp, dash: true };
  }

  // ---- the fight
  fight(foes) {
    const sim = this.sim, h = sim.hero;
    this.way = null;
    this.goal = null;
    // her target: the nearest that is after her, else the nearest of the pack
    const after = foes.filter(m => this.after(m));
    const t = (after.length ? after : foes).reduce((a, m) => (flat(m, h) < flat(a, h) ? m : a));
    const d = flat(t, h), aim = this.lead(t, d);
    const close = after.filter(m => flat(m, h) < m.r + 2.4);
    // (out of a trick wound up at her: a roll aside)
    const trick = after.find(m => m.feat >= 0 && ((m.featAt && Math.hypot(m.featAt.x - h.x, m.featAt.z - h.z) < 3.5) || (SPECIES[m.kind].feat === 'slam' && flat(m, h) < FEATS.slam.r + 1)));
    if (trick && h.rollCd === 0 && !h.spell) {
      this.side = -this.side;
      return void (this.inp = { ...NO_INPUT, roll: this.side, aim: yawTo(h, trick) });
    }
    // (her bow aimed up or down at its middle too, as the page aims it from the middle of the screen: client/aim.js)
    const tilt = Math.atan2(t.y + (t.lift || 0) + t.h / 2 - (h.y + ARCHER.arrow.chest), Math.max(d, 0.5));
    // (a creature under the brow of a hill or over it: the ground stands between her bow and it and every arrow goes
    // into the earth; she goes to it until it is in sight, and does not stand and shoot the slope)
    const inp = { ...NO_INPUT, aim, tilt, attack: true };
    if (h.cls === 'archer') this.archer(inp, t, d, foes, after, close);
    else this.blade(inp, t, d, foes, after, close);
    this.inp = inp;
    for (const m of foes) this.lastPos.set(m.id, { x: m.x, z: m.z });
  }
  // is the ground in her arrow's way from her chest to creature `t`'s middle? (archer.js reach, the land only: what stops it stops her shot)
  hidden(h, t, d) {
    const y0 = h.y + ARCHER.arrow.chest, y1 = t.y + (t.lift || 0) + t.h / 2;
    return reach(this.sim.world, h.x, y0, h.z, (t.x - h.x) / d, (t.z - h.z) / d, (y1 - y0) / d, d, false) < d - t.r - 0.5; // (the land only: a wall is asked at her height, `free`)
  }
  // where to aim at a creature: where it will be when the arrow comes (it moves as it moved since the last decision)
  lead(m, d) {
    const h = this.sim.hero, was = this.lastPos.get(m.id);
    if (this.sim.hero.cls !== 'archer' || !was) return yawTo(h, m);
    const dt = BOT.every * TICK, fly = d / ARCHER.shot.speed + ARCHER.shot.cast * ARCHER.shot.at;
    return yawTo(h, { x: m.x + ((m.x - was.x) / dt) * fly, z: m.z + ((m.z - was.z) / dt) * fly });
  }
  ready(kind, mp) {
    const h = this.sim.hero;
    return spellOpen(this.sim, kind) && h.cds[kind] === 0 && h.mp >= mp && !h.spell && !h.rush;
  }
  archer(inp, t, d, foes, after, close) {
    const sim = this.sim, h = sim.hero, A = ARCHER;
    const around = foes.filter(m => flat(m, t) < A.rain.r + m.r).length;
    // (at her height: a floor she stands on is no wall, a villa's, an arena's; and her arrow's own flight: a brow of earth
    // between them stops it as a wall does: the owner saw her shoot the slope at creatures below, every arrow in the ground)
    const free = sim.world.col.ray(h.x, h.z, Math.sin(inp.aim), Math.cos(inp.aim), d, true, h.y + 1) >= d - t.r - 0.5 && !this.hidden(h, t, d);
    if (close.length && this.ready('leap', A.leap.mp)) inp.spell = 'leap';
    else if (!close.length && after.some(m => flat(m, h) < 9 && SPECIES[m.kind].speed > 6) && this.ready('trap', A.trap.mp) && sim.archer.traps.length < A.trap.most) inp.spell = 'trap';
    else if (around >= 2 && d < A.rain.far && this.ready('rain', A.rain.mp)) inp.spell = 'rain';
    else if (free && (around >= 2 || t.hp > 300) && d < A.pierce.far && this.ready('pierce', A.pierce.mp)) inp.spell = 'pierce';
    else if (free && !after.some(m => flat(m, h) < 8) && d < A.aimed.far && this.ready('aimed', A.aimed.mp + 25)) inp.spell = 'aimed';
    if (d > BOT.shoot + 8 || !free) {
      // (too far, or a wall between: nearer, along her way)
      inp.attack = false;
      this.goal = { x: t.x, z: t.z };
      this.toward(this.goal, 4);
      Object.assign(inp, { mx: this.inp.mx, mz: this.inp.mz, run: true, jump: this.inp.jump });
      inp.attack = d < A.shot.far && free;
      return;
    }
    // (one slow by her: she steps back as she draws)
    if (close.length && close.every(m => SPECIES[m.kind].speed < 6.5 && !m.ail?.stun)) (inp.mx = h.x - t.x), (inp.mz = h.z - t.z);
  }
  blade(inp, t, d, foes, after, close) {
    const sim = this.sim, h = sim.hero;
    const by = foes.filter(m => flat(m, h) < SPELLS.storm.r + m.r).length;
    if (by >= 2 && this.ready('storm', SPELLS.storm.mp)) inp.spell = 'storm';
    else if (foes.filter(m => flat(m, h) < SPELLS.phantom.r).length >= 2 && this.ready('phantom', SPELLS.phantom.mp)) inp.spell = 'phantom';
    else if (d > 4 && d < SPELLS.lunge.far && this.ready('lunge', SPELLS.lunge.mp)) inp.spell = 'lunge';
    if (d > t.r + 2.2) (inp.mx = t.x - h.x), (inp.mz = t.z - h.z), (inp.run = true), (inp.attack = d < t.r + 3);
  }

}
