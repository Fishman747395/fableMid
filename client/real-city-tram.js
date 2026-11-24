// The trams' overhead line over a real city's tram tracks (the map's rails with their tram flag: D.rail [tram, line]):
// the contact wire over every track, and its poles, one every TRAM.every m of a track. Where another track runs beside it
// (a double line) one pole stands between the two and holds both wires; where a track runs alone the pole stands beside
// it, on the side away from the asphalt (a pavement, a green strip), its arm reaching over the track.
// The page's only: nothing here is a wall (a car or she goes through a pole as through a lamp: the Sim's walls are the
// houses'). Built a tile at a time with the rest of the tile (client/real-city-scene.js), one shape with its colours.
import * as THREE from 'three';

// every: m along a track between two poles; wire: m over the rails, its thickness m; pole: m high, m thick; arm: m under
// the pole's top; pair: m apart two tracks are for one pole between them; side: m from a lone track to its pole; road:
// m around a road's middle line it reaches past its half width (a lone track's pole is put on the side clear of it)
export const TRAM = { every: 34, wire: [5.6, 0.035], pole: [7.2, 0.22], arm: 0.5, pair: [2.2, 5.2], side: 3.4, road: 0.5, cell: 60, colour: { wire: 0x2a2b2e, pole: 0x5d6166 } };

/**
 * The overhead line over the tram tracks of a tile.
 * @param {number[]} rails the tile's rails (indexes of D.rail) @param {any} D the city's map (dm: x east, y north)
 * @param {(x: number, y: number) => number} hAt the ground's height there (m, the map's local metres)
 * @param {(x: number, z: number) => boolean} onRoad is a point (m, local x and z) on a road's asphalt
 * @param {any[][]} tracks every tram track of the city as points in m [[x, z]…] (the partner of a double line may lie in another tile)
 * @returns {THREE.BufferGeometry | null}
 */
export function tramLine(rails, D, hAt, onRoad, tracks) {
  const pos = [], col = [], idx = [];
  const wire = new THREE.Color(TRAM.colour.wire), pole = new THREE.Color(TRAM.colour.pole);
  // a box from a to b (m, local x y z), w thick both ways across, of a colour: four sides, no ends
  const beam = (/** @type {number[]} */ a, /** @type {number[]} */ b, /** @type {number} */ w, /** @type {THREE.Color} */ c) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz) || 1;
    // two directions across it: one level (or x if it stands up), one at right angles to both
    let ux = -dz / l, uz = dx / l, uy = 0;
    if (Math.hypot(ux, uz) < 0.1) (ux = 1), (uz = 0);
    const un = Math.hypot(ux, uy, uz);
    (ux /= un), (uz /= un);
    const vx = (dy * uz - dz * uy) / l, vy = (dz * ux - dx * uz) / l, vz = (dx * uy - dy * ux) / l, h = w / 2;
    const C = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => [ux * p * h + vx * q * h, uy * p * h + vy * q * h, uz * p * h + vz * q * h]);
    const k = pos.length / 3;
    for (const o of C) pos.push(a[0] + o[0], a[1] + o[1], a[2] + o[2]);
    for (const o of C) pos.push(b[0] + o[0], b[1] + o[1], b[2] + o[2]);
    for (let i = 0; i < 8; i++) col.push(c.r, c.g, c.b);
    for (let s = 0; s < 4; s++) {
      const s1 = (s + 1) % 4;
      idx.push(k + s, k + s1, k + 4 + s1, k + s, k + 4 + s1, k + 4 + s);
    }
  };
  for (const ri of rails) {
    const [tram, l] = D.rail[ri];
    if (!tram || l.length < 4) continue;
    const P = [];
    for (let i = 0; i < l.length; i += 2) P.push([l[i] / 10, -l[i + 1] / 10]);
    // the wire: a piece each part of the track, over the ground at its ends
    for (let i = 1; i < P.length; i++) {
      const [x0, z0] = P[i - 1], [x1, z1] = P[i], len = Math.hypot(x1 - x0, z1 - z0), k = Math.max(1, Math.ceil(len / 8));
      for (let j = 0; j < k; j++) {
        const a = j / k, b = (j + 1) / k, ax = x0 + (x1 - x0) * a, az = z0 + (z1 - z0) * a, bx = x0 + (x1 - x0) * b, bz = z0 + (z1 - z0) * b;
        beam([ax, hAt(ax, -az) + TRAM.wire[0], az], [bx, hAt(bx, -bz) + TRAM.wire[0], bz], TRAM.wire[1], wire);
      }
    }
    // the poles: every `every` m along it, from its start (half a span in)
    let run = TRAM.every / 2;
    for (let i = 1; i < P.length; i++) {
      const [x0, z0] = P[i - 1], [x1, z1] = P[i], len = Math.hypot(x1 - x0, z1 - z0);
      for (; run <= len; run += TRAM.every) {
        const t = run / len, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t, ux = (x1 - x0) / len, uz = (z1 - z0) / len, nx = -uz, nz = ux;
        const mate = partner(tracks, ri, x, z);
        let px, pz, ends;
        if (mate) {
          // a double line: the pole between the two, once (by the track of the lower number), its arms over both
          if (mate.ri < ri) continue;
          (px = (x + mate.x) / 2), (pz = (z + mate.z) / 2), (ends = [[x, z], [mate.x, mate.z]]);
        } else {
          // alone: beside it, on the side clear of the asphalt
          const s = onRoad(x + nx * TRAM.side, z + nz * TRAM.side) && !onRoad(x - nx * TRAM.side, z - nz * TRAM.side) ? -1 : 1;
          (px = x + nx * TRAM.side * s), (pz = z + nz * TRAM.side * s), (ends = [[x, z]]);
        }
        const g = hAt(px, -pz), top = g + TRAM.pole[0], arm = top - TRAM.arm;
        beam([px, g - 0.3, pz], [px, top, pz], TRAM.pole[1], pole);
        for (const [ex, ez] of ends) {
          beam([px, arm, pz], [ex, arm, ez], 0.08, pole);
          beam([ex, arm, ez], [ex, hAt(ex, -ez) + TRAM.wire[0], ez], 0.03, wire); // (the hanger down to the wire)
        }
      }
      run -= len;
    }
  }
  if (!idx.length) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

