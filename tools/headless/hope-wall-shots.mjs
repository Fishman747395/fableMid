// Pictures of Город Надежды's wall, its gate and its defenders (shared/hope-wall.js, hope-guards.js; drawn by
// client/hope-wall-view.js): the gate from the Tract at 1400 m and 1700 m from the port (the owner's paint-overs'
// own camera: her car on the Tract, the chase camera), the gate near, the defenders at their posts and fighting, the
// wall from the ring road, just inside the gate, the portals' court, the town from the hill over it:  wall-<name>.jpg in the
// folder, each with the draw calls and triangles of its frame. NIGHT=1: the same at night (wall-<name>-night.jpg).
// Every place is found from the map's own Tract and the town's middle, so the same script run on a copy without the
// wall takes the «before» pictures of the same moments (tools/headless/ba-sheet.py lays the pairs).
// For an agent with no browser of the owner's at hand: a headless Chrome draws the game by software (SwiftShader),
// a frame a second or so. What it COUNTS is true (errors of the page, shaders built), what it TIMES is not.
//   1. the game's server:   PORT=8702 node serve.js
//   2. this script:   URL='http://127.0.0.1:8702/?look=high' PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/hope-wall-shots.mjs [folder] [low|mid|high|ultra] [a part of a shot's name]
import fs from 'node:fs';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', NIGHT = process.env.NIGHT === '1';
const BASE = process.env.URL || 'http://127.0.0.1:8092/?look=high', URL = BASE + (BASE.includes('?') ? '&' : '?') + 'map=island' + (NIGHT ? '&time=23' : '&time=12');
const OUT = process.argv[2] || '.', GFX = process.argv[3] || 'high', ONLY = process.argv[4] || '', WAIT = Number(process.env.WAIT || 5);
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: Number(process.env.W || 960), height: Number(process.env.H || 540) } });
const errs = [];
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('ReadPixels') && !m.text().includes('CONNECTION_REFUSED')) errs.push(m.text().slice(0, 300)); });
page.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 400)));
await page.addInitScript(gfx => {
  try { localStorage.setItem('gtamid.gfx', gfx); localStorage.setItem('gtamid.lang', 'ru'); } catch {}
}, GFX);
const t0 = Date.now();
await page.goto(URL, { waitUntil: 'load', timeout: 600000 });
await page.waitForFunction(() => window.game, null, { timeout: 300000 });
console.log('the game is built in', Date.now() - t0, 'ms');
const info = await page.evaluate(() => {
  const g = window.game, W = g.sim.world, h = g.sim.hero, C = W.cities.hope;
  g.input.locked = true; // (the game's own camera, not the start screen's)
  for (const id of ['start', 'keys']) { const el = document.getElementById(id); if (el) el.style.display = 'none'; }
  document.body.classList.remove('menu');
  g.sim.hero.lvl = Math.max(5, g.sim.hero.lvl); // (she has come from the trainee island: the young packs are there for her)
  // the Tract from the port to the town, and where it crosses the wall's line (the gate): the same on a map without the wall
  const T = W.roads.find(r => r.id === 'tract'), H = W.cities.harbour;
  let p = T.pts.slice();
  if (Math.hypot(p[0][0] - H.x, p[0][1] - H.z) > Math.hypot(p[p.length - 1][0] - H.x, p[p.length - 1][1] - H.z)) p.reverse();
  const far = q => Math.hypot(q[0] - C.x, q[1] - C.z), R = 198;
  let gi = p.findIndex((q, i) => i + 1 < p.length && far(q) >= R && far(p[i + 1]) < R);
  if (gi < 0) gi = p.length - 20;
  const a = p[gi], b = p[gi + 1], k = (R - far(a)) / (far(b) - far(a) || 1), gx = a[0] + (b[0] - a[0]) * k, gz = a[1] + (b[1] - a[1]) * k, o = p[gi - 3], ol = Math.hypot(o[0] - gx, o[1] - gz);
  const G = (window.__gate = { x: gx, z: gz, ox: (o[0] - gx) / ol, oz: (o[1] - gz) / ol }); // (ox, oz: out of the town along the road)
  G.rx = -G.oz; G.rz = G.ox;
  /** A place of the gate's own frame: `f` m out along the road, `r` m to the right of one who looks out. */
  window.__g = (f, r = 0) => [G.x + G.ox * f + G.rx * r, G.z + G.oz * f + G.rz * r];
  window.__in = Math.atan2(-G.ox, -G.oz); // (the yaw of one who looks in through the gate)
  /** Her car on the Tract `s` m from the port's end, the chase camera behind it (the orchestrator's own camera of the paint-overs). */
  window.__tract = s => {
    let d = 0, i = 1;
    for (; i < p.length - 1 && d < s; i++) d += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
    const q = p[i - 1], n = p[i + 3] || p[i];
    window.__drive(q[0], q[1], Math.atan2(n[0] - q[0], n[1] - q[1]));
  };
  window.__drive = (x, z, yaw) => {
    const c = g.sim.car;
    Object.assign(c, { x, z, y: W.groundAt(x, z), yaw, vx: 0, vz: 0, vy: 0, steer: 0, spin: 0, air: false });
    Object.assign(h, { inCar: true, x, z });
    Object.assign(g.cam, { yaw, pitch: 0.08, zoom: 1 });
  };
  window.__at = (x, z, yaw, pitch = 0.1, dist, y) => {
    Object.assign(h, { x, z, y: y ?? W.floorAt(x, z, 1e9), vx: 0, vz: 0, vy: 0, air: false, inCar: false, yaw });
    Object.assign(g.cam, { yaw, pitch, zoom: 1 });
    if (dist) g.cam.dist = dist;
  };
  return { gate: [gx, gz].map(Math.round), wall: !!W.hopeWall, guards: g.sim.guards ? g.sim.guards.list.length : 0, map: document.body.dataset.map };
});
console.log(JSON.stringify(info));
// (every detail fetched after the game began has come: the town's houses, its wall, the other classes' models)
await page.waitForFunction(() => { const el = document.getElementById('details'); return !el || el.hidden || !el.textContent; }, null, { timeout: 300000 }).catch(() => console.log('the details did not all come'));
/** @type {[string, string, number?][]} a shot: its name, what puts her there (in the page), s to wait more */
const SHOTS = [
  ['tract-1400', 'window.__tract(1400)'],
  ['tract-1500', 'window.__tract(1500)'],
  ['tract-1700', 'window.__tract(1690)'],
  ['gate-car', '(() => { const [x, z] = window.__g(70); window.__drive(x, z, window.__in); })()'],
  ['gate-foot', '(() => { const [x, z] = window.__g(34, 1.5); window.__at(x, z, window.__in, 0.02, 7); })()'],
  ['guards', '(() => { const [x, z] = window.__g(24, -3); window.__at(x, z, window.__in + 0.5, 0.06, 6); })()'],
  // (a pack comes to the gate: the defenders fight it; the game alone)
  ['fight', '(() => { const g = window.game, [x, z] = window.__g(33, -10), [tx, tz] = window.__g(14, 3); window.__at(x, z, Math.atan2(tx - x, tz - z), 0.07, 6.5); g.sim.roadEvents.on = false; for (let i = 0; i < 5; i++) { const [mx, mz] = window.__g(22 + i * 3, (i - 2) * 3.4); g.sim.monsters.add(i % 2 ? "wolf" : "orc", mx, mz, { home: { x: mx, z: mz }, lv: 6 }); } })()', 0.5],
  ['wall-road', '(() => { const [x, z] = window.__g(46, -70); window.__at(x, z, window.__in + 0.25, -0.05, 12); })()'],
  ['inside', '(() => { const [x, z] = window.__g(-22); window.__at(x, z, window.__in, 0.05, 7); })()'],
  ['inside-out', '(() => { const [x, z] = window.__g(-55); window.__at(x, z, window.__in + Math.PI, 0.0, 8); })()'],
  ['portals', '(() => { const W = window.game.sim.world, P = W.portals.filter(q => q.map && !q.door), mx = P.reduce((s, q) => s + q.x, 0) / P.length, mz = P.reduce((s, q) => s + q.z, 0) / P.length, y = P[0].yaw; window.__at(mx + Math.sin(y) * 17, mz + Math.cos(y) * 17, y + Math.PI, 0.16, 10); })()'],
  // (from above: the top of the highest hill by the town, looking down at it over the wall)
  ['overlook', '(() => { const W = window.game.sim.world, C = W.cities.hope; let b = null; for (let a = 0; a < 6.283; a += 0.05) for (let r = 290; r <= 430; r += 10) { const x = C.x + Math.cos(a) * r, z = C.z + Math.sin(a) * r, y = W.groundAt(x, z); if (!b || y > b.y) b = { x, z, y }; } window.__at(b.x, b.z, Math.atan2(C.x - b.x, C.z - b.z), 0.2, 12); })()'],
].filter(s => !ONLY || ONLY.split(',').some(o => s[0].includes(o)));
fs.mkdirSync(OUT, { recursive: true });
for (const [name, put, more] of SHOTS) {
  const t = Date.now();
  await page.evaluate(put);
  await page.waitForTimeout(2500);
  await page.waitForFunction(() => window.game.firstSight.waiting === 0, null, { timeout: 120000 }).catch(() => {});
  await page.waitForTimeout((WAIT + (more || 0)) * 1000);
  const file = `${OUT}/wall-${name}${NIGHT ? '-night' : ''}.jpg`;
  await page.screenshot({ path: file, type: 'jpeg', quality: 86, timeout: 300000 });
  // (the draw calls and triangles of a frame, every pass of it: counted over a second and a half of frames)
  const st = await page.evaluate(async () => {
    const g = window.game, h = g.sim.hero, i = g.renderer.info;
    let n = 0, on = true;
    const tick = () => (n++, on && requestAnimationFrame(tick));
    i.autoReset = false;
    i.reset();
    requestAnimationFrame(tick);
    await new Promise(r => setTimeout(r, 1500));
    on = false;
    const out = { hero: [h.x, h.y, h.z].map(v => +v.toFixed(1)), frames: n, calls: Math.round(i.render.calls / Math.max(1, n)), tris: Math.round(i.render.triangles / Math.max(1, n)), blows: g.sim.guards ? g.sim.guards.struck : null };
    i.autoReset = true;
    return out;
  });
  console.log(name, Math.round((Date.now() - t) / 1000) + ' s', JSON.stringify(st));
}
console.log('errors:', errs.length, errs.slice(0, 8));
await browser.close();
