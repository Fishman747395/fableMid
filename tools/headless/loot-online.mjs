// Loot online in a headless Chrome (two pages of ?online): the first fells the wolf by her, what it leaves lies on the
// ground of HER page only (the second struck nothing), she walks over the card and the cube, picks the thing up with F,
// opens her bag; then she loads the page again and has it all still (her record on the server). Pictures, and the
// pages' errors:  loot-online-*.jpg in the folder given.
//   1. the server, its luck made sure:   PORT=8231 DATA=/tmp/loot-online-data node tools/headless/loot-online-serve.mjs
//   2. this script:   URL=http://127.0.0.1:8231/ PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/loot-online.mjs [folder]
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = (process.env.URL || 'http://127.0.0.1:8092/') + '?online';
const OUT = process.argv[2] || '.';
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const errs = [];
const open = async (name, ctx) => {
  const page = await ctx.newPage();
  page.on('console', m => { if (m.type() === 'error' && !m.text().includes('ReadPixels') && !m.text().startsWith('Failed to load resource')) errs.push(`${name}: ${m.text().slice(0, 200)}`); });
  page.on('pageerror', e => errs.push(`${name} PAGEERROR ${String(e).slice(0, 300)}`));
  // (the menu answered: a guest of this browser, client/menu.js; her key made once, so that the page loaded again is the same player)
  await page.addInitScript(key => { try { localStorage.setItem('gtamid.gfx', 'low'); localStorage.setItem('gtamid.lang', 'ru'); localStorage.getItem('gtamidfable.key') || localStorage.setItem('gtamidfable.key', key); localStorage.setItem('gtamidfable.as', 'guest'); sessionStorage.setItem('gtamidfable.chosen', '1'); } catch {} }, `loot-online-${name[0]}-${Date.now()}-${process.pid}`.padEnd(24, 'x'));
  await page.goto(URL, { waitUntil: 'load' });
  return page;
};
const ctxOf = () => browser.newContext({ viewport: { width: 640, height: 360 } });
const wait = (page, fn, secs = 240) => page.waitForFunction(fn, null, { timeout: secs * 1000, polling: 500 });
const ca = await ctxOf(), a = await open('a', ca), b = await open('b', await ctxOf());
for (const p of [a, b]) await wait(p, () => window.game && window.game.net && window.game.net.link.id > 0 && window.game.net.link.snaps.length > 0);
for (const p of [a, b]) await p.evaluate(() => { window.game.input.locked = true; });
const loot = p => p.evaluate(() => { const s = window.game.sim, L = s.loot; return { drops: s.drops.list.map(d => d.what + ':' + d.tier), worn: L.worn.filter(Boolean).length, bag: L.bag.length, cards: L.cards, cubes: L.enchant.cubes, book: s.book.kinds, told: s.events.filter(e => ['card', 'cube', 'got', 'lies', 'loaded'].includes(e.kind)).map(e => e.kind) }; });
console.log('both are in; a has:', JSON.stringify(await loot(a)));

// the first shoots the wolf by her until it falls
const aim = () => a.evaluate(() => {
  const g = window.game, h = g.sim.hero, m = g.sim.monsters.near.filter(o => o.id < 0 && !o.dead && !o.dummy && o.kind === 'wolf').sort((p, q) => Math.hypot(p.x - h.x, p.z - h.z) - Math.hypot(q.x - h.x, q.z - h.z))[0];
  if (!m) return null;
  g.cam.yaw = Math.atan2(m.x - h.x, m.z - h.z);
  g.input.pressed.add('Mouse0');
  return { kind: m.kind, far: +Math.hypot(m.x - h.x, m.z - h.z).toFixed(1), hp: m.hp };
});
for (let i = 0; i < 30 && !(await a.evaluate(() => window.game.sim.drops.list.length)); i++) (i % 5 || console.log('she shoots at:', JSON.stringify(await aim())), await aim(), await a.waitForTimeout(1500));
await wait(a, () => window.game.sim.drops.list.length >= 3, 60);
await a.waitForTimeout(2500); // (the arcs out of the body)
const [la, lb] = [await loot(a), await loot(b)];
console.log('what lies: a', JSON.stringify(la.drops), 'b', JSON.stringify(lb.drops), 'drawn on a:', await a.evaluate(() => window.game.dropsView.of.size));
console.log(la.drops.length >= 3 && !lb.drops.length ? 'ok: the kill left her a card, a cube and a thing; the other, who struck nothing, none' : 'NO DROPS, or the other has them');
await a.evaluate(() => { const g = window.game, d = g.sim.drops.list[0], h = g.sim.hero; g.cam.yaw = Math.atan2(d.x - h.x, d.z - h.z); g.cam.pitch = 0.25; });
await a.waitForTimeout(2500);
await a.screenshot({ path: `${OUT}/loot-online-drops.jpg`, type: 'jpeg', quality: 80 });

