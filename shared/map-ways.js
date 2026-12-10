// The portals between the game's maps (numbers: config/map-ways.js). On the island two stand by Город Надежды (at
// the plan's place of them, W.byHope.portals: island.js), to
// Minsk and to Warsaw of the old world, and beside them one to Neon City (config/neon.js) and one to the starting
// world of Grapelz (M.grapelz; its map's numbers: config/grapelz.js; its twin stands by where that map begins, grapelz-map.js); in each of those cities
// (world/real-city.js) one stands back to Город Надежды, and one to Neon City.
// Each is a ring of W.portals with `map` (the map it leads to) and `key` (its twin's there: the city's short word); the
// Sim does not move her through it (the other map is another world): she is told `mapWay` (shared/dungeons.js) and the
// page loads the game on that map, standing her before the twin (client/map-way.js, arrivalOf).
//   islandWays(W)      the island's two, at the plan's place by Город Надежды: after the zone's dress (island.js)
//   homeWay(W, key, at, to)   one ring back to Город Надежды, where the old world's city `key` puts it
//   arrivalOf(W, key)  where one who came from the other map through the twin of `key` stands, or null
//                      (the ship from the trainee island, `ship`, has no twin: she stands where the game begins)
//   wayName(map, key)  the name over the portal one came to `map` by (the page's flight says it)
//   mineWay(W)         the big island's door to the mine (config/mine.js), where the map says (W.mine) or, while
//                      it says nowhere, by where the game begins; its twins are the mine's ways out (mine-map.js)
//   neonWay(W, city, near, streets)   in a real city of the old world (Warsaw, Minsk: real-city.js), the ring to Neon
//                      City (config/neon.js), on free ground round where one steps out (`near`), off the city's streets;
//                      its twin is the city's ring back (neon-map.js)
//   deepWays(W)        the big island's six doors to the deep dungeons (config/deep.js), each where the map says
//                      (W.dunDoors) or, while it says nowhere, stand-ins in a row by where the game begins; each lets
//                      in from its dungeon's first level (`need`); their twins are the dungeons' ways back (deep-map.js)
// Plain functions of the map: no DOM, no three.js, no Math.random, no clock.
import { MAP_WAYS as M } from './config/map-ways.js';
import { MINE } from './config/mine.js';
import { DEEP, DEEP_MAP } from './config/deep.js';
import { DUMMY } from './config/core.js';
import { NOOB } from './config/noob.js';
import { NEON } from './config/neon.js';
import { isFree } from './map.js';
import { atan2, sin, cos, hypot, PI } from './worldgen/det.js';

const SHIP = 'ship'; // the word of the way by sea from the trainee island (noob.js tells it; the page's address carries it: ?at=ship): it leads to where the game begins on the big island
// a ring: its id ends in `_in` as a way out of the world (the page puts a beam of light over it: client/dungeon-scene.js)
const ring = (key, map, name, x, z, y, yaw, to) => ({ id: `${key}_${map}_in`, key, map, name, x, z, y, r: M.r, yaw, to });

