// Pictures of the painted look (client/paint.js: the clouds, the grass in the wind, the soft light, the blue distance,
// the water) at the places the owner's art direction names, at noon and in the golden hour, with what the frame cost:
// draw calls, triangles, programs, and the shaders compiled while each hour was drawn (none may be: the day changes
// numbers only). Taken the same way every time (the frames' own clock, Math.random seeded: as look-shots.mjs), so a
// run before a change and one after can be laid side by side (tools/headless/paint-sheet.py) or diffed (pixel-diff.py).
//   1. the game's server:   MAP=world PORT=8095 node serve.js      (in the game's folder; any free port)
//      (MAP=world: these pictures stand on the old world's places; the plain server plays the island)
//   2. this script:         URL=http://127.0.0.1:8095/ PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/paint-shots.mjs [folder] [parts of the places' names, a comma between: only those]
// LOOK=high (low: its day stands at noon, the hours are not set). HOURS=12,18.5. GFX=high. SIZE=960x540. WAIT=1: the
// frames a place waits, times this (by software a frame is a second or two).
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = process.env.URL || 'http://127.0.0.1:8092/';
const OUT = process.argv[2] || '.', ONLY = (process.argv[3] || '').split(',').filter(Boolean);
const [W, H] = (process.env.SIZE || '960x540').split('x').map(Number), WAIT = Number(process.env.WAIT || 1);
const LOOK = process.env.LOOK || 'high', HOURS = LOOK === 'low' ? [12] : (process.env.HOURS || '12,18.5').split(',').map(Number);
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: W, height: H } });
const errs = [];
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('ReadPixels')) errs.push(m.text().slice(0, 200)); });
page.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 300)));
page.on('response', r => { if (r.status() >= 400) errs.push(`${r.status()} ${new globalThis.URL(r.url()).pathname}`); });
await page.addInitScript(gfx => {
  try { localStorage.setItem('gtamid.gfx', gfx); localStorage.setItem('gtamid.lang', 'ru'); } catch {}
  // (the shaders compiled: none may be while the hour changes)
  const P = WebGL2RenderingContext.prototype, G = (window.__gl = { compile: 0 }), cs = P.compileShader;
  P.compileShader = function (...a) { G.compile++; return cs.apply(this, a); };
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
await page.goto(`${URL}?look=${LOOK}${LOOK === 'low' ? '' : `&time=${HOURS[0]}`}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.game, null, { timeout: 900000 });
console.log(`the game is built in ${((Date.now() - t0) / 1000).toFixed(0)} s; look: ${await page.evaluate(() => window.game.look.key)}`);
await page.evaluate(() => {
  const g = window.game, s = g.sim, W = s.world;
  g.input.locked = true;
  document.head.appendChild(document.createElement('style')).textContent = '#start, #keys, #hud > *, #fpsbox { visibility: hidden }';
  s.raid.next = Infinity;
  window.H = W.home;
  window.MID = { x: s.hero.x, z: s.hero.z, yaw: s.hero.yaw }; // (where the game itself starts: МИД)
  window.flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  window.to = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
  window.put = (x, z, yaw = 0, pitch = 0.1) => { Object.assign(s.hero, { inCar: false, x, z, y: W.surfaceAt(x, z), vx: 0, vz: 0, yaw, safe: 1e9, hp: s.loot.hpMax, dead: 0, air: false }); g.cam.yaw = yaw; g.cam.pitch = pitch; };
  // open country: the nearest meadow to the airfield's south-west that is clear of roads, cities and water, by a fixed walk
  window.country = () => {
    const A = W.decor.airfield;
    for (let r = 300; r < 2400; r += 40)
      for (let k = 0; k < 24; k++) {
        const a = 3.4 + (k * Math.PI * 2) / 24, x = A.x + Math.sin(a) * r, z = A.z + Math.cos(a) * r;
        if (W.biomeAt(x, z) === 'fields' && W.roadClear(x, z, 30) && !W.inCity(x, z, 60) && !(W.realCityAt && W.realCityAt(x, z)) && !(W.riverAt && W.riverAt(x, z, 30)) && W.slopeAt(x, z).s < 0.12) return { x, z, yaw: a + Math.PI * 0.75 };
      }
    return { x: A.x, z: A.z + 200, yaw: 0 };
  };
});
// [name, what is set, frames to wait]
const places = [
  // where the game starts: МИД, by the Defenders' HQ
  ['mid', () => { const m = window.MID; window.put(m.x, m.z, m.yaw, 0.1); }, 240],
  // a street of МИД: the second nearest of its streets to the start (the nearest is the HQ's own), at its point
  // nearest to her, on its right lane, looking along it the way it is longer
  ['avenue', () => { const m = window.MID, W = window.game.sim.world, near = r => r.pts.reduce((b, p, i) => { const d = Math.hypot(p[0] - m.x, p[1] - m.z); return d < b.d ? { d, i } : b; }, { d: Infinity, i: 0 });
      const r = W.roads.filter(q => String(q.id || '').startsWith('cz')).map(q => ({ q, ...near(q) })).sort((a, b) => a.d - b.d)[1], P = r.q.pts, k = r.i < P.length / 2 ? 1 : -1, a = P[r.i], b = P[r.i + 4 * k];
      const yaw = Math.atan2(b[0] - a[0], b[1] - a[1]); window.put(a[0] - Math.cos(yaw) * 3, a[1] + Math.sin(yaw) * 3, yaw, 0.08); }, 240],
  // Warsaw's square, the Palace of Culture before her
  ['square', () => { const st = window.H.start; window.put(st.x, st.z, st.yaw, 0.1); }, 240],
  // a street of Warsaw: by the parked car nearest to the square that stands over 80 m off, looking along its street
  ['street', () => { const s = window.game.sim, st = window.H.start, c = s.cars.filter(k => k.lot !== undefined && window.flat(k, st) > 80).sort((a, b) => window.flat(a, st) - window.flat(b, st))[0];
      window.put(c.x - Math.sin(c.yaw) * 7 + Math.cos(c.yaw) * 2.5, c.z - Math.cos(c.yaw) * 7 - Math.sin(c.yaw) * 2.5, c.yaw - 0.2, 0.08); }, 300],
  // a park of Warsaw: before the pack nearest to the square
  ['park', () => { const s = window.game.sim, st = window.H.start, p = s.monsters.packs.filter(q => q.city === window.H.city.id).sort((a, b) => window.flat(a, st) - window.flat(b, st))[0], a = window.to(st, p); window.put(p.x - Math.sin(a) * 22, p.z - Math.cos(a) * 22, a, 0.1); }, 300],
  // open country: a meadow of the old world, out of every city
  ['country', () => { const c = window.country(); window.put(c.x, c.z, c.yaw, 0.04); }, 300],
  // the airfield's show: past its row of creatures (the runway's far side), looking over the runway at the hangar
  ['show', () => { const A = window.game.sim.world.decor.airfield; window.put(A.x + 40, A.z - 25, Math.atan2(-100, 70), 0.06); }, 240],
  // the water: on the south bank of the old world's lake, over it, looking across it
  ['lake', () => { const p = window.game.sim.world.ponds.find(q => q.lake); window.put(p.x, p.z - p.wr - 14, 0, 0.16); }, 300],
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
    if (LOOK !== 'low') await page.evaluate(h => (window.game.day.fixed = h), h);
    const was = await page.evaluate(() => window.__gl.compile);
    await go(i === 0 ? Math.ceil(wait * WAIT) : 8);
    await page.waitForTimeout(1500); // (the frame held is on the screen)
    const file = `${OUT}/${name}-${String(h).replace('.', '_')}.png`;
    await page.screenshot({ path: file, timeout: 300000 });
    const st = await page.evaluate(was => { const g = window.game, r = g.renderer.info, h = g.sim.hero; return { hour: +g.look.sky.hour.toFixed(2), calls: r.render.calls, triangles: r.render.triangles, programs: r.programs.length, compiled: window.__gl.compile - was, at: [Math.round(h.x), Math.round(h.z)], land: g.sim.world.biomeAt(h.x, h.z) }; }, was);
    console.log(name, h, JSON.stringify(st));
  }
}
console.log('errors:', errs.length, errs.slice(0, 5));
await browser.close();
