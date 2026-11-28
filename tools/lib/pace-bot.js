// The bot that plays the first zone the way a player would (tools/pace-bot.js runs it and reports; tools/zone-test.js
// runs its first minutes). It plays the page's game alone (her level counts, her tasks are given) only by the Sim's
// inputs, as the keys would: it runs to the elder of Hope, listens to the talk, then hunts: the packs its task names
// while it dares them, else the pack that gives the most experience for the way to it; it rests when hurt, runs
// from a fight it is losing, and rises where the game puts it when it falls. It knows what the player sees: where
// the packs are, their kinds and levels and whether they stand (the map, M), what is after her.
// No luck and no clock: the same island and the same options give the same run, step for step.
import { NO_INPUT } from '../../shared/sim.js';
import { TICK, HERO } from '../../shared/config/core.js';
import { SLOPE } from '../../shared/config/vehicles.js';
import { SPECIES, MON, TIER, FEATS } from '../../shared/config/bestiary.js';
import { GRADES, LEAD } from '../../shared/config/dungeon.js';
import { ARCHER } from '../../shared/config/classes.js';
import { SPELLS } from '../../shared/config/core.js';
import { isFree } from '../../shared/map.js';
import { npcAt } from '../../shared/quests.js';
import { killXp, sees, spellOpen } from '../../shared/progress.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const yawTo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);

/** How a player plays: the numbers of the bot. */
export const BOT = {
  every: 6, // steps between two of its decisions (a tenth of a second: a player's reaction)
  talk: 7 * 5, // s the talk with the elder lasts (its seven lines, ~5 s each: client/quest-view.js TALKS)
  dare: 2, // levels over hers: a pack stronger than this she does not go for
  low: 3, // levels under hers: a pack weaker than this is no fun (it gives little): she goes on to her own level's, if there is one within `far`
  quest: 3, // the task's packs are worth this many times more to her (when none she dares stands near: else she goes to the nearest, as the gold mark leads her)
  far: 4000, // m: packs further than this are not thought of
  rest: [0.65, 0.95], // she rests when her health is under the first share and no one is after her, until the second
  flee: 0.25, // her health's share under which she runs from the fight
  shoot: 30, // m: the archer opens a fight from this far (her eagle's eye: the further, the harder)
  cell: 2, // m: the squares her ways are found on
  stuck: 2, // s without getting on: the way is looked for again
};

