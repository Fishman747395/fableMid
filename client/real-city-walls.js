// The walls of a real city's house as runs: what client/real-city-facade.js needs to stand an entrance, or a row of shops,
// on a wall counted from the wall's own corner (so that no door is cut by it). A house comes as an extruded outline: triangles
// with no order a shader could ask about. Here every upright triangle is given the run of wall it lies on — the outline's
// edges that go on straight, one after another, are one wall (the map's outlines have points in the middle of a wall).
// No three.js here: plain numbers in, plain numbers out (tools/fronts-test.js tries it).
//   WALLS.straight: the cosine of the turn under which two edges are one wall (3°)
//   WALLS.meet: m — two edges meet where their ends are this near
//   WALLS.upright: a face is a wall where its normal's y is under this (as the shader tells a wall from a roof)
export const WALLS = { straight: Math.cos((3 * Math.PI) / 180), meet: 0.02, upright: 0.5 };

/**
 * aWall for a house's piece: for each vertex [where its wall starts along itself, the wall's length (m)]; a vertex of a roof
 * gets [0, -1] (no wall, no entrance). `along` is counted as the shader does: dot(the world's xz, (-n.z, n.x)) + shift.
 * @param {ArrayLike<number>} pos the piece's positions, three to a vertex, three vertices to a triangle (not indexed), local
 * @param {ArrayLike<number>} nrm their normals
 * @param {number} ox @param {number} oz where the piece's zero is in the world, m
 * @param {number} shift what the shader adds to `along` for this house (its seed's)
 * @returns {Float32Array} two numbers a vertex
 */
export function wallRuns(pos, nrm, ox, oz, shift) {
  const count = pos.length / 3, out = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) out[i * 2 + 1] = -1;
  // the edges of the outline, in the order the triangles come (a wall's two triangles one after the other): its tangent, its
  // two ends along it (a the lower), the triangles on it
  /** @type {{ tx: number, tz: number, a: number[], b: number[], tris: number[] }[]} */
  const edges = [];
  for (let t = 0; t < count; t += 3) {
    const nx = nrm[t * 3], ny = nrm[t * 3 + 1], nz = nrm[t * 3 + 2], l = Math.hypot(nx, nz);
    if (Math.abs(ny) > WALLS.upright || l < 1e-6) continue;
    const tx = -nz / l, tz = nx / l;
    let a = null, b = null, lo = Infinity, hi = -Infinity;
    for (let k = t; k < t + 3; k++) {
      const p = [pos[k * 3] + ox, pos[k * 3 + 2] + oz], s = p[0] * tx + p[1] * tz;
      if (s < lo) (lo = s), (a = p);
      if (s > hi) (hi = s), (b = p);
    }
    const last = edges[edges.length - 1];
    if (last && near(last.a, a) && near(last.b, b)) last.tris.push(t);
    else edges.push({ tx, tz, a, b, tris: [t] });
  }
  // the runs: edges that follow each other and go on straight; the outline is a ring, so its last edge may go on into its first
  const joins = (e, f) => e.tx * f.tx + e.tz * f.tz > WALLS.straight && (near(e.b, f.a) || near(e.a, f.b));
  /** @type {(typeof edges)[]} */
  const runs = [];
  let ring = 0; // (the first run of the outline being walked)
  edges.forEach((e, i) => {
    const prev = edges[i - 1], run = runs[runs.length - 1];
    if (prev && joins(prev, e)) run.push(e);
    else {
      if (!prev || !(near(prev.a, e.a) || near(prev.a, e.b) || near(prev.b, e.a) || near(prev.b, e.b))) ring = runs.length;
      runs.push([e]);
    }
    const next = edges[i + 1], first = runs[ring];
    const ends = !next || !(near(e.a, next.a) || near(e.a, next.b) || near(e.b, next.a) || near(e.b, next.b));
    if (ends && runs.length - 1 > ring && joins(e, first[0])) first.unshift(...runs.pop());
  });
  for (const run of runs)
    for (const e of run) {
      let lo = Infinity, hi = -Infinity;
      for (const f of run)
        for (const p of [f.a, f.b]) {
          const s = p[0] * e.tx + p[1] * e.tz;
          lo = Math.min(lo, s);
          hi = Math.max(hi, s);
        }
      for (const t of e.tris) for (let k = t; k < t + 3; k++) (out[k * 2] = lo + shift), (out[k * 2 + 1] = hi - lo);
    }
  return out;
}

/** @param {number[]} p @param {number[]} q */
const near = (p, q) => Math.abs(p[0] - q[0]) < WALLS.meet && Math.abs(p[1] - q[1]) < WALLS.meet;