/** The island's two portals by Город Надежды (to Minsk, to Warsaw): at the plan's place of them, looking at the town, off the road, clear of all that stands there; the rings to Neon City and to the starting world of Grapelz beside them. */
export function islandWays(W) {
  const S = W.byHope.portals, fx = sin(S.yaw), fz = cos(S.yaw), rx = -cos(S.yaw), rz = sin(S.yaw); // (her look; her right)
  const at = (r, f) => ({ x: S.x + rx * r + fx * f, z: S.z + rz * r + fz * f });
  const keep = [W.start, W.carStart, ...DUMMY.at.map(([r, f]) => ({ x: W.start.x - cos(W.start.yaw) * r + sin(W.start.yaw) * f, z: W.start.z + sin(W.start.yaw) * r + cos(W.start.yaw) * f }))];
  if (W.hope) for (const t of [W.hope.board, W.hope.post]) if (t) keep.push(t);
  const things = W.kits ? W.kits.list : [];
  const fits = (x, z) => {
    const g = W.groundAt(x, z);
    return isFree(W, x, z, M.room, g) && W.roadClear(x, z, M.room) && !(W.waterAt(x, z) > g - 0.5) &&
      keep.every(p => Math.hypot(p.x - x, p.z - z) > M.keep) && things.every(p => Math.hypot(p.x - x, p.z - z) > M.room);
  };
  for (let f = M.ahead[0]; f <= M.ahead[1]; f += 2)
    for (const s of M.side) {
      const side = M.cities.map((c, i) => s + (i - (M.cities.length - 1) / 2) * M.apart), pair = side.map(r => at(r, f));
      if (!pair.every(p => fits(p.x, p.z))) continue;
      const ys = pair.map(p => W.groundAt(p.x, p.z));
      if (Math.max(...ys) - Math.min(...ys) > M.level) continue;
      const put = (key, map, name, x, z, y) => {
        const yaw = S.yaw; // (it looks at the town)
        W.portals.push(ring(key, map, name, x, z, y, yaw, { x: x + sin(yaw) * M.out, z: z + cos(yaw) * M.out, yaw }));
        W.clearVeg({ minX: x - M.room * 2, maxX: x + M.room * 2, minZ: z - M.room * 2, maxZ: z + M.room * 2 });
      };
      M.cities.forEach((c, i) => put(c.key, 'world', c.name, pair[i].x, pair[i].z, ys[i]));
      // (the ring to Neon City beside the pair, on its line: to her right of it first, then her left, a little nearer
      // the town or further if it must; the pair stays where it stood before Neon City was)
      const beside = (key, map, name, slots) => {
        for (const df of [0, 2, -2, 4, -4])
          for (const k of slots) {
            const p = at(s + k * M.apart, f + df), y = W.groundAt(p.x, p.z);
            if (!fits(p.x, p.z) || Math.abs(y - ys[0]) > M.level || W.portals.some(q => hypot(q.x - p.x, q.z - p.z) < M.apart - 1e-6)) continue;
            return put(key, map, name, p.x, p.z, y);
          }
      };
      beside(`${NEON.key}-hope`, NEON.key, NEON.portal, [1.5, -1.5, 2, -2]);
      // (the ring to the starting world of Grapelz: the next free place of the same line, past Neon City's first: the
      // older rings stay where they stood, and the pair's other side stays open as it was)
      beside(`${M.grapelz.key}-hope`, M.grapelz.key, M.grapelz.name, [1.5, 2.5, -1.5, -2.5, 2, -2, 3, -3]);
      return;
    }
  throw new Error('no room for the portals to the old world at their place of the plan');
}

/**
 * The old world's ring back to Город Надежды in the real city `key`, standing at `at` (its y the ground's), looking at
 * `to`: where one who comes from the island through its twin stands, looking away from it.
 */
export function homeWay(W, key, at, to) {
  const yaw = atan2(to.x - at.x, to.z - at.z);
  W.portals.push(ring(key, 'island', M.home, at.x, at.z, at.y, yaw, { x: to.x, z: to.z, yaw }));
}

/** The name of the portal one comes to `map` by, at the twin of `key` there (the name over the one she stepped into). */
export const wayName = (map, key) => {
  if (typeof key === 'string' && key.startsWith(M.grapelz.key + '-')) return map === M.grapelz.key ? M.grapelz.name : M.home;
  if (typeof key === 'string' && key.startsWith(NEON.key + '-')) return map === NEON.key ? NEON.portal : (M.cities.find(c => NEON.key + '-' + c.key === key) || { name: M.home }).name;
  const deep = typeof key === 'string' && key.startsWith(DEEP_MAP.way) ? DEEP.find(c => DEEP_MAP.way + c.key === key) : null;
  if (deep) return map === 'deep' ? deep.name : DEEP_MAP.out;
  return key === SHIP ? NOOB.ship.name : key === MINE.key ? (map === 'mine' ? MINE.name : MINE.out.name) : map === 'island' ? M.home : (M.cities.find(c => c.key === key) || { name: M.home }).name;
};

/**
 * In a real city of the old world (Warsaw, Minsk: real-city.js) the ring to Neon City: the nearest place round `near`
 * (where one steps out of the city's portal) that is free, `M.room` m off the city's streets (`streets`: its W.roads,
 * as its traffic drives them) and `M.keep` m from every ring there, looking back at `near`; one who comes back from Neon
 * City stands `M.out` m before it, looking away from it. Its key is the city's with NEON.key before it: its twin in
 * Neon City has the same (neon-map.js). After the city's streets are laid.
 * @param {any} W @param {string} city @param {{x:number, z:number}} near @param {any[]} streets
 */
