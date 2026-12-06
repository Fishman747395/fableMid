// A field from her eyes at one place, for a before/after pair of the packs' density (tools/headless/ba-sheet.py):
//   1. the game's server:  PORT=8151 node serve.js   (the same place on the copy before the change: another port)
//   2. URL='http://127.0.0.1:8151/?look=high&time=12' AT='x,z,look,level' PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/w1tune-shots.mjs <out.jpg>
// She stands at x, z (a heroine of the level given: its tiers' creatures are there for her), the camera lifted `UP`
// rad to look over the field. A headless Chrome draws by software: what it shows is true, its timing is not.
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = process.env.URL || 'http://127.0.0.1:8151/?look=high&time=12';
const [x, z, look, lvl] = (process.env.AT || '0,0,0,30').split(',').map(Number), UP = Number(process.env.UP || 0.42), OUT = process.argv[2] || 'field.jpg';
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
page.on('pageerror', e => console.log('PAGEERROR', String(e).slice(0, 300)));
await page.addInitScript(gfx => { try { localStorage.setItem('gtamid.gfx', gfx); localStorage.setItem('gtamid.lang', 'ru'); localStorage.setItem('gtamidfable.chosen', '1'); } catch {} }, process.env.GFX || 'mid');
await page.goto(URL, { waitUntil: 'load' });
await page.waitForFunction(() => window.game, null, { timeout: 600000 });
await page.evaluate(async q => {
  const g = window.game, W = g.sim.world;
  const url = performance.getEntriesByType('resource').map(e => e.name).find(u => u.endsWith('/shared/progress.js'));
  const { setLevel } = await import(url);
  g.input.locked = true;
  for (const id of ['start', 'keys']) { const e = document.getElementById(id); if (e) e.style.display = 'none'; }
  window.__at = () => {
    const h = g.sim.hero;
    if (h.lvl !== q.lvl) setLevel(g.sim, q.lvl);
    Object.assign(h, { x: q.x, z: q.z, y: W.surfaceAt(q.x, q.z) + 0.05, vx: 0, vz: 0, vy: 0, air: false, inCar: false, yaw: q.look, safe: 600, hp: g.sim.loot.hpMax });
    g.cam.yaw = q.look;
    g.cam.pitch = q.up;
  };
  window.__at();
}, { x, z, look, lvl, up: UP });
await page.waitForTimeout(4000);
await page.waitForFunction(() => window.game.firstSight.waiting === 0, null, { timeout: 180000 }).catch(() => {});
const left = await page.waitForFunction(() => !(document.getElementById('details') || {}).textContent, null, { timeout: Number(process.env.DETAILS || 600) * 1000 }).then(() => '', () => page.evaluate(() => document.getElementById('details').textContent));
if (left) console.log('(the details had not all come:', left, ')');
await page.evaluate(() => window.__at()); // (she was struck or walked meanwhile: back, whole, for the picture)
await page.waitForTimeout(Number(process.env.WAIT || 3) * 1000);
await page.screenshot({ path: OUT, type: 'jpeg', quality: 84, timeout: 240000 });
console.log(OUT, await page.evaluate(() => { const g = window.game, h = g.sim.hero; return JSON.stringify({ at: [Math.round(h.x), Math.round(h.z)], lvl: h.lvl, near: g.sim.monsters.near.filter(m => !m.dead && Math.hypot(m.x - h.x, m.z - h.z) < 110).length, calls: g.renderer.info.render.calls }); }));
await browser.close();
