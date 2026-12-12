// What of the island moved between two copies of the project (the infrastructure must move nothing laid before it):
// every pack, kit set, prop, place, stop, road, quest place; and how many trees and walls.
//   node tools/infra/compare.mjs <the copy before> [<this copy>: the project's root]
import path from 'node:path';
const A = path.resolve(process.argv[2]), B = path.resolve(process.argv[3] || new URL('../..', import.meta.url).pathname);
const build = async root => (await import(path.join(root, 'shared/island.js'))).buildIsland();
const [a, b] = [await build(A), await build(B)];
const key = o => JSON.stringify(o, (k, v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : typeof v === 'function' ? undefined : v));
const diff = (name, la, lb, where) => {
  const sa = new Map(la.map(o => [key(o), o])), sb = new Map(lb.map(o => [key(o), o])), gone = [...sa.keys()].filter(k => !sb.has(k)), come = [...sb.keys()].filter(k => !sa.has(k));
  let order = 0;
  for (let i = 0; i < Math.min(la.length, lb.length); i++) if (key(la[i]) !== key(lb[i])) order++;
  console.log(`${name}: ${la.length} -> ${lb.length}; gone ${gone.length}, new ${come.length}, places in the list that differ ${order}`);
  for (const k of gone.slice(0, 6)) console.log('   gone', where(sa.get(k)));
  for (const k of come.slice(0, 6)) console.log('   new ', where(sb.get(k)));
  return gone.length + come.length + order;
};
const at = o => `${o.kind || o.key || o.id || ''} at ${Math.round(o.x)}, ${Math.round(o.z)}`;
let n = 0;
n += diff('packs', a.packs, b.packs, at);
n += diff('kit sets', a.kits.sets, b.kits.sets, at);
n += diff('kit things', a.kits.list, b.kits.list, at);
n += diff('props', a.props && a.props.list ? a.props.list : [], b.props && b.props.list ? b.props.list : [], at);
n += diff('sites', a.sites, b.sites, at);
n += diff('stops', a.stops || [], b.stops || [], at);
n += diff('quest places', a.questPlaces || [], b.questPlaces || [], at);
n += diff('portals', a.portals, b.portals, at);
n += diff('roads', a.roads.map(r => ({ id: r.id, n: r.pts.length, a: r.pts[0], b: r.pts.at(-1), h: r.hs.reduce((s, v) => s + v, 0) })), b.roads.map(r => ({ id: r.id, n: r.pts.length, a: r.pts[0], b: r.pts.at(-1), h: r.hs.reduce((s, v) => s + v, 0) })), o => o.id);
n += diff('dress', a.dress.list, b.dress.list, at);
n += diff('atown', [a.atown.houses, a.atown.props], [b.atown.houses, b.atown.props], () => '');
n += diff('start', [a.begin, a.beginCar, a.start], [b.begin, b.beginCar, b.start], at);
const trees = W => { let t = 0; for (let ix = -80; ix < 80; ix++) for (let iz = -80; iz < 80; iz++) t += W.trees.cell(ix, iz).trees.length; return t; };
console.log('trees', trees(a), '->', trees(b));
console.log(n ? 'MOVED: ' + n : 'nothing moved');
