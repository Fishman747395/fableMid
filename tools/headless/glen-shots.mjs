// Pictures of the glens and the quiet nooks (tools/worldgen/GLENS-TASK.md): each glen from its end by the road, along
// its stream from two places on its bed, and from over its rim; each nook from a few steps off: glen-<name>.jpg in the
// folder given, and what the page sent to the video card at each (draw calls, triangles, shaders linked).
// For an agent with no browser of the owner's at hand: a headless Chrome draws the game by software, a frame a second
// or so. What it COUNTS is true, what it TIMES is not.
//   1. the game's server:   PORT=8147 node serve.js
//   2. this script:   URL=http://127.0.0.1:8147/ PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/glen-shots.mjs [folder] [low|mid|high|ultra] [a part of a shot's name]
//   3. the sheet:   python3 tools/headless/glen-sheet.py [folder] [out.jpg]
// The look of the picture and the hour are the address's: URL='http://127.0.0.1:8147/?look=high&time=12'.
import fs from 'node:fs';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = process.env.URL || 'http://127.0.0.1:8092/';
const OUT = process.argv[2] || '.', GFX = process.argv[3] || 'high', ONLY = process.argv[4] || '', WAIT = Number(process.env.WAIT || 5);
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: Number(process.env.W || 960), height: Number(process.env.H || 540) } });
const errs = [];
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('ReadPixels')) errs.push(m.text().slice(0, 300)); });
page.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 400)));
await page.addInitScript(gfx => {
  try { localStorage.setItem('gtamid.gfx', gfx); localStorage.setItem('gtamid.lang', 'ru'); } catch {}
  const P = WebGL2RenderingContext.prototype, link = P.linkProgram;
  window.__linked = 0;
  P.linkProgram = function (...a) { window.__linked++; return link.apply(this, a); };
  // (what a frame asks of the video card: draw calls and triangles, counted from one frame's beginning to the next's)
  let draws = 0, tris = 0;
  window.__frame = { draws: 0, tris: 0 };
  for (const name of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
    const was = P[name];
    P[name] = function (...a) {
      draws++;
      tris += ((name.startsWith('drawElements') ? a[1] : a[2]) / 3) * (name.endsWith('Instanced') ? a[a.length - 1] : 1);
      return was.apply(this, a);
    };
  }
  const tick = () => { if (draws) window.__frame = { draws, tris: Math.round(tris) }; draws = tris = 0; requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
}, GFX);
const t0 = Date.now();
await page.goto(URL, { waitUntil: 'load' });
await page.waitForFunction(() => window.game, null, { timeout: 300000 });
console.log('the game is built in', Date.now() - t0, 'ms');
const list = await page.evaluate(() => {
  const g = window.game, W = g.sim.world;
  g.input.locked = true;
  for (const id of ['start', 'keys', 'talk', 'quest']) { const el = document.getElementById(id); if (el) el.style.display = 'none'; }
  window.__at = (x, z, look, pitch = 0.12, up = 0) => {
    const h = g.sim.hero;
    Object.assign(h, { x, z, y: W.floorAt(x, z, 1e9) + up, vx: 0, vz: 0, vy: 0, air: up > 0, inCar: false, yaw: look, hp: 1e9 });
    window.__hold = up > 0 ? h.y : null;
    g.cam.yaw = look;
    g.cam.pitch = pitch;
  };
  setInterval(() => { if (window.__hold != null) Object.assign(g.sim.hero, { vy: 0, y: window.__hold, air: true }); }, 4);
  window.__pump = n => {
    const eye = g.camera.position, feet = g.sim.hero;
    for (let i = 0; i < n; i++) {
      g.land.update(eye.x, eye.z, 50);
      g.trees.update(eye, 0.016);
      if (g.isle) g.isle.update(eye, g.land.loadR, performance.now() / 1000 + i, 0);
      if (g.forest && g.forest.update) g.forest.update(eye, feet, 0.016, 0.016, performance.now() / 1000, 0);
    }
  };
  // she stands on a glen's line `f` of the way along it, looking along it (dir 1: down it), `up` m over the bed
  window.__glen = (n, f, dir, pitch, up, aside = 0) => {
    const q = W.glens[n] || W.nooks.filter(o => o.line)[n - 100], L = q.line, i = Math.max(0, Math.min(L.length - 2, Math.round(f * (L.length - 1)))), j = Math.max(0, Math.min(L.length - 1, i + dir * 5));
    const l = Math.hypot(L[j].x - L[i].x, L[j].z - L[i].z) || 1, ux = (L[j].x - L[i].x) / l, uz = (L[j].z - L[i].z) / l;
    window.__at(L[i].x - uz * aside, L[i].z + ux * aside, Math.atan2(ux, uz) + (aside ? Math.atan2(-aside, 30) * -1 : 0), pitch, up);
  };
  window.__nook = (n, far, pitch, up, turn = 0) => {
    const q = W.nooks[n];
    let at = null;
    for (let a = turn; a < turn + 6.28; a += 0.3927) {
      const px = q.x + Math.sin(a) * far, pz = q.z + Math.cos(a) * far, y = W.groundAt(px, pz);
      if (W.col.blocked(px, pz)) continue;
      if (!at || y > at.y) at = { x: px, z: pz, y };
    }
    at ||= { x: q.x + far, z: q.z };
    window.__at(at.x, at.z, Math.atan2(q.x - at.x, q.z - at.z), pitch, up);
  };
  return { glens: (W.glens || []).map(q => q.name), nooks: (W.nooks || []).map(q => [q.kind, q.name, !!q.line]) };
});
console.log(JSON.stringify(list));
const shots = [];
list.glens.forEach((name, n) => {
  shots.push([`g${n + 1}-mouth`, `window.__glen(${n}, 0.97, -1, 0.1, 0)`]);
  shots.push([`g${n + 1}-along`, `window.__glen(${n}, 0.62, -1, 0.16, 0)`]);
  shots.push([`g${n + 1}-down`, `window.__glen(${n}, 0.3, 1, 0.16, 0)`]);
  shots.push([`g${n + 1}-rim`, `window.__glen(${n}, 0.5, 1, 0.42, 9, 16)`]);
});
let rav = 0;
list.nooks.forEach(([kind, , line], n) => {
  if (line) shots.push([`n${n + 1}-${kind}`, `window.__glen(${100 + rav++}, 0.75, -1, 0.1, 0)`]);
  else shots.push([`n${n + 1}-${kind}`, `window.__nook(${n}, ${kind === 'oak' ? 26 : 20}, 0.2, 2.5)`]);
});
// SPOTS=<file>: the shots' places are written there; SPOTS_IN=<file>: the shots are those places (the same cameras on
// a build of the game without the glens: the counts «before»)
const spotsIn = process.env.SPOTS_IN ? JSON.parse(fs.readFileSync(process.env.SPOTS_IN, 'utf8')) : null, spots = {};
if (spotsIn) (shots.length = 0), Object.entries(spotsIn).forEach(([name, p]) => shots.push([name, `window.__at(${p.join(', ')})`]));
fs.mkdirSync(OUT, { recursive: true });
const counts = {};
for (const [name, put] of shots.filter(s => s[0].includes(ONLY) || ONLY.split(',').includes(s[0]))) {
  const t = Date.now();
  await page.evaluate(put);
  spots[name] = await page.evaluate(() => { const g = window.game, h = g.sim.hero, W = g.sim.world; return [h.x, h.z, g.cam.yaw, g.cam.pitch, window.__hold != null ? h.y - W.floorAt(h.x, h.z, 1e9) : 0]; });
  await page.waitForTimeout(2000);
  await page.evaluate(() => window.__pump(50));
  await page.waitForTimeout(1200);
  await page.evaluate(() => window.__pump(25));
  await page.waitForFunction(() => window.game.firstSight.waiting === 0, null, { timeout: Number(process.env.HEAT || 30) * 1000 }).catch(() => {});
  await page.waitForTimeout(WAIT * 1000);
  await page.screenshot({ path: `${OUT}/glen-${name}.jpg`, type: 'jpeg', quality: 86, timeout: 300000 });
  const st = await page.evaluate(() => { const g = window.game, h = g.sim.hero; return { hero: [h.x, h.z].map(v => +v.toFixed(0)), programs: g.renderer.info.programs.length, linked: window.__linked, calls: window.__frame.draws, tris: window.__frame.tris, mons: g.sim.monsters.near.length }; });
  counts[name] = st;
  console.log(name, Math.round((Date.now() - t) / 1000) + ' s', JSON.stringify(st));
}
if (process.env.SPOTS) fs.writeFileSync(process.env.SPOTS, JSON.stringify(spots));
if (process.env.COUNTS) fs.writeFileSync(process.env.COUNTS, JSON.stringify(counts));
console.log('errors:', errs.length, errs.slice(0, 8));
await browser.close();
