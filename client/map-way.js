// Through a portal to the other map (shared/map-ways.js: the Sim tells `mapWay` as she steps into one): the page loads
// the game on that map (client/island.js mapName reads ?map=), and stands her before the portal's twin there (?at=).
// Online too: the server has a room on each map (server/net.js); the page says which, and the portal (client/online.js).
// What is hers is kept in this browser (client/save.js): she takes her level, her things and her pet with her.
import { arrivalOf, wayName } from '../shared/map-ways.js';
import { warp } from './portal-warp.js';
import { shutOnline } from './which-game.js';

/** The address of the game on `map`, she standing before the twin of the portal `key` there: online or alone, as this page is (?online, ?solo). */
export const wayAddress = (map, key) => {
  // (the address's own words are kept: alone or online)
  const now = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
  return `./?${['online', 'solo'].filter(k => now.has(k)).map(k => k + '&').join('')}map=${map}&at=${encodeURIComponent(key)}`;
};

/**
 * The page was loaded by a portal (?at= in the address): the flight through it goes on over the page while the map
 * is built (client/portal-warp.js). Returns its end (game.js: at the first frame), or nothing to end.
 */
export function inFlight(map) {
  const at = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('at') : null;
  return at ? warp(`${wayName(['world', 'mine', 'deep', 'neon', 'grapelz'].includes(map) ? map : 'island', at)}…`, at === 'ship') : () => {};
}

/** She came through a portal (?at= in the address): she stands before its twin on this map, if it has one. */
export function arrive(sim) {
  const to = typeof location !== 'undefined' ? arrivalOf(sim.world, new URLSearchParams(location.search).get('at')) : null;
  if (!to) return;
  const h = sim.hero;
  h.x = to.x;
  h.z = to.z;
  h.y = sim.world.surfaceAt(to.x, to.z);
  h.yaw = to.yaw;
}

/** Watches what the Sim tells: at the first `mapWay`, leave(event) once (keep her game, then go: game.js). */
export class MapWay {
  /** @param sim @param {(e: any) => void} leave @param {(e: any) => boolean} [calm]  a way that begins with a scene of its own, not with the tunnel (the ship: client/noob-view.js) */
  constructor(sim, leave, calm = () => false) {
    this.sim = sim;
    this.leave = leave;
    this.calm = calm;
    this.seen = sim.told;
    this.gone = false;
  }
  update() {
    if (this.gone) return;
    const e = this.sim.events.find(q => q.n > this.seen && q.kind === 'mapWay');
    this.seen = this.sim.told;
    if (e && shutOnline(e.map)) return; // (a map played alone: online its portal leads nowhere, the line says so: hud.js)
    if (e) (this.gone = true), this.calm(e) || warp(`${e.name}…`), this.leave(e); // (the flight begins at once: the page goes on after it, inFlight)
  }
}
