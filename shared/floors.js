// The lower floors of the real cities' towers. The cities' maps (shared/world/minsk-data.js, warsaw-data.js: copied, made
// from OpenStreetMap) draw a tall or stepped house by its pieces (building:part), each with the height it starts at, and
// leave its outline out. Where the pieces do not reach the ground (a tower mapped from its 5th storey up, its lower
// floors known by the outline only: the InterContinental of Warsaw), the house hung in the air with nothing under it,
// and, not a wall for the game, she walked under it. This pass, run once over a map before the world is built
// (old-map.js buildMap), stands such a piece on what is under it:
//   a raised piece (its base FLOORS.min m up or more) RESTS where another house under it reaches its base (within
//   FLOORS.gap m), that house itself on the ground or resting. A piece that rests under less than FLOORS.rest of its
//   footprint FLOATS, and is carried down: to the ground, or to the roof under it. It is a wall from then on.
//   Left in the air, as they are, and no wall (one walks and drives under them):
//     a canopy (OpenStreetMap's building=roof) and a thin slab (FLOORS.thin m thick or less: a skyway, a cornice);
//     a piece a street, a lane or a track runs under (its middle line passes through the footprint: a gateway into a
//     yard, a house on legs across the street): a wall there would stand across the cars' way.
// The Sim's walls and the page's drawing both read the map (real-city.js, client/real-city-scene.js): changed here,
// they stay one. The same from the same map: no luck, no clock. A map is done once (the tests share one).
import { MINSK_MAP } from './world/minsk-data.js';
import { WARSAW_MAP } from './world/warsaw-data.js';
import { FLOORS } from './config/core.js';

const CELL = 320; // dm: the grid the houses and the streets' pieces are looked up in
const DRIVE = ['primary', 'primary_link', 'secondary', 'secondary_link', 'tertiary', 'tertiary_link', 'residential', 'unclassified', 'living_street', 'service'];
const DONE = new WeakMap(); // a map → what was done to it

/**
 * @typedef {{filled: number[], canopy: number[], thin: number[], street: number[], rests: number, slivers: number}} Floors
 * the houses' numbers in map.b: carried down; left in the air as a canopy, as a thin slab, over a street; how many
 * raised ones rest on a house; how many are too narrow to be looked under (left as they are)
 */

/** Stand the floating pieces of every real city's map on the ground. Call before buildWorld; a second call does nothing. */
export function groundFloors() {
  for (const map of [MINSK_MAP, WARSAW_MAP]) floorsOf(map);
}

/** What the pass did to a map (and does, the first time it is asked). @returns {Floors} */
export function floorsOf(map) {
  let f = DONE.get(map);
  if (!f) DONE.set(map, (f = settle(map)));
  return f;
}

// is a point inside a shape: its outer ring less its holes (even-odd over all the rings)
function inside(rings, x, y) {
  let hit = false;
  for (const r of rings)
    for (let i = 0, n = r.length, j = n - 2; i < n; j = i, i += 2)
      if (r[i + 1] > y !== r[j + 1] > y && x < r[i] + ((y - r[i + 1]) / (r[j + 1] - r[i + 1])) * (r[j] - r[i])) hit = !hit;
  return hit;
}
// do the pieces a–b and c–d cross
function cross(ax, ay, bx, by, cx, cy, dx, dy) {
  const side = (px, py, qx, qy, rx, ry) => Math.sign((qx - px) * (ry - py) - (qy - py) * (rx - px));
  return side(ax, ay, bx, by, cx, cy) !== side(ax, ay, bx, by, dx, dy) && side(cx, cy, dx, dy, ax, ay) !== side(cx, cy, dx, dy, bx, by);
}
function boxOf(l) {
  const b = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < l.length; i += 2) {
    b[0] = Math.min(b[0], l[i]);
    b[1] = Math.min(b[1], l[i + 1]);
    b[2] = Math.max(b[2], l[i]);
    b[3] = Math.max(b[3], l[i + 1]);
  }
  return b;
}
// a grid of things by their boxes: add(box, thing), at(x, y) → the things whose box's cells hold the point
function gridOf() {
  const cells = new Map(), key = (i, j) => i * 100003 + j, c = v => Math.floor(v / CELL);
  return {
    add(b, v) {
      for (let i = c(b[0]); i <= c(b[2]); i++)
        for (let j = c(b[1]); j <= c(b[3]); j++) {
          const k = key(i, j);
          if (!cells.has(k)) cells.set(k, []);
          cells.get(k).push(v);
        }
    },
    at: (x, y) => cells.get(key(c(x), c(y))) || [],
  };
}

