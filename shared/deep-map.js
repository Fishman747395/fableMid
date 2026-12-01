// The deep dungeons, «Подземелья», as a map of the game (their list and numbers: config/deep.js; the map `deep` of
// island.js loadMap): MID's six big dungeons by its own plans laid in a row under the ground, each a dungeon of its own
// (world/dungeon.js layDungeon: its floor, walls, seals and creatures' places, as the old world lays its six), on an
// island's shell as the mine's (under-shell.js): inside a dungeon's box the ground is its floor. One comes into a
// dungeon by its door on the big island (map-ways.js deepWays) and goes out by its way back to it; no way leads from
// one dungeon to another.
//   W.deep      {name, key}: the map is the deep dungeons' (the page fetches their view: client/deep-view.js)
//   W.dungeons  [the six]: each with its den (stood when somebody first comes in, stepped only while somebody is in:
//               dungeons.js), its seals (MID's gates held by its wardens; the last a cage round its chest, held by its
//               boss: `vault`), `own` (drawn by its own view, not dungeon-scene.js), `need` (the level she must have to
//               be in it: under it she is taken out by its way back), `arrive` (where one comes in), `out` (its way back)
//   W.portals   each dungeon's way back to its door (`map` 'island', `key` DEEP_MAP.way + its key, `exit`), and the Amber
//               Labyrinth's pads between its sectors (world/dungeon.js padsOf)
//   W.chestSpots(x0, z0, side)   the chests by the bosses, chests of the map (chests.js): each player's own to open, once
//   W.start, W.carStart   where one comes in with no word of a way: the first dungeon's entrance, her car on her right
// Walls: all the rock of each dungeon's box (boxes of W.solids, merged along the rows; no plan has floor on its box's
// edge), a ceiling over it (a box that hangs, `storey`: a ray at a height under it passes). Plain functions of a seed: no DOM,
// no three.js, no Math.random, no clock.
import { DEEP_MAP as M, DEEP } from './config/deep.js';
import { DUNGEON, DEN } from './config/dungeon.js';
import { MAP_WAYS } from './config/map-ways.js';
import { SparseGrid, Collision } from './grid.js';
import { layDungeon, padsOf, planOf, besideOf } from './world/dungeon.js';
import { beastOf } from './subs.js';
import { underShell, bareRest } from './under-shell.js';

const NONE = Object.freeze([]);

/** The word of a deep dungeon's way (both its rings: the door on the big island, its way back): ?map=deep&at=<it>. @param {string} key */
export const deepWay = key => M.way + key;

