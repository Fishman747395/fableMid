// A building of the town (config/town.js TOWN) as boxes, as a villa's are (villa-parts.js): its walls with doorways and
// windows, its floors, its stairs, its roof and the rim round it. The Sim's walls and floors are these boxes
// (shared/town.js puts them into W.solids) and the page draws the very same list (client/town-view.js).
//   a building  {x0, z0, x1, z1: its rect on the map; n: its storeys; along: 'x' | 'z', its long side; front: +1 | -1,
//               which long side is its face (+1: the one at the rect's far edge across its length); kind: 'shell' a
//               house, 'frame' the bare frame of one never finished (columns, floors, stairs), 'ruin' one half fallen
//               (no roof, its top storey's walls broken); broken: the share of its upper walls' bays fallen out; seed}
//   a part      {kind: 'wall' | 'slab' | 'step' | 'rail' | 'post', x0, z0, x1, z1, y0, y1: m over the town's level}
// Its stairs go up its back wall in two lanes, turning at each floor: a flight of lane A along its length from the
// floor below, the next back along lane B beside it, and so on to the roof; each floor is open over the flight that
// comes up to it, and a landing at each end of the lanes joins them. A doorway is a gap in a ground storey's wall under
// a lintel that hangs (`base`); a window a gap between a sill and a lintel. How a body meets a part: grid.js.
// Plain functions of a building: no DOM, no three.js, no Math.random, no clock (its broken bays are its seed's).
import { TOWN as T } from './config/town.js';
import { less } from './villa-parts.js';
import { rng } from './noise.js';

/** A storey's floor, m over the town's level. */
export const floorOf = k => k * T.storey;
/** The length of a flight of stairs, m. */
export const flightLen = () => T.stair.steps * T.stair.run;
/** The least length a building needs for its stairs and their landings, m. */
export const leastLen = () => flightLen() + 2 * T.stair.w + 2 * T.wall + 1;

/** Does the building have a roof one stands on (and stairs up to it)? */
export const roofed = b => b.kind !== 'ruin';

/**
 * The building's own frame: u along its length, v across it (0 at its rect's near edge). Where its stairs are, its
 * doors and its walls' bays: {L, D, back: v of its back wall's inner face side (0 or D), lanes: [[v0, v1] of lane A, of
 * lane B], ua: u where the flights begin, doors: [{v: 0 | D, u}]}.
 */
export function frameOf(b) {
  const L = b.along === 'x' ? b.x1 - b.x0 : b.z1 - b.z0, D = b.along === 'x' ? b.z1 - b.z0 : b.x1 - b.x0, t = T.wall, w = T.stair.w;
  const front = b.front > 0 ? D : 0, back = D - front, toward = back ? -1 : 1; // (from the back wall inwards)
  const lane = k => (back ? [D - t - (k + 1) * w, D - t - k * w] : [t + k * w, t + (k + 1) * w]);
  const ua = t + w, bays = Math.max(1, Math.round(L / T.bay)), bw = L / bays, mid = (i => (i + 0.5) * bw);
  // (the front door in its middle bay; one to the yard in the back wall past the stairs' end, if the house is long enough)
  const doors = [{ v: front, u: mid(Math.floor(bays / 2)) }];
  const pastStairs = ua + flightLen() + w;
  for (let i = bays - 1; i >= 0; i--) if (mid(i) - T.door[0] / 2 > pastStairs + 0.3 && mid(i) + T.door[0] / 2 < L - t) return { L, D, front, back, toward, lanes: [lane(0), lane(1)], ua, bays, bw, doors: [...doors, { v: back, u: mid(i) }] };
  return { L, D, front, back, toward, lanes: [lane(0), lane(1)], ua, bays, bw, doors };
}

