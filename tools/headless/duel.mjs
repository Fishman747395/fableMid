// Two players online in one headless Chrome (two pages of ?online on the game's own server): both come in, each sees
// the other (her model, her name and health over her head), the first shoots the second and her health drops on both
// pages; then the room's creatures: both pages draw them, the first shoots one and its health is one on both pages;
// then the cars: the first calls hers (C), gets in (F) and drives, and the second sees it go with her at its wheel;
// pictures of all, and the pages' errors:  duel-a.jpg, duel-b.jpg, duel-beasts-*.jpg, duel-car-*.jpg in the folder given (or the current one).
// A headless Chrome draws by software at a frame or two a second: a page steps her game only that often, so the server
// waits for her keys and puts her right all the time. What this checks is that the pages work online (nothing throws,
// the others are drawn, a blow lands and is shown); how it FEELS is the owner's two windows (and tools/online-test.js
// for the wire's timing).
//   1. the game's server:   node serve.js            (in the game's folder: online is on there)
//   2. this script:         PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/duel.mjs [folder]
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = (process.env.URL || 'http://127.0.0.1:8092/') + '?online';
const OUT = process.argv[2] || '.';
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const errs = [];
const open = async name => {
  const page = await (await browser.newContext({ viewport: { width: 480, height: 270 } })).newPage();
  page.on('console', m => { if (m.type() === 'error' && !m.text().includes('ReadPixels') && !m.text().startsWith('Failed to load resource')) errs.push(`${name}: ${m.text().slice(0, 200)}`); });
  page.on('pageerror', e => errs.push(`${name} PAGEERROR ${String(e).slice(0, 300)}`));
  page.on('response', r => r.status() >= 400 && errs.push(`${name}: ${r.status()} ${new globalThis.URL(r.url()).pathname}`));
  await page.addInitScript(() => { try { localStorage.setItem('gtamid.gfx', 'low'); localStorage.setItem('gtamid.lang', 'ru'); } catch {} });
  await page.goto(URL, { waitUntil: 'load' });
  return page;
};
const [a, b] = [await open('a'), await open('b')];
const wait = (page, fn, secs = 240) => page.waitForFunction(fn, null, { timeout: secs * 1000, polling: 500 });
for (const p of [a, b]) await wait(p, () => window.game && window.game.net && window.game.net.link.id > 0);
console.log('both are in:', await a.evaluate(() => window.game.net.link.name), '/', await b.evaluate(() => window.game.net.link.name));
for (const p of [a, b]) await wait(p, () => window.game.net.drawn.size === 1 && [...window.game.net.drawn.values()][0].hero.root.visible);
console.log('each draws the other');

// her task, the room's word (shared/quests.js): its line on the screen, as alone; the elder stands in the online world
const task = p => p.evaluate(() => { const g = window.game, box = document.getElementById('quest'), q = g.sim.quests; return { line: box.hidden ? '' : box.textContent, task: q.now && q.now.id, got: q.got, given: q.given, wire: g.net.link.quest, elder: !!(g.npcs.people && g.npcs.people.elder) }; });
for (const p of [a, b]) await wait(p, () => !document.getElementById('quest').hidden);
const [ta, tb] = [await task(a), await task(b)];
console.log('her task: a', JSON.stringify(ta), 'b', JSON.stringify(tb));
console.log(ta.line && tb.line && ta.task === 'hope' && ta.elder ? 'ok: both pages show her task, the elder stands' : 'NO TASK LINE, or no elder');
await a.screenshot({ path: `${OUT}/duel-task-a.jpg`, type: 'jpeg', quality: 75 });

