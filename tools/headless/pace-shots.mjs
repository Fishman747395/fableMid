// Pictures of the first minutes (tools/worldgen/ZONE1-PACE.md; the pace: tools/pace-bot.js): the village of Hope alive
// (its would-be heroes about the square, its notice board, its signpost, its fire: shared/hope-village.js) and her
// first fights (the young wolves round the village: shared/island-packs.js zonePacks):  pace-<name>.jpg in the folder.
// For an agent with no browser of the owner's at hand: a headless Chrome draws the game by software (SwiftShader),
// a frame a second or so. What it COUNTS is true (errors of the page, shaders built), what it TIMES is not.
//   1. the game's server:   PORT=8213 node serve.js
//   2. this script:   URL='http://127.0.0.1:8213/?look=high&time=12' PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/pace-shots.mjs [folder] [low|mid|high|ultra] [a part of a shot's name]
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
    const { hopefulsOf, hopefulAt } = await import(document.querySelector('script[data-game]').src.replace('client/rec.js', 'shared/hope-hopefuls.js'));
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
  // the village's square from where she comes in from the road, its people about
  ['square', async () => { const s = window.__site('hope'), tick = await window.__busy(); window.__at(s.x - s.nx * 15 + s.tx * 3, s.z - s.nz * 15 + s.tz * 3, Math.atan2(s.nx, s.nz), 0.12, tick); }],
  ['square-high', async () => { const s = window.__site('hope'), tick = await window.__busy(); window.__at(s.x - s.nx * 24 - s.tx * 14, s.z - s.nz * 24 - s.tz * 14, Math.atan2(s.nx + s.tx * 0.55, s.nz + s.tz * 0.55), 0.38, tick); }],
  // the notice board, near
  ['board', async () => { const b = window.game.sim.world.hope.board, tick = await window.__busy(); window.__at(b.x + Math.sin(b.yaw) * 5.5 + Math.cos(b.yaw) * 1.2, b.z + Math.cos(b.yaw) * 5.5 - Math.sin(b.yaw) * 1.2, b.yaw + Math.PI - 0.2, 0.05, tick); }],
  // the signpost where the way meets the road
  ['post', () => { const p = window.game.sim.world.hope.post, s = window.__site('hope'); window.__at(p.x - s.tx * 4 + s.nx * 3.5, p.z - s.tz * 4 + s.nz * 3.5, window.__to(p.x - s.tx * 4 + s.nx * 3.5, p.z - s.tz * 4 + s.nz * 3.5, p.x, p.z), 0.08); }],
  // the fire on the square
  ['fire', async () => {
    const W = window.game.sim.world, s = window.__site('hope'), f = W.kits.list.find(p => p.kind === 'campfire' && Math.hypot(p.x - s.x, p.z - s.z) < s.r), tick = await window.__busy();
    window.__at(f.x + (s.x - f.x) * 0.6 + 2, f.z + (s.z - f.z) * 0.6, window.__to(f.x + (s.x - f.x) * 0.6 + 2, f.z + (s.z - f.z) * 0.6, f.x, f.z), 0.18, tick);
  }],
  // her first fight: the lone young wolf by her way to the village comes for her
  ['wolf', () => {
    const g = window.game, p = g.sim.monsters.packs.find(q => q.layer === 'first'), m = p.members[0];
    window.__at(m.x + 9, m.z + 3, window.__to(m.x + 9, m.z + 3, m.x, m.z), 0.1, 0);
    const N = { mx: 0, mz: 0, run: false, jump: false, attack: false, aim: 0, use: false, throttle: 0, steer: 0, handbrake: false, dash: false, roll: 0, spell: null, swap: false, tame: false, order: null };
    for (let i = 0; i < 70; i++) g.sim.step({ ...N, attack: i > 4, aim: Math.atan2(m.x - g.sim.hero.x, m.z - g.sim.hero.z) });
    g.cam.yaw = Math.atan2(m.x - g.sim.hero.x, m.z - g.sim.hero.z);
  }],
  // the first pack of two of the young ones, from 25 m: what she sees before she draws her bow
  ['young', () => {
    const g = window.game, p = g.sim.monsters.packs.filter(q => q.layer === 'first' && q.members.length === 2 && q.kind === 'wolf')[0];
    window.__at(p.x + 20, p.z + 12, window.__to(p.x + 20, p.z + 12, p.x, p.z), 0.08, 0);
  }],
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
  await page.screenshot({ path: `${OUT}/pace-${name}.jpg`, type: 'jpeg', quality: 86, timeout: 300000 });
  const st = await page.evaluate(() => { const g = window.game, h = g.sim.hero; return { hero: [h.x, h.z].map(v => +v.toFixed(0)), tick: g.sim.tick, programs: g.renderer.info.programs.length, calls: g.renderer.info.render.calls, tris: g.renderer.info.render.triangles }; });
  console.log(name, Math.round((Date.now() - t) / 1000) + ' s', JSON.stringify(st));
}
console.log('errors:', errs.length, errs.slice(0, 8));
await browser.close();
