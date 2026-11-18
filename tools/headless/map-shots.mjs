// Pictures of the map of the world (M, client/world-map.js) as a player uses it, by the mouse and the keys of a real
// page: M opens it on her, a drag moves it, the wheel at a camp zooms to the camp, the cursor over the camp's mark
// gives its card, the farthest zoom shows the island, M shuts it:  map-<name>.jpg in the folder given; it fails if
// the card does not name the camp and its creatures. Then the views the map's picture is judged by: Город Надежды,
// the farm and the orc camp nearest her, each far, in the middle and near (map-<place>-<zoom>.jpg; on the island
// each once its pictures are painted: map-paint.js). It also counts what a frame of the open map costs, and what
// painting the island's pictures costs.
// For an agent with no browser of the owner's at hand: a headless Chrome draws the game by software (SwiftShader), a
// frame a second or so. What it COUNTS is true, what it TIMES is not (the map's own ms are printed for comparison).
//   1. the game's server:   PORT=8201 node serve.js
//   2. this script:   URL=http://127.0.0.1:8201/ PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/map-shots.mjs [folder]
// (CANVAS2D=soft: the page's 2D canvases drawn without the software GL: a big picture with a filter on it may crash
// the page's renderer there)
import fs from 'node:fs';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = process.env.URL || 'http://127.0.0.1:8092/';
const OUT = process.argv[2] || 'tools/headless/out/map';
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', ...(process.env.CANVAS2D === 'soft' ? ['--disable-accelerated-2d-canvas'] : [])] });
const page = await browser.newPage({ viewport: { width: Number(process.env.W || 1280), height: Number(process.env.H || 720) } });
const errs = [];
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('ReadPixels')) errs.push(m.text().slice(0, 300)); });
page.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 400)));
await page.addInitScript(() => { try { localStorage.setItem('gtamid.gfx', 'low'); localStorage.setItem('gtamid.lang', 'ru'); } catch {} });
const t0 = Date.now();
await page.goto(URL, { waitUntil: 'load' });
await page.waitForFunction(() => window.game, null, { timeout: 300000 });
console.log('the game is built in', Date.now() - t0, 'ms');
const shot = async name => (await page.screenshot({ path: `${OUT}/map-${name}.jpg`, quality: 85, timeout: 180000 }), console.log('  shot', name)); // (a frame of a headless page may take long while the machine is busy)
const state = () => page.evaluate(() => { const g = window.game, m = g.worldMap, i = g.input; return { open: m.open, locked: i.locked, onMap: i.onMap, back: i.back, playing: i.playing, span: Math.round(m.span), follow: m.follow, cx: Math.round(m.view.cx), cz: Math.round(m.view.cz), card: m.card, tick: g.sim.tick }; });
const frames = (n = 3) => page.waitForFunction(k => (window.__f = (window.__f || 0) + 1) && false, null, { timeout: 1 }).catch(() => {}).then(() => page.waitForTimeout(n * 1100));

// the game takes the mouse as a click on the start screen does; a headless Chrome may refuse it: then the page's
// own flag is set, as the browser would set it
await page.mouse.click(640, 360);
await page.waitForTimeout(1500);
let s = await state();
if (!s.locked) {
  console.log('  (no pointer lock in this browser: the page is told it has it)');
  await page.evaluate(() => { window.game.input.locked = true; document.getElementById('start').hidden = true; });
}
// M: the map opens on her, the mouse is let go to it
await page.keyboard.press('KeyM');
await page.evaluate(() => { const i = window.game.input; if (i.onMap) i.locked = false; }); // (the browser lets the pointer go)
await frames(4);
s = await state();
console.log('  M:', JSON.stringify(s));
if (!s.open || !s.onMap || !s.playing) throw new Error('M did not open the map with the mouse let go to it');
await shot('open');

// a drag with the left button: the map follows the cursor
const before = s;
await page.mouse.move(800, 450);
await page.mouse.down();
for (let k = 1; k <= 6; k++) await page.mouse.move(800 - 50 * k, 450 - 25 * k);
await frames(2);
await page.mouse.up();
s = await state();
console.log('  drag 300, 150 px:', JSON.stringify({ from: [before.cx, before.cz], to: [s.cx, s.cz], follow: s.follow }));
await shot('drag');

