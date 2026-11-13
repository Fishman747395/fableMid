// Two visits in a headless Chrome (see shots.mjs for how it draws the game): on the first she is given things, cards
// and a pet and the page is left; on the second they must be back, and the files the browser has must not be sent
// again (304).  Prints what it saw; shot-save.jpg in the folder given (or the current one).
//   1. the game's server:   node serve.js            (in the game's folder)
//   2. this script:         PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/save-probe.mjs [folder]
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = process.env.URL || 'http://127.0.0.1:8092/';
const OUT = process.argv[2] || '.';
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const context = await browser.newContext({ viewport: { width: 960, height: 540 } }); // (one context: both visits share its storage and its cache)
const errs = [];
async function visit() {
  const page = await context.newPage(), sent = { files: 0, notAgain: 0, MB: 0 };
  page.on('console', m => { if (m.type() === 'error' && !m.text().includes('ReadPixels')) errs.push(m.text().slice(0, 200)); });
  page.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 300)));
  // (what really came over the wire: a file the browser had and only asked about comes with no body)
  page.on('requestfinished', async q => { const z = await q.sizes().catch(() => null), r = await q.response(); if (!z || !r) return; sent.files++; sent.MB = +(sent.MB + z.responseBodySize / 1e6).toFixed(2); if (r.status() === 304 || (z.responseBodySize === 0 && r.status() === 200)) sent.notAgain++; });
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForFunction(() => window.game, null, { timeout: 180000 });
  return { page, sent };
}
const state = () => { const s = window.game.sim, p = s.pet.it; return { things: s.loot.worn.filter(Boolean).length, cards: Object.keys(s.loot.cards).length, pet: p ? `${p.kind} ${p.lvl}` : '', hpMax: Math.round(s.loot.hpMax), feed: document.getElementById('feed').textContent.slice(0, 120) }; };

const one = await visit();
await one.page.evaluate(() => {
  const g = window.game, s = g.sim, h = s.hero;
  for (let i = 0; i < 12; i++) s.loot.take(s.loot.roll(1 + (i % 3), 10 + i * 4));
  s.loot.cards = { wolf: 4, orc: 2, dragon: 1 };
  const p = (s.pet.it = s.pet.make('cerberus', { x: h.x + 2, y: h.y, z: h.z, yaw: 0 }));
  p.lvl = 42; s.pet.grow(p); p.hp = p.max;
});
console.log('first visit:', JSON.stringify(await one.page.evaluate(state)), 'sent', JSON.stringify(one.sent));
await one.page.goto('about:blank'); // (the page is left: its `pagehide` writes the record)
await one.page.close();

const two = await visit();
await two.page.evaluate(() => { window.game.input.locked = true; document.head.appendChild(document.createElement('style')).textContent = '#start { visibility: hidden }'; });
await two.page.waitForTimeout(4000);
console.log('second visit:', JSON.stringify(await two.page.evaluate(state)), 'sent', JSON.stringify(two.sent));
await two.page.screenshot({ path: `${OUT}/shot-save.jpg`, type: 'jpeg', quality: 80 });
console.log('errors:', errs.length, errs.slice(0, 5));
await browser.close();
