// Pictures of Город Надежды as the concept 2-village-hope shows it (its dress: shared/island-kit-places.js, its
// people and things: shared/hope-village.js): the square, the way in from the road, the market, from above, and the
// village's own side tasks' people:  hope-<name>.jpg in the folder, each with the draw calls and triangles of its frame.
// For an agent with no browser of the owner's at hand: a headless Chrome draws the game by software (SwiftShader),
// a frame a second or so. What it COUNTS is true (errors of the page, shaders built), what it TIMES is not.
//   1. the game's server:   PORT=8213 node serve.js
//   2. this script:   URL='http://127.0.0.1:8213/?look=high&time=12' PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/hope-shots.mjs [folder] [low|mid|high|ultra] [a part of a shot's name]
// The people are where they are at the step the shot sets (the game stands: the Sim's step is set, not played).
import fs from 'node:fs';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = process.env.URL || 'http://127.0.0.1:8092/';
const OUT = process.argv[2] || '.', GFX = process.argv[3] || 'high', ONLY = process.argv[4] || '', WAIT = Number(process.env.WAIT || 5);
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: Number(process.env.W || 960), height: Number(process.env.H || 540) } });
const errs = [];
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('ReadPixels')) errs.push(m.text().slice(0, 300)); });
page.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 400)));
await page.addInitScript(gfx => {
  try { localStorage.setItem('gtamid.gfx', gfx); localStorage.setItem('gtamid.lang', 'ru'); } catch {}
}, GFX);
const t0 = Date.now();
await page.goto(URL, { waitUntil: 'load' });
await page.waitForFunction(() => window.game, null, { timeout: 300000 });
console.log('the game is built in', Date.now() - t0, 'ms');
await page.evaluate(() => {
  const g = window.game, W = g.sim.world;
  g.input.locked = true; // (the game's own camera, not the start screen's: as if the mouse were the game's)
  g.sim.quests.given = false; // (no tasks in these pictures: walking by the elder would begin the talk, and its camera would take them)
  for (const id of ['start', 'keys', 'talk', 'quest']) { const el = document.getElementById(id); if (el) el.style.display = 'none'; }
  // she stands at a place looking a way (the camera behind her the same), the game at the step `tick` (the people's time)
  window.__at = (x, z, look, pitch = 0.12, tick = 0) => {
    const h = g.sim.hero;
    Object.assign(h, { x, z, y: W.floorAt(x, z, 1e9), vx: 0, vz: 0, vy: 0, air: false, inCar: false, yaw: look });
    g.cam.yaw = look;
    g.cam.pitch = pitch;
    g.sim.tick = tick;
  };
  window.__to = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);
  window.__site = key => W.sites.find(s => s.key === key);
  // a step at which most of the village's people are out and about (not in a house), near the square's middle
  window.__busy = async () => {
    // (the page's own module: its address carries the page's version, and another address would be another module)
    const { hopefulsOf, hopefulAt } = await import(document.querySelector('script[data-game]').src.replace('client/rec.js', 'shared/hope-village.js'));
    const H = hopefulsOf(W), s = window.__site('hope');
    let best = 0, bt = 0;
    for (let t = 0; t < 600; t += 1) {
      let n = 0;
      for (let i = 0; i < H.people.length; i++) { const a = hopefulAt(H, i, t, W); if (a.act !== 'in' && Math.hypot(a.x - s.x, a.z - s.z) < 16) n++; }
      if (n > best) (best = n), (bt = t);
    }
    return Math.round(bt / 0.016666666666666666);
  };
  window.__pump = n => {
    const eye = g.camera.position, feet = g.sim.hero;
    for (let i = 0; i < n; i++) {
      g.land.update(eye.x, eye.z, 50);
      g.trees.update(eye, 0.016);
      if (g.isle) g.isle.update(eye, g.land.loadR, performance.now() / 1000 + i, 0);
      if (g.forest && g.forest.update) g.forest.update(eye, feet, 0.016, 0.016, performance.now() / 1000, 0);
    }
  };
});
const shots = [
  // the square from where she comes in from the road, its people about
  ['square', async () => { const s = window.__site('hope'), tick = await window.__busy(); window.__at(s.x - s.nx * 15 + s.tx * 3, s.z - s.nz * 15 + s.tz * 3, Math.atan2(s.nx, s.nz), 0.12, tick); }],
  // the way in: from the road, looking up the way to the square (as the concept: the board, the well, the houses beyond)
  ['road-in', async () => { const s = window.__site('hope'), tick = await window.__busy(); window.__at(s.qx + s.nx * 2 + s.tx * 3, s.qz + s.nz * 2 + s.tz * 3, Math.atan2(s.x - s.qx - s.tx * 3, s.z - s.qz - s.tz * 3), 0.16, tick); }],
  // the market street along the way in, from its road end: the stalls of its far row, the smithy across
  ['market', async () => { const s = window.__site('hope'), tick = await window.__busy(); window.__at(s.x - s.nx * 22 + s.tx * 1, s.z - s.nz * 22 + s.tz * 1, Math.atan2(s.nx - s.tx * 0.7, s.nz - s.tz * 0.7), 0.1, tick); }],
  // from the other side, looking back at the road
  ['back', async () => { const s = window.__site('hope'), tick = await window.__busy(); window.__at(s.x + s.nx * 14 - s.tx * 4, s.z + s.nz * 14 - s.tz * 4, Math.atan2(-s.nx, -s.nz), 0.14, tick); }],
  // from above: the whole village, its gardens and fields round it
  ['above', async () => { const s = window.__site('hope'), tick = await window.__busy(); window.__at(s.x - s.nx * 34 - s.tx * 22, s.z - s.nz * 34 - s.tz * 22, Math.atan2(s.nx + s.tx * 0.6, s.nz + s.tz * 0.6), 0.6, tick); }],
].filter(s => !ONLY || ONLY.split(',').some(o => s[0].includes(o)));
fs.mkdirSync(OUT, { recursive: true });
for (const [name, put] of shots) {
  const t = Date.now();
  await page.evaluate(put);
  await page.waitForTimeout(2000);
  await page.evaluate(() => window.__pump(50));
  await page.waitForTimeout(1200);
  await page.evaluate(() => window.__pump(25));
  await page.waitForFunction(() => window.game.firstSight.waiting === 0, null, { timeout: 120000 }).catch(() => {});
  await page.waitForTimeout(WAIT * 1000);
  await page.screenshot({ path: `${OUT}/hope-${name}.jpg`, type: 'jpeg', quality: 86, timeout: 300000 });
  const st = await page.evaluate(() => { const g = window.game, h = g.sim.hero; return { hero: [h.x, h.z].map(v => +v.toFixed(0)), tick: g.sim.tick, programs: g.renderer.info.programs.length, calls: g.renderer.info.render.calls, tris: g.renderer.info.render.triangles }; });
  console.log(name, Math.round((Date.now() - t) / 1000) + ' s', JSON.stringify(st));
}
console.log('errors:', errs.length, errs.slice(0, 8));
await browser.close();