// she walks to each: a card and a cube are hers under her feet, a thing with F
for (let i = 0; i < 90 && (await a.evaluate(() => window.game.sim.drops.list.length)); i++) {
  await a.evaluate(() => {
    const g = window.game, h = g.sim.hero, d = g.sim.drops.list[0], far = Math.hypot(d.x - h.x, d.z - h.z);
    g.cam.yaw = Math.atan2(d.x - h.x, d.z - h.z);
    far > 0.5 ? g.input.held.add('KeyW') : g.input.held.delete('KeyW');
    if (d.what === 'item' && far < 2) g.input.pressed.add('KeyF');
  });
  await a.waitForTimeout(400);
}
await a.evaluate(() => window.game.input.held.delete('KeyW'));
await a.waitForTimeout(3000);
let got = await loot(a);
const fixes = await a.evaluate(() => window.game.net.link.stats.fixes);
console.log('picked up: a', JSON.stringify(got), 'corrections', fixes);
const has = l => l.worn + l.bag >= 1 && l.cards.wolf >= 1 && l.cubes.some(Boolean) && !l.drops.length && l.told.filter(k => k === 'card').length === l.cards.wolf; // (each card told once)
console.log(has(got) ? 'ok: the card, the cube and the thing are hers' : 'NOT PICKED UP');
// (each taken, its moment came on her page: client/loot-fx.js, by its tier)
const moments = await a.evaluate(() => (window.game.lootFx ? window.game.lootFx.count : null));
console.log('moments of a pickup, by tier:', JSON.stringify(moments), moments && moments.reduce((x, y) => x + y, 0) >= 3 ? 'ok: each drop taken had its moment' : 'NO MOMENT');
await a.screenshot({ path: `${OUT}/loot-online-got.jpg`, type: 'jpeg', quality: 80 });
await a.evaluate(() => window.game.input.toggleBag());
await a.waitForTimeout(2500);
await a.screenshot({ path: `${OUT}/loot-online-bag.jpg`, type: 'jpeg', quality: 80 });
// (her bag's window's asks: the thing she wears taken off, then put on again; the server's game does it, and its word comes back)
const slot = await a.evaluate(() => window.game.sim.loot.worn.findIndex(Boolean)), held = () => a.evaluate(() => { const B = window.game.net.link.base; return [B.worn.filter(Boolean).length, B.bag.length]; });
const before = await held();
await a.evaluate(i => { window.game.input.ask = { do: 'off', i }; }, slot);
await a.waitForTimeout(4000);
const off = await held();
await a.evaluate(() => { window.game.input.ask = { do: 'wear', i: 0 }; });
await a.waitForTimeout(4000);
const on = await held();
console.log('worn, in her bag (the server\'s word):', JSON.stringify([before, off, on]), off[0] === before[0] - 1 && off[1] === before[1] + 1 && on[0] === before[0] && on[1] === before[1] ? 'ok: taken off and put on by the server\'s game' : 'NOT TAKEN OFF, or not put on');

// the page loaded again: her record on the server gives it all back
got = await loot(a);
await a.waitForTimeout(6000); // (KEEP.every: written)
await a.close();
const a2 = await open('a again', ca);
await wait(a2, () => window.game && window.game.net && window.game.net.link.id > 0 && window.game.net.link.snaps.length > 2);
await a2.evaluate(() => { window.game.input.locked = true; });
const back = await loot(a2);
console.log('back: a', JSON.stringify(back));
console.log(back.worn === got.worn && back.bag === got.bag && JSON.stringify(back.cards) === JSON.stringify(got.cards) && JSON.stringify(back.cubes) === JSON.stringify(got.cubes) && JSON.stringify(back.book) === JSON.stringify(got.book) ? 'ok: loaded again, she has what she had' : 'LOST ON RELOAD');
await a2.evaluate(() => window.game.input.toggleBag());
await a2.waitForTimeout(2500);
await a2.screenshot({ path: `${OUT}/loot-online-back.jpg`, type: 'jpeg', quality: 80 });
console.log(errs.length ? 'ERRORS:\n' + errs.join('\n') : 'no errors on the pages');
await browser.close();
