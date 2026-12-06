// Her tasks (config/quests.js QUESTS), one after another: to walk up to a person of a place (the elder of Hope), to
// reach a place, to fell so many creatures of some kinds. Only in a game where her level counts (`sim.levels`: the
// page's) and only on a map that has the places they name (the island): a bare Sim of the older tests has none. What
// happens is told (`sim.tell`): 'questNew', 'questDone', 'questGot' (one more felled); the words, and the talk that
// follows a task, are the page's (client/quest-view.js, talk-scene.js). Kept between visits: save.js.
// The people of the places (config/quests.js NPCS) are spots of the map: where each stands is worked out from the map
// alone (quest-places.js npcAt), so every game on the same map, the page's and a server's, has him in the same place;
// the page draws him there (client/npc-view.js). In a game with tasks she does not walk through him. Beside her main
// tasks she may have side tasks the people give (side-quests.js: `side`): F by one of them talks to him.
// Online (server/room.js) her tasks are the room's word, as her level is: the server begins them in her game as she
// comes in, counts every creature of the room that falls to her (herd.js, progress.js killed), and keeps where she is
// in them with her level (server/players.js); her page takes them from its snapshots (client/link.js) and foresees
// only what her own keys do (she walks up to the elder: the talk begins at once).
import { QUESTS, ARRIVE, NPCS } from './config/quests.js';
import { HERO } from './config/core.js';
import { floorAt, freeSpot, outOfCircle } from './map.js';
import { npcAt, placeOf } from './quest-places.js';
import { SideQuests } from './side-quests.js';
import { HopeFolk } from './hope-folk.js';
import { Journal } from './journal.js';
import { offerWays } from './spec.js';

const WALKS = 'walks';
const SPOTS = new WeakMap(); // (a map → its people's spots, in NPCS's order: worked out once, not the game's state)
/** Each person of NPCS and his spot on this map (npcAt: null, none), or WALKS: he walks (hope-folk.js). @param W @returns {[string, any][]} */
const spotsOf = W => {
  let out = SPOTS.get(W);
  if (!out) SPOTS.set(W, (out = Object.keys(NPCS).map(key => [key, NPCS[key].walk ? WALKS : npcAt(W, key)])));
  return out;
};

export { spotOf, npcAt } from './quest-places.js'; // (where the people of the places stand: quest-places.js)

const GOT = 1e6; // the most creatures of a task a record may say she has felled (more is no record the game wrote)
/**
 * Where she is in her tasks as a record keeps it ({i, got}: the browser's, shared/save.js; the server's,
 * server/players.js): a clean copy, or null (it is not what the game could have written).
 * @param {unknown} q @returns {{i:number, got:number} | null}
 */
export function readQuest(q) {
  const o = /** @type {any} */ (q);
  return o && typeof o === 'object' && Number.isInteger(o.i) && o.i >= 0 && o.i <= QUESTS.length && Number.isInteger(o.got) && o.got >= 0 && o.got <= GOT ? { i: o.i, got: o.got } : null;
}
/**
 * Where a record kept before there were tasks begins her: a heroine who has played already (a level, or experience)
 * knows the way to the town, and her first kills are the wolves'; a new one begins at the first task.
 * @param {unknown} lvl @param {unknown} xp @returns {{i:number, got:number}}
 */
export const firstQuest = (lvl, xp) => ({ i: /** @type {number} */ (lvl) > 1 || /** @type {number} */ (xp) > 0 ? 1 : 0, got: 0 });

