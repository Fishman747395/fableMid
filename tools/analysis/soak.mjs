// ANALYSIS ONLY (tools/analysis/): a long instrumented run of the auto-battle (shared/autobattle.js), the game alone,
// headless, by keys only (as tools/autobattle-test.js --soak), writing a line a minute of her clock and a summary.
//   node tools/analysis/soak.mjs --hours 12 --class archer [--lvl 30] [--out file.jsonl] [--bot pilot]
// Deterministic: island seed ISLE.seed, the Sim's own streams. Nothing of the game is changed: methods of ONE sim are
// wrapped to count what they are given (loot.drop, drops.put, loot.pick, loot.card, enchant.take, tell).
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

const arg = (name, dflt) => {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? dflt : process.argv[i + 1];
};
const hours = +arg('hours', 4), cls = arg('class', 'archer'), lvl0 = +arg('lvl', NOOB.done), out = arg('out', `/tmp/soak-${cls}-${lvl0}.jsonl`);
const Bot = arg('bot', 'auto') === 'pilot' ? Autopilot : AutoBattle;
const t0 = performance.now();
const W = buildIsland(ISLE.seed);
console.error(`island built in ${((performance.now() - t0) / 1000).toFixed(1)} s`);
const sim = new Sim(W);
sim.levels = true;
sim.drops.on = sim.roadEvents.on = true;
setClass(sim, cls);
sim.quests.begin();
if (lvl0 > 1) setLevel(sim, lvl0);

// ---- counters
const C = { kills: {}, killsByLv: {}, xpByKill: 0, drops: { item: [0, 0, 0, 0, 0, 0], card: [0, 0, 0, 0, 0, 0], cube: [0, 0, 0, 0, 0, 0] }, got: { item: [0, 0, 0, 0, 0, 0], card: 0, cube: 0 }, worn: 0, upgrades: [], ev: {}, deaths: [], elite: 0, boss: 0, lvlDiff: {} };
const L = sim.loot, D = sim.drops;
const drop0 = L.drop.bind(L);
L.drop = m => {
  const k = m.kind + (m.sub ? ':' + m.sub : '');
  C.kills[k] = (C.kills[k] || 0) + 1;
  const d = Math.max(-12, Math.min(8, (m.lv || 0) - sim.hero.lvl));
  C.lvlDiff[d] = (C.lvlDiff[d] || 0) + 1;
  if ((m.grade || 0) >= 2) C.elite++;
  if (m.boss) C.boss++;
  return drop0(m);
};
const put0 = D.put.bind(D);
D.put = (d, by, r) => {
  if (by !== sim.hero) C.drops[d.what][d.tier]++;
  return put0(d, by, r);
};
const pick0 = L.pick.bind(L);
L.pick = it => {
  const ok = pick0(it);
  if (ok) C.got.item[it.tier]++;
  return ok;
};
const tell0 = sim.tell.bind(sim);
sim.tell = (kind, data) => {
  C.ev[kind] = (C.ev[kind] || 0) + 1;
  if (kind === 'died') C.deaths.push({ s: Math.round(bot.secs), lvl: sim.hero.lvl, land: (landOf(W, sim.hero.x, sim.hero.z) || {}).key });
  return tell0(kind, data);
};
const bot = new Bot(sim, { talks: true });
const xpAll = h => { let xp = h.xp; for (let l = 1; l < h.lvl; l++) xp += need(l); return xp; };
const fd = fs.openSync(out, 'w');
let last = { kills: 0, xp: xpAll(sim.hero), ran: 0, drove: 0, m: {} };
const total = Math.round(hours * 3600 / TICK), minute = Math.round(60 / TICK);
const gearOf = () => L.worn.map(it => (it ? `${it.tier}/${it.lv}${it.en ? '+' + it.en : ''}` : '-')).join(' ');
for (let n = 1; n <= total; n++) {
  const inp = bot.take();
  const k = readInput(packInput(bot.n, inp));
  sim.step(k.inp);
  if (n % minute === 0) {
    const h = sim.hero, R = bot.report(), kills = Object.values(C.kills).reduce((a, b) => a + b, 0), xp = xpAll(h), land = landOf(W, h.x, h.z), p = sim.pet.it;
    const m = {};
    for (const [key, s] of Object.entries(R.m)) m[key] = +(s - (last.m[key] || 0)).toFixed(1);
    const row = { min: n / minute, lvl: h.lvl, xp: Math.round(xp), dxp: Math.round(xp - last.xp), kills, dk: kills - last.kills, deaths: R.deaths, land: land ? land.key : '', x: Math.round(h.x), z: Math.round(h.z), ran: R.ran - last.ran, drove: R.drove - last.drove, m, act: bot.act ? bot.act.kind : 'idle', hpMax: Math.round(L.hpMax), dmg: +(L.blow().dmg).toFixed(1), gear: gearOf(), bag: L.bag.length, pet: p ? `${p.kind}${p.sub ? ':' + p.sub : ''} ${p.lvl}` : '', cubes: L.enchant.cubes.join('/'), cards: Object.values(L.cards).reduce((a, b) => a + b, 0), main: sim.quests.i, lying: D.list.length };
    fs.writeSync(fd, JSON.stringify(row) + '\n');
    last = { kills, xp, ran: R.ran, drove: R.drove, m: { ...R.m } };
    if ((n / minute) % 60 === 0) console.error(`hour ${n / minute / 60} (${((performance.now() - t0) / 1000).toFixed(0)} s): lvl ${h.lvl}, kills ${kills}, deaths ${R.deaths}, land ${row.land}, gear ${row.gear}, pet ${row.pet}, bag ${row.bag}`);
  }
}
const R = bot.report();
const sum = { cls, hours, lvl0, lvl: sim.hero.lvl, secsOfMachine: Math.round((performance.now() - t0) / 1000), report: { ...R, stalls: { n: R.stalls.n, longest: R.stalls.longest, lost: R.stalls.lost } }, C, worn: L.worn, bag: L.bag.map(it => `${it.tier}/${it.lv}/s${it.slot}`), cards: L.cards, cubes: L.enchant.cubes, pet: sim.pet.it && { kind: sim.pet.it.kind, lvl: sim.pet.it.lvl }, stays: R.stays };
fs.writeSync(fd, JSON.stringify({ summary: sum }) + '\n');
fs.closeSync(fd);
console.log(JSON.stringify({ lvl: sum.lvl, kills: C.kills, drops: C.drops, got: C.got, ev: C.ev, deaths: C.deaths.length, t: R.t, m: R.m, levels: R.levels, ran: R.ran, drove: R.drove, main: R.main, side: R.side }, null, 1));
