// The hunt's pay by level band, measured by a bot that plays it (shared/autobattle.js: every player's auto-battle):
// for each level of LEVELS a heroine of that level, dressed as her level would be, is put where the island has the
// most packs of her level and hunts for `--mins` minutes of the game; the report is her experience a minute (and the
// share of her level it is), her kills by kind and form, her falls. Deterministic: the same island gives the same play.
//   node tools/forms-bot.js [--class archer] [--mins 12] [--levels 7,14,...] [--json <file>] [--duel]
// --duel: the fight alone, with no way to find and no land to cross: on the island's level field the creatures of
// the packs of her level (levels −1..+2, in the island's order, one pack's worth at a time) come at her one after
// another as she fells them: the experience of a minute of fighting, and whether she stands it. It tells what the
// creatures of a band are worth and how hard they are, apart from how thick the band's land is and how well the bot
// finds its way there (in the crater it stalls on the rift's cliffs).
// What it is for: a change of what stands where (config/forms.js: the creatures' forms across the level bands) must
// leave no cliff and no dead band: run it before and after, and say the numbers. (~20 s of the machine a level.)
import fs from 'node:fs';
import { W, X0, Z0 } from './lib/isle.js';
import { TICK } from '../shared/config/core.js';
import { AUTOBATTLE as B } from '../shared/config/autobattle.js';
import { RANKS } from '../shared/config/progress.js';
import { Sim } from '../shared/sim.js';
import { setClass } from '../shared/classes.js';
import { need, setLevel, rankOf } from '../shared/progress.js';
import { AutoBattle } from '../shared/autobattle.js';
import { bossPack } from '../shared/autobattle-safe.js';
import { beastOf } from '../shared/subs.js';
import { rng } from '../shared/noise.js';

const arg = (name, dflt) => {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? dflt : process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true;
};
const cls = arg('class', 'archer'), mins = +arg('mins', 12), json = arg('json', null), duel = arg('duel', false);
const LEVELS = String(arg('levels', '7,14,20,27,35,42,50,57,65,75,85,95')).split(',').map(Number);
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);


// the colour of the things a heroine of a rank wears (loot.js: 1 white .. 5 gold): what a player has about then
const WEARS = { D: 2, C: 3, B: 3, A: 4, S: 4 };

/** A heroine of a level, as the page plays her alone, wearing a thing of her level in every slot. */
function heroine(lvl) {
  const sim = new Sim(W);
  sim.levels = true;
  sim.drops.on = true;
  setClass(sim, cls);
  const R = rng(0xf0235 ^ lvl), tier = WEARS[rankOf(lvl)];
  for (let i = 0; i < 400 && sim.loot.worn.some(it => !it); i++) {
    const it = sim.loot.roll(tier, lvl, R);
    if (!sim.loot.worn[it.slot]) sim.loot.worn[it.slot] = it;
  }
  sim.loot.sum();
  setLevel(sim, lvl);
  return sim;
}

// the pack with the most packs of her level round it (the open land's: no boss's, no house's, no dummy)
const fair = (p, lvl) => p.lv >= lvl - 1 && p.lv <= lvl + 2 && p.y === undefined && !bossPack(p) && !p.dummy && !p.test;
function placeOf(lvl) {
  const mine = W.packs.filter(p => fair(p, lvl));
  let best = null, n = -1;
  for (const p of mine) {
    const k = mine.filter(q => flat(p, q) < B.stay.near).length;
    if (k > n) (n = k), (best = p);
  }
  return best && { at: best, n };
}

// what she earned and whom she felled, counted as the game goes
function counted(sim) {
  const kinds = {}, felled = sim.quests.felled.bind(sim.quests), C = { kinds, xp: 0, falls: 0, seen: sim.told };
  sim.quests.felled = m => {
    const name = beastOf(m.kind, m.sub).name;
    kinds[name] = (kinds[name] || 0) + 1;
    felled(m);
  };
  C.step = () => {
    for (const e of sim.events) {
      if (e.n <= C.seen) continue;
      if (e.kind === 'xp') C.xp += e.xp;
      if (e.kind === 'died') C.falls++;
    }
    C.seen = sim.told;
  };
  return C;
}
const said = (kinds) => Object.entries(kinds).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(', ') || 'nothing felled';

