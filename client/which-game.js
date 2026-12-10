// Which game this page is, before anything is built: alone or online, played by a hand or by itself, and on which map.
// The map is the server's word (serve.js: <body data-map>), or the one a way between the maps sent her to (?map= in
// the address: client/map-way.js); and where the server names the island, a NEW heroine begins on the trainee island
// instead (the map `noob`: shared/noob-island.js) and sails to Город Надежды when its lessons are done. New is told
// by her level alone (shared/noob.js beginsOnNoob: under NOOB.done): alone, the level of the game kept in this
// browser (client/save.js; none kept: new); online her level is the server's, which the page does not know before it
// has built a map, so it goes by the level the server said last time in this browser (a note of the page's own, not a
// record of hers: lost, the page guesses «new», and the server's first word puts it right: rightMap).
// The answer is taken once: her level grows as she plays, and the page's map does not change under her.
import { beginsOnNoob } from '../shared/noob.js';
import { keptLevel } from './save.js';
import { ALONE } from '../shared/island.js';

const asked = k => typeof location !== 'undefined' && new URLSearchParams(location.search).has(k);
/** Is the game here online only? (the public server says so in the page: serve.js onlineOnly) */
export const onlineOnly = () => typeof document !== 'undefined' && document.body?.dataset?.online === '1';
/** Is this page the game online? (?online in its address, or a server where it is online only) */
// (?solo: the game alone even where the server is online only: a player may play with no network once the page is in)
export const isOnline = () => (onlineOnly() && !asked('solo')) || asked('online');
/** Is the way to `map` shut on this page: a map played alone only (island.js ALONE), and this page online? (its portal leads nowhere: map-way.js, hud.js) @param {string} map */
export const shutOnline = map => ALONE.includes(map) && isOnline();
/** ?bot: the page plays by itself (client/autopilot.js) */
export const isBot = () => asked('bot');

const MAPS = ['island', 'world', 'noob', 'mine', 'deep', 'neon', 'grapelz'], HEARD = 'gtamidfable.online-lvl';
const store = () => (typeof localStorage !== 'undefined' ? localStorage : null);
/** The level the server last said hers is, as this browser noted it; 0: never. */
function heardLevel() {
  try {
    return Number(store()?.getItem(HEARD)) || 0;
  } catch {
    return 0;
  }
}
/** The server has said her level: noted for the next visit's first guess. @param {number} lvl */
export function hearLevel(lvl) {
  try {
    if (heardLevel() !== lvl) store()?.setItem(HEARD, String(lvl));
  } catch {} // (a browser that keeps nothing: the next visit guesses «new»)
}
/** The map the address asks for by name (?map=), or null. */
const askedMap = () => {
  const m = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('map') : null;
  return MAPS.includes(m) ? m : null;
};
const named = () => (typeof document !== 'undefined' && document.body?.dataset?.map) || 'island';

let chosen = '', key = '';
/**
 * The map this page plays on: 'island', 'world', 'noob', 'mine', 'deep', 'neon' or 'grapelz'. Online the server has a room on each, and
 * the page says which it is on (client/online.js).
 */
export const mapName = () => {
  const now = `${named()}|${typeof location !== 'undefined' ? location.search : ''}`; // (one answer a page: a test's next page asks anew)
  if (chosen && key === now) return chosen;
  key = now;
  const want = askedMap(), base = named();
  // (a page that plays by itself is the stream's: it plays the big island unless told otherwise)
  // (and only a page: the page's code run with no page, a test's, is given the server's map)
  const fresh = typeof document !== 'undefined' && !want && base === 'island' && !isBot() && beginsOnNoob(isOnline() ? heardLevel() : keptLevel(store()));
  return (chosen = want || (fresh ? 'noob' : base));
};
/**
 * Online, the server's first word of her level: if the page guessed her map wrong (a new browser of an old heroine,
 * or a new heroine made on a page of the big island), the address of the right one; else null. The old world, the
 * mine and the deep dungeons, asked for by name (a portal's way, a door's), are never left. @param {number} lvl
 */
export function rightMap(lvl) {
  hearLevel(lvl);
  if (['world', 'mine', 'deep', 'neon', 'grapelz'].includes(askedMap()) || named() !== 'island' || isBot()) return null;
  const right = beginsOnNoob(lvl) ? 'noob' : 'island';
  return right === mapName() ? null : `${freshAddress()}${freshAddress().includes('?') ? '&' : '?'}map=${right}`;
}
/** This page's address with no map and no way in it (alone or online as it is): where a new heroine's game is loaded. */
export const freshAddress = () => {
  const words = ['online', 'solo'].filter(asked);
  return `./${words.length ? '?' + words.join('&') : ''}`;
};
