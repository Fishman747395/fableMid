// ANALYSIS ONLY: pictures of the lands past the start as a heroine of each land's level meets them, and what the page
// sends to the video card there:  far-<nn>-<name>.jpg in the folder given, a line of counts each.
//   1. the game's server:  PORT=8141 node serve.js
//   2. URL='http://127.0.0.1:8141/?look=high&time=12' PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/analysis/far-shots.mjs <folder> [a part of a name]
// A land's spot: one of its own packs (the generator's or the zone's, not a villa's) nearest the middle of all of them;
// she stands 16 m before it, of the land's middle level, looking over it towards МИД. A settlement: its sign's side.
// A headless Chrome draws by software: what it counts (draw calls, triangles) is true, what it times is not.
import fs from 'node:fs';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = process.env.URL || 'http://127.0.0.1:8141/?look=high&time=12';
const OUT = process.argv[2] || '.', ONLY = process.argv[3] || '', GFX = process.env.GFX || 'mid';
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errs = [];
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('ReadPixels')) errs.push(m.text().slice(0, 200)); });
page.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 300)));
await page.addInitScript(gfx => { try { localStorage.setItem('gtamid.gfx', gfx); localStorage.setItem('gtamid.lang', 'ru'); localStorage.setItem('gtamidfable.chosen', '1'); } catch {} }, GFX);
const t0 = Date.now();
await page.goto(URL, { waitUntil: 'load', timeout: 240000 }); // (a shared machine: the page's code alone can take a minute)
await page.waitForFunction(() => window.game, null, { timeout: 400000 });
console.log('the page has its game after', ((Date.now() - t0) / 1000).toFixed(0), 's (software)');
const spots = await page.evaluate(async () => {
  const g = window.game, W = g.sim.world, G = W.island, { n, cell, half } = G.g;
  const url = performance.getEntriesByType('resource').map(e => e.name).find(u => u.endsWith('/shared/progress.js'));
  const { setLevel } = await import(url);
  g.input.locked = true;
  for (const id of ['start', 'keys']) { const e = document.getElementById(id); if (e) e.style.display = 'none'; }
  window.__at = (x, z, look, pitch, lvl) => {
    const h = g.sim.hero;
    if (lvl && h.lvl !== lvl) setLevel(g.sim, lvl);
    Object.assign(h, { x, z, y: W.surfaceAt(x, z) + 0.05, vx: 0, vz: 0, vy: 0, air: false, inCar: false, yaw: look, safe: 600 });
    g.cam.yaw = look;
    g.cam.pitch = pitch;
  };
  const landAt = (x, z) => G.land[Math.round((x + half) / cell) + Math.round((z + half) / cell) * n];
  const LV = { 1: 7, 2: 14, 3: 22, 4: 22, 5: 35, 6: 48, 7: 38, 9: 53, 11: 80 }, NAME = { 1: 'hope', 2: 'meadows', 3: 'desert', 4: 'woods', 5: 'tundra', 6: 'ice', 7: 'swamps', 9: 'crags', 11: 'heart' };
  const out = [];
  for (const l of Object.keys(LV).map(Number)) {
    const ps = W.packs.filter(p => landAt(p.x, p.z) === l && p.y === undefined && !p.test && !p.dummy && (!p.layer || p.layer === 'zone' || p.layer === 'field') && !W.roadNear(p.x, p.z, 40));
    if (!ps.length) continue;
    const mx = ps.reduce((a, p) => a + p.x, 0) / ps.length, mz = ps.reduce((a, p) => a + p.z, 0) / ps.length;
    ps.sort((a, b) => Math.hypot(a.x - mx, a.z - mz) - Math.hypot(b.x - mx, b.z - mz));
    const p = ps[0], d = Math.hypot(p.x, p.z) || 1, ux = -p.x / d, uz = -p.z / d; // (МИД is not at 0, 0, but near enough for a look)
    out.push({ name: `land-${NAME[l]}`, x: p.x - ux * 16, z: p.z - uz * 16, look: Math.atan2(ux, uz), lvl: LV[l], pitch: 0.22, pack: `${p.kind}${p.sub ? ':' + p.sub : ''} lv ${p.lv}` });
  }
  for (const [key, lvl] of [['sands', 22], ['winter', 48], ['refuge', 38], ['bastion', 55], ['west', 80]]) {
    const s = W.sites.find(q => q.key === key);
    if (s) out.push({ name: `site-${key}`, x: s.sign.x + s.sign.nx * 14, z: s.sign.z + s.sign.nz * 14, look: Math.atan2(s.x - (s.sign.x + s.sign.nx * 14), s.z - (s.sign.z + s.sign.nz * 14)), lvl, pitch: 0.25, pack: s.name });
  }
  return out;
});
let i = 0;
for (const s of spots) {
  i++;
  if (ONLY && !s.name.includes(ONLY)) continue;
  const file = `${OUT}/far-${String(i).padStart(2, '0')}-${s.name}.jpg`;
  await page.evaluate(q => window.__at(q.x, q.z, q.look, q.pitch, q.lvl), s);
  await page.waitForTimeout(4000);
  await page.waitForFunction(() => window.game.firstSight.waiting === 0, null, { timeout: 120000 }).catch(() => {});
  await page.waitForTimeout(Number(process.env.WAIT || 9) * 1000);
  // (the details come in the frames' own time, and a software Chrome draws a frame a second: wait until the line
  // «Догружаю детали…» is gone, or say how far it got)
  const left = await page.waitForFunction(() => !(document.getElementById('details') || {}).textContent, null, { timeout: Number(process.env.DETAILS || 420) * 1000 }).then(() => '', () => page.evaluate(() => document.getElementById('details').textContent));
  if (left) console.log('  (the details had not all come:', left, ')');
  await page.evaluate(q => window.__at(q.x, q.z, q.look, q.pitch, q.lvl), s); // (she was pushed or walked meanwhile: back for the picture)
  await page.waitForTimeout(2500);
  await page.screenshot({ path: file, type: 'jpeg', quality: 82, timeout: 240000 });
  const st = await page.evaluate(() => {
    const g = window.game, h = g.sim.hero, I = g.renderer.info, near = (g.sim.monsters.near || []).length;
    return { at: [h.x, h.z].map(v => Math.round(v)), lvl: h.lvl, calls: I.render.calls, tris: I.render.triangles, programs: I.programs.length, geometries: I.memory.geometries, textures: I.memory.textures, creaturesNear: near, heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : null };
  });
  console.log(s.name, s.pack, JSON.stringify(st));
}
console.log('errors:', errs.length, errs.slice(0, 6));
await browser.close();
