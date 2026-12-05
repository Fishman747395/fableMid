// The farm zone of the auto-battle in the real page (client/map-zone.js paints it on the map of the world, M;
// shared/autobattle-zone.js plays in it), pictures for an agent with no browser of the owner's (see shots.mjs for how a
// headless Chrome draws the game), one page at a time:
//   map      the map as M opens it (zone-map-open.jpg), the brush chosen by a click on its button and a zone scribbled
//            with the real mouse round the packs nearest her (zone-map-painted.jpg), the eraser across it
//            (zone-map-erased.jpg); the page loaded again: the zone is there (zone-map-reload.jpg)
//   farm     the auto-battle turned on with that zone, the game run on 15 game minutes by its own keys (nothing drawn
//            meanwhile): the picture as she fights in it (zone-farm.jpg), and the map with her way of those minutes
//            drawn over it by this script (zone-track-zone.jpg)
//   free     the same heroine, the same place, the same minutes with no zone (zone-track-free.jpg: her usual life)
//   phone    a phone held sideways (844×390): the map from the pause's menu, the bar and its buttons on the screen, a
//            finger's stroke paints (zone-phone.jpg)
//   1. PORT=8231 node serve.js
//   2. PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs URL=http://127.0.0.1:8231/ node tools/headless/farm-zone-shots.mjs [folder] [map,farm,free,phone]
// BARE=1: only zone-map-open.jpg, on a build that has no zone yet (the «before» picture of the map).
// Each check prints ok/FAIL; the exit code is the number of FAILs.
import fs from 'node:fs';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = process.env.URL || 'http://127.0.0.1:8092/';
const OUT = process.argv[2] || 'tools/headless/out/farm-zone', PART = process.argv[3] || 'map,farm,free,phone', BARE = !!process.env.BARE;
const MINUTES = Number(process.env.MINUTES || 15), SPAN = 900; // m across the screen's shorter side in the pictures of the map
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
let fails = 0;
const errs = [];
const check = (ok, what) => (console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}`), ok || fails++);
const open = async (name, ctx, keep = null) => {
  const context = keep || (await browser.newContext(ctx));
  const page = await context.newPage();
  page.on('console', m => { if (m.type() === 'error' && !m.text().includes('ReadPixels') && !m.text().startsWith('Failed to load resource')) errs.push(`${name}: ${m.text().slice(0, 200)}`); });
  page.on('pageerror', e => errs.push(`${name} PAGEERROR ${String(e).slice(0, 300)}`));
  await page.addInitScript(() => {
    try { localStorage.setItem('gtamid.gfx', 'medium'); localStorage.setItem('gtamid.lang', 'ru'); sessionStorage.setItem('gtamidfable.chosen', '1'); } catch {}
    // (the made clock: a step of the Sim a frame, whatever the real time)
    const raf = window.requestAnimationFrame.bind(window);
    let fake = 0, lastReal = -1;
    window.requestAnimationFrame = cb => raf(real => { if (real !== lastReal) (fake += 1000 / 60 + 0.01), (lastReal = real); cb(fake); });
  });
  await page.goto(URL + '?map=island', { waitUntil: 'load' });
  await page.waitForFunction(() => window.game, null, { timeout: 300000, polling: 500 });
  await page.evaluate(() => (document.head.appendChild(document.createElement('style')).textContent = '#classes, #classNote, #keys { visibility: hidden }'));
  await page.evaluate(() => (window.game.talk.play = () => {})); // (no talks: the game is run on in jumps)
  return { page, context };
};
const frames = (page, n) => page.evaluate(n => new Promise(done => { let k = 0; const f = () => (++k >= n ? done() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
const shot = async (page, name) => (await page.screenshot({ path: `${OUT}/${name}.jpg`, type: 'jpeg', quality: 86, timeout: 180000 }), console.log(`  ${name}.jpg`));

// Her place for the pictures: the packs she may fight thickest within 150 m of a place (as tools/autobattle-test.js
// farmAt), she of level 8 and 220 m from its middle, clear of the developer's test field. The same in every part.
const place = page => page.evaluate(async () => {
  const g = window.game, s = g.sim, h = s.hero, W = s.world, flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const { sees, setLevel } = await import('/shared/progress.js'), { bossPack, SafeWays } = await import('/shared/autobattle-safe.js');
  if (h.lvl < 8) setLevel(s, 8); // (as the test's heroine: tools/autobattle-test.js)
  const ok = p => p.y === undefined && !bossPack(p) && !p.dummy && !p.test && sees(s, p.tier) && p.lv <= h.lvl + 1 && p.lv >= h.lvl - 3;
  let best = null, bn = 0;
  for (const p of W.packs) {
    if (!ok(p) || flat(p, h) > 2500 || flat(p, h) < 300) continue;
    const n = W.packs.filter(q => ok(q) && flat(p, q) < 150).length;
    if (n > bn) (bn = n), (best = p);
  }
  const ways = new SafeWays(W), from = [0, 1, 2, 3, 4, 5, 6, 7].map(k => ({ x: best.x + 220 * Math.cos((k * Math.PI) / 4), z: best.z + 220 * Math.sin((k * Math.PI) / 4) })).find(p => ways.free(Math.round(p.x / 2), Math.round(p.z / 2)) && !W.packs.some(q => q.test && flat(q, p) < 250));
  Object.assign(h, { x: from.x, z: from.z, y: W.surfaceAt(from.x, from.z) + 0.05, vx: 0, vz: 0 });
  return { x: best.x, z: best.z, packs: bn, lvl: h.lvl };
});
// M as the key opens it (a headless page has no pointer lock to let go: the page's own flags, as map-shots.mjs)
const openMap = async (page, at, span = SPAN) => {
  await page.evaluate(() => { const i = window.game.input; i.locked = true; document.getElementById('start').hidden = true; });
  await page.keyboard.press('KeyM');
  await page.evaluate(() => { const i = window.game.input; if (i.onMap) i.locked = false; });
  await frames(page, 3);
  await page.evaluate(([at, span]) => { const m = window.game.worldMap; m.follow = false; m.pin = null; m.cx = at.x; m.cz = at.z; m.ls = m.lsTo = Math.log(span); }, [at, span]);
  await frames(page, 6);
  // (the island's finer pictures are painted a few ms a frame: until those of this view are there)
  for (let k = 0; k < 40; k++) {
    if (await page.evaluate(() => { const m = window.game.worldMap; return !m.isle || !m.isle.queue.length; })) break;
    await frames(page, 10);
  }
  await frames(page, 20);
};
const toPx = (page, pts) => page.evaluate(pts => { const v = window.game.worldMap.view; return pts.map(p => [v.w / 2 + (p.x - v.cx) * v.s, v.h / 2 + (p.z - v.cz) * v.s]); }, pts);
// a scribble of the real mouse over a round of the map: rows across it, as a hand fills a shape with a marker
const scribble = async (page, at, r) => {
  const rows = [];
  for (let k = -3; k <= 3; k++) {
    const dz = (k / 3.6) * r, half = Math.sqrt(Math.max(0, r * r - dz * dz)) * (0.86 + 0.1 * Math.sin(k * 2.3)), a = { x: at.x - half, z: at.z + dz + 6 * Math.sin(k) }, b = { x: at.x + half, z: at.z + dz - 5 * Math.cos(k) };
    rows.push(k % 2 ? [b, a] : [a, b]);
  }
  for (const row of rows) {
    const [[x0, y0], [x1, y1]] = await toPx(page, row);
    await page.mouse.move(x0, y0);
    await page.mouse.down();
    for (let i = 1; i <= 8; i++) await page.mouse.move(x0 + ((x1 - x0) * i) / 8, y0 + ((y1 - y0) * i) / 8 + 3 * Math.sin(i * 1.7));
    await page.mouse.up();
  }
};
// the game run on by the auto-battle's own keys (as the page's step loop takes them), her place noted every second
const run = (page, mins) => page.evaluate(mins => {
  const g = window.game, s = g.sim, h = s.hero, track = [];
  for (let n = 0; n < mins * 3600; n++) {
    if (g.talk.on) g.talk.end(), g.talk.stop();
    s.step(g.input.take(g.cam.yaw));
    if (n % 60 === 0) track.push([Math.round(h.x), Math.round(h.z)]);
  }
  const b = g.auto.bot, R = b.report();
  return { track, kills: R.kills, lvl: h.lvl, deaths: R.deaths, stays: R.stays.length, moves: R.counts.moves, side: R.side, main: R.main, t: Object.fromEntries(Object.entries(R.t).map(([k, v]) => [k, Math.round(v)])), notes: b.notes.map(o => o.kind) };
}, mins);
// her way of those minutes over the open map (this script's drawing, not the game's): a line, a dot where she began
const drawTrack = (page, track) => page.evaluate(track => {
  const v = window.game.worldMap.view, c = document.createElement('canvas');
  c.id = 'trackShot';
  c.width = innerWidth;
  c.height = innerHeight;
  c.style.cssText = 'position:fixed;inset:0;z-index:24;pointer-events:none';
  document.body.append(c);
  const g = c.getContext('2d'), px = p => [v.w / 2 + (p[0] - v.cx) * v.s, v.h / 2 + (p[1] - v.cz) * v.s];
  for (const [w, col] of [[6, '#000c'], [3, '#35e0ff']]) {
    g.beginPath();
    track.forEach((p, i) => { const [x, y] = px(p), far = i && Math.hypot(p[0] - track[i - 1][0], p[1] - track[i - 1][1]) > 60; g[i && !far ? 'lineTo' : 'moveTo'](x, y); });
    g.lineWidth = w;
    g.lineJoin = g.lineCap = 'round';
    g.strokeStyle = col;
    g.stroke();
  }
  const [x0, y0] = px(track[0]);
  g.beginPath();
  g.arc(x0, y0, 7, 0, 7);
  g.fillStyle = '#fff';
  g.fill();
  g.lineWidth = 3;
  g.strokeStyle = '#000';
  g.stroke();
}, track);

const DESK = { viewport: { width: 1280, height: 720 } };
if (BARE) {
  const { page } = await open('bare', DESK);
  const at = await place(page);
  await openMap(page, at);
  await shot(page, 'zone-map-open');
  await browser.close();
  process.exit(0);
}

if (PART.includes('map') || PART.includes('farm')) {
  console.log('a computer, 1280×720, alone on the big island: the zone painted on the map');
  let { page, context } = await open('map', DESK);
  const at = await place(page);
  console.log(`  the place: ${at.packs} packs of her level (${at.lvl}) within 150 m of ${Math.round(at.x)}, ${Math.round(at.z)}`);
  await openMap(page, at);
  check(await page.evaluate(() => { const b = document.getElementById('zoneBar'); return !!b && !b.hidden && b.getBoundingClientRect().top >= 0 && !window.game.farm.stamps.length; }), 'M: the map with the zone\'s bar at its top, no zone yet');
  await shot(page, 'zone-map-open');
  // (the brush by a click on its button, then the scribble)
  await page.click('#zoneBar button:nth-of-type(1)');
  const v0 = await page.evaluate(() => ({ ...window.game.worldMap.view }));
  await scribble(page, at, 150);
  await page.mouse.move(...(await toPx(page, [{ x: at.x + 120, z: at.z - 150 }]))[0]);
  await frames(page, 4);
  const painted = await page.evaluate(() => ({ n: window.game.farm.stamps.length, tool: window.game.farm.tool, v: { ...window.game.worldMap.view }, on: window.game.auto.on, keys: window.game.input.pressed.size, kept: JSON.parse(localStorage.getItem('gtamidfable.zone.island') || '[]').length }));
  check(painted.tool === 'brush' && painted.n >= 15 && painted.n <= 200 && painted.kept === painted.n, `the brush's scribble over a round of 150 m: ${painted.n} rounds, kept in the browser`);
  check(Math.abs(painted.v.cx - v0.cx) < 1e-6 && Math.abs(painted.v.cz - v0.cz) < 1e-6 && !painted.keys, 'the strokes did not drag the map, nor were they her keys');
  await shot(page, 'zone-map-painted');
  if (PART.includes('map')) {
    // (the eraser across its middle, then that stroke painted again)
    await page.click('#zoneBar button:nth-of-type(2)');
    const [[ex0, ey0], [ex1, ey1]] = await toPx(page, [{ x: at.x - 30, z: at.z - 170 }, { x: at.x + 20, z: at.z + 170 }]);
    await page.mouse.move(ex0, ey0);
    await page.mouse.down();
    for (let i = 1; i <= 10; i++) await page.mouse.move(ex0 + ((ex1 - ex0) * i) / 10, ey0 + ((ey1 - ey0) * i) / 10);
    await page.mouse.up();
    await frames(page, 4);
    const erased = await page.evaluate(() => window.game.farm.stamps.length);
    check(erased < painted.n && erased > 0, `the eraser across it: ${erased} rounds of ${painted.n} left`);
    await shot(page, 'zone-map-erased');
    await page.click('#zoneBar button:nth-of-type(1)');
    await scribble(page, at, 150);
    await page.click('#zoneBar button:nth-of-type(1)'); // (the brush let go: the map is dragged again)
    await frames(page, 3);
    // (the page loaded again: the zone is there)
    const before = await page.evaluate(() => JSON.stringify(window.game.farm.stamps));
    await page.close();
    ({ page } = await open('map again', DESK, context));
    await place(page);
    await openMap(page, at);
    check((await page.evaluate(() => JSON.stringify(window.game.farm.stamps))) === before, 'the page loaded again: the same zone on the map');
    await shot(page, 'zone-map-reload');
  }
  if (PART.includes('farm')) {
    // (the map shut, the auto-battle on: 15 game minutes in jumps, then drawn)
    await page.keyboard.press('KeyM');
    await page.evaluate(() => { const i = window.game.input; i.map = i.onMap = false; i.locked = true; });
    await frames(page, 5);
    await page.evaluate(() => window.game.auto.start());
    await page.waitForFunction(() => window.game.auto.bot, null, { timeout: 60000, polling: 200 });
    await frames(page, 10);
    const R = await run(page, MINUTES);
    const inside = await page.evaluate(track => { const Z = window.game.auto.bot.zone.Z; return track.filter(p => Z.has(p[0], p[1], 1)).length; }, R.track);
    console.log(`  ${MINUTES} game minutes with the zone: ${JSON.stringify({ ...R, track: R.track.length })}; ${inside} of ${R.track.length} seconds in it`);
    check(R.notes[0] === 'zone' && R.kills >= 2 * MINUTES && R.stays === 0 && R.side === 0 && inside >= R.track.length - 60, `she farms in the zone: ${R.kills} kills, ${inside} of ${R.track.length} seconds in it, no stay, no task`);
    // (to a moment of a fight, then a second and a half drawn: the line at the top)
    await page.evaluate(() => { const g = window.game, s = g.sim; for (let n = 0; n < 6000; n++) { s.step(g.input.take(g.cam.yaw)); const b = g.auto.bot; if (n % 6 === 0 && b.mode === 'fight' && b.act.kind === 'hunt') break; } });
    await frames(page, 90);
    const line = await page.evaluate(() => document.getElementById('auto').textContent);
    check(line.includes('зон'), `the auto-battle's line: «${line}»`);
    await shot(page, 'zone-farm');
    await page.evaluate(() => { const i = window.game.input; i.map = i.onMap = true; });
    await frames(page, 3);
    await openMapOn(page, at);
    await drawTrack(page, R.track);
    await frames(page, 3);
    await shot(page, 'zone-track-zone');
  }
  await page.close();
}

