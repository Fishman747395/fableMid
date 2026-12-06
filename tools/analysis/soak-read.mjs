// ANALYSIS ONLY: reads a soak's lines (tools/analysis/soak.mjs) and prints it hour by hour.
import fs from 'node:fs';
const rows = fs.readFileSync(process.argv[2], 'utf8').trim().split('\n').map(l => JSON.parse(l));
const R = rows.filter(r => r.min);
const per = +(process.argv[3] || 60);
console.log('hours  lvl  kills/min  xp/min  fight% go% drive% rest% talk% dead%  ran km  drove km  deaths  lands');
for (let i = 0; i < R.length; i += per) {
  const s = R.slice(i, i + per);
  if (s.length < per) break;
  const m = {}; let tot = 0;
  for (const r of s) for (const [k, v] of Object.entries(r.m)) (m[k] = (m[k] || 0) + v), (tot += v);
  const pc = k => ((100 * (m[k] || 0)) / tot).toFixed(0).padStart(4);
  const lands = {};
  for (const r of s) lands[r.land] = (lands[r.land] || 0) + 1;
  const dk = s.reduce((a, r) => a + r.dk, 0), dxp = s.reduce((a, r) => a + r.dxp, 0);
  console.log(`${((i + per) / 60).toFixed(1).padStart(5)} ${String(s.at(-1).lvl).padStart(4)} ${(dk / per).toFixed(2).padStart(9)} ${(dxp / per).toFixed(0).padStart(7)}  ${pc('fight')} ${pc('go')} ${pc('drive')} ${pc('rest')} ${pc('talk')} ${pc('dead')} ${(s.reduce((a, r) => a + r.ran, 0) / 1000).toFixed(1).padStart(7)} ${(s.reduce((a, r) => a + r.drove, 0) / 1000).toFixed(1).padStart(8)} ${String(s.at(-1).deaths).padStart(6)}   ${Object.entries(lands).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ')}  other:${Object.keys(m).filter(k => !['fight', 'go', 'drive', 'rest', 'talk', 'dead'].includes(k)).map(k => `${k} ${pc(k)}`).join(',')}`);
}
// longest stretch with no kill
let dry = 0, worst = 0, at = 0;
for (const r of R) { if (r.dk === 0) { dry++; if (dry > worst) (worst = dry), (at = r.min); } else dry = 0; }
console.log('longest stretch of minutes with no kill:', worst, 'ending at minute', at, '; minutes with no kill:', R.filter(r => r.dk === 0).length, 'of', R.length);
const lv = {};
for (const r of R) if (lv[r.lvl] === undefined) lv[r.lvl] = r.min;
console.log('minute each level was reached:', Object.entries(lv).map(([l, m]) => `${l}:${m}`).join(' '));
