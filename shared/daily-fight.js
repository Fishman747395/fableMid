// The daily boss challenge, played (its rules: daily.js; its places: daily-arena.js; numbers: config/daily.js DAILY).
// F at the challenge stone tells the page 'dailyBoard' (it shows the bosses and why one is barred: client/daily-view.js);
// her choice comes as her next step's `daily`, a boss's key. If she may (daily.js barOf), the day's attempt is spent at
// once (a page closed in the fight has lost it), she is put into her arena facing the boss, and the boss is made: a
// leader (monsters.js `boss`: its guard, its blow on a circle, its rage) with its kind's own trick and its own moves
// (boss-moves.js: a crash, a rush, a combo; its line's `moves`). Felled: a win, its
// points, and after DAILY.home s (its things to pick up) she is back by the stone. She falls, or the time is out: a loss.
//   sim.daily.rec    her record (daily.js Daily): kept with her game (save.js; online server/players.js)
//   sim.daily.day    today (daily.js dayOf): given by the page alone, by the room online (the Sim has no clock)
//   sim.daily.slot   which arena is hers (W.dailyArenas: online the room's word, alone the first)
//   sim.daily.fight  {key, id: the boss's number, left: s, won: s since the win, -1 before} | null
//   sim.daily.off    her page's game online: it begins and ends nothing (the room's game does, and sends her page
//                    `me.daily`: link.js); F by the stone still shows the board
//   spawn, bossBy    where the boss lives: alone her game's own creatures; online the room's herd (server/room.js gives
//                    her game on the server its own; her page finds it among the bodies of her game: link.js)
// What happened is told: dailyBoard, dailyNo {why, name}, dailyStart {name, left}, dailyWon {name, points, all}, dailyLost {name, time}.
import { DAILY } from './config/daily.js';
import { HERO } from './config/core.js';
import { SPECIES } from './config/bestiary.js';
import { bossOf, gearOf, barOf, settle, noDaily } from './daily.js';
import { sees } from './progress.js';
import { floorAt } from './map.js';

const A = DAILY.arena, ST = DAILY.stone;

export class DailyFight {
  /** @param {import('./sim.js').Sim} sim */
  constructor(sim) {
    this.sim = sim;
    /** @type {import('./daily.js').Daily} */
    this.rec = noDaily();
    this.day = 0;
    this.slot = 0;
    /** @type {{key:string, id:number, left:number, won:number} | null} */
    this.fight = null;
    this.off = false;
    /** The boss made: a creature of `kind` at (x, z) with the options `o` (monsters.js add), after her. @returns {import('./monsters.js').Mon} */
    this.spawn = (kind, x, z, o) => Object.assign(sim.monsters.add(kind, x, z, o), { foe: 'hero' });
    /** The boss by its number, or null (gone). @returns {{dead:number, hp:number, max:number, guard:number, open:number, gone?:boolean} | null} */
    this.bossBy = id => sim.monsters.loose.find(m => m.id === id) || null;
  }

  /** Is she by the challenge stone, on foot? */
  atStone() {
    const h = this.sim.hero, s = this.sim.world.dailyStone;
    return !!s && !h.inCar && !h.dead && Math.hypot(h.x - s.x, h.z - s.z) < ST.reach + ST.r + HERO.r && Math.abs(h.y - s.y) < 2;
  }

  /** F: by the stone, the board of the bosses is shown. True: F was this. */
  use() {
    if (this.fight || !this.atStone()) return false;
    this.sim.tell('dailyBoard', {});
    return true;
  }

  /**
   * Why she may not fight the boss `key` now ('' she may: daily.js barOf; 'far': not by the stone; 'busy': in a fight;
   * in the game's test (DAILY.test) only 'tier': its kind's tier her level has not opened is not there for her).
   */
  barOf(key) {
    if (this.fight) return 'busy';
    if (!this.atStone()) return 'far';
    const h = this.sim.hero, B = bossOf(key);
    if (DAILY.test) return !B ? 'none' : sees(this.sim, SPECIES[B.kind].tier) ? '' : 'tier';
    return barOf(this.rec, key, h.lvl || 1, gearOf(this.sim.loot.worn), this.day);
  }

  /** Her choice of a boss (her step's `daily`): the fight begins, if she may. */
  start(key) {
    if (this.off) return; // (the room's game begins it: her page is told)
    const sim = this.sim, B = bossOf(key), why = this.barOf(key), W = sim.world;
    if (why) return void sim.tell('dailyNo', { why, name: B ? B.name : '' });
    const ar = W.dailyArenas[this.slot % W.dailyArenas.length], h = sim.hero, S = SPECIES[B.kind];
    if (!DAILY.test) this.rec = settle(this.rec, key, false, this.day); // (spent now: whatever happens next; in the game's test nothing is)
    Object.assign(h, { x: ar.x, y: ar.y, z: ar.z + A.in, vx: 0, vy: 0, vz: 0, air: false, yaw: Math.PI }); // (facing north, the boss in the middle)
    const m = this.spawn(B.kind, ar.x, ar.z, { boss: true, moves: B.moves, k: (B.tall * HERO.h) / S.h, hp: B.hp, dmg: B.dmg, lv: B.lv + DAILY.over, y: ar.y, home: { x: ar.x, z: ar.z, leash: A.side } });
    m.yaw = 0;
    m.featCd = DAILY.moveAt; // (its first move comes soon: a boss of the day is its moves)
    this.fight = { key, id: m.id, left: DAILY.lasts, won: -1 };
    sim.tell('dailyStart', { name: B.name, left: DAILY.lasts });
  }

  /** Every step: the fight's end, a win or a loss; back by the stone after a win. */
  step(dt) {
    const F = this.fight;
    if (!F || this.off) return;
    const sim = this.sim, B = bossOf(F.key), m = this.bossBy(F.id);
    if (F.won >= 0) {
      if ((F.won += dt) >= DAILY.home) this.back();
      return;
    }
    if (!m || m.dead) {
      if (!DAILY.test) this.rec = { ...this.rec, won: true, points: this.rec.points + B.points };
      F.won = 0;
      return void sim.tell('dailyWon', { name: B.name, points: DAILY.test ? 0 : B.points, all: this.rec.points });
    }
    const fell = sim.hero.dead, out = (F.left -= dt) <= 0;
    if (!fell && !out) return;
    m.gone = true; // (the boss leaves)
    sim.tell('dailyLost', { name: B.name, time: out });
    if (fell) this.fight = null; // (she rises where the game puts a fallen heroine)
    else this.back();
  }

  /** She is put back by the stone, facing away from it. */
  back() {
    const sim = this.sim, s = sim.world.dailyStone, h = sim.hero, far = ST.r + HERO.r + 1;
    this.fight = null;
    if (!s) return;
    const x = s.x + Math.sin(s.yaw) * far, z = s.z + Math.cos(s.yaw) * far;
    Object.assign(h, { x, z, y: floorAt(sim.world, x, z, s.y + 1), vx: 0, vy: 0, vz: 0, air: false, yaw: s.yaw });
  }
}
