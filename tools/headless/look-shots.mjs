// Pictures of the game in each look of the picture (client/look.js: low, medium, high, ultra) at the same places,
// taken the SAME way every time: so two runs can be compared pixel by pixel (tools/headless/pixel-diff.py), and the
// looks side by side by the owner. For an agent with no browser of the owner's (see shots.mjs for how a headless
// Chrome draws the game: its counts are true, its timings are not).
//   1. the game's server:   MAP=world PORT=8095 node serve.js      (in the game's folder; any free port)
//      (MAP=world: these pictures stand on the old world's places; the plain server plays the island)
//   2. this script:         URL=http://127.0.0.1:8095/ PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/look-shots.mjs [folder] [a part of the pictures' names: only those]
// LOOK=low | medium | high | ultra: the look (the page's `?look=`; not said: what the page takes by itself, low).
// GFX=low | mid | high | ultra: the graphics setting (high if not said). SIZE=1280x720. JPG=1: .jpg, not .png.
// WAIT=0.3: the frames each place waits, times this (a quick look; by software a frame is a second or two).
//
// How a run is made the same as the last one. The page's clock is not the computer's but the frames' own: every
// frame is 1/60 s after the one before it, however long the software took to draw it; so the Sim takes one step a
// frame, and whatever is built «for so many ms a frame» is built whole. Math.random is seeded. A picture is taken at
// a frame's number, with the frames held while it is taken and while the next place is set. What is left to chance: the order files come in (a
// picture drawn before its texture came), so each place waits for many frames.
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = process.env.URL || 'http://127.0.0.1:8092/';
const OUT = process.argv[2] || '.', ONLY = process.argv[3] || '';
const [W, H] = (process.env.SIZE || '1280x720').split('x').map(Number), EXT = process.env.JPG ? 'jpg' : 'png', WAIT = Number(process.env.WAIT || 1);
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: W, height: H } });
const errs = [];
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('ReadPixels')) errs.push(m.text().slice(0, 200)); });
page.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 300)));
page.on('response', r => { if (r.status() >= 400) errs.push(`${r.status()} ${new globalThis.URL(r.url()).pathname}`); });
await page.addInitScript(gfx => {
  try { localStorage.setItem('gtamid.gfx', gfx); localStorage.setItem('gtamid.lang', 'ru'); } catch {}
  // the frames' own clock, and the frames held at a number
  // (the frames it took to build the game are not the same every run, files come when they come: from the frame
  // the game is built the clock starts anew, at `built` ms, later than any building takes)
  const C = (window.__clock = { frame: 0, hold: Infinity, held: [], ms: 1000 / 60, at: 0, built: 3600000 });
  const raf = window.requestAnimationFrame.bind(window);
  const now = () => C.at + C.frame * C.ms;
  const run = f => raf(() => { C.frame++; f(now()); });
  window.requestAnimationFrame = f => {
    if (window.game && C.hold === Infinity) Object.assign(C, { frame: 0, hold: 0, at: C.built }); // (the game is built: its frames wait for the first place)
    return (C.frame >= C.hold ? C.held.push(f) : run(f), 0);
  };
  C.go = hold => { C.hold = hold; for (const f of C.held.splice(0)) run(f); };
  performance.now = now;
  // (mulberry32: the same numbers every run)
  let s = 0x9e3779b9;
  Math.random = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}, process.env.GFX || 'high');
