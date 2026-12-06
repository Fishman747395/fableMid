// ANALYSIS ONLY (tools/analysis/): a long instrumented run of the auto-battle (shared/autobattle.js) or of the
// stream's bot (shared/autopilot.js), the game alone, headless, by keys only. A line a minute and a summary.
//   node tools/analysis/soak2.mjs --hours 12 [--class archer] [--lvl 30] [--main 3] [--bot pilot] [--hand] [--pet wolf] [--out f.jsonl]
//   --main  her main thread begins at this place of QUESTS (3: past the orcs, at the first far town)
//   --hand  a hand that manages her bag between the bot's steps: a better thing of the bag is worn at once, the rest
//           thrown away (so the bag never fills): what a careful player gets out of the drops
//   --pet   a pet of this kind is hers from the start (the bots never tame)
//   --dense k  a WHAT-IF, in this process only (no file of the game is changed): the lands' own packs k times as
//           many a km² (ISLE.packs.zone: a square's side / sqrt(k), `apart` / sqrt(k)), the fields along the roads
//           k times as often, and one creature more in every tier's pack; to see what density does to the hunt
// Deterministic: the island's seed, the Sim's own streams. Nothing of the game is changed: methods of ONE sim are
// wrapped to count what passes through them.
import fs from 'node:fs';
import { TICK } from '../../shared/config/core.js';
import { ISLE } from '../../shared/config/island.js';
import { NOOB } from '../../shared/config/noob.js';
import { buildIsland } from '../../shared/island.js';
import { Sim } from '../../shared/sim.js';
import { setClass } from '../../shared/classes.js';
import { need, setLevel } from '../../shared/progress.js';
import { packInput, readInput } from '../../shared/protocol.js';
import { AutoBattle } from '../../shared/autobattle.js';
import { Autopilot } from '../../shared/autopilot.js';
import { landOf } from '../../shared/autobattle-safe.js';
import { itemWorth } from '../../shared/loot.js';
import { TIER } from '../../shared/config/bestiary.js';

const arg = (name, dflt) => {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? dflt : process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true;
};
const hours = +arg('hours', 4), cls = arg('class', 'archer'), lvl0 = +arg('lvl', NOOB.done), hand = !!arg('hand', false), petKind = arg('pet', '');
const out = arg('out', `/tmp/ana/soak2-${cls}-${lvl0}${hand ? '-hand' : ''}${petKind ? '-' + petKind : ''}.jsonl`);
const packs0 = () => W.packs.filter(p => p.y === undefined && !p.test && !p.dummy).length;
const Bot = arg('bot', 'auto') === 'pilot' ? Autopilot : AutoBattle;
const dense = +arg('dense', 0);
if (dense > 1) {
  const Z = ISLE.packs.zone, r = Math.sqrt(dense);
  for (const k of Object.keys(Z.lands)) Z.lands[k] = Math.round(Z.lands[k] / r);
  Z.apart = Math.round(Z.apart / r);
  ISLE.packs.fields.every = Math.round(ISLE.packs.fields.every / dense);
  for (const t of Object.values(TIER)) t.pack = [t.pack[0] + 1, t.pack[1] + 1];
}
const t0 = performance.now();
const W = buildIsland(ISLE.seed);
console.error(`packs of the island: ${packs0()}${dense > 1 ? ` (what-if: ${dense} times as dense)` : ''}`);
const sim = new Sim(W);
sim.levels = true;
sim.drops.on = sim.roadEvents.on = true;
setClass(sim, cls);
sim.quests.begin();
if (lvl0 > 1) setLevel(sim, lvl0);
const main0 = +arg('main', 0); // (--main n: her main thread begins at QUESTS' place n, as one who has come so far)
if (main0) (sim.quests.i = main0), (sim.quests.got = 0);
if (petKind) { sim.pet.it = sim.pet.make(petKind, { x: sim.hero.x - 2, y: sim.hero.y, z: sim.hero.z, yaw: 0 }); sim.pet.grow(sim.pet.it); }