// (the map opened by the page's own switch while the auto-battle plays: a key of hers would take the hero back)
async function openMapOn(page, at) {
  await page.evaluate(([at, span]) => { const g = window.game, m = g.worldMap, i = g.input; i.map = i.onMap = true; i.locked = false; m.follow = false; m.pin = null; m.cx = at.x; m.cz = at.z; m.ls = m.lsTo = Math.log(span); }, [at, SPAN]);
  await frames(page, 8);
  await page.evaluate(([at, span]) => { const m = window.game.worldMap; m.follow = false; m.pin = null; m.cx = at.x; m.cz = at.z; m.ls = m.lsTo = Math.log(span); }, [at, SPAN]);
  for (let k = 0; k < 40; k++) {
    if (await page.evaluate(() => { const m = window.game.worldMap; return !m.isle || !m.isle.queue.length; })) break;
    await frames(page, 10);
  }
  await frames(page, 20);
}

if (PART.includes('free')) {
  console.log('the same heroine, place and minutes with no zone: her usual life');
  const { page } = await open('free', DESK);
  const at = await place(page);
  await page.evaluate(() => { const i = window.game.input; i.locked = true; document.getElementById('start').hidden = true; });
  await page.evaluate(() => window.game.auto.start());
  await page.waitForFunction(() => window.game.auto.bot, null, { timeout: 60000, polling: 200 });
  await frames(page, 10);
  const R = await run(page, MINUTES);
  console.log(`  ${MINUTES} game minutes with no zone: ${JSON.stringify({ ...R, track: R.track.length })}`);
  check(!R.notes.includes('zone') && R.stays >= 1, 'with no zone: her usual life (a stay, her tasks)');
  await openMapOn(page, at);
  await drawTrack(page, R.track);
  await frames(page, 3);
  await shot(page, 'zone-track-free');
  await page.close();
}

