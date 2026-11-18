// Her tasks (config/quests.js QUESTS), one after another: to walk up to a person of a place (the elder of Hope), to
// reach a place, to fell so many creatures of some kinds. Only in a game where her level counts (`sim.levels`: the
// page's) and only on a map that has the places they name (the island): a bare Sim of the older tests has none. What
// happens is told (`sim.tell`): 'questNew', 'questDone', 'questGot' (one more felled); the words, and the talk that
// follows a task, are the page's (client/quest-view.js, talk-scene.js). Kept between visits: save.js.
// The people of the places (config/quests.js NPCS) are spots of the map: where each stands is worked out from the map
// alone (npcAt), so every game on the same map, the page's and a server's, has him in the same place; the page draws
// him there (client/npc-view.js). In a game with tasks she does not walk through him.
// Online (server/room.js) her tasks are the room's word, as her level is: the server begins them in her game as she
// comes in, counts every creature of the room that falls to her (herd.js, progress.js killed), and keeps where she is
// in them with her level (server/players.js); her page takes them from its snapshots (client/link.js) and foresees
// only what her own keys do (she walks up to the elder: the talk begins at once).
import { QUESTS, ARRIVE, NPCS } from './config/quests.js';
import { HERO } from './config/core.js';
import { floorAt, freeSpot, outOfCircle } from './map.js';

/**
 * Where a person of a place stands (config/quests.js NPCS), worked out from the map alone: the free spot nearest his
 * place's middle with room round him, on the ground there, facing the place's road. Null: the map has no such place,
 * or no room by its middle. The map is only read. @param W  the map @param {string} key  a key of NPCS
 * @returns {{key:string, x:number, y:number, z:number, yaw:number, r:number} | null}
 */
export function spotOf(W, key) {
  const P = NPCS[key], s = P && W.sites && W.sites.find(x => x.key === P.at);
  if (!s) return null;
  const at = freeSpot(W, s.x, s.z, P.room, W.groundAt(s.x, s.z), P.far);
  if (!at || W.waterAt(at.x, at.z) > W.groundAt(at.x, at.z)) return null;
  return { key, x: at.x, y: floorAt(W, at.x, at.z, W.groundAt(at.x, at.z) + 1), z: at.z, yaw: Math.atan2(-s.nx, -s.nz), r: P.r };
}
const spots = new WeakMap(); // the map → its people's spots, once worked out (the map never changes)
/** spotOf, worked out once for a map. */
export function npcAt(W, key) {
  let all = spots.get(W);
  if (!all) spots.set(W, (all = new Map()));
  if (!all.has(key)) all.set(key, spotOf(W, key));
  return all.get(key);
}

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
  }
  /** The task she is on, or null (none, or all done). */
  get now() {
    return this.on() ? QUESTS[this.i] || null : null;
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
    if (q.go) return (q.who && npcAt(W, q.who)) || W.sites.find(s => s.key === q.go) || null;
    let best = null, bd = Infinity;
    for (const p of W.packs || []) {
      const d = (p.x - h.x) ** 2 + (p.z - h.z) ** 2;
      if (q.kill.includes(p.kind) && d < bd) (best = p), (bd = d);
    }
    return best;
  }
  /** Every step: she is kept out of the people of the places; a place reached (a person walked up to, on foot) ends its task. */
  step() {
    if (!this.on()) return;
    const h = this.sim.hero, W = this.sim.world;
    if (!h.inCar)
      for (const key in NPCS) {
        const n = npcAt(W, key);
        if (n && Math.abs(n.y - h.y) < HERO.h) outOfCircle(h, HERO.r, n, n.r); // (his spot has room round him: no wall to be pushed into)
      }
    const q = this.now;
    if (!q || !q.go || h.dead || (q.who && h.inCar)) return;
    const s = this.target();
    if (s && (s.x - h.x) ** 2 + (s.z - h.z) ** 2 <= q.r * q.r) this.done();
  }
  /**
   * A creature fell to her or to her pet (progress.js killed); online, one of the room's she struck (every player who
   * struck it counts it, as each gets its experience: server/room.js). @param {{kind:string}} m
   */
  felled(m) {
    const q = this.now;
    if (!q || !q.kill || !q.kill.includes(m.kind)) return;
    this.got++;
    if (this.got >= q.n) this.done();
    else this.sim.tell('questGot', { q: q.id, got: this.got, of: q.n });
  }
  done() {
    const q = QUESTS[this.i], h = this.sim.hero, n = q.who && npcAt(this.sim.world, q.who);
    if (n && !h.inCar) h.yaw = Math.atan2(n.x - h.x, n.z - h.z); // (she turns to the one she has come to: the talk begins, client/talk-scene.js)
    this.sim.tell('questDone', { q: q.id });
    this.i++;
    this.got = 0;
    if (QUESTS[this.i]) this.sim.tell('questNew', { q: QUESTS[this.i].id });
  }
  /**
   * The game has begun (after her record is read): a heroine who has done nothing yet stands out of the town, facing
   * it (ARRIVE), and is given her first task. Nothing else is moved: her car waits in the town.
   */
  begin() {
    this.given = true;
    if (!this.on()) return;
    const q = QUESTS[this.i];
    if (this.i === 0 && this.got === 0 && q.go) {
      const W = this.sim.world, h = this.sim.hero, s = this.target(), S = W.start;
      for (let far = ARRIVE.far; far > q.r; far -= ARRIVE.step) {
        const x = S.x + Math.sin(S.yaw) * far, z = S.z + Math.cos(S.yaw) * far;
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
