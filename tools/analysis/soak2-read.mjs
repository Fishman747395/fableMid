// ANALYSIS ONLY: reads a run of tools/analysis/soak2.mjs and prints it: hour by hour, land by land, the levels' minutes,
// the gear's ladder, the gaps between kills, what fell and what was left.
//   node tools/analysis/soak2-read.mjs <file.jsonl> [minutes a row = 60]
import fs from 'node:fs';
const lines = fs.readFileSync(process.argv[2], 'utf8').trim().split('\n').map(l => JSON.parse(l));
const R = lines.filter(r => r.min), S = (lines.find(r => r.summary) || {}).summary;
const per = +(process.argv[3] || 60);
const pad = (v, n) => String(v).padStart(n);
console.log('hour  lvl kills/min xp/min fight% go% drive% rest% flee% dead% ran-km drove-km deaths lowHP<50%(min) kinds/h gear(tier/lv x6)                 pet        lands');
for (let i = 0; i + per <= R.length; i += per) {
  const s = R.slice(i, i + per), m = {};
  let tot = 0;
  for (const r of s) for (const [k, v] of Object.entries(r.m)) (m[k] = (m[k] || 0) + v), (tot += v);
  const pc = k => pad(((100 * (m[k] || 0)) / tot).toFixed(0), 4);
  const lands = {};
  for (const r of s) lands[r.land] = (lands[r.land] || 0) + 1;
  const dk = s.reduce((a, r) => a + r.dk, 0), dxp = s.reduce((a, r) => a + r.dxp, 0), e = s.at(-1);
  console.log(`${pad(((i + per) / 60).toFixed(1), 4)} ${pad(e.lvl, 4)} ${pad((dk / per).toFixed(2), 8)} ${pad((dxp / per).toFixed(0), 6)}  ${pc('fight')} ${pc('go')} ${pc('drive')}  ${pc('rest')} ${pc('flee')} ${pc('dead')} ${pad((s.reduce((a, r) => a + r.ran, 0) / 1000).toFixed(1), 6)} ${pad((s.reduce((a, r) => a + r.drove, 0) / 1000).toFixed(1), 7)} ${pad(e.deaths, 6)} ${pad(s.filter(r => r.minHp < 0.5).length, 8)} ${pad(new Set(s.flatMap(r => r.kindsList || [])).size || Math.max(...s.map(r => r.kinds)), 9)}   ${e.gear.padEnd(34)} ${(e.pet || '-').padEnd(10)} ${Object.entries(lands).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ')}`);
}
const lv = {};
for (const r of R) if (lv[r.lvl] === undefined) lv[r.lvl] = r.min;
console.log('\nminute each level was reached:', Object.entries(lv).map(([l, m]) => `${l}:${m}`).join(' '));
let dry = 0, worst = 0, at = 0;
for (const r of R) { if (r.dk === 0) { dry++; if (dry > worst) (worst = dry), (at = r.min); } else dry = 0; }
console.log(`minutes with no kill: ${R.filter(r => r.dk === 0).length} of ${R.length}; the longest stretch ${worst} min, ending at minute ${at}`);
// by land: minutes, kills, kills a minute, the share of fighting
const L = {};
for (const r of R) { const b = (L[r.land] ||= { min: 0, k: 0, fight: 0, go: 0, tot: 0 }); b.min++; b.k += r.dk; b.fight += r.m.fight || 0; b.go += r.m.go || 0; for (const v of Object.values(r.m)) b.tot += v; }
console.log('\nland      minutes  kills  kills/min  fight%  walk%');
for (const [k, b] of Object.entries(L).sort((a, c) => c[1].min - a[1].min)) console.log(k.padEnd(9), pad(b.min, 7), pad(b.k, 6), pad((b.k / b.min).toFixed(2), 10), pad((100 * b.fight / b.tot).toFixed(0), 7), pad((100 * b.go / b.tot).toFixed(0), 6));
if (S) {
  const C = S.C;
  console.log('\ns between two kills:', JSON.stringify(S.gapS));
  console.log('what kills (and chests) left, by colour white..gold: things', C.fell.item.slice(1).join('/'), ' cards (by kind\'s tier D..S)', C.fell.card.slice(1).join('/'), ' cubes', C.fell.cube.slice(1).join('/'));
  console.log('things picked up by colour:', C.picked.slice(1).join('/'), '; thrown away by the hand:', C.thrown, '; «bag full»:', C.bagFull, 'times, the first at minute', C.firstBagFull);
  console.log('cubes held at the end (white..gold):', S.cubes.join('/'), '; cards held:', Object.values(S.cards).reduce((a, b) => a + b, 0), 'of', Object.keys(S.cards).length, 'kinds');
  console.log('elites felled', C.elite, 'bosses', C.boss, '; deaths', JSON.stringify(C.deaths));
  console.log('a kill\'s level less hers:', JSON.stringify(C.lvlDiff));
  console.log('\nby land, the kinds felled (share of the land\'s kills):');
  for (const [k, b] of Object.entries(C.byLand)) console.log(' ', k.padEnd(8), pad(b.kills, 5), Object.entries(b.kinds).sort((a, c) => c[1] - a[1]).map(([kk, n]) => `${kk} ${(100 * n / b.kills).toFixed(0)}%`).join(', '));
  // an ideal hand's upgrades: how often a drop was better than the best of its slot so far
  const ups = C.ups, byHour = {};
  for (const u of ups) byHour[Math.floor(u.min / 60)] = (byHour[Math.floor(u.min / 60)] || 0) + 1;
  console.log('\nupgrades (a drop better than the best of its slot so far):', ups.length, 'in all; by hour:', Object.entries(byHour).map(([h, n]) => `h${+h + 1}:${n}`).join(' '));
  const firstOf = t => ups.find(u => u.tier === t);
  console.log('the first drop of each colour that was an upgrade: ', [2, 3, 4, 5].map(t => { const u = firstOf(t); return u ? `${['', 'white', 'green', 'blue', 'red', 'gold'][t]} at min ${u.min} (lvl ${u.lvl})` : `${['', 'white', 'green', 'blue', 'red', 'gold'][t]} never`; }).join('; '));
  console.log('the last upgrades:', ups.slice(-6).map(u => `min ${u.min} lvl ${u.lvl} slot ${u.slot} ${u.tier}/${u.lv}`).join(' | '));
  const q = {};
  for (const e of C.quests) q[Math.floor(e.min / 60)] = (q[Math.floor(e.min / 60)] || 0) + 1;
  console.log('tasks handed in by hour:', Object.entries(q).map(([h, n]) => `h${+h + 1}:${n}`).join(' '), '; the last at minute', C.quests.length ? C.quests.at(-1).min : '-', 'of', C.quests.length);
  console.log('events told:', Object.entries(C.ev).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(', '));
}