export function neonWay(W, city, near, streets) {
  const pts = streets.flatMap(r => r.pts.map(p => ({ x: p[0], z: p[1], w: r.w / 2 }))).filter(p => hypot(p.x - near.x, p.z - near.z) < 120);
  const offStreet = (x, z) => pts.every(p => hypot(p.x - x, p.z - z) > p.w + M.room);
  for (let d = M.apart; d <= 80; d += 3)
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * 2 * PI, x = near.x + sin(a) * d, z = near.z + cos(a) * d, g = W.groundAt(x, z), yaw = atan2(near.x - x, near.z - z);
      const to = { x: x + sin(yaw) * M.out, z: z + cos(yaw) * M.out, yaw };
      if (!isFree(W, x, z, M.room, g) || !isFree(W, to.x, to.z, 1, W.groundAt(to.x, to.z)) || !offStreet(x, z) || W.portals.some(p => hypot(p.x - x, p.z - z) < M.keep)) continue;
      W.portals.push(ring(`${NEON.key}-${city}`, NEON.key, NEON.portal, x, z, g, yaw, to));
      return;
    }
}

/**
 * The big island's door to the mine: at W.mine ({x, z, y, yaw}: its mouth, where she stands to enter, facing the rock
 * along yaw, as the island's plan names it; the ring looks the other way: one who comes out walks off the rock), laid by
 * the map's own plan; while the map has none, at a stand-in by where the game begins, on free ground clear of all that
 * stands there, its back to the start. The door is a timber frame in a mound of rock: the
 * mound is a wall on its sides and back (MINE.door), the ring stands in the frame's mouth. Last of the island's builders:
 * it moves nothing laid before it.
 */
export function mineWay(W) {
  const D = MINE.door, at = W.mine || standIn(W), yaw = at.yaw + PI, y = at.y ?? W.groundAt(at.x, at.z);
  const to = { x: at.x + sin(yaw) * M.out, z: at.z + cos(yaw) * M.out, yaw };
  mound(W, at, yaw, D);
  W.portals.push({ ...ring(MINE.key, 'mine', MINE.name, at.x, at.z, y, yaw, to), sub: `ур. ${MINE.lv[0]}–${MINE.lv[1]}`, lv: MINE.lv, door: true });
}

// A door's mound of rock as walls (the mine's, a deep dungeon's): a box either side of the mouth at `at` and one behind
// it, as a body of `D.wide` by `D.deep` m, the mouth looking out along `yaw`
function mound(W, at, yaw, D) {
  const fx = sin(yaw), fz = cos(yaw), rx = -fz, rz = fx;
  const box = (r0, r1, f0, f1) => {
    const xs = [r0, r1].flatMap(r => [f0, f1].map(f => at.x + rx * r + fx * f)), zs = [r0, r1].flatMap(r => [f0, f1].map(f => at.z + rz * r + fz * f));
    W.solids.add({ minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs), small: false });
  };
  const half = D.wide / 2, mouth = D.mouth / 2;
  box(-half, -mouth, -D.deep, D.lip);
  box(mouth, half, -D.deep, D.lip);
  box(-half, half, -D.deep, -D.back);
}

/**
 * The big island's doors to the deep dungeons (config/deep.js DEEP), one a dungeon: each where the map's plan has her
 * stand to enter it, facing it (W.dunDoors: {bobr: {x, z, y?, yaw}, ...}); while it has none, stand-ins in a row by
 * where the game begins (deepRow). The door's mouth stands DEEP_MAP.door.ahead m before her, looking back at her, in a
 * mound of rock as the mine's; one who comes back stands where she stood, looking away from it. A ring of W.portals
 * with `map` 'deep', `key` its way's word (deep-map.js deepWay), `dun` its dungeon's key (a task's 'door:bobr'), `need`
 * the level it lets in from (shared/dungeons.js). Last of the island's builders, after the mine's door: it moves
 * nothing laid before it.
 */
export function deepWays(W) {
  const D = DEEP_MAP.door, plan = W.dunDoors ? DEEP.map(c => W.dunDoors[c.key]) : null, row = plan && plan.every(Boolean) ? plan : deepRow(W);
  DEEP.forEach((cfg, i) => {
    const at = row[i], yaw = atan2(-sin(at.yaw), -cos(at.yaw)), mouth = { x: at.x + sin(at.yaw) * D.ahead, z: at.z + cos(at.yaw) * D.ahead }; // (the door looks back at her)
    mound(W, mouth, yaw, D);
    const p = ring(DEEP_MAP.way + cfg.key, 'deep', cfg.name, mouth.x, mouth.z, W.groundAt(mouth.x, mouth.z), yaw, { x: at.x, z: at.z, yaw }); // (back, she stands where she stood, looking away from it)
    W.portals.push({ ...p, sub: `ур. ${cfg.lv[0]}–${cfg.lv[1]}`, lv: cfg.lv, need: cfg.lv[0], dun: cfg.key, door: 'deep' });
  });
}

