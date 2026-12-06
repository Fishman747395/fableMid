// Pictures for the BEFORE/AFTER pairs of salvage, the waystones and the place kept (a headless Chrome: see shots.mjs),
// taken by the same steps against a server of the game before the change and one after:
//   bag.jpg     the bag's window with a thing chosen (after: «Разобрать», «Запереть», «разобрать всё ниже»)
//   hour.jpg    the bag's window with her record after 75 game minutes of the auto-battle left alone (RECORD: a file
//               made by a headless run of shared/autobattle.js on that build, {save}; before: full, after: managed)
//   reload.jpg  she stands in Зимовье at level 45, her record is written, the page is loaded again: where she is
//   stone.jpg   by where she rises in Зимовье (after: its waystone); hint.jpg, board.jpg: by the stone, F by it
//   smith.jpg   before Зимовье's smith (before: nobody stands there)
//   1. the game's server:  PORT=<a free one> node serve.js
//   2. URL=http://127.0.0.1:<port>/?map=island RECORD=<file> [VIEW=1280x720] PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/w1loop-shots.mjs <folder> [only: bag,hour,reload,stone]
import fs from 'node:fs';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = process.env.URL || 'http://127.0.0.1:8092/';
const OUT = process.argv[2] || '.', ONLY = (process.argv[3] || 'bag,hour,reload,stone').split(','), GFX = process.env.GFX || 'mid';
const RECORD = process.env.RECORD ? JSON.parse(fs.readFileSync(process.env.RECORD, 'utf8')).save : null;
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const [VW, VH] = (process.env.VIEW || '960x540').split('x').map(Number); // (the bag's window is whole from 720 px of height)
const page = await browser.newPage({ viewport: { width: VW, height: VH } });
const errs = [];
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('ReadPixels')) errs.push(m.text().slice(0, 200)); });
page.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 300)));
await page.addInitScript(gfx => { try { localStorage.setItem('gtamid.gfx', gfx); localStorage.setItem('gtamid.lang', 'ru'); localStorage.setItem('gtamidfable.chosen', '1'); } catch {} }, GFX);
const shot = name => page.screenshot({ path: `${OUT}/${name}.jpg`, type: 'jpeg', quality: 88, timeout: 400000 });
const open = async () => {
  const t0 = Date.now();
  await page.goto(URL, { waitUntil: 'load', timeout: 600000 });
  await page.waitForFunction(() => window.game, null, { timeout: 600000 });
  await page.evaluate(async () => {
    const g = window.game, W = g.sim.world;
    const url = n => performance.getEntriesByType('resource').map(e => e.name).find(u => u.endsWith(n));
    window.__m = { progress: await import(url('/shared/progress.js')), save: await import(url('/shared/save.js')) };
    g.input.locked = true;
    document.head.appendChild(document.createElement('style')).textContent = '#start, #classes, #classNote, #keys { visibility: hidden } body.menu #hud { visibility: visible !important }' // (the start screen away, the game's own lines seen);
    g.sim.roadEvents.on = false;
    window.__at = (x, z, look, pitch, lvl) => {
      const h = g.sim.hero;
      if (lvl && h.lvl !== lvl) window.__m.progress.setLevel(g.sim, lvl);
      Object.assign(h, { x, z, y: W.surfaceAt(x, z) + 0.05, vx: 0, vz: 0, vy: 0, air: false, inCar: false, yaw: look, safe: 600 });
      g.cam.yaw = look;
      g.cam.pitch = pitch;
    };
  });
  console.log('the page has its game after', ((Date.now() - t0) / 1000).toFixed(0), 's');
};
// the details that come after the game has begun (models, far land): waited for, a while at most
const settle = ms => page.waitForTimeout(ms);
const WAIT = +(process.env.WAIT || 120000); // ms a picture of the world waits for its details (a page that waits long grows: short where memory is short)
const bagOpen = sel => page.evaluate(sel => {
  const g = window.game;
  if (g.talk.on) g.talk.stop();
  g.input.locked = true; // (a headless page has no pointer to hold: said so, as the browser would)
  g.input.paused = false;
  if (!g.input.bag) g.input.toggleBag();
  g.input.locked = false;
  g.inventory.show('bag');
  g.inventory.thing = () => null; // (no turning model on the thing's card: a second picture of the video card's crashes a software Chrome here)
  g.inventory.sel = sel;
}, sel);
const bagShut = () => page.evaluate(() => { const g = window.game; g.input.locked = true; g.input.shutBag(false); });

