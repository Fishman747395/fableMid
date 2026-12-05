// The moments of a new player's first half hour that luck decides in a real run (a red thing out of a chest, a level
// won, the boss's fight, the first hunt, the task of the fifty orcs), staged the same way on any build, for
// before/after pairs (ba-sheet.py): the same place, camera and frame after the same cause.
//   1. PORT=8474 node serve.js          (in the build's folder: the code before a change, then after it)
//   2. URL=http://127.0.0.1:8474/ node tools/headless/first30-moments.mjs <folder> [look]     (GFX=mid as a middling card's)
//      STATE=<first30.mjs's state-noob.json>: a heroine past Росток, for the big island's moment (none: it is left out);
//      ONLY=island: that moment alone
// Pictures: m-hunt, m-boss, m-level, m-red (Росток), m-task (the big island). A headless Chrome draws by software:
// what it shows is true, its timings are not.
import fs from 'node:fs';
const { chromium } = await import(process.env.PLAYWRIGHT || '/opt/npm-tools/node_modules/playwright/index.mjs');
const OUT = process.argv[2] || '.', LOOK = process.argv[3] || '', URL = process.env.URL || 'http://127.0.0.1:8092/';
const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const open = async (url, storageState = undefined) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: 'ru-RU', storageState }), page = await context.newPage();
  page.on('pageerror', e => console.log('[pageerror]', String(e).slice(0, 400)));
  await page.addInitScript(([gfx, look]) => {
    try { localStorage.setItem('gtamid.gfx', gfx); if (look) localStorage.setItem('gtamidfable.look', look); } catch {}
    const raf = window.requestAnimationFrame.bind(window);
    let fake = 0, lastReal = -1;
    window.requestAnimationFrame = cb => raf(real => { if (real !== lastReal) (fake += 1000 / 60 + 0.01), (lastReal = real); cb(fake); });
  }, [process.env.GFX || 'mid', LOOK]);
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => window.game, null, { timeout: 300000, polling: 500 });
  // («Создать героя», a new player's game: the page loads again; a kept heroine's «Продолжить» loads nothing)
  if (await page.evaluate(() => document.body.classList.contains('menu'))) {
    if (storageState) await page.evaluate(() => document.querySelector('#menu button').click());
    else await Promise.all([page.waitForNavigation({ timeout: 300000 }), page.click('#menu > :first-child')]);
    await page.waitForFunction(() => window.game, null, { timeout: 300000, polling: 500 });
  }
  await page.waitForFunction(() => { const el = document.getElementById('details'); return !el || el.hidden || !el.textContent; }, null, { timeout: 90000, polling: 500 }).catch(() => console.log('the details did not all come'));
  // she plays (a headless page's mouse is not captured: the switch itself)
  await page.evaluate(() => { const g = window.game; g.input.locked = true; g.input.paused = false; document.body.classList.remove('paused'); });
  const frames = k => page.evaluate(k => new Promise(done => { let i = 0; const f = () => (++i >= k ? done() : requestAnimationFrame(f)); requestAnimationFrame(f); }), k);
  const shot = name => page.screenshot({ path: `${OUT}/${name}.jpg`, type: 'jpeg', quality: 82, timeout: 240000 }).then(() => console.log(' ', name));
  return { page, frames, shot, close: () => context.close() };
};

// ---- Росток
if (process.env.ONLY !== 'island') {
  const { page, frames, shot, close } = await open(URL);
  await frames(20);
  // she is put `back` m from a place, looking at it, the camera behind her
  const put = (key, back) => page.evaluate(([key, back]) => {
    const g = window.game, s = g.sim, W = s.world, h = s.hero, p = W.noob.places[key], yaw = Math.atan2(p.x - W.start.x, p.z - W.start.z);
    const x = p.x - Math.sin(yaw) * back, z = p.z - Math.cos(yaw) * back;
    Object.assign(h, { x, z, y: W.groundAt(x, z), vx: 0, vz: 0, vy: 0, yaw, hp: h.max || h.hp });
    g.cam.yaw = yaw;
    g.cam.pitch = 0.25;
  }, [key, back]);
  // the first hunt: she stands at the meadow's edge and strikes the nearest of its creatures; 2.5 s on
  await put('meadow', 34);
  await frames(40);
  await page.evaluate(() => {
    const s = window.game.sim, h = s.hero, kind = s.world.packs.find(p => p.layer === 'meadow').kind;
    const m = s.monsters.near.filter(q => q.kind === kind && !q.dead && q.stand === null).sort((a, b) => Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(b.x - h.x, b.z - h.z))[0];
    if (m) s.monsters.damage(m, 5, 'hero', false, 'arrow');
  });
  await frames(150);
  await shot('m-hunt');
  // the boss: 12 m from him, a third of his health struck off; a second on
  await put('boss', 12);
  await frames(40);
  await page.evaluate(() => {
    const s = window.game.sim, m = s.monsters.near.find(q => s.world.bossName(q));
    if (m) s.monsters.damage(m, m.max * 0.3, 'hero', false, 'arrow');
  });
  await frames(60);
  await shot('m-boss');
  // a level won, in the camp: 0.4 s on
  await page.evaluate(() => { const g = window.game, s = g.sim, W = s.world, h = s.hero; Object.assign(h, { x: W.start.x, z: W.start.z, y: W.groundAt(W.start.x, W.start.z), vx: 0, vz: 0, yaw: W.start.yaw, hp: h.max || h.hp }); g.cam.yaw = W.start.yaw; g.cam.pitch = 0.25; });
  await frames(240); // (the fight's news and numbers have gone)
  await page.evaluate(async () => { const s = window.game.sim, P = await import('./shared/progress.js'); P.gainXp(s, P.need(s.hero.lvl) - s.hero.xp); });
  await frames(24);
  await shot('m-level');
  // a red thing out of a chest, worn by itself (as her record's of minute 23: shared/chests.js give): 0.5 s on
  await frames(300);
  await page.evaluate(() => {
    const s = window.game.sim, h = s.hero, name = 'Забрало ужаса собирателя';
    s.tell('chest', { id: 1, rare: 1, x: h.x, y: h.y, z: h.z, got: [{ what: 'xp', v: 57 }, { what: 'item', name, tier: 4, worn: true }, { what: 'cube', tier: 2 }] });
    s.tell('wore', { name, tier: 4 });
  });
  await frames(30);
  await shot('m-red');
  await close();
}
// ---- the big island: the task of the fifty orcs, as she stands where the game begins (the record of a heroine past
// Росток, whatever server kept it: its origin is made this server's)
if (process.env.STATE) {
  const state = JSON.parse(fs.readFileSync(process.env.STATE, 'utf8'));
  for (const o of state.origins) o.origin = new globalThis.URL(URL).origin;
  const { page, frames, shot, close } = await open(URL + '?map=island&at=ship', state);
  await page.evaluate(() => { const g = window.game, s = g.sim; s.quests.i = 2; s.quests.got = 0; g.cam.yaw = s.hero.yaw; g.cam.pitch = 0.25; if (g.talk.on) g.talk.end && g.talk.end(); });
  await frames(30);
  console.log('  the island:', await page.evaluate(() => !window.game.sim.world.noob), await page.evaluate(() => document.getElementById('quest').innerText.replace(/\s+/g, ' ')));
  await shot('m-task');
  await close();
}
await browser.close();