// the nearest point of another track that runs beside this one at a pole's place (TRAM.pair m apart), or null
function partner(tracks, ri, x, z) {
  let best = null, bd = TRAM.pair[1];
  for (const T of tracks.near(x, z)) {
    if (T.ri === ri) continue;
    const P = T.pts;
    for (let i = 1; i < P.length; i++) {
      const [ax, az] = P[i - 1], [bx, bz] = P[i], dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l)), qx = ax + dx * t, qz = az + dz * t, d = Math.hypot(x - qx, z - qz);
      if (d >= TRAM.pair[0] && d < bd) (bd = d), (best = { ri: T.ri, x: qx, z: qz });
    }
  }
  return best;
}

/** The city's tram tracks in a grid of TRAM.cell m, for partner(); and a test of a road's asphalt (m, local x and z). */
export function tramGrids(D) {
  const C = TRAM.cell, key = (/** @type {number} */ i, /** @type {number} */ j) => i * 100003 + j;
  const cells = new Map(), roads = new Map();
  const put = (/** @type {Map<number, any[]>} */ g, /** @type {number[][]} */ P, v) => {
    const seen = new Set();
    for (const [x, z] of P)
      for (let i = Math.floor(x / C) - 1; i <= Math.floor(x / C) + 1; i++)
        for (let j = Math.floor(z / C) - 1; j <= Math.floor(z / C) + 1; j++) {
          const k = key(i, j);
          if (seen.has(k)) continue;
          seen.add(k);
          (g.get(k) || g.set(k, []).get(k)).push(v);
        }
  };
  const pts = (/** @type {number[]} */ l) => {
    const P = [];
    for (let i = 0; i < l.length; i += 2) P.push([l[i] / 10, -l[i + 1] / 10]);
    // (a long piece is cut, so every cell it crosses holds it)
    const out = [P[0]];
    for (let i = 1; i < P.length; i++) {
      const [ax, az] = P[i - 1], [bx, bz] = P[i], k = Math.ceil(Math.hypot(bx - ax, bz - az) / (C / 2));
      for (let j = 1; j <= k; j++) out.push([ax + ((bx - ax) * j) / k, az + ((bz - az) * j) / k]);
    }
    return out;
  };
  D.rail.forEach((/** @type {any[]} */ r, /** @type {number} */ ri) => r[0] && put(cells, pts(r[1]), { ri, pts: pts(r[1]) }));
  D.r.forEach((/** @type {any[]} */ r) => put(roads, pts(r[2]), { w: r[0] / 20, pts: pts(r[2]) }));
  return {
    tracks: { near: (/** @type {number} */ x, /** @type {number} */ z) => cells.get(key(Math.floor(x / C), Math.floor(z / C))) || [] },
    onRoad(/** @type {number} */ x, /** @type {number} */ z) {
      for (const R of roads.get(key(Math.floor(x / C), Math.floor(z / C))) || []) {
        const P = R.pts;
        for (let i = 1; i < P.length; i++) {
          const [ax, az] = P[i - 1], [bx, bz] = P[i], dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz || 1;
          const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l));
          if (Math.hypot(x - ax - dx * t, z - az - dz * t) < R.w + TRAM.road) return true;
        }
      }
      return false;
    },
  };
}
