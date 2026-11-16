// Pictures of her level on the screen (client/progress-hud.js) and of the tiers it opens, for an agent with no browser
// of the owner's (see shots.mjs for how a headless Chrome draws the game): her rank, level and experience at level 1 by
// the show (only the creatures of tier D are there for her), a kill's experience, level 15 (tier C comes), 45, 60 (the
// dragons), 100; the developer's keys set the level (PageUp, Shift+PageUp), as on stream.  progress-<name>.jpg in the
// folder given (or the current one).
//   1. the game's server:   PORT=8092 node serve.js      (in the game's folder: on this computer the page is the developer's)
//   2. this script:         PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/progress-shots.mjs [folder]
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = process.env.URL || 'http://127.0.0.1:8092/';
const OUT = process.argv[2] || '.';
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs = [];
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('ReadPixels')) errs.push(m.text().slice(0, 200)); });
page.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 300)));
await page.addInitScript(() => { try { localStorage.setItem('gtamid.gfx', 'medium'); localStorage.setItem('gtamid.lang', 'ru'); localStorage.removeItem('gtamidfable.save'); } catch {} });
await page.goto(URL, { waitUntil: 'load' });
await page.waitForFunction(() => window.game && window.game.progressHud && window.game.progressHud.dev, null, { timeout: 240000 });
await page.evaluate(async () => {
  const g = window.game, s = g.sim, base = [...document.scripts].find(o => o.type === 'module' && o.src).src;
  window.P = await import(new URL('../shared/progress.js', base).href); // (the page's own copy of the module)
  g.input.locked = true;
  document.head.appendChild(document.createElement('style')).textContent = '#start, #keys { visibility: hidden }';
  s.raid.next = Infinity;
  // she stands before the show (one creature of every kind in a row, in the order of the tiers, by where the game
  // begins), at the place between the last of tier D and the first of C, looking at the row from the square's side
  const { CAM } = await import(new URL('camera.js', base).href);
  CAM.foot.dist = 10;
  const show = s.monsters.packs.filter(p => p.city === 'show'), a = show[6], b = show[7], mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
  const ux = show.at(-1).x - show[0].x, uz = show.at(-1).z - show[0].z, ul = Math.hypot(ux, uz), at = s.hero;
  let nx = -uz / ul, nz = ux / ul;
  if ((at.x - mx) * nx + (at.z - mz) * nz < 0) (nx = -nx), (nz = -nz);
  const x = mx + nx * 20, z = mz + nz * 20, yaw = Math.atan2(mx - x, mz - z);
  window.look = () => { const h = s.hero; Object.assign(h, { x, z, y: s.world.surfaceAt(x, z), vx: 0, vz: 0, yaw, safe: 1e9, inCar: false }); g.cam.yaw = yaw; g.cam.pitch = 0.32; };
  window.look();
});
const state = () => page.evaluate(() => { const s = window.game.sim, h = s.hero; return { lvl: h.lvl, xp: h.xp, hp: Math.round(h.hp), near: s.monsters.near.length, tiers: [...new Set(s.monsters.near.map(m => m.tier))].join('') }; });
const shot = async (name, secs) => {
  await page.waitForTimeout(secs * 1000);
  await page.screenshot({ path: `${OUT}/progress-${name}.jpg`, type: 'jpeg', quality: 80 });
  console.log(name, JSON.stringify(await state()));
};
await shot('lvl1-show', 6);
// a wolf of level 3 falls to her: its experience by the bar
await page.evaluate(() => { const s = window.game.sim, h = s.hero, m = s.monsters.add('wolf', h.x + 3, h.z + 2, { lv: 3 }); s.monsters.damage(m, 1e6, 'hero'); window.look(); });
await shot('kill-xp', 2);
// the experience to the next levels, as kills give it: she rises to 15, tier C comes into the show
await page.evaluate(() => { const s = window.game.sim, P = window.P; for (let l = s.hero.lvl; l < 15; l = s.hero.lvl) P.gainXp(s, P.need(l) - s.hero.xp); window.look(); });
await shot('lvl15-tierC', 5);
// the developer's keys, as on stream: Shift+PageUp ten levels at a time
const ten = 'Shift+PageUp', one = 'PageUp';
for (const [name, keys] of [['lvl45-tierA', [ten, ten, ten]], ['lvl60-dragons', [ten, one, one, one, one, one]], ['lvl100-rankS', [ten, ten, ten, ten]]]) {
  for (const k of keys) await page.keyboard.press(k);
  await page.evaluate(() => window.look());
  await shot(name, 5);
}
console.log('errors:', errs.length, errs.slice(0, 5));
await browser.close();
