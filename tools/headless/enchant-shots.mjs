// Pictures of enchanting (shared/enchant.js) for an agent with no browser of the owner's (see shots.mjs for how a
// headless Chrome draws the game): the smith's tab of the bag's window by the smith of Hope, and her weapon's glow
// (client/enchant-fx.js) at the levels given.  enchant-forge.jpg, enchant-<level>.jpg in the folder given.
//   1. the game's server:   node serve.js            (in the game's folder: the island)
//   2. this script:         PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/enchant-shots.mjs [folder] [levels: 3,9]
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = process.env.URL || 'http://127.0.0.1:8092/';
const OUT = process.argv[2] || '.', LEVELS = (process.argv[3] || '3,9').split(',').map(Number);
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errs = [];
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('ReadPixels')) errs.push(m.text().slice(0, 200)); });
page.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 300)));
await page.addInitScript(() => { try { localStorage.setItem('gtamid.gfx', 'high'); localStorage.setItem('gtamid.lang', 'ru'); } catch {} });
await page.addInitScript(cls => (window.CLS = cls), process.env.CLS || 'blade');
await page.goto(URL, { waitUntil: 'load' });
await page.waitForFunction(() => window.game, null, { timeout: 180000 });
await page.evaluate(async () => {
  const g = window.game, s = g.sim, W = s.world, here = n => new URL(n, [...document.scripts].find(o => o.type === 'module' && o.src).src).href;
  const { npcAt } = await import(here('../shared/quest-places.js')), { CAM } = await import(here('camera.js')), { setClass } = await import(here('../shared/classes.js'));
  document.head.appendChild(document.createElement('style')).textContent = '#start, #classes, #classNote, #keys, #spells { visibility: hidden }';
  s.raid.next = Infinity;
  s.monsters.packs = [];
  s.monsters.loose = [];
  const n = npcAt(W, 'smith'), h = s.hero, x = n.x + 2.2 * Math.sin(n.yaw), z = n.z + 2.2 * Math.cos(n.yaw);
  g.input.locked = true;
  setClass(s, window.CLS);
  Object.assign(h, { inCar: false, x, z, y: n.y, vx: 0, vz: 0, vy: 0, air: false, yaw: Math.atan2(n.x - x, n.z - z), hp: s.loot.hpMax, dead: 0 });
  s.loot.worn[0] = { slot: 0, tier: 3, lv: 30, v: 25, af: [{ k: 'dmK', v: 0.06 }], en: 3 };
  s.loot.worn[1] = { slot: 1, tier: 4, lv: 40, v: 420, af: [], en: 6 };
  s.loot.bag.push({ slot: 4, tier: 2, lv: 12, v: 3, af: [] }, { slot: 3, tier: 5, lv: 70, v: 15, af: [], en: 9 });
  s.loot.sum();
  s.loot.enchant.cubes = [12, 7, 5, 2, 1];
  window.CAM = CAM;
});
await page.waitForTimeout(4000);
// the smith's tab: F at him, as the page hears it
await page.evaluate(() => {
  const g = window.game;
  g.sim.tell('sideChat', { by: 'smith' });
  setTimeout(() => (g.inventory.sel = { at: 'worn', i: 0 }), 300);
});
await page.waitForTimeout(3000);
console.log('before', await page.evaluate(() => { const g = window.game; return { tab: g.inventory.tab, bag: g.input.bag, locked: g.input.locked, playing: g.input.playing, at: g.sim.loot.enchant.atSmith(), cls: g.sim.hero.cls, seen: g.inventory.seen, told: g.sim.told, hidden: document.getElementById('inv').hidden }; }));
await page.screenshot({ path: `${OUT}/enchant-forge.jpg`, type: 'jpeg', quality: 85, timeout: 300000 });
console.log('forge', await page.evaluate(() => ({ tab: window.game.inventory.tab, bag: window.game.input.bag, at: window.game.sim.loot.enchant.atSmith() })));
// her weapon: the window shut, the camera near, she seen from her side
await page.evaluate(() => {
  const g = window.game;
  g.input.shutBag(false);
  g.talk.stop(); // (the smith's talk is over: the game's camera again)
  g.input.locked = true;
  Object.assign(window.CAM.foot, { dist: 2.6, lift: 0.9 });
  g.cam.yaw = g.sim.hero.yaw + 1.9;
  g.cam.pitch = 0.1;
});
for (const en of LEVELS) {
  await page.evaluate(en => {
    const s = window.game.sim;
    s.loot.worn[0].en = en;
    s.loot.sum();
  }, en);
  await page.waitForTimeout(5000);
  await page.screenshot({ path: `${OUT}/enchant-${en}.jpg`, type: 'jpeg', quality: 88, clip: { x: 230, y: 20, width: 500, height: 500 }, timeout: 300000 });
  console.log(en, await page.evaluate(() => ({ level: window.game.enchantFx.level, sparks: window.game.enchantFx.sparks.length })));
}
console.log('errors:', errs.length, errs.slice(0, 5));
await browser.close();
