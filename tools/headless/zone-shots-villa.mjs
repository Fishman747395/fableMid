// The shots of the villas (tools/worldgen/VILLAS-TASK.md), taken by zone-shots.mjs as its own are: the first villa
// along her way from the road where its lane leaves, from before its gate, from its lawn; and inside it on each of
// its floors (she stands there, the camera behind her as it is in the game: what the camera does in a room is seen).
//   ... node tools/headless/zone-shots.mjs <folder> high villa-       (by night: the address's &time=23)
// (a shot runs in the page as its own text)
const told = (fn, arg) => new Function(`return (${fn})(${JSON.stringify(arg)})`);
// the villa the pictures are of: the one whose crowd is of the lowest level (the first she meets)
const outside = how => {
  const W = window.game.sim.world, v = (W.villas || []).slice().sort((a, b) => a.lv - b.lv)[0];
  if (!v) return;
  window.game.sim.hero.hp = 1e9;
  const C = [1, 0, -1, 0], S = [0, 1, 0, -1], out = (a, b) => [v.x + a * C[v.q] + b * S[v.q], v.z - a * S[v.q] + b * C[v.q]];
  if (how === 'road') {
    // (where its lane leaves the road: the lane's other end; looking at the villa)
    const rd = W.roads.find(r => r.id === v.way), far = p => Math.hypot(p[0] - v.gate.x, p[1] - v.gate.z), e = far(rd.pts[0]) > far(rd.pts[rd.pts.length - 1]) ? rd.pts[0] : rd.pts[rd.pts.length - 1];
    return window.__at(e[0], e[1], Math.atan2(v.x - e[0], v.z - e[1]), 0.03, 1.2);
  }
  const [x, z] = how === 'gate' ? out(1.5, 50) : how === 'lawn' ? out(34, 36) : out(-30, 30);
  window.__at(x, z, Math.atan2(v.x - x, v.z + (how === 'gate' ? 0 : 0) - z), how === 'gate' ? 0.02 : 0.06, how === 'gate' ? 0.6 : 2.5);
};
const inside = ([k, a, b, la, lb, pitch]) => {
  const W = window.game.sim.world, v = (W.villas || []).slice().sort((p, q) => p.lv - q.lv)[0];
  if (!v) return;
  const C = [1, 0, -1, 0], S = [0, 1, 0, -1], out = (p, q) => [v.x + p * C[v.q] + q * S[v.q], v.z - p * S[v.q] + q * C[v.q]];
  const [x, z] = out(a, b), [tx, tz] = out(la, lb), h = window.game.sim.hero;
  window.__at(x, z, Math.atan2(tx - x, tz - z), pitch, 0);
  // (her feet on that storey's floor: __at stands her on the highest floor there, the roof)
  Object.assign(h, { y: v.y + k * 3.6, air: false, vy: 0, hp: 1e9 });
  window.__hold = null;
};
export const VILLA_SHOTS = [
  ['villa-road', told(outside, 'road')], ['villa-gate', told(outside, 'gate')], ['villa-lawn', told(outside, 'lawn')], ['villa-pool', told(outside, 'west')],
  ['villa-in0', told(inside, [0, 0, 6.5, 0, -8, 0.12])], ['villa-in0-stair', told(inside, [0, 12, -3, 0, -7.4, 0.15])],
  ['villa-in1', told(inside, [1, 8, 3, -10, -3, 0.15])], ['villa-in2', told(inside, [2, 8, 2, -3, -4, 0.15])], ['villa-terrace', told(inside, [1, 13, 5, 13, -8, 0.1])],
];