export class Quests {
  /** @param {import('./sim.js').Sim} sim */
  constructor(sim) {
    this.sim = sim;
    this.i = 0; // the task she is on (QUESTS.length: all done)
    this.got = 0; // how many of the task's creatures she has felled
    this.given = false; // the game has begun giving tasks: begin() (the page's game alone; online the server's), or the room's word (client/link.js)
    this.folk = new HopeFolk(sim); // the people who walk the town of Hope (hope-folk.js): where each is, whom she may talk to
    this.side = new SideQuests(sim, this); // her side tasks, the people's (side-quests.js)
    this.journal = new Journal(sim, this); // her journal's notes of the world, opened by what she has done and where she has been (journal.js)
  }
  /** F, on foot by a person of a place or a thing of a task: he is talked to, it is picked up (side-quests.js). True: F did that. */
  use() {
    return offerWays(this.sim, this.side) || this.side.use(); // (the elder offers her the ways first, if she may choose: spec.js)
  }
  /**
   * Where a person of NPCS is now: his spot of the map (quest-places.js npcAt), or where he walks in the town of Hope
   * (hope-folk.js; `part`: a share of a step on, for the picture). Null: nowhere on this map.
   * @param {string} key @param {number} [part] @returns {{key:string, x:number, y:number, z:number, yaw:number, r:number, act?:string, speed?:number} | null}
   */
  who(key, part = 0) {
    const P = NPCS[key];
    return P && P.walk ? this.folk.at(key, part) : npcAt(this.sim.world, key);
  }
  /** The task she is on, or null (none, all done, or the next waits for her level: `waits`). */
  get now() {
    const q = this.on() ? QUESTS[this.i] || null : null;
    return q && !(q.lv > this.sim.hero.lvl) ? q : null;
  }
  /** The next task while it waits for her level (QUESTS `lv`): the page says from which level; else null. */
  get waits() {
    const q = this.on() ? QUESTS[this.i] || null : null;
    return q && q.lv > this.sim.hero.lvl ? q : null;
  }
  /** Is a creature at this place within a task's round (`near`, `r`: config/quests.js)? None said: anywhere. @param {any} q @param {{x:number, z:number}} at */
  inRound(q, at, p = q.near && placeOf(this.sim.world, q.near)) {
    return !p || (at.x - p.x) ** 2 + (at.z - p.z) ** 2 <= q.r * q.r;
  }
  /** Whether tasks are given in this game. */
  on() {
    const W = this.sim.world;
    return this.given && this.sim.levels && !!W.sites && QUESTS.every(q => !q.go || W.sites.some(s => s.key === q.go));
  }
  /** Where a task leads her: the person to talk to, the place to reach, or the nearest pack of the kinds to fell; null: nowhere known. */
  target() {
    const q = this.now, W = this.sim.world, h = this.sim.hero;
    if (!q) return null;
    if (q.go) return (q.who && this.who(q.who)) || W.sites.find(s => s.key === q.go) || null;
    let best = null, bd = Infinity;
    const round = q.near && placeOf(W, q.near); // (once: not for each pack)
    for (const p of W.packs || []) {
      const d = (p.x - h.x) ** 2 + (p.z - h.z) ** 2;
      if (q.kill.includes(p.kind) && !p.dummy && d < bd && this.inRound(q, p, round)) (best = p), (bd = d); // (a dummy of the drill line is felled for nothing: never a task's goal)
    }
    return best;
  }
  /** Every step: she is kept out of the people of the places; a place reached (a person walked up to, on foot) ends its task. */
  step() {
    this.folk.step(); // (the town's people walk whether tasks are given or not)
    if (!this.on()) return;
    const h = this.sim.hero;
    if (!h.inCar)
      for (const [key, spot] of spotsOf(this.sim.world)) {
        // (a person who stands: his spot, worked out once a map; one who walks: where he is now. Only one by her is asked
        // more: the far towns' people are many, and this is every step of every player's game)
        const n = spot === WALKS ? this.who(key) : spot;
        if (n && Math.abs(n.x - h.x) < n.r + HERO.r && Math.abs(n.z - h.z) < n.r + HERO.r && Math.abs(n.y - h.y) < HERO.h) outOfCircle(h, HERO.r, n, n.r); // (his spot has room round him: no wall to be pushed into)
      }
    this.side.step();
    this.journal.step();
    const q = this.now;
    if (!q || !q.go || h.dead || (q.who && h.inCar)) return;
    const s = this.target();
    if (s && (s.x - h.x) ** 2 + (s.z - h.z) ** 2 <= q.r * q.r) this.done();
  }
  /**
   * A creature fell to her or to her pet (progress.js killed); online, one of the room's she struck (every player who
   * struck it counts it, as each gets its experience: server/room.js). @param {{kind:string, x?:number, z?:number}} m
   */
  felled(m) {
    this.side.felled(m);
    const q = this.now;
    if (!q || !q.kill || !q.kill.includes(m.kind) || (q.near && !(m.x !== undefined && m.z !== undefined && this.inRound(q, /** @type {{x:number, z:number}} */ (m))))) return;
    this.got++;
    if (this.got >= q.n) this.done();
    else this.sim.tell('questGot', { q: q.id, got: this.got, of: q.n });
  }
  done() {
    const q = QUESTS[this.i], h = this.sim.hero, n = q.who && this.who(q.who);
    if (n && !h.inCar) h.yaw = Math.atan2(n.x - h.x, n.z - h.z); // (she turns to the one she has come to: the talk begins, client/talk-scene.js)
    this.sim.tell('questDone', { q: q.id });
    this.i++;
    this.got = 0;
    if (QUESTS[this.i]) this.sim.tell('questNew', { q: QUESTS[this.i].id });
  }
  /**
   * The game has begun (after her record is read): a heroine who has done nothing yet stands out of the town, facing
   * it (ARRIVE), unless the map says where the game begins (W.begin), and is given her first task. Nothing else is
   * moved: her car waits in the town.
   */
  begin() {
    this.given = true;
    if (!this.on()) return;
    const q = QUESTS[this.i];
    // (a map that says where the game begins, the island by its drill line (island-drill.js), begins her there: she is not put out of the town)
    if (this.i === 0 && this.got === 0 && q.go && !this.sim.world.begin) {
      // (on the line from the one she is sent to towards the map's start, ARRIVE.far from him, or nearer where that is taken)
      const W = this.sim.world, h = this.sim.hero, s = this.target(), S = W.start, d = Math.hypot(S.x - s.x, S.z - s.z) || 1;
      for (let far = ARRIVE.far; far > q.r; far -= ARRIVE.step) {
        const x = s.x + ((S.x - s.x) / d) * far, z = s.z + ((S.z - s.z) / d) * far;
        const at = freeSpot(W, x, z, ARRIVE.room, W.groundAt(x, z), ARRIVE.step / 2);
        if (!at || W.waterAt(at.x, at.z) > W.groundAt(at.x, at.z)) continue;
        h.x = at.x;
        h.z = at.z;
        h.y = floorAt(W, at.x, at.z, W.groundAt(at.x, at.z) + 2);
        h.yaw = Math.atan2(s.x - at.x, s.z - at.z);
        h.vx = h.vz = h.vy = 0;
        break;
      }
    }
    if (QUESTS[this.i]) this.sim.tell('questNew', { q: QUESTS[this.i].id });
  }
}