// the first walks a few metres off and turns to the second; then shoots, again and again
const state = p => p.evaluate(() => { const s = window.game.sim, o = [...window.game.net.link.others.values()][0]; return { me: [s.hero.x, s.hero.z].map(v => +v.toFixed(1)), hp: Math.round(s.hero.hp), other: o && [o.at.x, o.at.z].map(v => +v.toFixed(1)), otherHp: o && Math.round(o.view.hero.hp), hits: s.monsters.hits.length, fixes: window.game.net.link.stats.fixes, line: window.game.net.shown }; });
await a.evaluate(() => { window.game.input.locked = true; window.game.input.held.add('KeyS'); });
await a.waitForTimeout(4000);
await a.evaluate(() => window.game.input.held.delete('KeyS'));
// PvP off as they come in: her arrows fly through him (rivals.js stepPvp); then both press P, and they land
const shootAt = () => a.evaluate(() => { const s = window.game.sim, o = [...window.game.net.link.others.values()][0]; window.game.cam.yaw = Math.atan2(o.at.x - s.hero.x, o.at.z - s.hero.z); window.game.input.pressed.add('Mouse0'); });
const peace = await state(b);
for (let i = 0; i < 3; i++) (await shootAt(), await a.waitForTimeout(1500));
await a.waitForTimeout(2000);
const still = await state(b);
console.log(still.hp === peace.hp ? 'ok: PvP off, her arrows did not hurt him' : `HURT WITH PvP OFF: ${peace.hp} -> ${still.hp}`);
const pvp = p => p.evaluate(() => ({ line: document.getElementById('pvp').textContent, mark: [...window.game.net.drawn.values()][0].name.textContent, red: [...window.game.net.drawn.values()][0].tag.classList.contains('pvp') }));
for (const p of [a, b]) await p.evaluate(() => { window.game.input.locked = true; window.game.input.pressed.add('KeyP'); });
for (const p of [a, b]) await wait(p, () => { const o = [...window.game.net.link.others.values()][0]; return o && o.pv && document.getElementById('pvp').textContent.includes('вкл ·'); });
await a.waitForTimeout(1500);
console.log('PvP on: a', JSON.stringify(await pvp(a)), 'b', JSON.stringify(await pvp(b)));
await a.screenshot({ path: `${OUT}/duel-pvp-a.jpg`, type: 'jpeg', quality: 75 });
await b.screenshot({ path: `${OUT}/duel-pvp-b.jpg`, type: 'jpeg', quality: 75 });
const before = await state(b);
for (let i = 0; i < 12; i++) {
  await a.evaluate(() => { const s = window.game.sim, o = [...window.game.net.link.others.values()][0]; window.game.cam.yaw = Math.atan2(o.at.x - s.hero.x, o.at.z - s.hero.z); window.game.input.pressed.add('Mouse0'); });
  await a.waitForTimeout(1500);
}
await a.waitForTimeout(3000);
const [sa, sb] = [await state(a), await state(b)];
console.log('a:', JSON.stringify(sa));
console.log('b:', JSON.stringify(sb), 'her health before:', before.hp);
await a.screenshot({ path: `${OUT}/duel-a.jpg`, type: 'jpeg', quality: 75 });
await b.screenshot({ path: `${OUT}/duel-b.jpg`, type: 'jpeg', quality: 75 });
console.log(sb.hp < before.hp && sa.hits > 0 ? 'ok: the second was hit, and the first was told' : 'NOT HIT');

// the room's creatures: both pages know and draw them; the first shoots at the nearest, and its health drops on both
const beasts = p => p.evaluate(() => { const g = window.game, L = g.net.link, last = L.snaps.at(-1); return { known: last ? last.all.size : 0, bodies: g.sim.monsters.near.filter(m => m.id < 0).length, drawn: [...g.monsterViews.views.keys()].filter(k => k < 0).length }; });
console.log('creatures a:', JSON.stringify(await beasts(a)), 'b:', JSON.stringify(await beasts(b)));
const aim = () => a.evaluate(() => {
  const g = window.game, h = g.sim.hero, m = g.sim.monsters.near.filter(o => o.id < 0 && !o.dead).sort((p, q) => Math.hypot(p.x - h.x, p.z - h.z) - Math.hypot(q.x - h.x, q.z - h.z))[0];
  if (!m) return null;
  g.cam.yaw = Math.atan2(m.x - h.x, m.z - h.z);
  g.input.pressed.add('Mouse0');
  return { id: m.id, kind: m.kind, far: +Math.hypot(m.x - h.x, m.z - h.z).toFixed(1), hp: m.hp, max: m.max };
});
const first = await aim();
console.log('the first shoots at:', JSON.stringify(first));
for (let i = 0; first && i < 8; i++) (await a.waitForTimeout(1500), await aim());
await a.waitForTimeout(3000);
const hpOf = (p, id) => p.evaluate(id => { const m = window.game.net.link.snaps.at(-1).all.get(id); return m ? m.hp : null; }, id);
const [ha, hb] = first ? [await hpOf(a, first.id), await hpOf(b, first.id)] : [null, null];
console.log('its health on the pages:', ha, hb, first && (ha === null || ha < first.max) && ha === hb ? 'ok: the creature was hit, one health on both pages' : 'CREATURE NOT HIT, or two healths');
await a.screenshot({ path: `${OUT}/duel-beasts-a.jpg`, type: 'jpeg', quality: 75 });
await b.screenshot({ path: `${OUT}/duel-beasts-b.jpg`, type: 'jpeg', quality: 75 });

