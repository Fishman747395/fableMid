// Pictures of the world as she sees it standing in Город Надежды and looking round: the half-ring of mountains and
// МИД's spire over the meadows, the bay's side, the sun (the moon by night). Four places, each at several hours of the
// day, taken the SAME way every time (the frames' own clock, as look-shots.mjs: two runs can be compared pixel by
// pixel with pixel-diff.py), each with the draw calls and triangles of its frame.
// For an agent with no browser of the owner's at hand: a headless Chrome draws the game by software (SwiftShader),
// a frame a second or so. What it COUNTS is true (errors of the page, shaders built), what it TIMES is not.
//   1. the game's server:   PORT=8301 node serve.js
//   2. this script:   URL=http://127.0.0.1:8301/ LOOK=high HOURS=7,12,19,23 PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/vista-shots.mjs [folder] [a part of a place's name]
// LOOK: the page's `?look=` (not said: the page's own, low: its day stands at noon, HOURS is not read).
// GFX=low | mid | high | ultra (high). SIZE=960x540. JPG=1: .jpg, not .png. WAIT=1: the frames a place waits, times this.
// Writes vista-<place>-<hour>.png; the sheet beside the concept: vista-sheet.py.
import fs from 'node:fs';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = process.env.URL || 'http://127.0.0.1:8092/';
const OUT = process.argv[2] || '.', ONLY = process.argv[3] || '';
const [W, H] = (process.env.SIZE || '960x540').split('x').map(Number), EXT = process.env.JPG ? 'jpg' : 'png', WAIT = Number(process.env.WAIT || 1);
const LOOK = process.env.LOOK || '', HOURS = LOOK && LOOK !== 'low' ? (process.env.HOURS || '7,12,19,23').split(',').map(Number) : [12];
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: W, height: H } });
const errs = [];
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('ReadPixels')) errs.push(m.text().slice(0, 300)); });
page.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 400)));
await page.addInitScript(gfx => {
  try { localStorage.setItem('gtamid.gfx', gfx); localStorage.setItem('gtamid.lang', 'ru'); } catch {}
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
await page.goto(URL + (LOOK ? `?look=${LOOK}` : ''), { waitUntil: 'load' });
await page.waitForFunction(() => window.game, null, { timeout: 600000 });
console.log(`the game is built in ${((Date.now() - t0) / 1000).toFixed(0)} s; look: ${await page.evaluate(() => window.game.look.key)}`);
await page.evaluate(() => {
  const g = window.game, W = g.sim.world;
  g.input.locked = true;
  g.sim.quests.given = false; // (no tasks in these pictures: the elder's talk would take the camera)
  document.head.appendChild(document.createElement('style')).textContent = '#start, #keys, #talk, #quest, #hud > * { visibility: hidden }';
  const s = W.sites.find(q => q.key === 'hope'), spire = g.isle.spire.halo.position, bay = W.island.bay || null;
  const to = (x, z, tx, tz) => Math.atan2(tx - x, tz - z), d = Math.hypot(spire.x - s.x, spire.z - s.z), ux = (spire.x - s.x) / d, uz = (spire.z - s.z) / d;
  // the highest ground within 500 m of the village (she climbs a hill to look), not in a forest's shade
  const C = 64, wood = (x, z) => { // is a tree within 70 m (the map's 64 m cells: W.trees)
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (const t of W.trees.cell(Math.floor(x / C) + a, Math.floor(z / C) + b).trees) if (Math.hypot(t.x - x, t.z - z) < 70) return true;
    return false;
  };
  let hill = { x: s.x, z: s.z, h: -1e9 };
  for (let x = s.x - 500; x <= s.x + 500; x += 20) for (let z = s.z - 500; z <= s.z + 500; z += 20) { const h = W.heightAt(x, z), d = Math.hypot(x - s.x, z - s.z); if (h > hill.h && d < 500 && d > s.r + 30 && !wood(x, z)) hill = { x, z, h }; }
  const edge = { x: s.x + ux * (s.r + 40), z: s.z + uz * (s.r + 40) }; // past the village's last house, on МИД's side
  const back = { x: s.x + s.nx * 14 - s.tx * 4, z: s.z + s.nz * 14 - s.tz * 4 }; // in the village, looking back over its square (hope-shots.mjs «back»: its houses before the mountains)
  window.__spots = {
    spire: { ...edge, yaw: () => to(edge.x, edge.z, spire.x, spire.z), pitch: 0.02 },
    village: { ...back, yaw: () => Math.atan2(-s.nx, -s.nz), pitch: 0.14 },
    bay: { ...hill, yaw: () => to(hill.x, hill.z, s.x + 13400, s.z - 2800), pitch: 0.04 }, // (Рассветная бухта: config/worldgen.js BAY, east-north-east of her)
    sun: { ...hill, yaw: () => { const w = g.look.way ? g.look.way.light : [0.3, 0.6, 0.6]; return Math.atan2(w[0], w[2]); }, pitch: () => { const w = g.look.way ? g.look.way.light : [0, 1, 0]; return -Math.max(0, Math.min(0.45, Math.asin(w[1]) - 0.2)); } },
  };
  void bay;
  window.__at = (name, hour) => {
    const p = window.__spots[name], h = g.sim.hero;
    if (g.day.on) g.day.fixed = hour;
    g.look.at && g.look.look.cycle && g.look.at(hour);
    const yaw = p.yaw(), pitch = typeof p.pitch === 'function' ? p.pitch() : p.pitch;
    Object.assign(h, { x: p.x, z: p.z, y: W.floorAt(p.x, p.z, 1e9), vx: 0, vz: 0, vy: 0, air: false, inCar: false, yaw, safe: 1e9 });
    g.cam.yaw = yaw;
    g.cam.pitch = pitch;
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
for (const name of ['spire', 'village', 'bay', 'sun'].filter(n => !ONLY || ONLY.split(',').includes(n))) {
  let first = true;
  for (const hour of HOURS) {
    const t = Date.now();
    await page.evaluate(([n, h]) => window.__at(n, h), [name, hour]);
    if (first) { await run(Math.ceil(6 * WAIT)); await page.evaluate(() => window.__pump(70)); await run(Math.ceil(30 * WAIT)); await page.evaluate(() => window.__pump(30)); }
    await run(Math.ceil((first ? 24 : 10) * WAIT));
    first = false;
    await page.waitForTimeout(800); // (the frame held is on the screen)
    await page.screenshot({ path: `${OUT}/vista-${name}-${hour}.${EXT}`, type: EXT === 'jpg' ? 'jpeg' : 'png', ...(EXT === 'jpg' ? { quality: 88 } : {}), timeout: 300000 });
    const st = await page.evaluate(() => { const g = window.game, h = g.sim.hero, i = g.renderer.info; return { frame: window.__clock.frame, hour: +g.day.hour(0).toFixed(1), hero: [h.x, h.y, h.z].map(v => +v.toFixed(0)), calls: i.render.calls, tris: i.render.triangles, programs: i.programs.length, waiting: g.firstSight.waiting }; });
    console.log(`${name}-${hour}`, Math.round((Date.now() - t) / 1000) + ' s', JSON.stringify(st));
  }
}
console.log('errors:', errs.length, errs.slice(0, 8));
await browser.close();
