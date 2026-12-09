// The moments of a new player's first 20 minutes past the elder's first words, staged on the island the game begins
// on (Город Надежды and round it), for ChatGPT's repaints (tools/gpt/) and for before/after pairs later: a hunt, a kill's
// things bursting out, a level won, a red thing worn, the bag, the journal, the map, the town's street. Each is put
// the same way on any build: the same place, camera and cause (a headless Chrome is too slow to play 20 minutes, and its
// runs were cut short by the sandbox; these take minutes).
//   1. PORT=8471 node serve.js
//   2. URL=http://127.0.0.1:8471/ STATE=<first30.mjs's state-start.json> node tools/headless/first20-moments.mjs <folder>
//      (GFX=mid as a middling card's; LOOK= the look, none: a new browser's)
import fs from 'node:fs';
const { chromium } = await import(process.env.PLAYWRIGHT || '/opt/npm-tools/node_modules/playwright/index.mjs');
const OUT = process.argv[2] || '.', URL = process.env.URL || 'http://127.0.0.1:8092/';
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const state = process.env.STATE ? JSON.parse(fs.readFileSync(process.env.STATE, 'utf8')) : undefined;
if (state) for (const o of state.origins) o.origin = new globalThis.URL(URL).origin;
const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: 'ru-RU', storageState: state }), page = await context.newPage();
page.on('pageerror', e => console.log('[pageerror]', String(e).slice(0, 400)));
await page.addInitScript(([gfx, look]) => {
  try { localStorage.setItem('gtamid.gfx', gfx); if (look) localStorage.setItem('gtamidfable.look', look); } catch {}
  // the made clock: a step of the Sim a frame, whatever the real time
  const raf = window.requestAnimationFrame.bind(window);
  let fake = 0, lastReal = -1;
  window.requestAnimationFrame = cb => raf(real => { if (real !== lastReal) (fake += 1000 / 60 + 0.01), (lastReal = real); cb(fake); });
}, [process.env.GFX || 'mid', process.env.LOOK || '']);
await page.goto(URL, { waitUntil: 'load' });
await page.waitForFunction(() => window.game, null, { timeout: 300000, polling: 500 });
if (await page.evaluate(() => document.body.classList.contains('menu'))) {
  if (state) await page.evaluate(() => document.querySelector('#menu button').click());
  else await Promise.all([page.waitForNavigation({ timeout: 300000 }), page.click('#menu > :first-child')]);
  await page.waitForFunction(() => window.game, null, { timeout: 300000, polling: 500 });
}
await page.waitForFunction(() => { const el = document.getElementById('details'); return !el || el.hidden || !el.textContent; }, null, { timeout: 120000, polling: 500 }).catch(() => console.log('the details did not all come'));
await page.evaluate(() => { const g = window.game; g.input.locked = true; g.input.paused = false; document.body.classList.remove('paused'); if (g.talk.on && g.talk.end) g.talk.end(); });
const frames = k => page.evaluate(k => new Promise(done => { let i = 0; const f = () => (++i >= k ? done() : requestAnimationFrame(f)); requestAnimationFrame(f); }), k);
const shot = async name => (await page.screenshot({ path: `${OUT}/${name}.jpg`, type: 'jpeg', quality: 86, timeout: 240000 }), console.log(' ', name));

// she stands `back` m before (x, z), looking at it, the camera behind her
const put = (x, z, back, pitch = 0.22) => page.evaluate(([x, z, back, pitch]) => {
  const g = window.game, s = g.sim, W = s.world, h = s.hero;
  const yaw = Math.atan2(x - h.x, z - h.z), px = x - Math.sin(yaw) * back, pz = z - Math.cos(yaw) * back;
  Object.assign(h, { x: px, z: pz, y: W.floorAt(px, pz, 1e9), vx: 0, vz: 0, vy: 0, yaw, inCar: false, hp: h.max || h.hp });
  Object.assign(g.cam, { yaw, pitch });
}, [x, z, back, pitch]);