/** Every part of a building (a list of its own, made anew each time: town.js keeps it). */
export function partsOf(b) {
  const F = frameOf(b), { L, D } = F, t = T.wall, out = [], R = rng(b.seed >>> 0), top = b.n, roof = roofed(b);
  // (a rect of the building's own frame onto the map)
  const add = (kind, u0, v0, u1, v1, y0, y1) => {
    const [a0, a1, c0, c1] = [Math.min(u0, u1), Math.max(u0, u1), Math.min(v0, v1), Math.max(v0, v1)];
    if (a1 - a0 < 0.01 || c1 - c0 < 0.01 || y1 - y0 < 0.01) return;
    out.push(b.along === 'x' ? { kind, x0: b.x0 + a0, z0: b.z0 + c0, x1: b.x0 + a1, z1: b.z0 + c1, y0, y1 } : { kind, x0: b.x0 + c0, z0: b.z0 + a0, x1: b.x0 + c1, z1: b.z0 + a1, y0, y1 });
  };
  const S = T.stair, run = S.run, rise = T.storey / S.steps, len = flightLen();
  for (let k = 0; k < top; k++) {
    const y = floorOf(k), y1 = floorOf(k + 1) - (k === top - 1 && !roof ? 0 : T.slab), last = k === top - 1;
    // ---- its walls: a frame has none, but columns at its corners and every other bay
    if (b.kind === 'frame') {
      const c = T.column;
      for (let i = 0; i <= F.bays; i += 2) {
        const u = Math.min(L - c, i * F.bw);
        add('post', u, 0, u + c, c, y, y1);
        add('post', u, D - c, u + c, D, y, y1);
      }
      if (F.bays % 2) (add('post', L - c, 0, L, c, y, y1), add('post', L - c, D - c, L, D, y, y1));
    } else {
      // a wall's line from s0 to s1 along its side; its openings by bay: a door on the ground, a window, or (up a
      // broken house) a bay fallen out. The long sides own the corners.
      const wall = (side, s0, s1, long) => {
        const gaps = [];
        const n = Math.max(1, Math.round((s1 - s0) / T.bay)), bw = (s1 - s0) / n;
        for (let i = 0; i < n; i++) {
          const c = s0 + (i + 0.5) * bw;
          const door = k === 0 && long && F.doors.some(d => d.v === side && Math.abs(d.u - c) < bw / 2);
          const fell = k > 0 && (R() < (b.broken || 0) || (last && b.kind === 'ruin' && R() < 0.5));
          if (door) gaps.push([c - T.door[0] / 2, c + T.door[0] / 2, 'door']);
          else if (fell) gaps.push([s0 + i * bw + (i ? 0 : t), s0 + (i + 1) * bw - (i === n - 1 ? t : 0), 'gap']);
          else if (bw > T.win + 1) gaps.push([c - T.win / 2, c + T.win / 2, 'window']);
        }
        // (the piers between the openings run the storey's height; a sill under a window, a lintel over it and over a door)
        let from = s0;
        const at = (a0, a1, b0, b1) => (long ? add('wall', a0, side ? side - t : 0, a1, side ? side : t, b0, b1) : add('wall', side ? side - t : 0, a0, side ? side : t, a1, b0, b1));
        for (const [a, c, what] of gaps) {
          at(from, a, y, y1);
          if (what === 'window') (at(a, c, y, y + T.sill), at(a, c, y + T.lintel, y1));
          if (what === 'door') at(a, c, y + T.door[1], y1);
          from = c;
        }
        at(from, s1, y, y1);
      };
      wall(0, 0, L, true);
      wall(D, 0, L, true);
      wall(0, t, D - t, false);
      wall(L, t, D - t, false);
    }
    // ---- the floor over this storey (the next one's, or the roof): open over the flight that comes up through it
    if (last && !roof) continue;
    const lane = F.lanes[k % 2], hole = [F.ua, lane[0], F.ua + len, lane[1]];
    for (const q of less([0, 0, L, D], hole)) add('slab', q[0], q[1], q[2], q[3], floorOf(k + 1) - T.slab, floorOf(k + 1));
    // ---- the flight up to it: lane A from its first end on even storeys, lane B back from its far end on odd ones
    for (let i = 0; i < S.steps; i++) {
      const u0 = k % 2 ? F.ua + len - (i + 1) * run : F.ua + i * run;
      add('step', u0, lane[0], u0 + run, lane[1], y, y + rise * (i + 1));
    }
  }
  // ---- the rim round the roof (none on a frame: a floor never finished)
  if (roof && b.kind !== 'frame') {
    const y = floorOf(top), w = 0.25;
    add('rail', 0, 0, L, w, y, y + T.rail);
    add('rail', 0, D - w, L, D, y, y + T.rail);
    add('rail', 0, w, w, D - w, y, y + T.rail);
    add('rail', L - w, w, L, D - w, y, y + T.rail);
  }
  return out;
}

/**
 * Where a body stands by a door of a building (its front door unless another is given), `step` m inside it and
 * outside it, on the ground: [[x, z], [x, z]].
 * @param {{v:number, u:number}} [d] @returns {[number, number][]}
 */
export function doorOf(b, d = frameOf(b).doors[0], step = 1.8) {
  const dir = d.v ? 1 : -1, pt = (u, v) => /** @type {[number, number]} */ (b.along === 'x' ? [b.x0 + u, b.z0 + v] : [b.x0 + v, b.z0 + u]);
  return [pt(d.u, d.v - dir * step), pt(d.u, d.v + dir * step)];
}
