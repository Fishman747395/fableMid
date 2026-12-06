// What the room sends a player 20 times a second (server/room.js steps the room and calls it): her own game exactly as
// it is (her page foresees it), the others in her sight, the creatures in her sight of the tiers her level has
// opened, the blows near her, the news; of each only what has changed since the last snapshot SHE was sent
// (protocol.js fresh, and the room's notes of what she was sent: `sent`, `mine`, `theirs`, `peds`, `chests`).
import { NET } from '../shared/config/core.js';
import { SPECIES } from '../shared/config/bestiary.js';
import { opens } from '../shared/progress.js';
import { pvpOf } from '../shared/rivals.js';
import { sideWire } from '../shared/side-quests.js';
import { shotsOf, packMon, packShot, keysOf, fresh, othersOf, packPed, wearWire } from '../shared/protocol.js';

/** Is a body within `d` m of another: a square, as a creature's sight is (no root). */
export const within = (a, b, d) => Math.abs(a.x - b.x) <= d && Math.abs(a.z - b.z) <= d;

/**
 * What she is sent: her game as it is after her last keys taken, the others as they are, the creatures in her sight,
 * the blows near her, the news; of each only what has changed since her last snapshot (protocol.js fresh: her page
 * keeps the rest). A creature of a tier her level has not opened is not sent, nor what it shoots, nor a blow that
 * lands on it. What she was not sent of the snapshots skipped (`owe`) comes with it.
 * @param {import('./room.js').Room} room @param {import('./room.js').Player} p @param {import('./room.js').Player[]} list @param {Map<object, any>} [packed]  the creatures and the players as
 *   they go on the wire, worked out once for all the players of this snapshot @returns {object}
 */
