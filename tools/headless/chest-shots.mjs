// Pictures of the island's chests (shared/chests.js, client/chests-view.js, client/chest-feed.js) and what the video
// card is given while one opens, for an agent with no browser of the owner's (a headless Chrome draws by software:
// its counts are true, its times not). chest-<name>.jpg in the folder given:
//   near, hint, afar   the first chest by where she starts, shut: from 5 m, by it (the F hint), from 30 m
//   lid, burst, fly, feed   it opens (F): the lid and the beam, the lights out of it, the lights flying to her, the list on the right
//   row, row-open, row-feed   a chest of each rarity side by side (put by hand), shut and opening
// and two lines of counts: shaders built, pictures and shapes sent up in two seconds with nothing done and in the two
// seconds of an opening (no shader in the second: an opening is the first sight of nothing; texSubImage2D is the bones
// of her model, every frame; bufferData is the map built round her, in both lines).
//   1. the game's server:   PORT=8231 node serve.js
//   2. this script:   URL=http://127.0.0.1:8231/ PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/chest-shots.mjs [folder] [low|mid|high|ultra]
//      (ONLY=shut: the first three pictures and no more)
//   3. the sheet:     python3 tools/headless/chest-sheet.py [folder]
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = process.env.URL || 'http://127.0.0.1:8092/';
const OUT = process.argv[2] || '.', GFX = process.argv[3] || 'high';
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 800, height: 450 } });
const errs = [];
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('ReadPixels')) errs.push(m.text().slice(0, 300)); });
page.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 400)));
await page.addInitScript(gfx => {
  try { localStorage.setItem('gtamid.gfx', gfx); localStorage.setItem('gtamid.lang', 'ru'); } catch {}
  const P = WebGL2RenderingContext.prototype, S = (window.__gl = {});
  for (const name of ['compileShader', 'linkProgram', 'bufferData', 'texImage2D', 'texSubImage2D', 'texStorage2D']) {
    const f = P[name];
    P[name] = function (...a) { S[name] = (S[name] || 0) + 1; if (name === 'bufferData' && a[1] && a[1].byteLength) S.kb = (S.kb || 0) + a[1].byteLength / 1024; return f.apply(this, a); };
  }
  // the page's time is this script's: SLOW steps of the game a frame (a headless frame takes a second), 0: it stands
  const raf = window.requestAnimationFrame.bind(window);
  let fake = 0;
  window.SLOW = 3;
  window.requestAnimationFrame = cb => raf(() => { fake += (window.SLOW * 1000) / 60 + (window.SLOW ? 0.01 : 0); cb(fake); });
}, GFX);
await page.goto(URL, { waitUntil: 'load' });
await page.waitForFunction(() => window.game, null, { timeout: 300000 });
await page.evaluate(() => {
  const g = window.game, s = g.sim, W = s.world, h = s.hero;
  g.input.locked = true;
  for (const id of ['start', 'keys', 'talk', 'quest']) { const el = document.getElementById(id); if (el) el.style.display = 'none'; }
  s.raid.next = Infinity; s.life = Infinity; s.monsters.packs = []; s.monsters.loose = [];
  // the chest nearest to where she starts with level open ground before it (the picture's, not a rule of the game)
  const open = (x, z) => !W.col.blocked(x, z) && W.slopeAt(x, z).s < 0.12 && W.waterAt(x, z) < W.groundAt(x, z);
  const all = s.chests.pool.near(h.x, h.z, 900, 0).sort((a, b) => Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(b.x - h.x, b.z - h.z));
  const clear = c => [2, 5, 9, 14, 20, 30].every(d => open(c.x + Math.sin(c.yaw) * d, c.z + Math.cos(c.yaw) * d));
  window.chest = all.find(c => clear(c) && W.biomeW(c.x + Math.sin(c.yaw) * 6, c.z + Math.cos(c.yaw) * 6).forest < 0.2) || all.find(clear) || all[0]; // (out of the thick forest, if one is)
  // she stands `d` m before the chest (`side` m aside), looking at it; the camera, behind her, is turned `turn` rad off
  // that line: she does not stand between it and the chest
  window.put = (d, pitch = 0.22, c = window.chest, side = 0, turn = 0.32) => {
    const x = c.x + Math.sin(c.yaw) * d + Math.cos(c.yaw) * side, z = c.z + Math.cos(c.yaw) * d - Math.sin(c.yaw) * side, yaw = Math.atan2(c.x - x, c.z - z);
    Object.assign(h, { inCar: false, x, z, y: W.floorAt(x, z, 1e9), vx: 0, vz: 0, vy: 0, air: false, yaw, safe: 1e9, dead: 0 });
    g.cam.yaw = yaw + turn; g.cam.pitch = pitch;
  };
  window.put(4.5);
});
// (the island's own things go on being drawn for the first time for minutes: firstSight; the counts below are set
// against the same two seconds with no opening, taken just before)
await page.waitForFunction(() => window.game.sim.tick > 150 && window.game.chestsView.ready && window.game.chestsView.warm === 0, null, { timeout: +(process.env.WAIT || 600000) });
// the game goes on to a step, then stands while the picture is taken
const until = async tick => { await page.evaluate(() => (window.SLOW = 4)); await page.waitForFunction(t => window.game.sim.tick >= t, tick, { timeout: 600000 }); await page.evaluate(() => (window.SLOW = 0)); await page.waitForTimeout(2500); };
const shot = async name => { await page.screenshot({ path: `${OUT}/chest-${name}.jpg`, quality: 88, timeout: 240000 }); console.log('shot', name); };
const tick = () => page.evaluate(() => window.game.sim.tick);
const info = await page.evaluate(() => { const c = window.chest, h = window.game.sim.hero, S = window.game.sim.world.start; return { by: c.by, rare: c.rare, lv: c.lv, fromStart: Math.round(Math.hypot(c.x - S.x, c.z - S.z)), dx: Math.round(c.x - S.x), dz: Math.round(c.z - S.z), list: window.game.sim.chests.list.length, y: h.y }; });
console.log('the chest:', JSON.stringify(info));
await until((await tick()) + 40);
await shot('near');
await page.evaluate(() => window.put(30, 0.1, window.chest, 0, 0.12));
await until((await tick()) + 50);
await shot('afar');
await page.evaluate(() => window.put(2.3, 0.3, window.chest, 0, 0.45));
await until((await tick()) + 40);
await shot('hint');
if (process.env.ONLY === 'shut') { console.log(errs.length ? 'errors:\n' + errs.join('\n') : 'no errors'); await browser.close(); process.exit(0); } // (only the shut chest's three pictures)
// two seconds with nothing done, counted: what the map itself sends up meanwhile
const zero = () => page.evaluate(() => { for (const k in window.__gl) window.__gl[k] = 0; });
const counts = () => page.evaluate(() => ({ ...window.__gl, kb: Math.round(window.__gl.kb || 0) }));
await zero();
await until((await tick()) + 130);
console.log(`GL with nothing done (${GFX}):`, JSON.stringify(await counts()));
// the opening, counted: F, then two seconds of the game
const t0 = await tick();
await zero();
await page.evaluate(() => window.game.input.pressed.add('KeyF'));
for (const [name, at] of [['lid', 14], ['burst', 34], ['fly', 52], ['feed', 80]]) { await until(t0 + at); await shot(name); }
await until(t0 + 130);
const gl = { ...(await counts()), opened: await page.evaluate(() => window.game.sim.events.filter(e => e.kind === 'chest').length) };
console.log(`GL in the opening (${GFX}):`, JSON.stringify(gl));
// a chest of each rarity side by side, put by hand (the picture's: the game has one a square), shut, then opened
await page.evaluate(() => {
  const g = window.game, s = g.sim, W = s.world, c = window.chest;
  const right = { x: Math.cos(c.yaw), z: -Math.sin(c.yaw) }, ahead = { x: Math.sin(c.yaw), z: Math.cos(c.yaw) };
  s.chests.pool = null; // (the list is this script's now)
  window.row = [0, 1, 2, 3].map(r => { const x = c.x + ahead.x * 6 + right.x * (r - 1.5) * 2.2, z = c.z + ahead.z * 6 + right.z * (r - 1.5) * 2.2; return { ...c, id: 9000 + r, rare: r, x, z, y: W.floorAt(x, z, 1e9), yaw: c.yaw }; });
  s.chests.list = window.row;
  window.put(13.5, 0.2, c, 0, 0);
});
await until((await tick()) + 50);
await shot('row');
const t1 = await tick();
await page.evaluate(() => {
  const s = window.game.sim, L = s.loot;
  const got = r => [{ what: 'xp', v: 40 * (r + 1) }, ...Array.from({ length: 1 + (r > 1) }, (_, i) => { const it = L.roll(Math.min(5, r + 1 + i), 12); return { what: 'item', name: ['Меч', 'Щит', 'Шлем', 'Плащ', 'Кольцо'][r + i], tier: it.tier }; }), { what: 'cube', tier: Math.min(5, r + 1) }, ...(r === 3 ? [{ what: 'card', name: 'Волк', tier: 1 }] : [])];
  for (const c of window.row) s.tell('chest', { id: c.id, rare: c.rare, x: c.x, y: c.y, z: c.z, got: got(c.rare) });
  s.chests.list = [];
});
await until(t1 + 26);
await shot('row-open');
await until(t1 + 70);
await shot('row-feed');
console.log(errs.length ? 'errors:\n' + errs.join('\n') : 'no errors');
await browser.close();