// The points a house is looked under at: the middles of the cells of a `step` m grid that lie in it (decimetres). A house
// too narrow for the grid is tried on a grid half as wide, and again; none found, it has no points.
function pointsOf(rings, box) {
  for (let s = FLOORS.step * 10; s >= 5; s /= 2) {
    const pts = [];
    for (let y = (Math.floor(box[1] / s) + 0.5) * s; y < box[3]; y += s)
      for (let x = (Math.floor(box[0] / s) + 0.5) * s; x < box[2]; x += s) if (inside(rings, x, y)) pts.push(x, y);
    if (pts.length) return pts;
  }
  return [];
}

/** @returns {Floors} */
function settle(map) {
  const B = map.b, min = FLOORS.min * 10, gap = FLOORS.gap * 10;
  const boxes = B.map(b => boxOf(b[3])), houses = gridOf(), ways = gridOf();
  B.forEach((b, i) => houses.add(boxes[i], i));
  // the middle lines of the streets, the lanes and the rails: pieces [ax, ay, bx, by], dm
  const lay = l => {
    for (let i = 0; i + 3 < l.length; i += 2) ways.add([Math.min(l[i], l[i + 2]), Math.min(l[i + 1], l[i + 3]), Math.max(l[i], l[i + 2]), Math.max(l[i + 1], l[i + 3])], [l[i], l[i + 1], l[i + 2], l[i + 3]]);
  };
  for (const [, k, l] of map.r) if (DRIVE.includes(map.roadKinds[k])) lay(l);
  for (const [, l] of map.rail || []) lay(l);
  // does a way run under a house: a piece of its middle line ends in the footprint or crosses its edge
  const wayUnder = (rings, box) => {
    const seen = new Set();
    for (let x = box[0]; x < box[2] + CELL; x += CELL)
      for (let y = box[1]; y < box[3] + CELL; y += CELL)
        for (const p of ways.at(Math.min(x, box[2]), Math.min(y, box[3]))) {
          if (seen.has(p)) continue;
          seen.add(p);
          if (inside(rings, p[0], p[1]) || inside(rings, p[2], p[3])) return true;
          for (const r of rings) for (let i = 0, n = r.length, j = n - 2; i < n; j = i, i += 2) if (cross(p[0], p[1], p[2], p[3], r[j], r[j + 1], r[i], r[i + 1])) return true;
        }
    return false;
  };

  /** @type {Floors} */
  const out = { filled: [], canopy: [], thin: [], street: [], rests: 0, slivers: 0 };
  // from the lowest up: what a piece may rest on is decided before it. stands[i]: the house is on the ground or rests
  const stands = B.map(b => b[1] < min), roof = (map.buildingKinds || []).indexOf('roof');
  const raised = B.map((b, i) => i).filter(i => !stands[i]).sort((p, q) => B[p][1] - B[q][1] || p - q);
  for (const i of raised) {
    const b = B[i], base = b[1], pts = pointsOf(b.slice(3), boxes[i]), n = pts.length / 2;
    if (!n) {
      out.slivers++;
      continue;
    }
    // under each point: does it rest; if not, the highest roof under it (0: the ground)
    let rests = 0, hangs = 0;
    const floors = [];
    for (let k = 0; k < pts.length; k += 2) {
      const x = pts[k], y = pts[k + 1];
      let held = false, hung = false, floor = 0;
      for (const j of houses.at(x, y)) {
        const q = B[j], bx = boxes[j];
        if (j === i || q[1] >= base || x < bx[0] || x > bx[2] || y < bx[1] || y > bx[3] || !inside(q.slice(3), x, y)) continue;
        if (q[0] >= base - gap) stands[j] ? (held = true) : (hung = true);
        else floor = Math.max(floor, q[0]);
      }
      if (held) rests++;
      else if (hung) hangs++;
      else floors.push(floor);
    }
    if (rests >= FLOORS.rest * n) {
      stands[i] = true;
      b[2] = 1;
      out.rests++;
    } else if (rests + hangs >= FLOORS.rest * n) {
      // (on a house that is itself left in the air, a passage's: it stays over it, no wall as it)
      b[2] = 0;
      out.rests++;
    } else if ((map.bk && map.bk[i] === roof ? out.canopy : b[0] - base <= FLOORS.thin * 10 ? out.thin : wayUnder(b.slice(3), boxes[i]) ? out.street : null)?.push(i)) b[2] = 0;
    else {
      // down to the floor under the most of what floats of it (a tower a little wider than its podium stands on the
      // podium; one mostly past it, on the ground)
      floors.sort((p, q) => p - q);
      b[1] = floors[floors.length >> 1];
      b[2] = 1;
      stands[i] = true;
      out.filled.push(i);
    }
  }
  return out;
}
