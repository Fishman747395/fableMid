// The infrastructure of the island (config/infra.js; drawn by client/infra-view.js): what people built by the main
// roads and round Город Надежды. Two steps of island.js buildIsland:
//   infraLots  with the other lots, before the first height is asked: the hero pair's ground on the Tract levelled
//              to the road's own height (the station cut into the hillside, the checkpoint's shelf filled)
//   infra      LAST, over the island as it stands: it moves nothing laid before it (every pack, kit, prop and place
//              is where it was), it only finds free ground. Its luck is its own stream
//   W.infra    {sites: [{kind, n, x, z, y, r, yaw, road, at, side}], things: [{part, x, y, z, yaw, s, site}] for the
//              page (a part: a mesh of assets/models/infra/infra.glb), wires: [[x0, y0, z0, x1, y1, z1, sag]],
//              ground: [{kind, x, z, yaw, l, w, site}] (a rect: l m along yaw, w across), signs: [{name, x, y, z,
//              yaw, w, h}], lights: [{kind, x, y, z, yaw}], paved(x, z, pad): on a laid ground that grows no grass}
// Every wall of it is a box of W.solids marked `infra` (posts, fences, barrels: `small`).
// Plain functions of the map: no DOM, no three.js, no Math.random, no clock.
import { INFRA as C } from './config/infra.js';
import { frameOn, toFrame, toMap, yawOf, layer, clearOf, fits, unfit, lay, thing, pavedOf } from './infra-parts.js';
import { hopeInfra } from './infra-hope.js';
import { rng } from './noise.js';
import { hypot } from './worldgen/det.js';

const SALT = 0x1f4a7c15;
const smooth = t => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

/** The hero pair's lots, levelled into the land: a lot's ground has its road's height along it, flat across. */
export function infraLots(W) {
  if (!C.on) return;
  const lots = [];
  for (const F of C.fixed) {
    const road = (W.roads || []).find(r => r.id === F.road), f = road && F.lot && frameOn(road, F.at, F.side);
    if (!f) continue;
    const { a, b, fade } = F.lot, reach = Math.max(a[1] - a[0], b[1]) + fade[0] + fade[1];
    // (the road's height `a` m along the frame: its points' own, by how far along it they are)
    const hAt = q => {
      const s = F.at + q, i = road.len.findIndex(l => l >= s);
      if (i < 1) return road.hs[i < 0 ? road.hs.length - 1 : 0];
      return road.hs[i - 1] + ((road.hs[i] - road.hs[i - 1]) * (s - road.len[i - 1])) / (road.len[i] - road.len[i - 1] || 1);
    };
    lots.push({ f, a, b, fade, reach, hAt });
  }
  if (!lots.length) return;
  const cut = W.lotCut;
  W.lotCut = (x, z, h0) => {
    let h = cut ? cut(x, z, h0) : h0;
    for (const l of lots) {
      if (Math.abs(x - l.f.x) > l.reach || Math.abs(z - l.f.z) > l.reach) continue;
      const [a, b] = toFrame(l.f, x, z), da = Math.max(l.a[0] - a, 0, a - l.a[1]), db = Math.max(l.b[0] - b, 0, b - l.b[1]);
      if (da >= l.fade[0] || db >= l.fade[1]) continue;
      h += (l.hAt(a) - h) * smooth(1 - da / l.fade[0]) * smooth(1 - db / l.fade[1]);
    }
    return h;
  };
}

