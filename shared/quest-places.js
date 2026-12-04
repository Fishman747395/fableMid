// The places the tasks name, and where the people of the places stand and the things of the tasks lie: worked out from
// the map alone, so every game on the same map (the page's, a server's) has them in the same places. The map is only
// read; what is worked out is kept once for a map (it never changes).
//   placeOf(W, name)   a place by its name (config/quests.js NPCS `at`):
//                        'hope'                 a place of W.questPlaces (the settlements' quest places), of W.sites,
//                                               of the stops or of the town of Hope (W.hopeTown.places), by key
//                        'kit:hunter@hope'      the kit of this kind laid nearest to that place (a hunter's hut, a lighthouse)
//                        'part:anvil@hope'      the thing of this kind (W.kits.list) nearest to that place (a smithy's anvil)
//                        'door:bobr'            the door of that dungeon that stands in the world
//                        'pack:wolf@fishers'    the home of the pack of this kind nearest to that place
//                      {key, x, z, nx?, nz?, tx?, tz?, spots?} or null: the map has no such place
//   npcAt(W, key)      where a person of NPCS stands {key, x, y, z, yaw, r}, or null
//   thingAt(W, name)   where a task's thing lies at a place {x, y, z}, or null
// Plain functions of the map: no DOM, no three.js, no Math.random, no clock.
import { NPCS } from './config/quests.js';
import { floorAt, freeSpot } from './map.js';

const THING = { room: 0.7, far: 30 }; // a thing lies on free ground with `room` m round it, `far` m from its place's middle at most
const PART = 120; // m: a place's thing (part:) stands this near its place at most

const near = (list, x, z) => {
  let best = null, bd = Infinity;
  for (const p of list) {
    const d = (p.x - x) ** 2 + (p.z - z) ** 2;
    if (d < bd) (bd = d), (best = p);
  }
  return best;
};
// (a stop of the first zone by its key, or by a host's link to it, 'inn-1.camp': island-stops.js)
const stopBy = (W, key) => (W.stops || []).find(s => s.key === ((W.stopLinks || {})[key] || key)) || null;
// (the places of the town of Hope: its square, its workshop, its park: hope-town.js W.hopeTown.places)
const townBy = (W, key) => (W.hopeTown && W.hopeTown.places && W.hopeTown.places.find(p => p.key === key)) || null;
const quayBy = (W, key) => (key === 'quay' && W.begin && W.begin.fisher ? { key, ...W.begin.fisher } : null); // (the Old Fisherman's, by her arrival: island-drill.js)
const byKey = (W, key) => ((W.questPlaces || []).find(p => p.key === key) || (W.sites || []).find(s => s.key === key) || stopBy(W, key) || townBy(W, key) || quayBy(W, key));

/** A place by its name (see the head of the file), or null. The map is only read. @param W @param {string} name */
export function placeOf(W, name) {
  if (typeof name !== 'string') return null;
  const [what, rest] = name.includes(':') ? name.split(':') : ['', name];
  if (!what) return byKey(W, rest);
  if (what === 'door') {
    const d = (W.portals || []).find(p => p.dun === rest && !p.inner && p.name && Math.abs(p.x) <= W.edge && Math.abs(p.z) <= W.edge);
    return d ? { key: name, x: d.x, z: d.z } : null;
  }
  const [kind, by] = rest.split('@'), at = byKey(W, by);
  if (!at) return null;
  if (what === 'kit') {
    const k = near(((W.kits && W.kits.sets) || []).filter(s => s.kind === kind), at.x, at.z);
    return k ? { key: name, x: k.x, z: k.z } : null;
  }
  if (what === 'part') {
    const p = near(((W.kits && W.kits.list) || []).filter(p => p.kind === kind), at.x, at.z);
    return p && Math.hypot(p.x - at.x, p.z - at.z) < PART ? { key: name, x: p.x, z: p.z } : null;
  }
  if (what === 'pack') {
    const p = near((W.packs || []).filter(p => p.kind === kind && !p.dummy), at.x, at.z); // (not the drill line's dummy of that kind)
    return p ? { key: name, x: p.x, z: p.z } : null;
  }
  return null;
}

const kept = new WeakMap(); // the map → what was worked out of it, by a name
const once = (W, name, make) => {
  let all = kept.get(W);
  if (!all) kept.set(W, (all = new Map()));
  if (!all.has(name)) all.set(name, make());
  return all.get(name);
};

/**
 * Where a person of a place stands (config/quests.js NPCS), worked out from the map alone: the free spot nearest his
 * place's middle (and his `off` from it) with room round him, on the ground there, facing the place's road (a place
 * with no road: out of its middle). Null: the map has no such place, or no room there. @param W @param {string} key
 * @returns {{key:string, x:number, y:number, z:number, yaw:number, r:number} | null}
 */
export function spotOf(W, key) {
  const P = NPCS[key], s = P && placeOf(W, P.at);
  if (!s) return null;
  const [a, b] = P.off || [0, 0], road = s.nx !== undefined;
  const x = s.x + (road ? s.tx * a + s.nx * b : a), z = s.z + (road ? s.tz * a + s.nz * b : b);
  const at = freeSpot(W, x, z, P.room, W.groundAt(x, z), P.far);
  if (!at || W.waterAt(at.x, at.z) > W.groundAt(at.x, at.z)) return null;
  const yaw = road ? Math.atan2(-s.nx, -s.nz) : Math.hypot(at.x - s.x, at.z - s.z) > 0.5 ? Math.atan2(at.x - s.x, at.z - s.z) : 0;
  return { key, x: at.x, y: floorAt(W, at.x, at.z, W.groundAt(at.x, at.z) + 1), z: at.z, yaw, r: P.r };
}
/** spotOf, worked out once for a map. */
export const npcAt = (W, key) => once(W, 'npc ' + key, () => spotOf(W, key));

/**
 * Where a task's thing lies at a place: the place's first spot if it has spots (the settlements' quest places), else
 * the free ground nearest its middle; on the ground there. Null: no such place, or no ground for it. @param W @param {string} name
 */
export const thingAt = (W, name) =>
  once(W, 'thing ' + name, () => {
    const s = placeOf(W, name), spot = s && s.spots && s.spots[0];
    const at = !s ? null : spot ? { x: spot.x, z: spot.z } : freeSpot(W, s.x, s.z, THING.room, W.groundAt(s.x, s.z), THING.far);
    if (!at || W.waterAt(at.x, at.z) > W.groundAt(at.x, at.z)) return null;
    return { x: at.x, y: floorAt(W, at.x, at.z, W.groundAt(at.x, at.z) + 1), z: at.z };
  });