/** The deep dungeons of a seed, as a map of the game: the same from the same seed. */
export function buildDeep(seed = M.seed) {
  const { W, G } = underShell(seed, M.edge, M.deep); // (an island's shell, its land deep under the dungeons)
  W.solids = new SparseGrid(16);
  W.col = new Collision(W.solids, { cell: W.VC, get: W.vegCell });
  W.dungeons = [];
  W.portals = [];
  // ---- the row: the six side by side along x, `gap` m apart, the row's middle at x = 0; each one's middle at z = 0
  const C = DUNGEON.cell, plans = DEEP.map(cfg => planOf(cfg)), long = plans.reduce((a, P) => a + P.w * C, 0) + M.gap * (plans.length - 1);
  if (long / 2 > M.edge - M.gap) throw new Error('the deep dungeons\' row is longer than their map');
  let x0 = Math.round(-long / 2);
  DEEP.forEach((cfg, i) => {
    const P = plans[i], z0 = Math.round((-P.h * C) / 2);
    const d = layDungeon(W.solids, cfg, P, i, { x0, z0, y: M.y, wall: M.wall, roof: M.roof, solid: true, cage: M.cage });
    // (its ceiling: nobody rises over its walls; its box's edge is all rock in every plan, so nobody steps out of it)
    W.solids.add({ minX: d.x0, maxX: d.x1, minZ: d.z0, maxZ: d.z1, base: d.y + M.roof, small: false, storey: true });
    // its way back to its door on the big island, by its entrance (as the old world's `_out`: 5 cells off it, she comes
    // in looking away from it), and the Labyrinth's pads
    const back = besideOf(d, P.ent[0], P.ent[1], 5 * C), arrive = { x: d.ent.x, z: d.ent.z, yaw: back.yaw + Math.PI };
    const out = { id: d.id + '_out', key: deepWay(d.id), map: 'island', dun: d.id, di: i, name: M.out, sub: '', lv: d.lv, x: back.x, z: back.z, y: d.y, r: MAP_WAYS.r, yaw: back.yaw + Math.PI, to: arrive, exit: true };
    W.portals.push(out, ...padsOf(d, P));
    Object.assign(d, { own: true, need: cfg.lv[0], arrive, out });
    // (a spot's own numbers, read as it stands: dungeons.js openDen, monsters.js fill)
    for (const s of d.spots) {
      s.back = s.boss ? M.back.boss : s.warden ? M.back.warden : M.back.mob;
      if (s.n && !s.way) s.n = M.pack[0] + (s.n - DEN.pack[0]) % (M.pack[1] - M.pack[0] + 1); // (its packs as the mine's: the plan laid them by DEN.pack, in turn)
      const own = s.boss ? M.boss : s.warden ? M.warden : null;
      if (own) Object.assign(s, { hp: own.hp, dmg: own.dmg, worth: own.hp }, s.boss ? { leader: true } : {});
    }
    W.dungeons.push(d);
    x0 += P.w * C + M.gap;
  });

  // ---- inside a dungeon's box the ground is its floor (as the mine's: not heightAt, whose mesh the page draws deep under it)
  const X0 = W.dungeons[0].x0;
  W.dunAt = (x, z) => {
    if (x < X0) return null;
    for (const d of W.dungeons) if (x >= d.x0 && x < d.x1 && z >= d.z0 && z < d.z1) return d;
    return null;
  };
  const wrap = (name, f) => {
    const was = W[name];
    W[name] = (x, z, ...a) => {
      const d = W.dunAt(x, z);
      return d ? f(d, x, z) : was(x, z, ...a);
    };
  };
  for (const name of ['groundAt', 'surfaceAt', 'floorAt', 'standAt']) wrap(name, d => d.y);
  wrap('slopeAt', () => ({ sx: 0, sz: 0, s: 0 }));
  wrap('seaAt', () => false);
  wrap('waterAt', () => -Infinity);
  wrap('deckAt', () => null);
  wrap('roadNear', () => null);
  wrap('roadClear', () => true);
  wrap('biomeAt', d => d.id);
  wrap('zoneAt', (d, x, z) => (Math.hypot(x - d.ent.x, z - d.ent.z) < DUNGEON.gate ? d.id + '_gate' : d.id));

  // ---- where one comes in with no word of a way, and rises after a fall: the entrance of the dungeon she is in; her
  // car waits on her right there (as in the mine: the game keeps a car of hers, and C calls it wherever she is)
  const first = W.dungeons[0], A = first.arrive;
  W.start = { x: A.x, z: A.z, yaw: A.yaw, name: M.name, dummies: false };
  const room = (x, z) => [-2.5, 0, 2.5].every(a => [-2.5, 0, 2.5].every(b => first.isFloor(x + a, z + b)));
  const car = [M.car, -M.car].map(r => ({ x: A.x - Math.cos(A.yaw) * r, z: A.z + Math.sin(A.yaw) * r })).find(p => room(p.x, p.z)) || A;
  W.carStart = { x: car.x, z: car.z, yaw: A.yaw };
  W.cars = [{ type: 'sport', color: 0xd93025, x: car.x, z: car.z, yaw: A.yaw, starter: true }];
  W.riseAt = (x, z) => {
    const d = W.dunAt(x, z);
    return d ? { ...d.arrive, name: d.name } : W.start;
  };

  // ---- the chests by the bosses: chests of the map (chests.js asks a square of the map for its places)
  const chests = W.dungeons.map(d => {
    const boss = d.spots.find(s => s.boss);
    return { x: d.chest.x, y: d.y, z: d.chest.z, yaw: d.chest.yaw, by: 'vault', lv: boss.lv, tier: beastOf(boss.kind, boss.sub).tier, rare: M.chest.rare, wait: M.chest.wait };
  });
  W.chestSpots = (sx, sz, side) => {
    const here = chests.filter(c => c.x >= sx && c.x < sx + side && c.z >= sz && c.z < sz + side);
    return here.length ? here : NONE;
  };

  W.deep = { name: M.name, key: M.key };
  bareRest(W, G); // (the island's shell: what its drawers and systems ask, all of it none here)
  return W;
}