// The stand-ins of the six doors (no map's plan has put them anywhere yet): the nearest row, in rings round where the
// game begins, across the way out from it (its middle `d` m out, the row square to that way), where each one's place
// to stand and its door's mouth beyond it are on open, level ground off the roads, clear of all that stands there.
// Each place to stand looks away from the start, at its door. [{x, z, y, yaw}], in DEEP's order from her left.
function deepRow(W) {
  const D = DEEP_MAP.door, S = W.start, n = DEEP.length, things = [W.start, W.carStart, ...W.portals, ...(W.kits ? W.kits.list : []), ...(W.drill ? W.drill.list : []), ...(W.packs || [])];
  if (W.hope) for (const t of [W.hope.board, W.hope.post]) if (t) things.push(t);
  if (W.dailyStone) things.push(W.dailyStone);
  const open = (x, z, g) => isFree(W, x, z, D.room, g) && W.roadClear(x, z, D.room) && !(W.waterAt(x, z) > g - 0.5) && W.slopeAt(x, z).s <= D.slope && things.every(p => hypot(p.x - x, p.z - z) >= D.keep);
  for (let d = D.from; d <= D.to; d += D.step)
    for (let k = 0; k < D.ways; k++) {
      const a = S.yaw + PI + (k * 2 * PI) / D.ways, ox = sin(a), oz = cos(a), row = [];
      for (let j = 0; j < n; j++) {
        const s = (j - (n - 1) / 2) * D.apart, x = S.x + ox * d - oz * s, z = S.z + oz * d + ox * s, g = W.groundAt(x, z);
        const mx = x + ox * D.ahead, mz = z + oz * D.ahead, mg = W.groundAt(mx, mz);
        if (!open(x, z, g) || !open(mx, mz, mg) || Math.abs(mg - g) > D.level || hypot(S.x - x, S.z - z) < D.from) break;
        row.push({ x, z, y: g, yaw: atan2(ox, oz) });
      }
      if (row.length === n) return row;
    }
  throw new Error('no room for the doors of the deep dungeons by ' + S.name);
}

// A free spot for the door by where the game begins (no map's plan has put it anywhere yet): the nearest, in rings
// round the start, where its mound stands on open, level ground off the roads and clear of all that stands there.
function standIn(W) {
  const D = MINE.door, S = W.start, things = [W.start, W.carStart, ...W.portals, ...(W.kits ? W.kits.list : []), ...(W.drill ? W.drill.list : []), ...(W.packs || [])];
  if (W.hope) for (const t of [W.hope.board, W.hope.post]) if (t) things.push(t);
  if (W.dailyStone) things.push(W.dailyStone);
  for (let d = D.from; d <= D.to; d += D.step)
    for (let k = 0; k < D.ways; k++) {
      const a = S.yaw + PI + (k * 2 * PI) / D.ways, x = S.x + sin(a) * d, z = S.z + cos(a) * d, g = W.groundAt(x, z);
      if (!isFree(W, x, z, D.room, g) || !W.roadClear(x, z, D.room) || W.waterAt(x, z) > g - 0.5 || W.slopeAt(x, z).s > D.slope) continue;
      if (things.some(p => hypot(p.x - x, p.z - z) < D.keep) || hypot(S.x - x, S.z - z) < D.from) continue;
      const yaw = atan2(x - S.x, z - S.z); // (facing the rock, as W.mine: the mouth looks at the start)
      if ([-1, 1].some(r => Math.abs(W.groundAt(x + cos(yaw) * r * D.room, z - sin(yaw) * r * D.room) - g) > D.level)) continue;
      return { x, z, y: g, yaw };
    }
  throw new Error('no room for the door of ' + MINE.name + ' by ' + S.name);
}

/** Where one who came from the other map through the twin of `key` stands ({x, z, yaw}), or null: no such ring on this map. */
export const arrivalOf = (W, key) => {
  const p = key ? (W.portals || []).find(q => q.map && q.key === key) : null;
  return p ? p.to : null;
};
