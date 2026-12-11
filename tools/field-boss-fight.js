// The measure of the field bosses' fights:  node tools/field-boss-fight.js
// Every boss of the island against a heroine of its level, archer and blade, dressed as a hunter of its land is (the
// colours tools/hunt-pace-test.js hunts in: blue in the first lands, red further): how long the duel takes, whether
// she stands, her least health. A boss is to be a real fight: not felled in a few blows, not felling her in a few.
import { buildIsland } from '../shared/island.js';
import { TIER, TIERS } from '../shared/config/bestiary.js';
import { plansOf } from '../shared/field-bosses.js';
import { duel } from './lib/boss-duel.js';

const W = buildIsland();
console.log('boss      kind              lv   health    blow   class    gear        outcome   secs   her least health   boss left');
for (const p of plansOf(W))
  for (const cls of ['archer', 'blade']) {
    const gear = { tier: TIERS.indexOf(p.tier) >= 2 ? 4 : 3, lv: TIER[p.tier].lv };
    const r = duel(W, p.key, { lvl: p.lv, cls, gear, most: 900 });
    console.log(`${p.key.padEnd(9)} ${(p.kind + (p.sub ? '/' + p.sub : '')).padEnd(17)} ${String(p.lv).padEnd(4)} ${String(r.hp).padEnd(9)} ${r.dmg.toFixed(0).padEnd(6)} ${cls.padEnd(8)} ${(['', 'white', 'green', 'blue', 'red', 'gold'][gear.tier] + ' ' + gear.lv).padEnd(11)} ${(r.won ? 'won' : r.fell ? 'FELL' : 'time out').padEnd(9)} ${r.secs.toFixed(0).padEnd(6)} ${(r.low * 100).toFixed(0).padStart(3)} % of ${Math.round(r.max).toString().padEnd(8)} ${(r.left * 100).toFixed(0)} %`);
  }
