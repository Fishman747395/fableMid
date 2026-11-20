// The shots of the road's fullness (tools/worldgen/ROAD-FILL-TASK.md), taken by zone-shots.mjs as its own are:
// from the Tract as she drives it (every two kilometres from Город Надежды, looking along it), a fork where a lane
// leaves it, and a stop of each kind from before its yard. Each runs in the page (zone-shots.mjs's helpers).
//   ... node tools/headless/zone-shots.mjs <folder> high drive-     (drive-km: the same on a build without the stops)
// (a shot runs in the page as its own text: what it is told is written into that text, not kept beside it)
const told = (fn, arg) => new Function(`return (${fn})(${JSON.stringify(arg)})`);
const km = s => {
  const W = window.game.sim.world, rd = W.roads.find(r => r.id === 'tract');
  let i = 0;
  while (i < rd.len.length - 2 && rd.len[i] < s) i++;
  window.__at(rd.pts[i][0], rd.pts[i][1], Math.atan2(rd.tan[i][0], rd.tan[i][1]), 0.05, 1.6);
};
const stop = kind => {
  const W = window.game.sim.world, s = (W.stops || []).find(q => q.kind === kind);
  if (!s) return;
  // (from down its lane, a little over the ground, looking at its middle)
  const rd = W.roads.find(r => r.id === s.way), far = p => Math.hypot(p[0] - s.x, p[1] - s.z), pts = far(rd.pts[0]) < far(rd.pts[rd.pts.length - 1]) ? rd.pts : rd.pts.slice().reverse();
  const from = pts.find(p => far(p) > s.r + 22) || pts[pts.length - 1];
  window.__at(from[0], from[1], Math.atan2(s.x - from[0], s.z - from[1]), 0.08, 2.4);
};
export const ROAD_SHOTS = [
  ['drive-km1', told(km, 1000)], ['drive-km3', told(km, 3000)], ['drive-km5', told(km, 5000)], ['drive-km7', told(km, 7000)], ['drive-km9', told(km, 9000)],
  ['drive-fork', () => {
    const W = window.game.sim.world, t = W.roads.find(r => r.id === 'tract'), lane = W.roads.find(r => r.kind === 'lane' && t.pts.some(p => Math.hypot(p[0] - r.pts[r.pts.length - 1][0], p[1] - r.pts[r.pts.length - 1][1]) < 8));
    if (!lane) return;
    const e = lane.pts[lane.pts.length - 1], i = t.pts.findIndex(p => Math.hypot(p[0] - e[0], p[1] - e[1]) < 8), k = Math.max(0, i - 5);
    window.__at(t.pts[k][0], t.pts[k][1], Math.atan2(e[0] - t.pts[k][0] + (lane.pts[lane.pts.length - 8][0] - e[0]) * 0.5, e[1] - t.pts[k][1] + (lane.pts[lane.pts.length - 8][1] - e[1]) * 0.5), 0.07, 1.8);
  }],
  ['drive-stop-inn', told(stop, 'inn')], ['drive-stop-camp', told(stop, 'camp')], ['drive-stop-keep', told(stop, 'keep')], ['drive-stop-tower', told(stop, 'tower')], ['drive-stop-shrine', told(stop, 'shrine')], ['drive-stop-mill', told(stop, 'mill')],
];