if (PART.includes('phone')) {
  console.log('a phone held sideways, 844×390: the map, the bar, a finger\'s stroke');
  const { page } = await open('phone', { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const at = await place(page);
  // (as the pause's menu opens it on a phone: the game is not hers to play meanwhile, its keys' buttons are away)
  await page.evaluate(() => { const i = window.game.input; i.locked = false; document.getElementById('start').hidden = true; i.openFree('map'); });
  await frames(page, 4);
  await page.evaluate(([at, span]) => { const m = window.game.worldMap; m.follow = false; m.pin = null; m.cx = at.x; m.cz = at.z; m.ls = m.lsTo = Math.log(span); }, [at, SPAN]);
  await frames(page, 30);
  const bar = await page.evaluate(() => { const b = document.getElementById('zoneBar'), r = b.getBoundingClientRect(), x = document.getElementById('touchShut'), q = x && !x.hidden ? x.getBoundingClientRect() : null; return { hidden: b.hidden, l: r.left, r: r.right, t: r.top, b: r.bottom, w: innerWidth, shut: q && q.left }; });
  check(!bar.hidden && bar.l >= 0 && bar.r <= bar.w && bar.t >= 0 && (!bar.shut || bar.r < bar.shut), `the bar on a phone's screen: ${JSON.stringify(bar)}`);
  await page.tap('#zoneBar button:nth-of-type(1)');
  const [[x0, y0], [x1, y1]] = await toPx(page, [{ x: at.x - 120, z: at.z }, { x: at.x + 120, z: at.z + 40 }]);
  // (a finger's stroke: the browser's own touches, as pointer events)
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] });
  for (let i = 1; i <= 8; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + ((x1 - x0) * i) / 8, y: y0 + ((y1 - y0) * i) / 8 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await frames(page, 6);
  const n = await page.evaluate(() => window.game.farm.stamps.length);
  check(n >= 3, `a finger's stroke with the brush: ${n} rounds`);
  await shot(page, 'zone-phone');
  await page.close();
}

if (errs.length) console.log('the page\'s errors:\n  ' + [...new Set(errs)].join('\n  '));
check(!errs.length, 'no error of the page');
await browser.close();
process.exit(fails);
