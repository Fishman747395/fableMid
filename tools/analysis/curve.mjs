// ANALYSIS ONLY: the progression's numbers from the configs: experience a level, kills of her own level a level,
// her blow and health against a creature's of her land, a thing's worth by tier and level.
import { need, killXp, grow, monGrow } from '../../shared/progress.js';
import { LANDS } from '../../shared/config/worldgen.js';
import { SLASH } from '../../shared/config/core.js';
import { FIGHT, SLOTS, LOOT, TIER } from '../../shared/config/bestiary.js';
import { ARCHER } from '../../shared/config/classes.js';
import { beastOf } from '../../shared/subs.js';
import { levelShare } from '../../shared/loot.js';
const landAt = l => LANDS.filter(L => L.lv && l >= L.lv[0] && l <= L.lv[1]);
let cum = 0;
console.log('lvl need cum land tier xp/kill(same lv) kills/level  heroHP heroBlow archerDPS(shots only)  mob(kind hp dmg dps) TTK(s) mobHitsToKillHer');
for (let l = 1; l <= 100; l++) {
  const Ls = landAt(l), L = Ls[Ls.length - 1];
  const tier = L ? L.tier : 'D';
  const xp = killXp(l, { lv: l, tier });
  const hp = FIGHT.hp * grow(l, 'hp'), blow = SLASH.dmg * grow(l, 'dmg'), dps = blow * ARCHER.shot.dmg / ARCHER.shot.cd;
  const kind = L ? L.kinds[0] : ['wolf'];
  const S = beastOf(kind[0], kind[2]), mg = monGrow(S.tier, l);
  const mhp = S.hp * mg.hp, mdmg = S.dmg * mg.dmg;
  if ([1, 2, 3, 5, 8, 10, 12, 15, 18, 20, 22, 25, 30, 35, 40, 45, 50, 55, 60, 70, 80, 90, 99].includes(l))
    console.log(String(l).padStart(3), String(need(l)).padStart(7), String(cum).padStart(8), (L ? L.key : '-').padEnd(8), tier, String(xp).padStart(5), (need(l) / xp).toFixed(0).padStart(6), hp.toFixed(0).padStart(6), blow.toFixed(0).padStart(5), dps.toFixed(0).padStart(5), `${S.name} ${mhp.toFixed(0)} ${mdmg.toFixed(0)} ${(mdmg / S.bat).toFixed(0)}/s`.padEnd(30), (mhp / dps).toFixed(1).padStart(6), (hp / mdmg).toFixed(1).padStart(6));
  cum += need(l);
}
console.log('total xp to 100', cum);
console.log('\nA thing by tier and the level it falls at (always its creature TIER\'s: D 10, C 30, B 50, A 75, S 100):');
for (const t of ['D', 'C', 'B', 'A', 'S']) {
  const lv = TIER[t].lv;
  console.log(t, 'lv', lv, 'weapon dmg by colour white..gold:', [1, 2, 3, 4, 5].map(c => (SLOTS[0].v[c] * levelShare(c, lv)).toFixed(1)).join(' '), ' helm hp:', [1, 2, 3, 4, 5].map(c => (SLOTS[1].v[c] * levelShare(c, lv)).toFixed(0)).join(' '));
}
console.log('her bare blow at 10/20/30/40/60:', [10, 20, 30, 40, 60].map(l => (SLASH.dmg * grow(l, 'dmg')).toFixed(0)).join(' '), ' health:', [10, 20, 30, 40, 60].map(l => (FIGHT.hp * grow(l, 'hp')).toFixed(0)).join(' '));
// drops an hour by tier at k kills a minute
for (const [t, i] of [['D', 0], ['C', 1], ['B', 2], ['A', 3], ['S', 4]]) {
  const p = LOOT.item[i], blue = LOOT.blue[i], red = LOOT.red[i], gold = LOOT.gold[i], green = LOOT.green[i];
  console.log(`tier ${t}: a thing every ${(1 / p).toFixed(1)} kills; green 1/${(1 / (p * green)).toFixed(0)} kills, blue 1/${(1 / (p * blue)).toFixed(0)} (before pity), red ${red ? '1/' + (1 / (p * red)).toFixed(0) : 'never'}, gold ${gold ? '1/' + (1 / (p * gold)).toFixed(0) : 'never'}`);
}