// (PvP back off for the rest: the first presses P, and it goes off after its wait)
await a.evaluate(() => window.game.input.pressed.add('KeyP'));
await a.waitForTimeout(1500);
console.log('PvP going off: a', JSON.stringify(await pvp(a)));

// the cars: the first calls hers with C; both pages have it and draw it; she gets in (F) and drives off: the second
// sees it go, and her at its wheel (her model is not drawn)
const cars = p => p.evaluate(() => { const g = window.game, s = g.sim, o = [...g.net.link.others.values()][0], c = s.car, t = s.cars.find(q => q.theirs); return { mine: c && [c.x, c.z].map(v => +v.toFixed(1)), inCar: s.hero.inCar, theirs: t && [t.x, t.z].map(v => +v.toFixed(1)), drawn: g.carViews.views.size, otherInCar: !!o && o.view.hero.inCar, otherShown: [...g.net.drawn.values()][0].hero.root.visible, fixes: g.net.link.stats.fixes }; });
// (C again and again: she may lie fallen from the creatures she shot at, or stand where a car has no room)
for (let i = 0; i < 30 && !(await a.evaluate(() => !!window.game.sim.car)); i++) {
  await a.evaluate(() => window.game.input.pressed.add('KeyC'));
  await a.waitForTimeout(2000);
}
console.log('C:', await a.evaluate(() => JSON.stringify(window.game.sim.events.slice(-3).map(e => e.kind))));
await wait(a, () => !!window.game.sim.car && window.game.carViews.views.size === 1);
await wait(b, () => window.game.sim.cars.some(c => c.theirs) && window.game.carViews.views.size === 1);
const parked = await cars(b);
console.log('the car came: a', JSON.stringify(await cars(a)), 'b', JSON.stringify(parked));
await a.evaluate(() => window.game.input.pressed.add('KeyF'));
await wait(a, () => window.game.sim.hero.inCar);
await a.evaluate(() => window.game.input.held.add('KeyW'));
await a.waitForTimeout(6000);
await a.evaluate(() => { window.game.input.held.delete('KeyW'); window.game.input.held.add('Space'); }); // (the handbrake: it stands)
await a.waitForTimeout(5000);
const [ca, cb] = [await cars(a), await cars(b)];
console.log('she drove: a', JSON.stringify(ca), 'b', JSON.stringify(cb));
const went = cb.theirs && Math.hypot(cb.theirs[0] - parked.theirs[0], cb.theirs[1] - parked.theirs[1]);
console.log(ca.inCar && went > 3 && cb.otherInCar && !cb.otherShown && Math.hypot(cb.theirs[0] - ca.mine[0], cb.theirs[1] - ca.mine[1]) < 3 ? `ok: both pages have her car, it went ${went.toFixed(1)} m on the second page, she is at its wheel` : 'THE CAR IS NOT SEEN, or did not go');
await a.screenshot({ path: `${OUT}/duel-car-a.jpg`, type: 'jpeg', quality: 75 });
await b.screenshot({ path: `${OUT}/duel-car-b.jpg`, type: 'jpeg', quality: 75 });
console.log('errors:', errs.length, errs.slice(0, 6));
await browser.close();