const out = [];
if (duel) {
  console.log(`The fight's pay by level: the auto-battle as the ${cls} on the island's level field, the creatures of the packs of her level coming at her, ${mins} min of the game a level`);
  for (const lvl of LEVELS) {
    const mine = W.packs.filter(p => fair(p, lvl));
    if (!mine.length) {
      console.log(`  level ${String(lvl).padStart(3)}: NO pack of levels ${lvl - 1}..${lvl + 2} on the island`);
      out.push({ lvl, none: true });
      continue;
    }
    const sim = heroine(lvl), h = sim.hero, C = counted(sim), bot = new AutoBattle(sim, { talks: true });
    sim.monsters.packs = [];
    sim.raid.next = Infinity;
    Object.assign(h, { x: X0, z: Z0, y: W.surfaceAt(X0, Z0) + 0.05 });
    let next = 0, lowest = 1;
    for (let i = 0, n = Math.round((mins * 60) / TICK); i < n; i++) {
      if (!sim.monsters.loose.some(m => !m.dead && !m.gone) && !h.dead) {
        const p = mine[next++ % mine.length], a = (next * 2.4) % (2 * Math.PI);
        const m = sim.monsters.add(p.kind, h.x + Math.cos(a) * 11, h.z + Math.sin(a) * 11, { sub: p.sub, lv: p.lv, home: { x: h.x, z: h.z } });
        m.foe = 'hero';
      }
      sim.step(bot.take());
      C.step();
      lowest = Math.min(lowest, h.hp / sim.loot.hpMax);
    }
    const kills = Object.values(C.kinds).reduce((a, b) => a + b, 0), row = { lvl, kinds: new Set(mine.map(p => p.kind)).size, xpMin: Math.round(C.xp / mins), kills, secsAKill: +((mins * 60) / Math.max(1, kills)).toFixed(1), falls: C.falls, lowest: +lowest.toFixed(2), felled: C.kinds };
    out.push(row);
    console.log(`  level ${String(lvl).padStart(3)} (${mine.length} packs of ${row.kinds} kinds): ${String(row.xpMin).padStart(6)} xp a min of fighting, a kill in ${row.secsAKill} s, ${C.falls} falls, her health never under ${Math.round(lowest * 100)} %; ${said(C.kinds)}`);
  }
  if (json) fs.writeFileSync(String(json), JSON.stringify(out, null, 1));
  process.exit(0);
}
console.log(`The hunt's pay by level on island ${W.seed}: the auto-battle as the ${cls}, ${mins} min of the game a level (ranks from ${JSON.stringify(RANKS)})`);
for (const lvl of LEVELS) {
  const t0 = performance.now(), place = placeOf(lvl);
  if (!place) {
    console.log(`  level ${String(lvl).padStart(3)}: NO pack of levels ${lvl - 1}..${lvl + 2} on the island`);
    out.push({ lvl, none: true });
    continue;
  }
  const sim = heroine(lvl), h = sim.hero, C = counted(sim), kinds = C.kinds;
  Object.assign(h, { x: place.at.x + 30, z: place.at.z, y: W.surfaceAt(place.at.x + 30, place.at.z) + 0.05 });
  const bot = new AutoBattle(sim, { talks: true });
  for (let i = 0, n = Math.round((mins * 60) / TICK); i < n; i++) {
    sim.step(bot.take());
    C.step();
  }
  const xp = C.xp, falls = C.falls, kills = Object.values(kinds).reduce((a, b) => a + b, 0), perMin = xp / mins, lvlNeed = need(lvl) || need(lvl - 1);
  const row = { lvl, land: place.at.city, packs: place.n, xpMin: Math.round(perMin), toLevel: +(lvlNeed / Math.max(1, perMin)).toFixed(1), kills, falls, kinds, endLvl: h.lvl };
  out.push(row);
  console.log(`  level ${String(lvl).padStart(3)} (${row.land}, ${place.n} packs of her level near): ${String(row.xpMin).padStart(6)} xp a min (a level in ${row.toLevel} min), ${kills} kills, ${falls} falls; ${said(kinds)}  [${((performance.now() - t0) / 1000).toFixed(0)} s]`);
}
if (json) fs.writeFileSync(String(json), JSON.stringify(out, null, 1));
