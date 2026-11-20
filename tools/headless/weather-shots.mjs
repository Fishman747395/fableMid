// Pictures of the weather (client/weather.js: a storm front over the land) near Город Надежды, at the kind of places
// the owner's reference shows (tools/headless/out/ref/storm-*.jpg): a dirt track to a farm, the open prairie, a lone
// tree; each in every state of the weather, with what its frame cost (draw calls, triangles, programs) and the
// shaders compiled since the game was built (none may be: the weather moves numbers only).
// Taken the SAME way every time (the frames' own clock, as look-shots.mjs): two runs can be compared pixel by pixel
// (pixel-diff.py) — `LOOK=low` must not change, weather or not.
//   1. the game's server:   PORT=8347 node serve.js
//   2. this script:   URL=http://127.0.0.1:8347/ LOOK=high PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/weather-shots.mjs [folder] [places: track,prairie,tree] [states: clear,front,storm,clearing,night]
// LOOK (high; low: one picture a place, the weather is not its). HOUR=13: the hour of the day's pictures; `night`: a
// storm at NIGHT=23 with a flash held. GFX=low | mid | high | ultra (high). SIZE=960x540. JPG=1. WAIT=1.
// Writes wx-<place>-<state>.png; the sheet beside the reference: weather-sheet.py.
import fs from 'node:fs';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = process.env.URL || 'http://127.0.0.1:8092/';
const OUT = process.argv[2] || '.', PLACES = (process.argv[3] || 'track,prairie,tree').split(','), LOOK = process.env.LOOK || 'high';
const STATES = LOOK === 'low' ? ['clear'] : (process.argv[4] || 'clear,front,storm,clearing,night').split(',');
const [W, H] = (process.env.SIZE || '960x540').split('x').map(Number), EXT = process.env.JPG ? 'jpg' : 'png', WAIT = Number(process.env.WAIT || 1);
const HOUR = Number(process.env.HOUR || 13), NIGHT = Number(process.env.NIGHT || 23);
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: W, height: H } });
const errs = [];
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('ReadPixels')) errs.push(m.text().slice(0, 300)); });
page.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 400)));
await page.addInitScript(gfx => {
  try { localStorage.setItem('gtamid.gfx', gfx); localStorage.setItem('gtamid.lang', 'ru'); } catch {}
  // what goes to the video card: shaders compiled, programs linked, buffers and pictures sent
  const P = WebGL2RenderingContext.prototype, G = (window.__gl = { compile: 0, link: 0, buffers: 0, textures: 0 });
  for (const [name, key] of [['compileShader', 'compile'], ['linkProgram', 'link'], ['bufferData', 'buffers'], ['texImage2D', 'textures'], ['texImage3D', 'textures'], ['texStorage2D', 'textures'], ['texStorage3D', 'textures']]) {
    const was = P[name];
    P[name] = function (...a) { G[key]++; return was.apply(this, a); };
  }
  // the frames' own clock, and the frames held at a number (look-shots.mjs)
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
await page.goto(`${URL}?look=${LOOK}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.game, null, { timeout: 900000 });
console.log(`the game is built in ${((Date.now() - t0) / 1000).toFixed(0)} s; look: ${await page.evaluate(() => window.game.look.key)}`);
await page.evaluate(() => {
  const g = window.game, W = g.sim.world;
  g.input.locked = true;
  g.sim.quests.given = false; // (no tasks in these pictures: the elder's talk would take the camera)
  g.sim.raid.next = Infinity;
  document.head.appendChild(document.createElement('style')).textContent = '#start, #keys, #talk, #quest, #hud > * { visibility: hidden }';
  const s = W.sites.find(q => q.key === 'hope'), to = (x, z, tx, tz) => Math.atan2(tx - x, tz - z), C = 64;
  const treesBy = (x, z, r) => { // the trees within r m (the map's 64 m cells: W.trees)
    const out = [], n = Math.ceil(r / C);
    for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) for (const t of W.trees.cell(Math.floor(x / C) + a, Math.floor(z / C) + b).trees) if (Math.hypot(t.x - x, t.z - z) < r) out.push(t);
    return out;
  };
  // the dirt track to a farm: the lane nearest the village that ends by a farmhouse; she stands on it, the farm ahead
  const farms = W.kits.list.filter(k => k.kind === 'farmhouse' && Math.hypot(k.x - s.x, k.z - s.z) > 150);
  let track = null;
  W.roads.forEach(r => {
    if (r.kind !== 'lane') return;
    for (const end of [0, r.pts.length - 1]) {
      const f = farms.find(k => Math.hypot(k.x - r.pts[end][0], k.z - r.pts[end][1]) < 60), d = Math.hypot(r.pts[end][0] - s.x, r.pts[end][1] - s.z);
      if (f && (!track || d < track.d)) track = { r, end, f, d };
    }
  });
  const along = (r, m, from) => { // the point m metres from an end of a road
    const L = r.len[r.len.length - 1], want = from ? L - m : m;
    let i = 1;
    while (i < r.pts.length - 1 && r.len[i] < want) i++;
    const k = (want - r.len[i - 1]) / Math.max(1e-6, r.len[i] - r.len[i - 1]);
    return { x: r.pts[i - 1][0] + (r.pts[i][0] - r.pts[i - 1][0]) * k, z: r.pts[i - 1][1] + (r.pts[i][1] - r.pts[i - 1][1]) * k };
  };
  const tr = along(track.r, 150, track.end), ahead = along(track.r, 110, track.end);
  // the open prairie: the meadow within 1300 m of the village with no tree within 90 m and no road within 40, the nearest to it
  let prairie = null;
  for (let r = 200; r < 1300 && !prairie; r += 40)
    for (let k = 0; k < 24 && !prairie; k++) {
      const a = (k * Math.PI * 2) / 24, x = s.x + Math.sin(a) * r, z = s.z + Math.cos(a) * r;
      if (W.roadClear(x, z, 40) && !treesBy(x, z, 90).length && W.waterAt(x, z) < W.groundAt(x, z) && W.slopeAt(x, z).s < 0.12 && !W.kits.list.some(q => Math.hypot(q.x - x, q.z - z) < 80)) prairie = { x, z };
    }
  // a lone tree: the tallest tree within 1200 m with no other within 45 m; she stands 26 m off it
  let lone = null;
  for (const t of treesBy(s.x, s.z, 1200)) if (t.h > 14 && treesBy(t.x, t.z, 45).length === 1 && W.roadClear(t.x, t.z, 20) && (!lone || t.h > lone.h)) lone = t;
  const far = { x: s.x + 6000, z: s.z - 3000 }; // (towards the island's middle: the open land, the mountains behind)
  const off = (p, yaw, m) => ({ x: p.x - Math.sin(yaw) * m, z: p.z - Math.cos(yaw) * m });
  const ty = to(lone.x, lone.z, far.x, far.z) + 0.5;
  window.__spots = {
    track: { ...tr, yaw: to(tr.x, tr.z, ahead.x, ahead.z), pitch: 0.06 },
    prairie: { ...prairie, yaw: to(prairie.x, prairie.z, far.x, far.z), pitch: 0.03 },
    tree: { ...off(lone, ty, 26), yaw: ty, pitch: 0.0 },
  };
  window.__at = (name, state, hour, night) => {
    const p = window.__spots[name], h = g.sim.hero, X = g.weather;
    if (g.day.on) g.day.fixed = state === 'night' ? night : hour;
    if (X) (X.force(state === 'night' ? 'storm' : state), (X.hold = state === 'night' ? { flash: 0.85, way: p.yaw + 0.25, shape: 5 } : { flash: 0 }));
    Object.assign(h, { x: p.x, z: p.z, y: W.floorAt(p.x, p.z, 1e9), vx: 0, vz: 0, vy: 0, air: false, inCar: false, yaw: p.yaw, safe: 1e9 });
    g.cam.yaw = p.yaw;
    g.cam.pitch = p.pitch;
    g.sim.tick = 0;
  };
  window.__pump = n => {
    const eye = g.camera.position, feet = g.sim.hero;
    for (let i = 0; i < n; i++) {
      g.land.update(eye.x, eye.z, 50);
      g.trees.update(eye, 0.016);
      if (g.forest && g.forest.update) g.forest.update(eye, feet, 0.016, 0.016, performance.now() / 1000, 0);
    }
  };
});
const run = async frames => {
  const at = await page.evaluate(() => window.__clock.frame);
  await page.evaluate(n => window.__clock.go(n), at + frames);
  await page.waitForFunction(n => window.__clock.frame >= n, at + frames, { timeout: 1800000, polling: 300 });
};
fs.mkdirSync(OUT, { recursive: true });
for (const name of PLACES) {
  let first = true, base = null;
  for (const state of STATES) {
    const t = Date.now();
    await page.evaluate(([n, s, h, nh]) => window.__at(n, s, h, nh), [name, state, HOUR, NIGHT]);
    if (first) { await run(Math.ceil(6 * WAIT)); await page.evaluate(() => window.__pump(70)); await run(Math.ceil(30 * WAIT)); await page.evaluate(() => window.__pump(30)); await run(Math.ceil(24 * WAIT)); }
    if (first) base = await page.evaluate(() => ({ ...window.__gl })); // (the place is built: from here on only the weather turns)
    await run(Math.ceil(8 * WAIT));
    first = false;
    await page.waitForTimeout(800); // (the frame held is on the screen)
    await page.screenshot({ path: `${OUT}/wx-${name}-${state}.${EXT}`, type: EXT === 'jpg' ? 'jpeg' : 'png', ...(EXT === 'jpg' ? { quality: 90 } : {}), timeout: 300000 });
    const st = await page.evaluate(b => { const g = window.game, i = g.renderer.info, G = window.__gl; return { hour: +g.day.hour(0).toFixed(1), wx: g.weather ? g.weather.now.state : '-', calls: i.render.calls, tris: i.render.triangles, programs: i.programs.length, sinceBuilt: { compile: G.compile - b.compile, link: G.link - b.link, buffers: G.buffers - b.buffers, textures: G.textures - b.textures }, waiting: g.firstSight.waiting }; }, base);
    console.log(`${name}-${state}`, Math.round((Date.now() - t) / 1000) + ' s', JSON.stringify(st));
  }
}
console.log('errors:', errs.length, errs.slice(0, 8));
await browser.close();
