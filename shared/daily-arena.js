// The daily boss challenge's places on the island (numbers: config/daily.js DAILY.stone, .arena): the challenge stone
// by Hope's notice board, where she chooses her boss (F), and the arenas, one a player, stone floors walled round high
// over the sea north of the island, where nobody walks in: she is put there as her fight begins (daily-fight.js).
//   dailyPlaces(W)   once, as the island is built, after the board (hope-village.js settleHope):
//                    W.dailyStone   {x, y, z, yaw} (null: no board, no stone); its wall in W.solids
//                    W.dailyArenas  [{i, x, y, z, side, parts}]: x, z its middle, y its floor's top; parts the boxes
//                                   of its floor and walls (in W.solids: its floor stood on, its walls a wall)
//                    W.clampEdge    wrapped: a body on an arena's floor is not put back towards the shore
// Plain functions of the map: no DOM, no three.js, no Math.random, no clock.
import { DAILY } from './config/daily.js';

const S = DAILY.stone, A = DAILY.arena;

/** An arena's boxes: its floor, then its four walls round it, each standing from the ground. @returns {{id:string, minX:number, maxX:number, minZ:number, maxZ:number, top:number, storey:boolean}[]} */
export function arenaParts(x, z, y) {
  const h = A.side / 2, t = A.thick, top = y + A.wall;
  // (`storey`: a ray, an arrow, is met by it only between its foot and its top, as a villa's floor: over the floor she shoots)
  return [
    { id: 'floor', minX: x - h, maxX: x + h, minZ: z - h, maxZ: z + h, top: y, storey: true }, // (as a pillar from the sea's floor: a box that hangs is a ledge, not a floor)
    { id: 'north', minX: x - h - t, maxX: x + h + t, minZ: z - h - t, maxZ: z - h, top, storey: true },
    { id: 'south', minX: x - h - t, maxX: x + h + t, minZ: z + h, maxZ: z + h + t, top, storey: true },
    { id: 'west', minX: x - h - t, maxX: x - h, minZ: z - h, maxZ: z + h, top, storey: true },
    { id: 'east', minX: x + h, maxX: x + h + t, minZ: z - h, maxZ: z + h, top, storey: true },
  ];
}

/** Lays the challenge stone and the arenas on the island W. */
export function dailyPlaces(W) {
  W.dailyStone = null;
  const b = W.hope && W.hope.board;
  if (b) {
    const x = b.x + S.off[0], z = b.z + S.off[1], y = W.surfaceAt(x, z);
    W.dailyStone = { x, y, z, yaw: Math.atan2(b.x - x, b.z - z) + Math.PI }; // (its face away from the board)
    W.solids.add({ id: 'dailyStone', minX: x - S.r, maxX: x + S.r, minZ: z - S.r, maxZ: z + S.r, top: y + S.h });
  }
  W.dailyArenas = [];
  for (let i = 0; i < A.n; i++) {
    const x = A.x0 + i * A.step, z = A.z, h = A.side / 2 + A.thick;
    let under = -Infinity;
    for (let px = x - h; px <= x + h; px += 4) for (let pz = z - h; pz <= z + h; pz += 4) under = Math.max(under, W.groundAt(px, pz), W.waterAt(px, pz));
    const y = Math.ceil(under + A.lift), parts = arenaParts(x, z, y);
    for (const p of parts) W.solids.add(p);
    W.dailyArenas.push({ i, x, y, z, side: A.side, parts });
  }
  // (the deep sea under them puts a body back towards the shore, island-water.js: not one on an arena's floor)
  const clamp = W.clampEdge, half = A.side / 2 + A.thick;
  W.clampEdge = p => {
    for (const a of W.dailyArenas) if (Math.abs(p.x - a.x) <= half && Math.abs(p.z - a.z) <= half && (p.y === undefined || p.y >= a.y - 1)) return;
    clamp(p);
  };
}
