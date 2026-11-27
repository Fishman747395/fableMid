// Pictures of what kills leave on the ground and of her bag (shared/drops.js, client/drops-view.js, client/inventory.js),
// for an agent with no browser of the owner's (a headless Chrome draws by software: its counts are true, its times not):
// a drop of each tier in a meadow by where she starts, near and from afar; the bag's three tabs.  loot-<name>.jpg in the folder given.
//   1. the game's server:   PORT=8225 node serve.js
//   2. this script:   URL=http://127.0.0.1:8225/ PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/loot-shots.mjs [folder] [low|mid|high|ultra]
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = process.env.URL || 'http://127.0.0.1:8092/';
const OUT = process.argv[2] || '.', GFX = process.argv[3] || 'high';
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errs = [];
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('ReadPixels')) errs.push(m.text().slice(0, 300)); });
page.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 400)));
await page.addInitScript(gfx => { try { localStorage.setItem('gtamid.gfx', gfx); localStorage.setItem('gtamid.lang', 'ru'); } catch {} }, GFX);
await page.goto(URL, { waitUntil: 'load' });
await page.waitForFunction(() => window.game, null, { timeout: 300000 });
await page.evaluate(() => {
  const g = window.game, s = g.sim, W = s.world, h = s.hero;
  g.input.locked = true;
  for (const id of ['start', 'keys', 'talk', 'quest']) { const el = document.getElementById(id); if (el) el.style.display = 'none'; }
  s.raid.next = Infinity;
  // an open meadow by where she starts: the first place round it with no wall, no road, no water within 12 m
  // a tree within 25 m (the cells round the place)
  const bare = (x, z) => { const ci = Math.floor(x / W.VC), cj = Math.floor(z / W.VC); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (W.trees.cell(ci + a, cj + b).trees.some(t => Math.hypot(t.x - x, t.z - z) < 25)) return true; return false; };
  const open = (x, z) => !W.col.blocked(x, z) && W.roadClear(x, z, 12) && W.waterAt(x, z) < W.groundAt(x, z) && W.slopeAt(x, z).s < 0.08 && W.biomeW(x, z).forest < 0.01 && !bare(x, z);
  let at = null;
  for (let d = 30; d < 3000 && !at; d += 20) for (let a = 0; a < 16 && !at; a++) { const x = h.x + Math.cos(a / 2.546) * d, z = h.z + Math.sin(a / 2.546) * d; if (open(x, z) && open(x, z + 14) && open(x + 6, z + 10) && open(x - 6, z + 10)) at = { x, z }; }
  window.meadow = at;
  window.put = (x, z, yaw, pitch) => { Object.assign(h, { inCar: false, x, z, y: W.floorAt(x, z, 1e9), vx: 0, vz: 0, yaw, safe: 1e9, dead: 0 }); g.cam.yaw = yaw; g.cam.pitch = pitch; };
  window.put(at.x, at.z, 0, 0.18);
  // a drop of every tier before her: things of tiers 1..5 and two cards, as a kill would leave them
  const L = s.loot;
  // (one of each slot, tiers 1..5 and a gold one more: each slot's own shape)
  const ofSlot = (slot, tier) => { let it; do it = L.roll(tier, 30); while (it.slot !== slot); return it; };
  [[-5, 9], [-2.5, 11], [0, 12], [2.5, 11], [5, 9], [0, 8]].forEach(([dx, dz], i) => s.drops.item(ofSlot(i, Math.min(5, i + 1)), { x: at.x + dx, y: h.y, z: at.z + dz, r: 0 }));
  s.drops.card('wolf', { x: at.x - 3, y: h.y, z: at.z + 6, r: 0 });
  s.drops.card('dragon', { x: at.x + 3, y: h.y, z: at.z + 6, r: 0 });
  // her things, cards and bestiary for the bag's pictures
  for (let i = 0; i < 14; i++) L.bag.push(L.roll(1 + (i % 5), 10 + i * 5));
  for (let i = 0; i < 6; i++) { let it; do it = L.roll(1 + ((i * 2) % 5), 40); while (it.slot !== i); L.worn[i] = it; }
  L.sum();
  L.cards = { wolf: 4, orc: 2, unicorn: 1, dragon: 1, naga: 3 };
  s.book.kinds = { wolf: [14, 9, 1], orc: [6, 4, 0], yeti: [2, 1, 0], unicorn: [3, 1, 1], dragon: [1, 0, 0] };
});
const shot = async (name, fn, wait = 3) => {
  await page.evaluate(fn);
  await page.waitForTimeout(wait * 1000);
  await page.screenshot({ path: `${OUT}/loot-${name}.jpg`, quality: 85, timeout: 240000 });
  console.log('shot', name);
};
await shot('meadow', () => window.put(window.meadow.x, window.meadow.z, 0, 0.18), 6);
await shot('hint', () => { const m = window.meadow; window.put(m.x - 4.3, m.z + 8, 0, 0.3); }, 3);
await shot('close', () => { const m = window.meadow; window.put(m.x, m.z + 3.5, 0, 0.42); window.game.cam.dist = 4; }, 4);
// a burst: three things out of a body 3 m up before her, caught in their arcs
await shot('burst', () => { const g = window.game, s = g.sim, m = window.meadow, L = s.loot; window.put(m.x + 14, m.z, 0, 0.2); const by = { x: m.x + 14, y: s.hero.y, z: m.z + 9, r: 1.2, h: 3 }; for (let i = 0; i < 3; i++) s.drops.item(L.roll(3 + i, 30), by); }, 0.25);
await shot('afar', () => { const m = window.meadow; window.put(m.x, m.z - 70, 0, 0.08); }, 5);
await shot('bag', () => { const g = window.game; window.put(window.meadow.x, window.meadow.z, 0, 0.18); g.input.bag = true; g.inventory.show('bag'); g.inventory.hover = { at: 'bag', i: 3 }; }, 3);
await shot('cards', () => window.game.inventory.show('cards'), 2);
await shot('book', () => window.game.inventory.show('book'), 2);
console.log(errs.length ? 'errors:\n' + errs.join('\n') : 'no errors');
await browser.close();