// the farthest: the whole island; then the wheel at the nearest orc camp she sees zooms to it
await page.keyboard.press('Space');
for (let k = 0; k < 4; k++) await page.keyboard.press('Minus');
await frames(4);
await shot('far');
const camp = await page.evaluate(() => {
  const g = window.game, m = g.worldMap, v = m.view, h = g.sim.hero;
  let best = null;
  for (const p of m.marks) if (p.k === 'pack' && m.camps.get(`${p.x},${p.z}`) === 'orc-camp') if (!best || Math.hypot(p.x - h.x, p.z - h.z) < Math.hypot(best.x - h.x, best.z - h.z)) best = p;
  return best && { x: best.x, z: best.z, sx: Math.round(v.w / 2 + (best.x - v.cx) * v.s), sy: Math.round(v.h / 2 + (best.z - v.cz) * v.s), kind: best.kind, lv: best.lv };
});
if (!camp) throw new Error('no orc camp is marked on the map');
// (the world's point under the cursor, which the zoom must keep under it)
const under = await page.evaluate(c => { const v = window.game.worldMap.view; return [v.cx + (c.sx - v.w / 2) / v.s, v.cz + (c.sy - v.h / 2) / v.s]; }, camp);
console.log('  the nearest orc camp:', JSON.stringify(camp));
await page.mouse.move(camp.sx, camp.sy);
for (let k = 0; k < 10; k++) (await page.mouse.wheel(0, -100), await page.waitForTimeout(150));
await frames(5);
const after = await page.evaluate(([c, u]) => { const v = window.game.worldMap.view; return { span: Math.round(window.game.worldMap.span), camp: [v.w / 2 + (c.x - v.cx) * v.s, v.h / 2 + (c.z - v.cz) * v.s], under: [v.w / 2 + (u[0] - v.cx) * v.s, v.h / 2 + (u[1] - v.cz) * v.s] }; }, [camp, under]);
console.log('  zoomed to it:', JSON.stringify(after), '— the point that was under the cursor is', Math.hypot(after.under[0] - camp.sx, after.under[1] - camp.sy).toFixed(3), 'px off it');
// the cursor on the camp's mark: its card
await page.mouse.move(Math.round(after.camp[0]) + 3, Math.round(after.camp[1]) + 2);
await frames(3);
s = await state();
console.log('  the card:', JSON.stringify(s.card));
await shot('camp');
if (!s.card || s.card.title !== 'Лагерь орков' || !s.card.lines.some(l => l.startsWith('Орк'))) throw new Error('the card does not name the orc camp and its creatures');
// a step further (−): the camps' and the landmarks' names are written by their marks
await page.mouse.move(5, 5);
await page.keyboard.press('Minus');
await frames(4);
await shot('names');
// the start town's badge, and the nearest dungeon's door: their cards
const cardAt = async (name, find) => {
  const at = await page.evaluate(find);
  await frames(3);
  const p = await page.evaluate(c => { const v = window.game.worldMap.view; return [Math.round(v.w / 2 + (c.x - v.cx) * v.s), Math.round(v.h / 2 + (c.z - v.cz) * v.s)]; }, at);
  await page.mouse.move(p[0] + 2, p[1] - 2);
  await frames(3);
  const c = (await state()).card;
  console.log(`  the ${name}'s card:`, JSON.stringify(c));
  await shot(name);
  if (!c) throw new Error(`the ${name} has no card under the cursor`);
  return c;
};
await cardAt('town', () => { const g = window.game, s = g.sim.world.sites.find(q => q.kind === 'start'); g.worldMap.home(); return { x: s.x, z: s.z }; });
// (the doors stand kilometres apart: from further off, 7 km across)
for (let k = 0; k < 3; k++) await page.keyboard.press('Minus');
await cardAt('door', () => {
  const g = window.game, m = g.worldMap, h = g.sim.hero, doors = m.places.filter(p => p.k === 'door').sort((a, b) => Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(b.x - h.x, b.z - h.z));
  m.home();
  return doors[0];
});
// the open map's frame: ms of its own update (the page's counter), over some frames
const costs = () => page.evaluate(async () => {
  const m = window.game.worldMap, out = [];
  for (let k = 0; k < 8; k++) (await new Promise(r => requestAnimationFrame(r)), out.push(m.cost));
  return out;
});
const cost = await costs();
console.log('  the open map\'s own ms a frame (software 2D here):', cost.map(c => c.toFixed(2)).join(' '));
// the views the picture is judged by: the start town, the farm and the orc camp nearest her; far, middle, near (and
// nearer, where the map goes nearer)
const spots = await page.evaluate(() => {
  const g = window.game, W = g.sim.world, h = g.sim.hero;
  const nearest = kind => ((W.kits && W.kits.sets) || []).filter(s => s.kind === kind).sort((a, b) => Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(b.x - h.x, b.z - h.z))[0];
  const town = (W.sites || []).find(s => s.kind === 'start');
  return [['town', town], ['farm', nearest('farm')], ['camp', nearest('orc-camp')]].filter(([, p]) => p).map(([name, p]) => ({ name, x: Math.round(p.x), z: Math.round(p.z) }));
});
const near = await page.evaluate(() => { const m = window.game.worldMap; for (let k = 0; k < 9; k++) m.zoom(-1); return Math.round(Math.exp(m.lsTo)); }); // (the nearest the map goes)
const views = [['far', 7000], ['middle', 1300], ['near', 600], ...(near < 600 ? [['nearest', near]] : [])];
for (const s of spots)
  for (const [zoom, span] of views) {
    await page.evaluate(([x, z, span]) => { const m = window.game.worldMap; m.follow = false; m.pin = null; m.cx = x; m.cz = z; m.ls = m.lsTo = Math.log(span); }, [s.x, s.z, span]);
    await frames(1);
    // (the island's pictures this view wants, painted now whole: a headless page has a frame a second, the map paints a few ms of one)
    const painting = await page.evaluate(() => {
      const P = window.game.worldMap.isle;
      if (!P) return null;
      const n = P.painted, ms = P.spent, t0 = performance.now();
      while (P.queue.length) P.work(1000);
      return { pictures: P.painted - n, ms: Math.round(P.spent - ms), wall: Math.round(performance.now() - t0) };
    });
    await frames(1);
    const shown = await costs();
    console.log(`  ${s.name} ${zoom} (${span} m across, ${s.x}, ${s.z}): painted`, JSON.stringify(painting), '— then a frame of the open map', (shown.reduce((a, b) => a + b, 0) / shown.length).toFixed(2), 'ms');
    await shot(`${s.name}-${zoom}`);
  }
await page.evaluate(() => window.game.worldMap.home());
// M again: the map shuts and the mouse is asked back for the game
await page.keyboard.press('KeyM');
await frames(2);
s = await state();
console.log('  M again:', JSON.stringify({ open: s.open, locked: s.locked, back: s.back, playing: s.playing }));
await shot('shut');
console.log(errs.length ? 'page errors:\n' + errs.join('\n') : 'no page errors');
await browser.close();
