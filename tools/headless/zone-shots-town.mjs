// The shots of the half-abandoned town (shared/town.js; road map stage 2.3), taken by zone-shots.mjs as its own are:
// from above, from where the game begins, at its edge at her height, along a street of its outer blocks, on its plaza,
// inside a house on its ground storey and on a floor above, on the roof of its tallest house. And the small happenings
// by the roads (shared/road-events.js): each kind made to begin by the Tract, seen from the road.
//   ... node tools/headless/zone-shots.mjs <folder> high town-       ... road-
// (a shot runs in the page as its own text)
const told = (fn, arg) => new Function(`return (${fn})(${JSON.stringify(arg)})`);
const shot = how => {
  const g = window.game, W = g.sim.world, T = W.town, h = g.sim.hero;
  if (!T) return;
  h.hp = 1e9;
  const to = (x, z) => Math.atan2(T.x - x, T.z - z);
  // (a house of the outer blocks, the tallest; its frame: u along it, v across; its door's way in)
  const tall = T.houses.map((q, i) => [q, i]).filter(([q]) => q.ring === 2 && q.kind === 'shell').sort((a, b) => b[0].n - a[0].n)[0][0];
  const L = tall.along === 'x' ? tall.x1 - tall.x0 : tall.z1 - tall.z0, D = tall.along === 'x' ? tall.z1 - tall.z0 : tall.x1 - tall.x0;
  const pt = (u, v) => (tall.along === 'x' ? [tall.x0 + u, tall.z0 + v] : [tall.x0 + v, tall.z0 + u]), face = tall.front > 0 ? D : 0;
  const inside = (k, u, v, lu, lv, pitch) => {
    const [x, z] = pt(u, v), [tx, tz] = pt(lu, lv);
    window.__at(x, z, Math.atan2(tx - x, tz - z), pitch, 0);
    Object.assign(h, { y: T.y + k * 3.5, air: false, vy: 0 });
    window.__hold = null;
    for (const p of g.sim.monsters.packs) if (Math.hypot(p.x - x, p.z - z) < 25) for (const m of p.members) m.gone = true; // (the room's own pack would throw her about)
  };
  if (how === 'above') return window.__at(T.x + T.r * 1.2, T.z + T.r * 1.2, to(T.x + T.r * 1.2, T.z + T.r * 1.2), 0.55, 70);
  if (how === 'from-start') return window.__at(W.start.x, W.start.z, to(W.start.x, W.start.z), 0.04);
  if (how === 'edge') {
    // (on the side towards the start, just outside its round)
    const a = Math.atan2(W.start.x - T.x, W.start.z - T.z), x = T.x + Math.sin(a) * (T.r + 6), z = T.z + Math.cos(a) * (T.r + 6);
    return window.__at(x, z, to(x, z), 0.05);
  }
  if (how === 'street') {
    // (the street between the inner and the outer blocks, at its north-east corner, looking west along it)
    const x = T.x + T.cell * 1.5, z = T.z - T.cell * 1.5;
    return window.__at(x, z, -Math.PI / 2, 0.06);
  }
  if (how === 'plaza') return window.__at(T.x + 14, T.z + 14, to(T.x + 14, T.z + 14), 0.08);
  if (how === 'in0') return inside(0, L * 0.45, D / 2, L, D / 2, 0.1);
  if (how === 'in1') return inside(1, L * 0.8, face ? D - 2 : 2, 1, face ? 1 : D - 1, 0.14);
  if (how === 'roof') {
    const [x, z] = pt(L / 2, face ? D - 2 : 2);
    window.__at(x, z, to(x, z), 0.12, 0);
    Object.assign(h, { y: T.y + tall.n * 3.5, air: false, vy: 0 });
    window.__hold = null;
  }
};
// a happening of a kind begins by the Tract (out of the forest, past the village), and she stands by it looking at it
const road = kind => {
  const g = window.game, W = g.sim.world, R = g.sim.roadEvents, rd = W.roads.find(r => r.id === 'tract');
  // (the first stretch out of the forest on both sides, past the start's village)
  const open = ([x, z]) => [-24, 24].every(o => W.biomeW(x + o, z).forest < 0.05 && W.biomeW(x, z + o).forest < 0.05);
  const [x, z] = rd.pts.slice(Math.floor(rd.pts.length * 0.05)).find(open) || rd.pts[Math.floor(rd.pts.length * 0.12)];
  if (R.it) R.end(R.it);
  R.pick = () => kind;
  // (from there on along the road, the first point it finds room by)
  for (let i = rd.pts.findIndex(p => p[0] === x && p[1] === z), tries = 0; !R.it && tries < 40; i += 6, tries++) {
    const q = W.roadNear(rd.pts[i][0], rd.pts[i][1], 30);
    if (q) R.begin(q, q.tx, q.tz);
  }
  if (!R.it) return;
  const it = R.it, by2 = W.roadNear(it.x, it.z, 40), d = Math.hypot(it.x - by2.x, it.z - by2.z), hx = it.x + ((by2.x - it.x) / d) * 16, hz = it.z + ((by2.z - it.z) / d) * 16;
  window.__at(hx, hz, Math.atan2(it.x - hx, it.z - hz), 0.12, 2);
  g.sim.hero.hp = 1e9;
};
export const TOWN_SHOTS = [...['above', 'from-start', 'edge', 'street', 'plaza', 'in0', 'in1', 'roof'].map(how => ['town-' + how, told(shot, how)]), ...['wreck', 'ambush', 'wounded'].map(kind => ['road-' + kind, told(road, kind)])];