const t0 = Date.now(), look = process.env.LOOK ? `?look=${process.env.LOOK}` : '';
await page.goto(URL + look, { waitUntil: 'load' });
await page.waitForFunction(() => window.game, null, { timeout: 600000 });
console.log(`the game is built in ${((Date.now() - t0) / 1000).toFixed(0)} s (by software: the owner's video card is many times quicker); look: ${await page.evaluate(() => (window.game.look ? window.game.look.key : '(a page with no looks)'))}`);
await page.evaluate(() => {
  const g = window.game, s = g.sim, W = s.world;
  g.input.locked = true;
  document.head.appendChild(document.createElement('style')).textContent = '#start, #keys, #hud > * { visibility: hidden } #map { visibility: visible }'; // (a picture of the game, not of the words over it)
  s.raid.next = Infinity;
  window.H = W.home;
  window.flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  window.put = (x, z, yaw = 0, pitch = 0.1) => { Object.assign(s.hero, { inCar: false, x, z, y: W.surfaceAt(x, z), vx: 0, vz: 0, yaw, safe: 1e9, hp: s.loot.hpMax, dead: 0, air: false }); g.cam.yaw = yaw; g.cam.pitch = pitch; };
  window.to = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
});
// [name, what is set, frames to wait]
const shots = [
  // where she comes into the world: the square, the Palace of Culture before her
  ['start', () => { const st = window.H.start; window.put(st.x, st.z, st.yaw, 0.1); }, 240],
  // the same, the camera lifted to the tower's top: the sky, the haze up a tall house
  ['tower', () => { window.game.cam.pitch = -0.5; }, 60],
  // a street: by the parked car nearest to her that stands over 80 m off, looking along its street
  ['street', () => { const g = window.game, s = g.sim, st = window.H.start, c = s.cars.filter(k => k.lot !== undefined && window.flat(k, st) > 80).sort((a, b) => window.flat(a, st) - window.flat(b, st))[0];
      window.put(c.x - Math.sin(c.yaw) * 7 + Math.cos(c.yaw) * 2.5, c.z - Math.cos(c.yaw) * 7 - Math.sin(c.yaw) * 2.5, c.yaw - 0.2, 0.08); }, 300],
  // an avenue: on the pavement of the widest street within 400 m of her start, looking along it (the far haze)
  ['avenue', () => { const g = window.game, s = g.sim, W = s.world, st = window.H.start; let best = null;
      for (const rd of W.roads) if (rd.real) rd.pts.forEach((p, i) => { const d = Math.hypot(p[0] - st.x, p[1] - st.z); if (d < 400 && !rd.deck[i] && (!best || rd.w > best.rd.w || (rd.w === best.rd.w && d < best.d))) best = { rd, i, d }; });
      const { rd, i } = best, p = rd.pts[i], t = rd.tan[i], o = rd.w / 2 + 1.5; window.put(p[0] - t[1] * o, p[1] + t[0] * o, Math.atan2(t[0], t[1]), 0.06); }, 300],
  // a park: before the pack of the city nearest to where she starts
  ['park', () => { const g = window.game, s = g.sim, st = window.H.start, p = s.monsters.packs.filter(q => q.city === window.H.city.id).sort((a, b) => window.flat(a, st) - window.flat(b, st))[0], a = window.to(st, p); window.put(p.x - Math.sin(a) * 22, p.z - Math.cos(a) * 22, a, 0.1); }, 300],
  // her car from near, the camera low by its side: its paint and its glass
  ['car', () => { const g = window.game, s = g.sim, c = s.cars.find(k => k.hers), st = window.H.start; Object.assign(c, { ...window.H.car, vx: 0, vz: 0 }); c.y = s.world.groundAt(c.x, c.z);
      window.put(c.x + Math.sin(c.yaw + 2.2) * 3.4, c.z + Math.cos(c.yaw + 2.2) * 3.4, c.yaw + 2.2 + Math.PI + 0.5, 0.05); void st; }, 120],
  // the map (M)
  ['map', () => { const g = window.game, st = window.H.start; window.put(st.x, st.z, st.yaw); g.input.map = true; }, 60],
];
for (const [name, set, wait] of shots) {
  const frames = Math.ceil(wait * WAIT);
  if (ONLY && !name.includes(ONLY)) continue;
  const at = await page.evaluate(() => window.__clock.frame);
  await page.evaluate(set);
  await page.evaluate(n => window.__clock.go(n), at + frames);
  await page.waitForFunction(n => window.__clock.frame >= n, at + frames, { timeout: 1800000, polling: 500 });
  await page.waitForTimeout(1500); // (the frame held is on the screen)
  await page.screenshot({ path: `${OUT}/look-${name}.${EXT}`, type: EXT === 'jpg' ? 'jpeg' : 'png', ...(EXT === 'jpg' ? { quality: 88 } : {}), timeout: 300000 });
  const st = await page.evaluate(() => { const g = window.game, s = g.sim, h = s.hero, i = g.renderer.info; return { frame: window.__clock.frame, tick: s.tick, hero: [h.x, h.y, h.z].map(v => +v.toFixed(1)), calls: i.render.calls, triangles: i.render.triangles, programs: i.programs.length, geometries: i.memory.geometries, textures: i.memory.textures, shadowMap: g.renderer.shadowMap.enabled ? g.scene.children.find(o => o.isDirectionalLight && o.castShadow)?.shadow.mapSize.x : 0, waiting: g.firstSight.waiting, fog: Math.round(g.scene.fog.far) }; });
  console.log(name, JSON.stringify(st));
}
console.log('errors:', errs.length, errs.slice(0, 5));
await browser.close();