const L = sim.loot, D = sim.drops, h = sim.hero;
const landKey = () => (landOf(W, h.x, h.z) || {}).key || 'none';
const C = {
  kills: {}, byLand: {}, lvlDiff: {}, elite: 0, boss: 0, gaps: [], // gaps: s between two kills
  fell: { item: [0, 0, 0, 0, 0, 0], card: [0, 0, 0, 0, 0, 0], cube: [0, 0, 0, 0, 0, 0] }, // what kills left, by colour
  picked: [0, 0, 0, 0, 0, 0], thrown: 0, bagFull: 0, firstBagFull: null,
  ups: [], // an ideal hand's upgrades: a drop better than the best thing of its slot seen so far
  ev: {}, evAt: {}, deaths: [], quests: [],
};
const best = [0, 0, 0, 0, 0, 0];
let lastKill = 0, minHp = 1, kindsMin = new Set();
const drop0 = L.drop.bind(L);
L.drop = m => {
  const k = m.kind + (m.sub ? ':' + m.sub : ''), land = landKey();
  C.kills[k] = (C.kills[k] || 0) + 1;
  const b = (C.byLand[land] ||= { kills: 0, kinds: {} });
  b.kills++; b.kinds[k] = (b.kinds[k] || 0) + 1;
  kindsMin.add(k);
  const d = Math.max(-12, Math.min(8, (m.lv || 0) - h.lvl));
  C.lvlDiff[d] = (C.lvlDiff[d] || 0) + 1;
  if ((m.grade || 0) >= 2) C.elite++;
  if (m.boss) C.boss++;
  C.gaps.push(+((sim.tick - lastKill) * TICK).toFixed(1));
  lastKill = sim.tick;
  return drop0(m);
};
const put0 = D.put.bind(D);
D.put = (d, by, r) => {
  if (by !== h) {
    C.fell[d.what][d.tier]++;
    if (d.what === 'item') {
      const w = itemWorth(d.item), s = d.item.slot;
      if (w > best[s]) { C.ups.push({ min: +(sim.tick * TICK / 60).toFixed(1), lvl: h.lvl, slot: s, tier: d.item.tier, lv: d.item.lv, from: +best[s].toFixed(3), to: +w.toFixed(3) }); best[s] = w; }
    }
  }
  return put0(d, by, r);
};
const pick0 = L.pick.bind(L);
L.pick = it => {
  const ok = pick0(it);
  if (ok) C.picked[it.tier]++;
  return ok;
};
const tell0 = sim.tell.bind(sim);
sim.tell = (kind, data) => {
  C.ev[kind] = (C.ev[kind] || 0) + 1;
  const hr = Math.floor(sim.tick * TICK / 3600);
  ((C.evAt[kind] ||= {})[hr] = (C.evAt[kind][hr] || 0) + 1);
  if (kind === 'bagFull') { C.bagFull++; if (C.firstBagFull === null) C.firstBagFull = +(sim.tick * TICK / 60).toFixed(1); }
  if (kind === 'died') C.deaths.push({ min: Math.round(sim.tick * TICK / 60), lvl: h.lvl, land: landKey() });
  if (kind === 'questDone' || kind === 'sideDone') C.quests.push({ min: Math.round(sim.tick * TICK / 60), lvl: h.lvl, kind });
  return tell0(kind, data);
};
const bot = new Bot(sim, { talks: true });
const xpAll = () => { let xp = h.xp; for (let l = 1; l < h.lvl; l++) xp += need(l); return xp; };
const fd = fs.openSync(out, 'w');
let last = { kills: 0, xp: xpAll(), ran: 0, drove: 0, m: {} };
const total = Math.round(hours * 3600 / TICK), minute = Math.round(60 / TICK);
const gearOf = () => L.worn.map(it => (it ? `${it.tier}/${it.lv}` : '-')).join(' ');
const manage = () => { // the hand: wear what is better, throw the rest away
  for (let i = L.bag.length - 1; i >= 0; i--) {
    const it = L.bag[i], was = L.worn[it.slot];
    if (!was || itemWorth(it) > itemWorth(was)) L.act({ do: 'wear', i });
  }
  C.thrown += L.bag.length;
  L.bag.length = 0;
};
for (let n = 1; n <= total; n++) {
  const inp = bot.take();
  const k = readInput(packInput(bot.n, inp));
  sim.step(k.inp);
  const share = h.dead ? 0 : h.hp / L.hpMax;
  if (share < minHp) minHp = share;
  if (hand && L.bag.length) manage();
  if (n % minute === 0) {
    const R = bot.report(), kills = Object.values(C.kills).reduce((a, b) => a + b, 0), xp = xpAll(), p = sim.pet.it;
    const m = {};
    for (const [key, s] of Object.entries(R.m)) m[key] = +(s - (last.m[key] || 0)).toFixed(1);
    const row = { min: n / minute, lvl: h.lvl, dxp: Math.round(xp - last.xp), kills, dk: kills - last.kills, deaths: R.deaths, land: landKey(), ran: R.ran - last.ran, drove: R.drove - last.drove, m, minHp: +minHp.toFixed(2), kinds: kindsMin.size, hpMax: Math.round(L.hpMax), dmg: +(L.blow().dmg).toFixed(1), gear: gearOf(), bag: L.bag.length, pet: p ? `${p.kind} ${p.lvl}` : '', cubes: L.enchant.cubes.join('/'), cards: Object.values(L.cards).reduce((a, b) => a + b, 0), main: sim.quests.i };
    fs.writeSync(fd, JSON.stringify(row) + '\n');
    last = { kills, xp, ran: R.ran, drove: R.drove, m: { ...R.m } };
    minHp = 1; kindsMin = new Set();
    if ((n / minute) % 120 === 0) console.error(`hour ${n / minute / 60} (${((performance.now() - t0) / 1000).toFixed(0)} s): lvl ${h.lvl}, kills ${kills}, deaths ${R.deaths}, land ${row.land}, gear ${row.gear}, pet ${row.pet}`);
  }
}
const R = bot.report();
const g = [...C.gaps].sort((a, b) => a - b), q = f => g[Math.floor((g.length - 1) * f)];
const sum = { cls, hours, lvl0, hand, petKind, lvl: h.lvl, secsOfMachine: Math.round((performance.now() - t0) / 1000), deaths: R.deaths, t: R.t, m: R.m, levels: R.levels, ran: R.ran, drove: R.drove, main: R.main, side: R.side, gapS: { p50: q(0.5), p75: q(0.75), p90: q(0.9), p99: q(0.99), max: q(1) }, C: { ...C, gaps: undefined }, worn: L.worn, cards: L.cards, cubes: L.enchant.cubes, pet: sim.pet.it && { kind: sim.pet.it.kind, lvl: sim.pet.it.lvl }, stays: R.stays };
fs.writeSync(fd, JSON.stringify({ summary: sum }) + '\n');
fs.closeSync(fd);
console.log(JSON.stringify({ lvl: sum.lvl, deaths: sum.deaths, gapS: sum.gapS, fell: C.fell, picked: C.picked, thrown: C.thrown, bagFull: C.bagFull, firstBagFull: C.firstBagFull, ups: C.ups.length, machine: sum.secsOfMachine }));