/** The infrastructure, laid over the island as it stands. */
export function infra(W) {
  W.infra = null;
  if (!C.on || !W.roads || !W.packs) return;
  const L = layer(W), R = rng((W.seed ^ SALT) >>> 0), road = id => W.roads.find(r => r.id === id);
  // ---- the hero pair on the Tract
  for (const F of C.fixed) {
    const rd = road(F.road), f = rd && frameOn(rd, F.at, F.side), plan = C.plans[F.kind];
    const why = f ? unfit(L, f, plan, { dress: false, rise: F.rise }) : 'no road';
    if (!why) lay(L, F.kind, f, plan, { fixed: true });
    else L.left.push(F.kind + ': ' + why);
  }
  // ---- round Город Надежды: the farms, the scrapyard, the market, the cemetery, the pumping station, the power line
  hopeInfra(L, R);
  // ---- the roadside: along each main road a site every so often, the kinds in turn
  let turn = 0, board = 0;
  for (const id of C.roads) {
    const rd = road(id);
    if (!rd) continue;
    const end = rd.len[rd.len.length - 1], mine = L.sites.filter(s => s.road === id).map(s => s.at);
    const tryAt = (kind, s, side) => {
      const f = frameOn(rd, s, side), plan = C.plans[kind];
      if (!f || rd.deck[rd.len.findIndex(l => l >= s)]) return null;
      const [x, z] = toMap(f, 0, plan.mid);
      // (no site in the corner of a junction: a driver cuts it)
      if (W.roads.some(o => o !== rd && !o.rail && o.pts.some(p => hypot(p[0] - x, p[1] - z) < plan.r + C.off.junction))) return null;
      if (!clearOf(L, x, z, plan.r) || !fits(L, f, plan)) return null;
      return lay(L, kind, f, plan, kind === 'billboard' ? { board: C.boards[board++ % C.boards.length] } : {});
    };
    for (let s = C.ends + C.gap * (0.3 + 0.4 * R()); s < end - C.ends; ) {
      const by = mine.find(m => Math.abs(m - s) < C.gap * 0.6);
      if (by !== undefined) {
        s = by + C.gap; // (a site laid by name stands here already)
        continue;
      }
      const first = R() < 0.5 ? 1 : -1, want = C.turn[turn % C.turn.length], kinds = [want, ...C.small.filter(k => k !== want)];
      let put = null;
      for (const kind of kinds) {
        for (let d = 0; d <= C.seek && !put; d += 15) for (const side of [first, -first]) if (!put && s + d < end - C.ends) put = tryAt(kind, s + d, side);
        if (put) break;
      }
      if (put) turn++;
      s = (put ? put.at : s + C.seek) + C.gap + (R() * 2 - 1) * C.jitter;
    }
  }
  // ---- the power poles along the roads to the town, and their wires
  const P = C.poles;
  for (const [id, from, to, side] of P.lines) {
    const rd = road(id);
    if (!rd) continue;
    let last = null;
    for (let s = from; s <= Math.min(to, rd.len[rd.len.length - 1] - 1); s += P.step) {
      const f = frameOn(rd, s, side);
      if (!f) continue;
      const [x, z] = toMap(f, 0, rd.w / 2 + P.off), y = W.groundAt(x, z);
      // (none in the mouth of a street of the abandoned town, nor in a place's lot)
      if ((W.atown && W.atown.paved(x, z, 4)) || (W.sites || []).some(q => hypot(q.x - x, q.z - z) < q.r) || (W.town && hypot(W.town.x - x, W.town.z - z) < W.town.r)) continue;
      if (!W.roadClear(x, z, 1.5) || W.waterAt(x, z) > y || W.col.near(x - 1.2, z - 1.2, x + 1.2, z + 1.2, b => b.maxX > x - 1.2 && b.minX < x + 1.2 && b.maxZ > z - 1.2 && b.minZ < z + 1.2) || W.col.blocked(x, z)) continue;
      const yaw = yawOf(f, [1, 0]), t = thing(L, 'pole', x, z, yaw), ax = f.V[0], az = f.V[1]; // (its cross-arm lies across the road)
      const tips = P.arms.map(([d, up]) => [t.x + ax * d, t.y + up, t.z + az * d]);
      if (last && hypot(last.x - x, last.z - z) <= P.span) for (let k = 0; k < tips.length; k++) L.wires.push([...last.tips[k], ...tips[k], P.sag].map(v => Math.round(v * 100) / 100));
      last = { x, z, tips };
    }
  }
  // (no tree of the forest on a laid ground or by a wall of the layer: the forest's cells made so far are made anew)
  const ground = L.ground;
  for (const g of ground) {
    const r = Math.hypot(g.l, g.w) / 2;
    if (W.forest && [[0, 0], [-r, -r], [r, -r], [-r, r], [r, r]].some(([dx, dz]) => W.forest.depth(g.x + dx, g.z + dz) > 0)) W.clearVeg({ minX: g.x - r, maxX: g.x + r, minZ: g.z - r, maxZ: g.z + r });
  }
  if (W.forest && W.forest.forget) W.forest.forget();
  if (W.trees) W.trees.plant([]);
  W.infra = { sites: L.sites, things: L.things, wires: L.wires, ground, signs: L.signs, lights: L.lights, folk: L.folk, left: L.left, paved: pavedOf(ground) };
}
