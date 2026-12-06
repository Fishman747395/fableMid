// The room plays her while she is away (the owner, 6 Dec: «нажал автобой, ушёл на 24 часа, вернулся, а мой герой всё
// ещё играет», «притом не на главной вкладке»). Her auto-battle is her page's (shared/autobattle.js, client/autobattle.js),
// and her page tells the room whether it is on ({t:'a'}). While it is on and her page cannot play it (hidden: a hidden
// tab draws no frames, so it presses no keys; gone: the laptop asleep, the tab closed), the room plays her by the very
// same auto-battle, in her game on the server, NET.away s at most from when it began: her keys are its keys, the rest
// of the room's step is as for anyone. Her page seen again: its keys again. Her page gone: she stays in the room, her
// place held, with nobody's socket; a page that comes with her record takes her over where she is, is told what she did
// meanwhile (the event `away`) and that her auto-battle is on (`hi`.auto: it turns on there too).
// Only on the island (its auto-battle knows only the island's places and packs), never for the stream's bot (its own
// page plays it). No luck and no clock: the auto-battle is the page's, step for step.
import { AutoBattle } from '../shared/autobattle.js';
import { NET, TICK } from '../shared/config/core.js';

/** May the room play her at all (her auto-battle on, the island, not the stream's bot)? @param {import('./room.js').Player} p */
export const playable = p => p.auto && !p.bot && !!p.sim.world.island;

/**
 * The room's hand on her, taken or let go as her page can play her or not (call it when her page's auto-battle, her
 * tab or her socket has changed). @param {import('./room.js').Player} p @param {number} tick  the room's step
 */
export function pilot(p, tick) {
  const want = playable(p) && (p.hidden || p.orphan);
  if (want && !p.robot) {
    p.robot = new AutoBattle(p.sim, { talks: true }); // (talks: the elder's talk is waited out by her, no page plays it)
    p.away ||= { at: tick, lvl: p.sim.hero.lvl, kills: 0 };
  } else if (!want && p.robot) {
    if (p.away) p.away.kills += p.robot.kills;
    p.robot = null;
    if (!p.orphan) p.away = null; // (her page plays her again: nothing to tell)
  }
}

/** Her keys of this step from the room's hand. @param {import('./room.js').Player} p */
export const robotKeys = p => /** @type {AutoBattle} */ (p.robot).take();

/** Her page is gone with her auto-battle on: she stays, nobody's socket hers, and the room plays her. @param {import('./room.js').Player} p @param {number} tick */
export function orphan(p, tick) {
  Object.assign(p, { orphan: true, hidden: true, send: () => {}, close: () => {}, busy: () => false }); // (hidden: no snapshot is built for nobody)
  pilot(p, tick);
}

/** Has the room played her NET.away s already? @param {import('./room.js').Player} p @param {number} tick */
export const tooLong = (p, tick) => !!p.away && tick - p.away.at > NET.away / TICK;

/**
 * Her page is back (her record, this room): where she is and what she did while it was away, for the page that takes
 * her over. @param {import('./room.js').Player} p @param {number} tick
 * @returns {{x:number, y:number, z:number, yaw:number, secs:number, up:number, lvl:number, kills:number}}
 */
export function handOver(p, tick) {
  const h = p.sim.hero, a = p.away || { at: tick, lvl: h.lvl, kills: 0 };
  return { x: h.x, y: h.y, z: h.z, yaw: h.yaw, secs: Math.round((tick - a.at) * TICK), up: h.lvl - a.lvl, lvl: h.lvl, kills: a.kills + (p.robot ? p.robot.kills : 0) };
}
