// The half-abandoned town by Город Надежды (shared/town.js, its buildings shared/town-parts.js; road map stage 2.3):
// many people lived here, few are left. A grey box for now (the owner runs through it first, its dress comes later):
// blocks of concrete shells round a plaza, the outer ones a hunt (creatures in the empty streets and inside, chests
// in the houses), the core alive (the plaza: no pack; the survivors, the elder and a trader will stand there).
// Units: metres, seconds, levels. The town's own grid lies along the map's axes: x east, z south.
export const TOWN = {
  on: true,
  name: 'Старый город', // what it is called (the page's map, the news)
  // ---- the plan: grid × grid cells of `cell` m (a block and the half street round it), `street` m between two
  // blocks; the middle cell is the plaza (the core), the ring round it the inner blocks, the ring past them the outer
  // ones; the outer ring's four corners are left out (a round town). r: m from its middle: what is the town (a place:
  // W.zoneAt 'village' there, so no tree, no kit, no thing of the land and no other pack); fade: m past r over which
  // its level meets the land
  grid: 5, cell: 40, street: 10, r: 116, fade: 34,
  // ---- where it stands: the nearest good ground to the start's village (W.sites 'hope'), `from` m from its middle
  // [least, most], tried every `pace` m on a square grid, its ground sampled every `sample` m over r + fade: the
  // land under it may differ by `level` m at most (the lot is levelled at their mean), no water, no road within
  // `road` m, the forest's share under `wood`, `stop` m off a stop's yard and `site` m off another place's lot, and its
  // edge off the rounds `drill` of where the game begins (DRILL.spawn and its look: [m to her right, m ahead, r m]:
  // the spawn, the drill line's far end on her left, the test field ahead). Of those that fit, the one with the least
  // of (the land's range m + m from the village / `far`)
  find: { from: 260, to: 760, pace: 20, sample: 10, level: 12, road: 8, wood: 0.7, stop: 30, site: 30, drill: [[0, 0, 60], [-135, 22, 60], [0, 115, 95]], far: 30 },
  // ---- a building (town-parts.js): storey m floor to floor, slab and wall m thick, a bay of its walls m (a window
  // or a door a bay), a door m wide and high, a window from `sill` to `lintel` m over its floor and `win` m wide, the
  // rim round a roof `rail` m high; the stairs: two lanes `w` m wide along its back wall, `steps` steps of `run` m a
  // flight (a step rises storey / steps: under HERO.step), a landing of `w` m at each end; a frame's columns m thick
  storey: 3.5, slab: 0.3, wall: 0.3, bay: 3.5, door: [2.2, 2.6], sill: 1.0, lintel: 2.3, win: 1.5, rail: 1.0,
  stair: { w: 1.6, steps: 12, run: 0.55 },
  column: 0.45,
  // ---- the blocks: what a block may be, by its ring (1: inner, alive; 2: outer, the hunt), each plan's share. A plan
  // (town.js PLANS): 'two' a house along the street on each side of a yard, 'ell' two houses round a corner of the
  // yard, 'tower' one tall one, 'frame' the bare frame of one never finished, 'ruin' the shell of one half fallen
  plans: { 1: { two: 3, ell: 3, tower: 1 }, 2: { two: 2, ell: 2, tower: 2, frame: 2, ruin: 2 } },
  // storeys [least, most] by ring and plan; `broken`: of an outer house, the share of its upper walls' bays fallen out
  storeys: { 1: [2, 3], 2: [2, 4], tower: [4, 5], frame: [3, 4], ruin: [2, 3] },
  broken: 0.3,
  // ---- what lies in the streets and yards of the outer blocks: so many heaps of rubble and burnt-out cars a
  // block (a heap [least, most] m high, a car's box), never on the way into a door (`door` m before it kept clear)
  rubble: { n: [2, 4], h: [0.4, 1.3], size: [1.5, 3.5], car: { w: 1.9, l: 4.4, h: 1.4, n: 1 }, door: 4 },
  // ---- the core: the plaza's middle cell; a plinth in its middle (m a side, m high) and the places the living will
  // stand at ([key, m east, m south of the plaza's middle]: the page and the next slice read W.town.core)
  plinth: { side: 5, h: 0.8 },
  core: [['elder', -8, -6], ['trader', 8, -6], ['fire', 0, 9], ['board', -12, 8], ['survivors', 11, 8]],
  // ---- the hunt in the outer blocks (W.packs, layer 'town'): a pack in the street or the yard of each outer block
  // (`yard`: size [least, most], its level `up` over the land's there) and one inside the ground storey of each of its
  // houses (`inside`, kept to its room: leash, aggro, roam m; the first of it a leader by `lead`: its share of the
  // packs inside); back `respawn` s after it fell, when nobody is within `far` m; none within `quiet` m of the plaza's middle
  yard: { size: [2, 3], up: 1, respawn: 45 },
  inside: { size: [1, 2], up: 2, respawn: 60, leash: 22, aggro: 9, roam: 2, spread: 1.5, lead: 0.35 },
  far: 40, quiet: 40,
  // ---- the chests (chests.js): a square of the map that holds a part of the town has its chests in the outer
  // blocks' houses, and only there (an upper floor's corner first: a climb is worth it); `in` m from a corner's walls
  chests: { in: 1.3 },
};