// ---------------------------------------------------------------- her ways: A* over squares of BOT.cell m
const CHUNK = 128; // squares a side of a piece of the map whose squares are known (free or not)
export class Ways {
  /** @param W  the map */
  constructor(W) {
    this.W = W;
    this.chunks = new Map(); // a piece's key → Uint8Array: 0 not asked yet, 1 free, 2 not
  }
  /** Can she stand and walk on the square (i, k)? */
  free(i, k) {
    const ci = Math.floor(i / CHUNK), ck = Math.floor(k / CHUNK), key = ci * 100000 + ck;
    let c = this.chunks.get(key);
    if (!c) this.chunks.set(key, (c = new Uint8Array(CHUNK * CHUNK)));
    const j = (i - ci * CHUNK) + (k - ck * CHUNK) * CHUNK;
    if (!c[j]) c[j] = this.ask(i * BOT.cell, k * BOT.cell) ? 1 : 2;
    return c[j] === 1;
  }
  ask(x, z) {
    const W = this.W;
    if (Math.abs(x) > W.edge - 40 || Math.abs(z) > W.edge - 40) return false;
    const g = W.groundAt(x, z);
    if (W.waterAt(x, z) - g > 0.7 || W.slopeAt(x, z).s > SLOPE.walk * 0.9) return false;
    return isFree(this.W, x, z, HERO.r + 0.35, g);
  }
  /** Is the straight way from a to b free (looked at every metre)? */
  clear(a, b) {
    const d = flat(a, b), n = Math.ceil(d);
    for (let s = 1; s <= n; s++) {
      const x = a.x + ((b.x - a.x) * s) / n, z = a.z + ((b.z - a.z) * s) / n;
      if (!this.free(Math.round(x / BOT.cell), Math.round(z / BOT.cell))) return false;
    }
    return true;
  }
  /** Her way from a to b: points to run through (the first straight way that is free), or null. most: squares looked at. */
  find(a, b, most = 400000) {
    const C = BOT.cell, si = Math.round(a.x / C), sk = Math.round(a.z / C);
    let gi = Math.round(b.x / C), gk = Math.round(b.z / C);
    // (the goal's square taken: the free one nearest it)
    if (!this.free(gi, gk))
      search: for (let r = 1; r < 12; r++)
        for (let di = -r; di <= r; di++)
          for (const dk of [-r, r])
            for (const [i, k] of [[gi + di, gk + dk], [gi + dk, gk + di]])
              if (this.free(i, k)) {
                gi = i;
                gk = k;
                break search;
              }
    const key = (i, k) => (i + 6000) * 12000 + (k + 6000);
    const h = (i, k) => {
      const dx = Math.abs(i - gi), dz = Math.abs(k - gk);
      return (dx + dz + (Math.SQRT2 - 2) * Math.min(dx, dz)) * C;
    };
    const g = new Map([[key(si, sk), 0]]), came = new Map(), heap = [[h(si, sk), si, sk]];
    const push = e => {
      heap.push(e);
      for (let j = heap.length - 1; j > 0; ) {
        const up = (j - 1) >> 1;
        if (heap[up][0] <= heap[j][0]) break;
        [heap[up], heap[j]] = [heap[j], heap[up]];
        j = up;
      }
    };
    const pop = () => {
      const top = heap[0], last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        for (let j = 0; ; ) {
          const l = 2 * j + 1, r = l + 1;
          let m = j;
          if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
          if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
          if (m === j) break;
          [heap[m], heap[j]] = [heap[j], heap[m]];
          j = m;
        }
      }
      return top;
    };
    let seen = 0, end = null;
    while (heap.length && seen < most) {
      const [, i, k] = pop(), here = g.get(key(i, k));
      if (i === gi && k === gk) {
        end = [i, k];
        break;
      }
      seen++;
      for (let di = -1; di <= 1; di++)
        for (let dk = -1; dk <= 1; dk++) {
          if (!di && !dk) continue;
          const ni = i + di, nk = k + dk;
          if (!this.free(ni, nk) || (di && dk && (!this.free(i + di, k) || !this.free(i, k + dk)))) continue;
          const nkey = key(ni, nk), cost = here + (di && dk ? Math.SQRT2 : 1) * C;
          if (cost < (g.get(nkey) ?? Infinity)) {
            g.set(nkey, cost);
            came.set(nkey, [i, k]);
            push([cost + h(ni, nk), ni, nk]);
          }
        }
    }
    if (!end) return null;
    const pts = [];
    for (let at = end; at; at = came.get(key(at[0], at[1]))) pts.push({ x: at[0] * C, z: at[1] * C });
    pts.reverse();
    // (straightened: from each point on to the furthest one in a straight free line)
    const way = [];
    for (let i = 0; i < pts.length - 1; ) {
      let j = Math.min(pts.length - 1, i + 80);
      while (j > i + 1 && !this.clear(pts[i], pts[j])) j--;
      way.push(pts[j]);
      i = j;
    }
    if (!way.length) way.push({ x: b.x, z: b.z });
    return way;
  }
}

// ---------------------------------------------------------------- the bot
export class Bot {
  /**
   * @param {import('../../shared/sim.js').Sim} sim  the page's game alone: levels on, tasks begun, her class set
   * @param {{log?:(s:string)=>void, only?:(p:any)=>boolean, rooms?:boolean}} [o]
   */
  constructor(sim, o = {}) {
    this.sim = sim;
    this.ways = new Ways(sim.world);
    this.log = o.log || (() => {});
    this.mode = 'go'; // go: to the elder or a pack; fight; rest; wait: for a fallen pack to be back; flee; talk; dead
    this.goal = null; // where she goes: {x, z} (a pack, the elder)
    this.pack = null; // the pack she hunts
    this.way = null; // the points of her way to the goal
    this.at = 0; // the point of it she runs to
    this.inp = NO_INPUT;
    this.n = 0; // steps played
    this.check = { x: sim.hero.x, z: sim.hero.z, t: 0 }; // where she was when it was last looked whether she gets on
    this.lastPos = new Map(); // a creature's number → where it was at the last decision (to lead her arrows)
    this.seen = sim.told; // the events read
    this.talkLeft = 0;
    this.side = 1; // which way she rolls out of a trick
    this.felled = new Set(); // the numbers of the creatures counted fallen
    this.picked = 0; // the step the pack was last chosen at
    this.standoff = null; // where she waits for a fallen pack
    /** @type {null | ((p: any) => boolean)} The packs she may hunt (null: any). */
    this.only = o.only || null;
    this.rooms = !!o.rooms; // may she hunt in a villa's ground floor rooms
    // what is counted
    this.t = { go: 0, fight: 0, rest: 0, wait: 0, flee: 0, talk: 0, dead: 0 };
    this.deaths = 0;
    this.kills = {};
    this.peaks = []; // the s an elite (config/dungeon.js LEAD) fell at: the hunt's peaks
    this.levels = { 1: 0 }; // level → the s it was reached at
    this.quests = {}; // a task's id → the s it was done at
    this.run = 0; // m she covered
    this.track = []; // [s, x, z, lvl] every 10 s
  }