export function snapshotOf(room, p, list, packed = new Map()) {
  const h = p.sim.hero, H = room.herd, near = a => Math.abs(a.x - h.x) <= NET.sight && Math.abs(a.z - h.z) <= NET.sight;
  const mons = [], gone = [], seen = new Set();
  for (const m of H.near) {
    if (!near(m) || !(m.dummy || opens(h.lvl, m.tier))) continue; // (a dummy of the drill line: seen by every level)
    let w = packed.get(m);
    if (!w) packed.set(m, (w = { a: packMon(m), s: '' })), (w.s = w.a.join());
    seen.add(-m.id);
    if (p.sent.get(-m.id) === w.s) continue;
    p.sent.set(-m.id, w.s);
    mons.push(w.a);
  }
  for (const id of p.sent.keys()) if (!seen.has(id)) (gone.push(id), p.sent.delete(id));
  const Q = p.sim.quests, quest = /** @type {import('../shared/protocol.js').QuestWire} */ ([Q.i, Q.got]), was = p.quest;
  p.quest = quest.join();
  // her own game: exactly as it is (her page foresees it), of her hero only the keys that changed, the rest when it has
  const M = p.mine, me = { tick: p.sim.tick, hero: fresh(keysOf(h), M.hero) }, archer = shotsOf(p.sim), ride = p.sim.garage.state(), as = JSON.stringify(archer), rs = JSON.stringify(ride);
  if (as !== M.archer) (M.archer = as), (me.archer = archer);
  if (rs !== M.ride) (M.ride = rs), (me.ride = ride);
  if (p.quest !== was) me.quest = quest;
  const side = sideWire(Q.side), wasSide = p.side;
  p.side = JSON.stringify(side);
  if (p.side !== wasSide) me.side = side;
  const P = pvpOf(p.sim), pv = /** @type {import('../shared/protocol.js').PvpWire} */ ([P.on ? 1 : 0, P.off]), ps = pv.join();
  if (ps !== M.pv) (M.pv = ps), (me.pv = pv);
  const ws = JSON.stringify(p.sim.loot.worn);
  if (ws !== M.worn) (M.worn = ws), (me.worn = p.sim.loot.worn); // (what she wears: as she comes in, from her record; then a thing put on)
  // what lies on the ground of her game, what she carries, her cubes: each whole when it has changed; of her cards and the bestiary, the kinds that have
  const L = p.sim.loot, D = p.sim.drops, own = { bag: L.bag, cubes: L.enchant.cubes, drops: [D.next, D.list], found: p.sim.stones.found };
  for (const k of /** @type {const} */ (['bag', 'cubes', 'drops', 'found'])) {
    const js = JSON.stringify(own[k]);
    if (js !== M[k]) (M[k] = js), (me[k] = own[k]);
  }
  const cards = fresh(keysOf(L.cards), M.cards), book = fresh(keysOf(p.sim.book.kinds), M.book);
  if (Object.keys(cards).length) me.cards = cards;
  if (Object.keys(book).length) me.book = book;
  const DF = p.sim.daily.fight, daily = { rec: p.sim.daily.rec, fight: DF && { key: DF.key, id: DF.id, left: Math.ceil(DF.left), won: DF.won >= 0 ? 0 : -1 } }, ds = JSON.stringify(daily);
  if (ds !== M.daily) (M.daily = ds), (me.daily = daily); // (her daily boss: her record, her fight; the seconds left whole)
  // the chests in her sight she has not opened: the numbers of those new to her page, and of those gone from it
  const ch = [], chx = [], lying = new Set();
  for (const c of room.chests.near(h.x, h.z, NET.sight, p.who)) (lying.add(c.id), p.chests.has(c.id) || (p.chests.add(c.id), ch.push(c.id)));
  for (const id of p.chests) if (!lying.has(id)) (chx.push(id), p.chests.delete(id));
  // the others in her sight (NET.peers; one she has stays hers `keep` m further): what is drawn of them (worked out
  // once a snapshot), of it what has changed since she was last sent them; one far is let go (her page lets her go
  // too), and sent whole when she comes back
  const them = [], ev = p.owe.ev;
  for (const o of list) {
    if (o === p) continue;
    if (!within(o.sim.hero, h, NET.peers + (p.theirs.has(o.id) ? NET.keep : 0))) {
      p.theirs.delete(o.id);
      continue;
    }
    let w = packed.get(o);
    if (!w) {
      const { hero, archer } = othersOf(o.sim), car = o.rides[o.rides.length - 1].car;
      packed.set(o, (w = { hero: keysOf(hero), archer: keysOf(archer), max: o.sim.loot.hpMax, car, cs: JSON.stringify(car), wear: wearWire(o.sim.loot.worn) }));
    }
    let t = p.theirs.get(o.id);
    if (!t) p.theirs.set(o.id, (t = { hero: new Map(), archer: new Map(), name: '', max: 0, car: '', pv: 0, wear: '' }));
    /** @type {import('../shared/protocol.js').Theirs} */
    const e = { id: o.id, hero: fresh(w.hero, t.hero), archer: fresh(w.archer, t.archer) };
    if (t.name !== o.name) e.name = t.name = o.name;
    if (o.bot && !t.bot) e.bot = t.bot = 1; // (the bot of the stream: once, with its name)
    if (t.max !== w.max) e.max = t.max = w.max;
    if (t.wear !== w.wear.join()) (t.wear = w.wear.join()), (e.wr = w.wear); // (what she wears that shows on her: client/hero-wear.js)
    if (t.car !== w.cs) (t.car = w.cs), (e.car = w.car);
    const pv = pvpOf(o.sim).on ? 1 : 0;
    if (t.pv !== pv) e.pv = t.pv = pv;
    const did = [...ev.filter(x => x.id === o.id).map(x => x.ev), ...o.ev];
    if (did.length) e.ev = did;
    them.push(e);
  }
  for (const id of p.theirs.keys()) if (!room.players.has(id)) p.theirs.delete(id); // (gone: one who comes in is a new number)
  const hits = [...p.owe.hits, ...room.hitsOf(p)];
  p.owe = { hits: [], ev: [] };
  /** @type {any} */
  const snap = {
    t: 's', k: room.tick, a: p.ack, q: p.keys.length, me, them,
    mons, gone, shots: H.shots.filter(s => near(s) && opens(h.lvl, SPECIES[s.kind].tier)).map(packShot), hits, news: p.news, sh: room.seals,
  };
  if (ch.length) snap.ch = ch;
  if (chx.length) snap.chx = chx;
  if (p.n !== list.length) snap.n = p.n = list.length; // (how many play here: the others she is sent are only those near)
  // the people of the street in her sight: each when what she does has changed (a walker her page goes on itself), and
  // the numbers of those gone from it
  const pd = [], pg = [], here = new Set();
  for (const o of room.peds.list) {
    if (!near(o)) continue;
    here.add(o.id);
    const w = packPed(o, room.tick);
    if (w.sign !== null && p.peds.get(o.id) === w.sign) continue;
    p.peds.set(o.id, w.sign);
    pd.push(w.a);
  }
  for (const id of p.peds.keys()) if (!here.has(id)) (pg.push(id), p.peds.delete(id));
  if (pd.length) snap.pd = pd;
  if (pg.length) snap.pg = pg;
  return snap;
}
