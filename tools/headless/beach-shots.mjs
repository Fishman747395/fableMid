// Pictures of where the game begins and she rises (Тихая Гавань's quay on the beach: shared/island-drill.js W.begin), from
// the same four cameras on any build, for before/after pairs of its dress: her first look inland, the shore from the
// waystone, the way out towards the road and Hope, the beach from the pier's end. With the HUD hidden; each picture with
// the draw calls and triangles of its frame (what a headless Chrome COUNTS is true, what it TIMES is not).
//   1. PORT=8471 node serve.js
//   2. URL=http://127.0.0.1:8471/ STATE=<first30.mjs's state-start.json> node tools/headless/beach-shots.mjs <folder>
//      [gfx: mid|high|low] [hour: 17 by day, 1 by night] [look: none = the gfx's own]      (ONLY=look,shore: those cameras)
import fs from 'node:fs';
const { chromium } = await import(process.env.PLAYWRIGHT || '/opt/npm-tools/node_modules/playwright/index.mjs');
const OUT = process.argv[2] || '.', GFX = process.argv[3] || 'mid', HOUR = process.argv[4] || '17', LOOK = process.argv[5] || '';
const URL = process.env.URL || 'http://127.0.0.1:8092/';
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const state = process.env.STATE ? JSON.parse(fs.readFileSync(process.env.STATE, 'utf8')) : undefined;
if (state) for (const o of state.origins) o.origin = new globalThis.URL(URL).origin;
const context = await browser.newContext({ viewport: { width: Number(process.env.W || 1280), height: Number(process.env.H || 720) }, locale: 'ru-RU', storageState: state });
const page = await context.newPage();
const errs = [];
page.on('pageerror', e => errs.push(String(e).slice(0, 300)));
await page.addInitScript(gfx => {
  try { localStorage.setItem('gtamid.gfx', gfx); } catch {}
  const raf = window.requestAnimationFrame.bind(window);
  let fake = 0, lastReal = -1;
  window.requestAnimationFrame = cb => raf(real => { if (real !== lastReal) (fake += 1000 / 60 + 0.01), (lastReal = real); cb(fake); });
}, GFX);
await page.goto(`${URL}?time=${HOUR}${LOOK ? '&look=' + LOOK : ''}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.game, null, { timeout: 300000, polling: 500 });
if (await page.evaluate(() => document.body.classList.contains('menu'))) {
  if (state) await page.evaluate(() => document.querySelector('#menu button').click());
  else await Promise.all([page.waitForNavigation({ timeout: 300000 }), page.click('#menu > :first-child')]);
  await page.waitForFunction(() => window.game, null, { timeout: 300000, polling: 500 });
}
await page.waitForFunction(() => { const el = document.getElementById('details'); return !el || el.hidden || !el.textContent; }, null, { timeout: 120000, polling: 500 }).catch(() => console.log('the details did not all come'));
await page.evaluate(() => {
  const g = window.game;
  g.input.locked = true;
  g.input.paused = false;
  document.body.classList.remove('paused');
  if (g.talk.on && g.talk.end) g.talk.end();
  for (const el of document.body.children) if (el.tagName !== 'CANVAS') el.style.visibility = 'hidden';
});
const frames = k => page.evaluate(k => new Promise(done => { let i = 0; const f = () => (++i >= k ? done() : requestAnimationFrame(f)); requestAnimationFrame(f); }), k);

// the four cameras, from where the game begins (W.begin: she looks inland, the pier behind her)
const B = await page.evaluate(() => { const W = window.game.sim.world; return { ...W.begin, pier: (W.kits.sets.find(s => s.kind === 'pier' && s.at === 'harbour') || W.begin) }; });
const back = B.yaw + Math.PI, fx = Math.sin(B.yaw), fz = Math.cos(B.yaw), rx = -Math.cos(B.yaw), rz = Math.sin(B.yaw);
const CAMS = [
  ['look', B.x, B.z, B.yaw, 0.1], // her first look, inland
  ['shore', B.x + fx * 14, B.z + fz * 14, back, 0.08], // from by the waystone, back at the quay and the sea
  ['exit', B.x + fx * 55 - rx * 30, B.z + fz * 55 - rz * 30, B.yaw - 0.6, 0.08], // the way out towards the road and Hope
  ['pier', B.pier.x - fx * 8, B.pier.z - fz * 8, B.yaw, 0.12], // from the pier, at the beach and the quay
];
const lines = [], ONLY = process.env.ONLY || ''; // (ONLY=look,shore: those cameras alone)
for (const [name, x, z, yaw, pitch] of CAMS.filter(c => !ONLY || ONLY.split(',').includes(c[0]))) {
  await page.evaluate(([x, z, yaw, pitch]) => {
    const g = window.game, s = g.sim, W = s.world, h = s.hero;
    Object.assign(h, { x, z, y: W.floorAt(x, z, 1e9), vx: 0, vz: 0, vy: 0, yaw, inCar: false, air: false });
    Object.assign(g.cam, { yaw, pitch, zoom: 1 });
  }, [x, z, yaw, pitch]);
  await frames(40);
  await page.waitForFunction(() => window.game.firstSight.waiting === 0, null, { timeout: 120000, polling: 500 }).catch(() => {});
  await frames(20);
  await page.screenshot({ path: `${OUT}/beach-${name}.jpg`, type: 'jpeg', quality: 88, timeout: 240000 });
  // (one whole frame counted: the shadows', the world's and the glow's draws; three.js counts a render at a time)
  await page.evaluate(() => { const i = window.game.renderer.info; i.autoReset = false; i.reset(); });
  await frames(1);
  const st = await page.evaluate(() => { const i = window.game.renderer.info, out = { calls: i.render.calls, tris: i.render.triangles, geo: i.memory.geometries, tex: i.memory.textures, progs: (i.programs || []).length }; i.autoReset = true; return out; });
  // (and the same frame without the beach's dress, client/beach-dress.js: what it costs, measured in one run)
  const hide = on => page.evaluate(on => window.game.scene.traverse(o => { if (o.name === 'beachDress' || o.name === 'beachLights') o.visible = on; }), on);
  await hide(false);
  await page.evaluate(() => { const i = window.game.renderer.info; i.autoReset = false; i.reset(); });
  await frames(1);
  const bare = await page.evaluate(() => { const i = window.game.renderer.info, out = { calls: i.render.calls, tris: i.render.triangles }; i.autoReset = true; return out; });
  await hide(true);
  Object.assign(st, { dressCalls: st.calls - bare.calls, dressTris: st.tris - bare.tris });
  lines.push({ name, ...st });
  console.log(name, JSON.stringify(st));
}
fs.writeFileSync(`${OUT}/counts.json`, JSON.stringify({ gfx: GFX, hour: HOUR, look: LOOK, shots: lines }, null, 1));
console.log('errors:', errs.length, errs.slice(0, 5));
await browser.close();