await open();
await settle(20000);
if (ONLY.includes('bag')) {
  await page.evaluate(() => {
    // (things as the game makes them, by a made-up luck: the same on every build)
    const s = window.game.sim, L = s.loot;
    let k = 7;
    const luck = () => (k = (k * 16807) % 2147483647) / 2147483647, T = (tier, lv) => L.roll(tier, lv, luck);
    window.__m.progress.setLevel(s, 24);
    L.worn = [3, 3, 4, 2, 0, 3].map((tier, slot) => (tier ? { ...T(tier, 30), slot } : null));
    L.bag = [1, 2, 1, 2, 3, 1, 2, 4, 2, 1, 1, 3].map((tier, i) => T(tier, i % 3 ? 10 : 30));
    L.enchant.cubes = [3, 1, 0, 0, 0];
    L.sum();
  });
  await bagOpen({ at: 'bag', i: 1 });
  await settle(6000);
  await shot('bag');
  await bagShut();
}
if (ONLY.includes('hour') && RECORD) {
  console.log('hour', await page.evaluate(rec => {
    const s = window.game.sim, ok = window.__m.save.loadSave(s, rec, { stay: true });
    return { ok, lvl: s.hero.lvl, bag: s.loot.bag.length, cubes: s.loot.enchant.cubes };
  }, RECORD));
  await bagOpen(null);
  await settle(6000);
  await shot('hour');
  await bagShut();
}
// Зимовье: where she rises there, looking at its road
const winter = await page.evaluate(() => {
  const s = window.game.sim.world.sites.find(q => q.key === 'winter');
  return { x: s.rise.x, z: s.rise.z, yaw: s.rise.yaw };
});
if (ONLY.includes('reload')) {
  await page.evaluate(w => {
    const g = window.game;
    window.__at(w.x + 3, w.z + 2, w.yaw, 0.12, 45);
    g.saver.flush();
  }, winter);
  console.log('kept', await page.evaluate(() => { const r = JSON.parse(localStorage.getItem('gtamidfable.save')); return { lvl: r.lvl, at: r.at, found: r.found }; }));
  await open();
  await page.evaluate(() => { const g = window.game; g.cam.yaw = g.sim.hero.yaw; g.cam.pitch = 0.12; g.sim.hero.safe = 600; });
  await settle(WAIT); // (the land's details come)
  console.log('reload', await page.evaluate(() => { const h = window.game.sim.hero, W = window.game.sim.world, s = W.sites.reduce((b, q) => (!b || Math.hypot(q.x - h.x, q.z - h.z) < Math.hypot(b.x - h.x, b.z - h.z) ? q : b), null); return { x: Math.round(h.x), z: Math.round(h.z), lvl: h.lvl, by: s.name, m: Math.round(Math.hypot(s.x - h.x, s.z - h.z)) }; }));
  await shot('reload');
}
if (ONLY.includes('stone')) {
  // (she stands 7 m back from where one rises, looking the way one rises: the stone is before her to the right)
  await page.evaluate(w => window.__at(w.x - Math.sin(w.yaw) * 6, w.z - Math.cos(w.yaw) * 6, w.yaw + 0.5, 0.1, 45), winter);
  await settle(WAIT);
  await shot('stone');
  const board = await page.evaluate(async () => {
    const g = window.game, S = g.sim.stones;
    if (!S) return null;
    const url = performance.getEntriesByType('resource').map(e => e.name).find(u => u.endsWith('/shared/waystones.js')), { stonesOf } = await import(url);
    const st = stonesOf(g.sim.world).find(q => q.key === 'winter');
    S.found = ['harbour', 'hope', 'sands', 'steppe', 'winter', 'bastion'];
    window.__at(st.x + 2.2 * Math.sin(st.yaw), st.z + 2.2 * Math.cos(st.yaw), st.yaw + Math.PI, 0.1, 45);
    g.sim.hero.safe = 600;
    return true;
  });
  if (board) {
    await settle(8000);
    console.log('hint', await page.evaluate(() => document.getElementById('hint').textContent));
    await shot('hint');
    await page.evaluate(() => window.game.input.pressed.add('KeyF'));
    await settle(12000);
    await page.evaluate(() => window.game.talk.on && window.game.talk.key('Enter', false));
    await settle(8000);
    await shot('board');
  }
}
if (ONLY.includes('smith')) {
  // (Зимовье's smith: where he stands on the build that has him; SMITH_AT='x,z,yaw' says it to the build that has not)
  const at = await page.evaluate(async given => {
    const g = window.game, url = performance.getEntriesByType('resource').map(e => e.name).find(u => u.endsWith('/shared/quest-places.js')), { npcAt } = await import(url);
    const n = npcAt(g.sim.world, 'smith-winter') || given;
    if (!n) return null;
    window.__at(n.x + 4.2 * Math.sin(n.yaw), n.z + 4.2 * Math.cos(n.yaw), n.yaw + Math.PI, 0.05, 45);
    return [n.x, n.z, n.yaw].map(v => +v.toFixed(2)).join();
  }, process.env.SMITH_AT ? (([x, z, yaw]) => ({ x, z, yaw }))(process.env.SMITH_AT.split(',').map(Number)) : null);
  console.log('SMITH_AT', at);
  await settle(WAIT); // (the people's models come after the game has begun)
  await shot('smith');
}
console.log('errors:', errs.length, errs.slice(0, 5));
await browser.close();