  /** Plays until her level is `to` or `secs` of game have gone. */
  play(secs, to = 100) {
    const sim = this.sim, steps = Math.round(secs / TICK);
    for (; this.n < steps && sim.hero.lvl < to; this.n++) {
      if (this.n % BOT.every === 0) this.decide();
      const h = sim.hero, x = h.x, z = h.z;
      sim.step(this.inp);
      if (!h.dead && !h.inCar) this.run += Math.hypot(h.x - x, h.z - z);
      if (this.inp.spell) this.inp = { ...this.inp, spell: null };
      if (this.inp.roll) this.inp = { ...this.inp, roll: 0 };
      if (this.inp.dash) this.inp = { ...this.inp, dash: false };
      if (this.inp.jump) this.inp = { ...this.inp, jump: false };
      this.t[this.mode] += TICK;
      if (h.lvl > 1 && this.levels[h.lvl] === undefined) for (let l = 2; l <= h.lvl; l++) if (this.levels[l] === undefined) (this.levels[l] = this.secs), this.log(`${this.clock} level ${l}`);
      if (this.n % 600 === 0) this.track.push([Math.round(this.secs), Math.round(h.x), Math.round(h.z), h.lvl]);
    }
    return this;
  }
  get secs() {
    return this.n * TICK;
  }
  get clock() {
    const s = Math.round(this.secs);
    return `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }

  // what has happened since the last decision
  read() {
    const sim = this.sim;
    for (const e of sim.events) {
      if (e.n <= this.seen) continue;
      if (e.kind === 'died') this.deaths++, this.log(`${this.clock} DIED (lvl ${sim.hero.lvl}) by ${this.pack ? `${this.pack.kind} ${this.pack.lv}` : '?'}`);
      if (e.kind === 'questDone') {
        this.quests[e.q] = this.secs;
        this.log(`${this.clock} task done: ${e.q}`);
        if (e.q === 'hope') this.talkLeft = BOT.talk;
      }
    }
    this.seen = sim.told;
  }

  decide() {
    const sim = this.sim, h = sim.hero;
    this.read();
    for (const m of sim.monsters.near) if (m.dead && !this.felled.has(m.id)) this.felled.add(m.id), (this.kills[m.kind] = (this.kills[m.kind] || 0) + 1), m.grade === LEAD && this.peaks.push(Math.round(this.secs));
    if (h.dead) return void ((this.mode = 'dead'), (this.inp = NO_INPUT), (this.way = null));
    if (this.talkLeft > 0) return void ((this.talkLeft -= BOT.every * TICK), (this.mode = 'talk'), (this.inp = NO_INPUT));
    const foes = this.foes(), max = sim.loot.hpMax;
    if (this.mode === 'flee') {
      if (foes.some(m => m.foe === 'hero')) return this.flee(foes);
      this.mode = 'rest';
    }
    if (foes.length) {
      if (h.hp < max * BOT.flee && foes.some(m => m.foe === 'hero')) return this.flee(foes);
      this.mode = 'fight';
      return this.fight(foes);
    }
    if (this.mode === 'rest' || h.hp < max * BOT.rest[0]) {
      if (h.hp < max * BOT.rest[1]) return void ((this.mode = 'rest'), (this.inp = NO_INPUT));
    }
    this.mode = 'go';
    this.goOn();
  }

  // the creatures she fights: those after her, and those of the pack she came for that are near
  foes() {
    const sim = this.sim, h = sim.hero;
    return sim.monsters.near.filter(m => !m.dead && !m.gone && sees(sim, m.tier) && (m.foe === 'hero' || (this.pack && this.pack.members.includes(m) && flat(m, h) < BOT.shoot + 6)));
  }

  // ---- going: to the elder, else to the pack worth the most
  goOn() {
    const sim = this.sim, h = sim.hero, q = sim.quests.now;
    let goal;
    if (q && q.go) goal = npcAt(sim.world, q.who) || sim.quests.target();
    else {
      // (looked over again now and then: a pack that came back, a stronger one she now dares)
      if (!this.pack || (this.pack.wait <= 0 && this.pack.members.every(m => m.dead || m.gone)) || this.n - this.picked > 10 / TICK) {
        const was = this.pack;
        this.pack = this.pick();
        this.picked = this.n;
        if (this.pack && this.pack !== was) this.log(`${this.clock} lvl ${h.lvl} (${Math.round(h.hp)}/${Math.round(sim.loot.hpMax)}) hunts ${this.pack.kind} lv ${this.pack.lv} ×${this.pack.members.length} ${Math.round(flat(this.pack, h))} m off${this.pack.wait > 0 ? ` (back in ${Math.round(this.pack.wait)} s)` : ''}`);
      }
      goal = this.pack;
      // (a fallen pack is back only out of her sight: she waits for it out of there)
      if (goal && goal.wait > 0) {
        const far = goal.far || MON.far, d = flat(goal, h) || 1, off = far + 12; // (a villa's pack is back with her nearer: its own `far`)
        if (d > far + 5 && d < off + 6) return void ((this.mode = 'wait'), (this.inp = NO_INPUT));
        goal = this.standoff && flat(this.standoff, goal) < 1 + off && this.standoff.of === goal ? this.standoff : (this.standoff = { x: goal.x + ((h.x - goal.x) / d) * off, z: goal.z + ((h.z - goal.z) / d) * off, of: goal });
      }
    }
    if (!goal) return void (this.inp = NO_INPUT);
    if (goal !== this.goal) (this.goal = goal), (this.way = null);
    this.toward(goal, q && q.go ? q.r * 0.5 : 6);
  }

  // the pack worth the most: its experience for the time it takes (the way there, a wait for it, the fight); the task's kinds
  // are worth more; none stronger than she dares
  pick() {
    const sim = this.sim, h = sim.hero, q = sim.quests.now;
    let best = null, bs = 0;
    // (a task to fell some kind: the nearest pack of it she dares, as the gold mark on her map leads her, if it stands or is back by the time she is there)
    if (q && q.kill)
      for (const p of sim.monsters.packs) {
        const d = flat(p, h);
        if (q.kill.includes(p.kind) && !p.dummy && sees(sim, p.tier) && p.lv <= h.lvl + BOT.dare && p.wait < d / HERO.run && d < BOT.far && (!best || d < flat(best, h))) best = p;
      }
    if (best) return best;
    const low = sim.monsters.packs.some(p => !p.dummy && p.lv >= h.lvl - BOT.low && p.lv <= h.lvl + BOT.dare && sees(sim, p.tier) && flat(p, h) < BOT.far) ? h.lvl - BOT.low : 0;
    for (const p of sim.monsters.packs) {
      if (p.dummy || !sees(sim, p.tier) || p.lv > h.lvl + BOT.dare || (p.lv < low && !(q && q.kill && q.kill.includes(p.kind))) || !this.fits(p)) continue;
      const d = flat(p, h);
      if (d > BOT.far) continue;
      const n = p.wait > 0 ? p.size || (TIER[p.tier].pack[0] + TIER[p.tier].pack[1]) / 2 : p.members.filter(m => !m.dead).length;
      if (!n) continue;
      const go = (d * 1.2) / HERO.run, wait = Math.max(0, p.wait - go), fight = n * (6 + 1.5 * Math.max(0, p.lv - h.lvl)) * (p.hp || 1) * GRADES[p.grade || 0].hp; // (a tougher creature takes as much longer)
      let score = (n * killXp(h.lvl, p)) / (go + wait + fight + 15);
      if (q && q.kill && q.kill.includes(p.kind)) score *= BOT.quest;
      if (score > bs) (bs = score), (best = p);
    }
    return best;
  }

  /**
   * May she hunt this pack? Not one of a villa's rooms, unless she is sent there (`rooms`): as a dungeon's, they are a
   * place one goes into on purpose, and her ways are found on the ground (never one on an upper floor, nor the boss);
   * a bot of one place: only its packs.
   */
  fits(p) {
    return !(p.grade >= 3) && (p.y === undefined || (this.rooms && p.y < this.sim.world.groundAt(p.x, p.z) + 1)) && (!this.only || this.only(p));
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
    const after = foes.filter(m => m.foe === 'hero');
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
    const inp = { ...NO_INPUT, aim, tilt, attack: true };
    if (h.cls === 'archer') this.archer(inp, t, d, foes, after, close);
    else this.blade(inp, t, d, foes, after, close);
    this.inp = inp;
    for (const m of foes) this.lastPos.set(m.id, { x: m.x, z: m.z });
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
    const free = sim.world.col.ray(h.x, h.z, Math.sin(inp.aim), Math.cos(inp.aim), d, true, h.y + 1) >= d - t.r - 0.5; // (at her height: a floor she stands on is no wall, a villa's, an arena's)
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

  /** What the run came to: the s each level was reached at, the tasks, the deaths, the time by what she did. */
  report() {
    return { secs: this.secs, lvl: this.sim.hero.lvl, levels: this.levels, quests: this.quests, deaths: this.deaths, kills: this.kills, peaks: this.peaks, t: this.t, run: Math.round(this.run), track: this.track };
  }
}
