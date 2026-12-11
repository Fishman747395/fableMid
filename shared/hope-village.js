// The village of Hope's signs (config/village.js HOPE): its notice board on the square and its signpost where its way
// meets the road.
//   settleHope(W)     the board and the signpost: where they stand and what they say, and their walls (W.solids),
//                     once, as the island is built (island.js): W.hope {board, post}
// Its would-be heroes, who walk about it, are the page's alone and are fetched with its drawing: shared/hope-hopefuls.js.
// Plain functions of the map: no DOM, no three.js, no Math.random, no clock.
import { HOPE } from './config/village.js';
import { isFree } from './map.js';
import { npcAt } from './quests.js';

const B = HOPE.board, P = HOPE.post;
const hyp = Math.hypot;
const wallOf = (x, z, hx, hz) => ({ minX: x - hx, maxX: x + hx, minZ: z - hz, maxZ: z + hz, small: true });
// m from (x, z) to the segment a–b
const toSeg = (x, z, ax, az, bx, bz) => {
  const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l));
  return hyp(x - ax - dx * t, z - az - dz * t);
};
const placeOf = W => (W.sites || []).find(s => s.key === HOPE.place) || null;
const thingsOf = (W, s) => (W.kits ? W.kits.list.filter(p => hyp(p.x - s.x, p.z - s.z) < s.r + 4) : []);

/** The board and the signpost of the village of Hope, and their walls. As the island is built, after its dress (they keep clear of it). */
export function settleHope(W) {
  const s = placeOf(W);
  W.hope = null;
  if (!s) return;
  const things = thingsOf(W, s), elder = npcAt(W, 'elder');
  // ---- the board: on the square, looking at its middle, off her way to the road and clear of all that stands there
  // (in the town of Hope (hope-town.js) the board stands on its square, where the town put it)
  let board = W.hopeTown ? W.hopeTown.board : null, best = Infinity;
  for (let i = 0; i < 48 && !(W.hopeTown && W.hopeTown.board); i++)
    for (let r = B.r[0]; r <= B.r[1]; r += 0.5) {
      const a = (i * Math.PI * 2) / 48, x = s.x + Math.sin(a) * r, z = s.z + Math.cos(a) * r, g = W.groundAt(x, z);
      if (toSeg(x, z, s.x, s.z, s.qx, s.qz) < B.way + B.w / 2 || !isFree(W, x, z, B.w / 2 + B.room, g) || W.waterAt(x, z) > g) continue;
      if (things.some(p => hyp(p.x - x, p.z - z) < B.w / 2 + B.room) || (elder && hyp(elder.x - x, elder.z - z) < 4)) continue;
      // (seen as she comes in: the nearer the way, past its own room, and the nearer the middle the better)
      const score = toSeg(x, z, s.x, s.z, s.qx, s.qz) + r * 0.5;
      // (it looks at the middle as near as a quarter turn lets it: along the map's axes its wall is its own box)
      if (score < best) (best = score), (board = { x, z, y: g, yaw: (Math.round(Math.atan2(s.x - x, s.z - z) / (Math.PI / 2)) * Math.PI) / 2 });
    }
  // ---- the signpost: by where her way from the road meets it, on the other side of the way from the kit's (further along, if that is taken)
  let ex = 0, ez = 0;
  for (let k = 0; k < 6; k++) {
    ex = s.qx + s.nx * (s.half + P.out) + s.tx * P.side * (1 + k * 0.3);
    ez = s.qz + s.nz * (s.half + P.out) + s.tz * P.side * (1 + k * 0.3);
    if (isFree(W, ex, ez, P.post + 0.4, W.groundAt(ex, ez)) && things.every(p => hyp(p.x - ex, p.z - ez) > 1)) break;
  }
  const arms = [{ to: { x: s.x, z: s.z }, name: s.name, far: 0 }];
  for (const road of W.roads || []) {
    // (each way a road leaves the meeting: the next place along it, within `far` m)
    let at = -1, bd = 60;
    road.pts.forEach((p, i) => {
      const d = hyp(p[0] - s.qx, p[1] - s.qz);
      if (d < bd) (bd = d), (at = i);
    });
    for (const dir of at < 0 ? [] : [1, -1]) {
      const ahead = road.pts[at + dir * 8];
      for (let i = at; ahead && i >= 0 && i < road.pts.length && Math.abs(road.len[i] - road.len[at]) < P.far; i += dir) {
        const q = W.sites.find(o => o !== s && hyp(o.x - road.pts[i][0], o.z - road.pts[i][1]) < P.by);
        if (!q) continue;
        arms.push({ to: { x: ahead[0], z: ahead[1] }, name: q.name, far: Math.abs(road.len[i] - road.len[at]) });
        break;
      }
    }
  }
  const post = { x: ex, z: ez, y: W.groundAt(ex, ez), arms: arms.map(a => ({ yaw: Math.atan2(a.to.x - ex, a.to.z - ez), name: a.name, km: Math.round(a.far / 100) / 10 })) };
  // ---- the tavern's sign: over the door of the house with a table before it (hope-dress.js), on the door's other
  // side, hanging from an arm out of the wall (no wall: it is over her head)
  let tavern = null;
  const table = things.find(p => p.kind === 'table');
  const inn = table && s.houses.find(h => hyp(h.door.x + h.door.nx * 2.6 - table.x, h.door.z + h.door.nz * 2.6 - table.z) < HOPE.tavern.by);
  if (inn) {
    const d = inn.door, tx = -d.nz, tz = d.nx, side = (table.x - d.x) * tx + (table.z - d.z) * tz > 0 ? -1 : 1;
    const x = d.x + tx * side * HOPE.tavern.side, z = d.z + tz * side * HOPE.tavern.side;
    tavern = { x, z, y: W.groundAt(x, z), nx: d.nx, nz: d.nz, yaw: Math.atan2(tx, tz) };
  }
  W.hope = { key: s.key, board, post, tavern };
  if (board) {
    const along = Math.abs(Math.sin(board.yaw)) < 0.5; // (it looks along z: its width lies along x)
    W.solids.add(wallOf(board.x, board.z, along ? B.w / 2 : B.deep / 2, along ? B.deep / 2 : B.w / 2));
  }
  W.solids.add(wallOf(post.x, post.z, P.post, P.post));
}
