// Pictures of the day going round (client/look.js `cycle`, client/night-lights.js): the same places at the hours of
// a day, in one look, taken the same way every time (the frames' own clock, Math.random seeded: see look-shots.mjs).
// For an agent with no browser of the owner's (see shots.mjs for how a headless Chrome draws the game: its counts are
// true, its timings are not).
//   1. the game's server:   MAP=world PORT=8095 node serve.js      (in the game's folder; any free port)
//      (MAP=world: these pictures stand on the old world's places; the plain server plays the island)
//   2. this script:         URL=http://127.0.0.1:8095/ PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/daynight-shots.mjs [folder] [parts of the places' names, a comma between: only those]
// LOOK=high (the look: medium, high, ultra; `low`'s day stands). HOURS=12,18.5,20.5,0. GFX=high. SIZE=1280x720.
// JPG=1: .jpg. WAIT=1: the frames a place waits, times this (by software a frame is a second or two).
// Each place: the game is put there and waits for the city round it to be built; then each hour is set
// (game.day.fixed: as `?time=` does) and drawn a few frames (the shadows, the mirror's mix) before its picture.
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = process.env.URL || 'http://127.0.0.1:8092/';
const OUT = process.argv[2] || '.', ONLY = (process.argv[3] || '').split(',').filter(Boolean);
const [W, H] = (process.env.SIZE || '1280x720').split('x').map(Number), EXT = process.env.JPG ? 'jpg' : 'png', WAIT = Number(process.env.WAIT || 1);
const HOURS = (process.env.HOURS || '12,18.5,20.5,0').split(',').map(Number), LOOK = process.env.LOOK || 'high';
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: W, height: H } });
const errs = [];
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('ReadPixels')) errs.push(m.text().slice(0, 200)); });
page.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 300)));
page.on('response', r => { if (r.status() >= 400) errs.push(`${r.status()} ${new globalThis.URL(r.url()).pathname}`); });
await page.addInitScript(gfx => {
  try { localStorage.setItem('gtamid.gfx', gfx); localStorage.setItem('gtamid.lang', 'ru'); } catch {}
  // (the frames' own clock, held at a number: as look-shots.mjs)
  const C = (window.__clock = { frame: 0, hold: Infinity, held: [], ms: 1000 / 60, at: 0, built: 3600000 });
  const raf = window.requestAnimationFrame.bind(window);
  const now = () => C.at + C.frame * C.ms;
  const run = f => raf(() => { C.frame++; f(now()); });
  window.requestAnimationFrame = f => {
    if (window.game && C.hold === Infinity) Object.assign(C, { frame: 0, hold: 0, at: C.built });
    return (C.frame >= C.hold ? C.held.push(f) : run(f), 0);
  };
  C.go = hold => { C.hold = hold; for (const f of C.held.splice(0)) run(f); };
  performance.now = now;
  let s = 0x9e3779b9;
  Math.random = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}, process.env.GFX || 'high');
const t0 = Date.now();
await page.goto(`${URL}?look=${LOOK}&time=${HOURS[0]}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.game, null, { timeout: 600000 });
console.log(`the game is built in ${((Date.now() - t0) / 1000).toFixed(0)} s; look: ${await page.evaluate(() => window.game.look.key)}`);
await page.evaluate(() => {
  const g = window.game, s = g.sim, W = s.world;
  g.input.locked = true;
  document.head.appendChild(document.createElement('style')).textContent = '#start, #keys, #hud > * { visibility: hidden }';
  s.raid.next = Infinity;
  window.H = W.home;
  window.flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  window.put = (x, z, yaw = 0, pitch = 0.1) => { Object.assign(s.hero, { inCar: false, x, z, y: W.surfaceAt(x, z), vx: 0, vz: 0, yaw, safe: 1e9, hp: s.loot.hpMax, dead: 0, air: false }); g.cam.yaw = yaw; g.cam.pitch = pitch; };
});
// [name, what is set, frames to wait] (the places of look-shots.mjs)
const places = [
  ['start', () => { const st = window.H.start; window.put(st.x, st.z, st.yaw, 0.1); }, 240],
  ['street', () => { const g = window.game, s = g.sim, st = window.H.start, c = s.cars.filter(k => k.lot !== undefined && window.flat(k, st) > 80).sort((a, b) => window.flat(a, st) - window.flat(b, st))[0];
      window.put(c.x - Math.sin(c.yaw) * 7 + Math.cos(c.yaw) * 2.5, c.z - Math.cos(c.yaw) * 7 - Math.sin(c.yaw) * 2.5, c.yaw - 0.2, 0.08); }, 300],
  ['avenue', () => { const g = window.game, s = g.sim, W = s.world, st = window.H.start; let best = null;
      for (const rd of W.roads) if (rd.real) rd.pts.forEach((p, i) => { const d = Math.hypot(p[0] - st.x, p[1] - st.z); if (d < 400 && !rd.deck[i] && (!best || rd.w > best.rd.w || (rd.w === best.rd.w && d < best.d))) best = { rd, i, d }; });
      const { rd, i } = best, p = rd.pts[i], t = rd.tan[i], o = rd.w / 2 + 1.5; window.put(p[0] - t[1] * o, p[1] + t[0] * o, Math.atan2(t[0], t[1]), 0.06); }, 300],
  // her car at night, she at its wheel: its headlights on the road
  ['drive', () => { const g = window.game, s = g.sim, c = s.car; Object.assign(c, { ...window.H.car, vx: 0, vz: 0 }); c.y = s.world.groundAt(c.x, c.z); Object.assign(s.hero, { inCar: true, x: c.x, z: c.z, safe: 1e9 }); g.cam.yaw = c.yaw; g.cam.pitch = 0.12; }, 120],
];
const go = async n => {
  const at = await page.evaluate(() => window.__clock.frame);
  await page.evaluate(k => window.__clock.go(k), at + n);
  await page.waitForFunction(k => window.__clock.frame >= k, at + n, { timeout: 1800000, polling: 500 });
};
for (const [name, set, wait] of places) {
  if (ONLY.length && !ONLY.some(k => name.includes(k))) continue;
  await page.evaluate(set);
  for (const [i, h] of HOURS.entries()) {
    await page.evaluate(h => (window.game.day.fixed = h), h);
    await go(i === 0 ? Math.ceil(wait * WAIT) : 8);
    await page.waitForTimeout(1500); // (the frame held is on the screen)
    const file = `${OUT}/${name}-${String(h).replace('.', '_')}.${EXT}`;
    await page.screenshot({ path: file, type: EXT === 'jpg' ? 'jpeg' : 'png', ...(EXT === 'jpg' ? { quality: 88 } : {}), timeout: 300000 });
    const st = await page.evaluate(() => { const g = window.game, i = g.renderer.info, N = g.night; return { hour: +g.look.sky.hour.toFixed(2), night: +g.look.sky.night.toFixed(2), calls: i.render.calls, triangles: i.render.triangles, programs: i.programs.length, lamps: N ? N.glows.geometry.drawRange.count : 0, pools: N ? N.pools.count : 0, beam: N && N.beam ? +N.beam.intensity.toFixed(1) : 0 }; });
    console.log(name, h, JSON.stringify(st));
  }
}
console.log('errors:', errs.length, errs.slice(0, 5));
await browser.close();