// the square: where the elder stands (shared/quest-places.js), looking out over it to the main street
const sq = await page.evaluate(async () => {
  const W = window.game.sim.world, Q = await import('./shared/quest-places.js'), e = Q.npcAt(W, 'elder');
  return e ? { x: e.x, z: e.z, yaw: e.yaw } : { x: W.start.x, z: W.start.z, yaw: W.start.yaw };
});
console.log('the square:', JSON.stringify(sq));
// ---- a hunt: the wolves the elder asked for, nearest to the square
const pack = await page.evaluate(sq => {
  const s = window.game.sim, W = s.world, h = s.hero, at = sq;
  const near = (W.packs || []).filter(p => /wolf/.test(p.kind) && !p.dummy).sort((a, b) => Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z))[0];
  return near ? { x: near.x, z: near.z, kind: near.kind, her: [h.x, h.z] } : null;
}, sq);
console.log('the wolves:', JSON.stringify(pack));
if (pack) {
  await put(pack.x, pack.z, 10);
  await frames(30);
  const struck = await page.evaluate(() => {
    const s = window.game.sim, h = s.hero, m = s.monsters.near.filter(q => /wolf/.test(q.kind) && !q.dead).sort((a, b) => Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(b.x - h.x, b.z - h.z))[0];
    if (!m) return null;
    s.monsters.damage(m, Math.max(1, m.max * 0.35), 'hero', false, 'arrow');
    return m.kind;
  });
  console.log('struck:', struck);
  await frames(20);
  await shot('m-hunt');
  // a kill: what it carried bursts out of it
  await page.evaluate(() => {
    const s = window.game.sim, h = s.hero, m = s.monsters.near.filter(q => !q.dead).sort((a, b) => Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(b.x - h.x, b.z - h.z))[0];
    if (m) s.monsters.damage(m, m.hp + 1, 'hero', true, 'arrow');
  });
  await frames(15);
  await shot('m-kill');
  await frames(60);
  await shot('m-loot');
}
// ---- a level won, on the square (8 m before the elder, looking at him)
await put(sq.x, sq.z, 8, 0.18);
await frames(40);
await page.evaluate(async () => { const s = window.game.sim, P = await import('./shared/progress.js'); P.gainXp(s, P.need(s.hero.lvl) - s.hero.xp); });
await frames(20);
await shot('m-level');
// ---- a red thing out of a chest, worn by itself
await frames(60);
await page.evaluate(() => {
  const s = window.game.sim, h = s.hero, name = 'Забрало ужаса собирателя';
  s.tell('chest', { id: 1, rare: 1, x: h.x, y: h.y, z: h.z, got: [{ what: 'xp', v: 57 }, { what: 'item', name, tier: 4, worn: true }, { what: 'cube', tier: 2 }] });
  s.tell('wore', { name, tier: 4 });
});
await frames(25);
await shot('m-red');
await frames(60);
// ---- the bag, the journal, the map
for (const [key, what] of [['KeyI', 'bag'], ['KeyJ', 'journal'], ['KeyM', 'map']]) {
  await page.keyboard.press(key);
  await frames(15);
  await shot(`ui-${what}`);
  await page.keyboard.press(key);
  await frames(10);
}
// ---- the town: its square and its main street, on foot
for (const [i, turn] of [[1, 0], [2, Math.PI / 2], [3, Math.PI]]) {
  await page.evaluate(([sq, turn]) => {
    const g = window.game, s = g.sim, W = s.world, h = s.hero, yaw = sq.yaw + turn, x = sq.x + Math.sin(sq.yaw) * 6, z = sq.z + Math.cos(sq.yaw) * 6;
    Object.assign(h, { x, z, y: W.floorAt(x, z, 1e9), vx: 0, vz: 0, yaw, inCar: false });
    Object.assign(g.cam, { yaw, pitch: 0.12 });
  }, [sq, turn]);
  await frames(30);
  await shot(`m-town-${i}`);
}
await browser.close();
