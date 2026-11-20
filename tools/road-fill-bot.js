// How full the road is (the owner, 19 Nov: «while driving I want to see much more»): her car is driven by its pedals
// along the Tract from Город Надежды to the end of the first zone (Берег Надежды, Южные луга), and once a second of
// the game it is asked which places worth a look are in sight (tools/lib/road-fill.js: within 400 m, not hidden by
// the land or the forest, before her) and which of those a car's road comes to. The report: the stretches of seconds
// with nothing to look at, and with nothing to turn to; and whether her car drives each path that leaves the Tract.
//   node tools/road-fill-bot.js [--cruise 30] [--road tract] [--json <file>] [--paths]
// Deterministic: the same island gives the same numbers. (~1–2 min of the machine.)
import fs from 'node:fs';
import { buildIsland } from '../shared/island.js';
import { placesOf, seen, landOf, driveLine, stretch, whyAt, quiet, SIGHT } from './lib/road-fill.js';

const arg = (name, dflt) => {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? dflt : process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true;
};
const ZONE = ['hope', 'meadows'], cruise = +arg('cruise', 30);

/** The measure of a road of the zone: {secs, gaps: {look, turn}: [[from s, to s]], longest: {look, turn}, seen: how many places were ever in sight}. */
export function measure(W, id = 'tract', speed = cruise) {
  const rd = W.roads.find(r => r.id === id), all = rd.pts.filter(p => ZONE.includes(landOf(W, p[0], p[1])));
  const line = stretch(rd, { x: all[0][0], z: all[0][1] }, { x: all[all.length - 1][0], z: all[all.length - 1][1] }), places = placesOf(W, ZONE), log = [], ever = new Set();
  const out = driveLine(W, line, { cruise: speed, most: 3600, near: 20, each: (sec, c) => {
    const here = places.filter(p => {
      const to = Math.atan2(p.x - c.x, p.z - c.z), off = Math.abs(Math.atan2(Math.sin(to - c.yaw), Math.cos(to - c.yaw)));
      return (off < SIGHT.cone || Math.hypot(p.x - c.x, p.z - c.z) < p.r + 30) && seen(W, c.x, c.z, p);
    });
    here.forEach(p => ever.add(p));
    log.push({ sec, x: Math.round(c.x), z: Math.round(c.z), v: Math.hypot(c.vx, c.vz), look: here.length, turn: here.filter(p => p.road).length, names: here.map(p => p.kind) });
  } });
  const gaps = key => {
    const g = [];
    let from = -1;
    log.forEach((l, i) => {
      if (!l[key] && from < 0) from = i;
      if ((l[key] || i === log.length - 1) && from >= 0) (g.push([log[from].sec, l.sec - (l[key] ? 1 : 0), log[from].x, log[from].z]), (from = -1));
    });
    return g.filter(q => q[1] - q[0] + 1 >= 5).sort((a, b) => b[1] - b[0] - (a[1] - a[0]));
  };
  const G = { look: gaps('look'), turn: gaps('turn') }, len = q => (q ? q[1] - q[0] + 1 : 0);
  return { id, drive: out, secs: out.secs, km: out.far / 1000, speed: out.far / Math.max(1, out.secs), gaps: G, longest: { look: len(G.look[0]), turn: len(G.turn[0]) }, seen: ever.size, turnable: [...ever].filter(p => p.road).length, places: places.length, log };
}

/** The paths of the zone's dress that leave a road (an end within `by` m of its carriageway): does her car drive each to its end? */
export function paths(W, by = 14) {
  const out = [];
  for (const p of W.dress.list) {
    if (p.t !== 'path' || p.pts.length < 2 || p.kind === 'scrub') continue;
    let line = null;
    for (const [e, pts] of [[p.pts[0], p.pts], [p.pts[p.pts.length - 1], p.pts.slice().reverse()]]) {
      const q = W.roadNear(e[0], e[1], by);
      if (q && !q.road.rail && ZONE.includes(landOf(W, e[0], e[1]))) line = { pts, road: q.road.id };
    }
    if (!line) continue;
    let len = 0;
    for (let i = 1; i < line.pts.length; i++) len += Math.hypot(line.pts[i][0] - line.pts[i - 1][0], line.pts[i][1] - line.pts[i - 1][1]);
    if (len < 25) continue;
    const dense = [];
    for (let i = 1; i < line.pts.length; i++) {
      const a = line.pts[i - 1], b = line.pts[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4));
      for (let k = i === 1 ? 0 : 1; k <= n; k++) dense.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
    }
    const r = driveLine(W, dense, { cruise: 9, near: 7, sim: quiet(W) });
    out.push({ road: line.road, kind: p.kind, w: p.w, len: Math.round(len), x: Math.round(dense[0][0]), z: Math.round(dense[0][1]), ok: r.arrived && r.hits === 0, arrived: r.arrived, hits: r.hits, why: r.arrived ? (r.hits ? 'struck: ' + whyAt(W, r.hitAt.x, r.hitAt.z) : '') : r.stuck ? whyAt(W, r.stuck.x, r.stuck.z) : 'too slow' });
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const W = buildIsland(), ids = String(arg('road', 'tract')).split(','), report = {};
  for (const id of ids) {
    const m = measure(W, id);
    report[id] = { ...m, log: undefined };
    console.log(`\n${id}: ${m.km.toFixed(1)} km of the zone driven in ${m.secs} s (${m.speed.toFixed(1)} m/s; arrived: ${m.drive.arrived}, struck ${m.drive.hits} times, at most ${m.drive.off.toFixed(1)} m off its line)`);
    console.log(`  places of the zone: ${m.places}; ever in sight from the road: ${m.seen}, of them reached by a car's road: ${m.turnable}`);
    for (const key of ['look', 'turn']) console.log(`  nothing to ${key === 'look' ? 'look at' : 'turn to'}: the longest ${m.longest[key]} s; the stretches of 5 s and more: ${m.gaps[key].slice(0, 14).map(q => `${q[1] - q[0] + 1} s (from ${q[0]} s, at ${q[2]}, ${q[3]})`).join('; ') || 'none'}; ${m.gaps[key].reduce((s, q) => s + q[1] - q[0] + 1, 0)} s of ${m.secs} in all`);
    if (arg('log', false)) for (const l of m.log) console.log(`    ${l.sec} s (${l.x}, ${l.z}) ${l.v.toFixed(0)} m/s: ${l.names.join(', ') || '—'}`);
  }
  if (arg('paths', false)) {
    const P = paths(W), bad = P.filter(p => !p.ok);
    report.paths = P;
    console.log(`\nthe paths that leave a road of the zone: ${P.length}; her car drives ${P.length - bad.length} of them to the end without striking anything`);
    const whys = {};
    for (const p of bad) whys[p.why] = (whys[p.why] || 0) + 1;
    console.log('  why not: ' + Object.entries(whys).sort((a, b) => b[1] - a[1]).map(([w, n]) => `${n}: ${w}`).join(' | '));
    console.log('  widths, m: ' + Object.entries(P.reduce((m, p) => ((m[p.w] = (m[p.w] || 0) + 1), m), {})).map(([w, n]) => `${w}: ${n}`).join(', '));
  }
  const json = arg('json', null);
  if (json) fs.writeFileSync(json, JSON.stringify(report));
}
