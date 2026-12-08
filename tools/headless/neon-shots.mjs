// Pictures of Neon City (shared/neon-map.js lays it, client/neon-view.js draws it): from the plaza one comes in at, down
// the canyon of the north-south avenue, from a side street, on the walkway, under it, from her car, the landmark, and
// from above: neon-<name>.jpg in the folder, each with the draw calls and triangles of its frame.
// For an agent with no browser of the owner's at hand: a headless Chrome draws the game by software (SwiftShader), a
// frame a second or so. What it COUNTS is true (errors of the page, shaders built), what it TIMES is not.
//   1. the game's server:   PORT=8213 node serve.js
//   2. this script:   URL='http://127.0.0.1:8213/?look=high' PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/neon-shots.mjs [folder] [low|mid|high|ultra] [a part of a shot's name]
import fs from 'node:fs';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome';
const BASE = process.env.URL || 'http://127.0.0.1:8092/?look=high', URL = BASE + (BASE.includes('?') ? '&' : '?') + 'map=neon';
const OUT = process.argv[2] || '.', GFX = process.argv[3] || 'high', ONLY = process.argv[4] || '', WAIT = Number(process.env.WAIT || 4);
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: Number(process.env.W || 960), height: Number(process.env.H || 540) } });
const errs = [];
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('ReadPixels') && !m.text().includes('CONNECTION_REFUSED')) errs.push(m.text().slice(0, 300)); });
page.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 400)));
await page.addInitScript(gfx => {
  try { localStorage.setItem('gtamid.gfx', gfx); localStorage.setItem('gtamid.lang', 'ru'); } catch {}
}, GFX);
const t0 = Date.now();
await page.goto(URL, { waitUntil: 'load', timeout: 600000 });
await page.waitForFunction(() => window.game, null, { timeout: 300000 });
console.log('the game is built in', Date.now() - t0, 'ms');
await page.evaluate(() => {
  const g = window.game, W = g.sim.world;
  g.input.locked = true; // (the game's own camera, not the start screen's)
  for (const id of ['start', 'keys']) { const el = document.getElementById(id); if (el) el.style.display = 'none'; }
  document.body.classList.remove('menu');
  // she stands at (x, z) of the map looking along yaw (0: south, PI: north), on the floor at the height asked
  window.__at = (x, z, yaw, pitch = 0.1, dist, y) => {
    const h = g.sim.hero;
    Object.assign(h, { x, z, y: y ?? W.floorAt(x, z, 1e9), vx: 0, vz: 0, vy: 0, air: false, inCar: false, yaw });
    Object.assign(g.cam, { yaw, pitch, zoom: 1 });
    if (dist) g.cam.dist = dist;
  };
  // she at the wheel of her car at (x, z), looking along yaw
  window.__drive = (x, z, yaw) => {
    const c = g.sim.car, h = g.sim.hero;
    Object.assign(c, { x, z, y: W.groundAt(x, z), yaw, vx: 0, vz: 0, vy: 0, steer: 0, spin: 0, air: false });
    Object.assign(h, { inCar: true, x, z });
    Object.assign(g.cam, { yaw, pitch: 0.08, zoom: 1 });
  };
});
const N = await page.evaluate(() => {
  const n = window.game.sim.world.neon, s = n.streets.find(q => q.kind === 'street' && q.along === 'x' && q.mid < 0);
  return { deck: n.deck, side: s.mid, mega: n.houses.find(h => h.mega), plaza: n.plaza };
});
const PI = Math.PI, ax = 3.5; // (the north-south avenue's northbound lane)
const shots = [
  ['plaza', `window.__at(${(N.plaza.x0 + N.plaza.x1) / 2}, ${N.plaza.z1 - 22}, ${PI}, 0.12, 7)`],
  ['avenue', `window.__at(${ax}, 150, ${PI}, 0.06, 6)`],
  ['side', `window.__at(-60, ${N.side}, ${PI / 2}, 0.06, 6)`],
  ['deck', `window.__at(${(N.deck.x0 + N.deck.x1) / 2}, ${N.deck.z1 - 30}, ${PI}, 0.1, 5, ${N.deck.top})`],
  ['under', `window.__at(${N.deck.x0 - 1.2}, 40, ${PI}, 0.04, 5)`],
  ['car', `window.__drive(${-ax}, 200, ${PI})`],
  ['mega', `window.__at(${(N.mega.x0 + N.mega.x1) / 2 - 30}, ${N.mega.z1 + 40}, ${PI}, -0.35, 6)`],
  ['above', `(window.__at(0, 120, ${PI}, 0.7), window.game.cam.zoom = 10)`],
].filter(s => !ONLY || ONLY.split(',').some(o => s[0].includes(o)));
fs.mkdirSync(OUT, { recursive: true });
for (const [name, put] of shots) {
  const t = Date.now();
  await page.evaluate(put);
  await page.waitForTimeout(2500);
  await page.waitForFunction(() => window.game.firstSight.waiting === 0, null, { timeout: 120000 }).catch(() => {});
  await page.waitForTimeout(WAIT * 1000);
  const file = `${OUT}/neon-${name}.jpg`;
  await page.screenshot({ path: file, type: 'jpeg', quality: 86, timeout: 300000 });
  const st = await page.evaluate(() => { const g = window.game, h = g.sim.hero, i = g.renderer.info.render; return { hero: [h.x, h.y, h.z].map(v => +v.toFixed(1)), calls: i.calls, tris: i.triangles }; });
  console.log(name, Math.round((Date.now() - t) / 1000) + ' s', JSON.stringify(st));
}
console.log('errors:', errs.length, errs.slice(0, 8));
await browser.close();
