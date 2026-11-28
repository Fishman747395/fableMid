// The hunt's shots (tools/headless/zone-shots.mjs runs them, with its helpers): a field along a road of the meadows
// (packs on both sides, an elite among them), an elite pack seen close, a camp with its chest by the fire.
//   URL=http://127.0.0.1:8141/ node tools/headless/zone-shots.mjs <folder> high hunt
// She is kept safe (`safe`): the creatures stand as they stand, nobody comes for her.
export const HUNT_SHOTS = [
  // along a road of the meadows, from a little over it: the fields on both sides, a led one ahead
  ['hunt-field', () => {
    const g = window.game, W = g.sim.world, P = g.sim.monsters.packs;
    const p = P.find(q => q.layer === 'field' && q.lead && q.city === 'meadows') || P.find(q => q.layer === 'field');
    let best = null, bd = Infinity;
    for (const rd of W.roads) if (!rd.rail && !rd.mouth) for (let i = 1; i < rd.pts.length; i++) { const d = Math.hypot(rd.pts[i][0] - p.x, rd.pts[i][1] - p.z); if (d < bd) (bd = d), (best = { rd, i }); }
    const { rd, i } = best, b = rd.pts[i];
    let k = i; while (k > 0 && Math.hypot(rd.pts[k][0] - b[0], rd.pts[k][1] - b[1]) < 28) k--;
    const a = rd.pts[k];
    g.sim.hero.safe = 1e9;
    window.__at(a[0], a[1], window.__to(a[0], a[1], p.x, p.z), 0.16, 3);
  }],
  // an elite of the zone's packs, close: bigger than the rest of its pack (the camera off to her side: she hides nothing)
  ['hunt-elite', () => {
    const g = window.game, P = g.sim.monsters.packs, h = g.sim.hero;
    const p = P.filter(q => q.layer === 'zone' && q.lead && q.size >= 3 && q.city === 'hope' && q.members.some(m => m.grade === 2 && !m.dead)).sort((a, b) => Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(b.x - h.x, b.z - h.z))[0];
    const m = p.members.find(q => q.grade === 2);
    g.sim.hero.safe = 1e9;
    window.__lookAt(m.x, m.z, 9, 0.1, 0.45, 1.2);
  }],
  // a camp: its kit, its pack led by an elite, its chest by the fire
  ['hunt-camp', () => {
    const g = window.game, P = g.sim.monsters.packs, h = g.sim.hero;
    const p = P.filter(q => q.camp).sort((a, b) => Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(b.x - h.x, b.z - h.z))[0];
    g.sim.hero.safe = 1e9;
    window.__lookAt(p.x, p.z, 20, 0.22, 0, 3);
  }],
];
