// Pictures of the island's roads up close (client/island-roads.js; what each is made of: shared/island-road-look.js):
// road-<name>.jpg in the folder given. The first zone's country roads (the Tract, a side road with its grassy crown),
// the cobbles of a village and where they begin, the zone's border where the asphalt starts, a junction, a bridge's end.
// For an agent with no browser of the owner's at hand: a headless Chrome draws the game by software (SwiftShader), a
// frame a second or so. What it COUNTS is true (errors of the page, shaders built, draws, triangles), what it TIMES is not.
//   1. the game's server:   PORT=8219 node serve.js
//   2. this script:   URL='http://127.0.0.1:8219/?look=high&time=12' PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/road-shots.mjs [folder] [low|mid|high|ultra] [names,...]
// The places are found by what they are (a road by its id, a place by its key, the zone by the generator's lands), not
// by the road's look: the same cameras on a build of the game from before it (SPOTS=<file> writes them, SPOTS_IN=<file>
// reads them back).
import fs from 'node:fs';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = process.env.URL || 'http://127.0.0.1:8092/';
const OUT = process.argv[2] || '.', GFX = process.argv[3] || 'high', ONLY = process.argv[4] || '', WAIT = Number(process.env.WAIT || 6);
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
}, GFX);
const t0 = Date.now();
await page.goto(URL, { waitUntil: 'load' });
await page.waitForFunction(() => window.game, null, { timeout: 300000 });
console.log('the game is built in', Date.now() - t0, 'ms');
await page.evaluate(() => {
  const g = window.game, W = g.sim.world;
  g.input.locked = true;
  for (const id of ['start', 'keys', 'talk', 'quest']) { const el = document.getElementById(id); if (el) el.style.display = 'none'; }
  // she is put at a place, looking a way (the camera behind her looks the same way), its pitch; `up`: m over the ground (held there)
  window.__at = (x, z, look, pitch = 0.12, up = 0) => {
    const h = g.sim.hero;
    Object.assign(h, { x, z, y: W.floorAt(x, z, 1e9) + up, vx: 0, vz: 0, vy: 0, air: up > 0, inCar: false, yaw: look });
    window.__hold = up > 0 ? h.y : null;
    g.cam.yaw = look;
    g.cam.pitch = pitch;
  };
  setInterval(() => { if (window.__hold != null) Object.assign(g.sim.hero, { vy: 0, y: window.__hold, air: true }); }, 4);
  window.__road = id => W.roads.find(r => r.id === id);
  window.__site = key => W.sites.find(s => s.key === key);
  // the point of a road `s` m along it: [x, z, its way's yaw]; side: m to its left
  window.__on = (rd, s, side = 0) => {
    let i = 1;
    while (i < rd.len.length - 1 && rd.len[i] < s) i++;
    const [x, z] = rd.pts[i], [tx, tz] = rd.tan[i];
    return [x - tz * side, z + tx * side, Math.atan2(tx, tz)];
  };
  // on the Tract `m` m out of a place's lot on the way from the start, 2 m left of its middle: [x, z, the Tract's way there]
  window.__out = (key, m) => {
    const rd = window.__road('tract'), s = window.__site(key), off = i => Math.abs(Math.hypot(rd.pts[i][0] - s.x, rd.pts[i][1] - s.z) - s.r - m);
    let best = 0;
    rd.pts.forEach((p, i) => { if (rd.len[i] < s.s && off(i) < off(best)) best = i; });
    const [x, z] = rd.pts[best], [tx, tz] = rd.tan[best];
    return [x - tz * 2, z + tx * 2, Math.atan2(tx, tz)];
  };
  // is a place in the first zone (the generator's land there)
  window.__zone = (x, z) => {
    const G = W.island, { n, cell, half } = G.g, i = Math.max(0, Math.min(n - 1, Math.round((x + half) / cell))), j = Math.max(0, Math.min(n - 1, Math.round((z + half) / cell)));
    return [1, 2, 3].includes(G.land[i + j * n]); // (LAND: hope, meadows, bay)
  };
  window.__pump = n => {
    const eye = g.camera.position, feet = g.sim.hero;
    for (let i = 0; i < n; i++) {
      g.land.update(eye.x, eye.z, 50);
      g.trees.update(eye, 0.016);
      if (g.isle) g.isle.update(eye, g.land.loadR, performance.now() / 1000 + i, 0);
      if (g.forest && g.forest.update) g.forest.update(eye, feet, 0.016, 0.016, performance.now() / 1000, 0);
    }
  };
});
const shots = [
  // the Tract in the meadows, 3.3 km from the start: standing on it, looking along it
  ['tract', () => { const rd = window.__road('tract'), [x, z, yaw] = window.__on(rd, 3300, 2.5); window.__at(x, z, yaw, 0.16); }],
  // a side road (to Дубрава): its grassy crown, from on it
  ['side', () => { const rd = window.__road('to-oaks'), [x, z, yaw] = window.__on(rd, rd.len[rd.len.length - 1] * 0.45, 1.2); window.__at(x, z, yaw, 0.2); }],
  // the cobbles begin: 230 m out of Тихий Брод on the Tract, looking at it; and 175 m out, looking down at the road
  ['before-ford', () => { const [x, z, yaw] = window.__out('ford', 230); window.__at(x, z, yaw, 0.14); }],
  ['begin', () => { const [x, z, yaw] = window.__out('ford', 175); window.__at(x, z, yaw, 0.34); }],
  // in a village: the cobbled road by Тихий Брод's lot
  ['ford', () => { const s = window.__site('ford'); window.__at(s.qx + s.tx * 30 + s.nx * 1, s.qz + s.tz * 30 + s.nz * 1, Math.atan2(-s.tx, -s.tz), 0.2); }],
  // the start's town from the road into it
  ['hope', () => { const rd = window.__road('tract'), [x, z, yaw] = window.__on(rd, 120, -1.5); window.__at(x, z, yaw + Math.PI, 0.16); }],
  // where the first zone ends on the Tract's north part: the asphalt begins
  ['border', () => {
    const rd = window.__road('tract-n');
    let i = 1;
    while (i < rd.pts.length - 1 && window.__zone(rd.pts[i][0], rd.pts[i][1]) || rd.len[i] < 1450) i++;
    const s = rd.len[i] - 60, [x, z, yaw] = window.__on(rd, s, 2);
    window.__at(x, z, yaw, 0.14);
  }],
  // a junction: a side road (to the Bobr's door) meets the Tract, from up the side road
  ['junction', () => { const rd = window.__road('to-bobr'), n = rd.len[rd.len.length - 1], [x, z, yaw] = window.__on(rd, n - 34, 0); window.__at(x, z, yaw, 0.22); }],
  // the bay's bridge from its west end: the country road, then the deck
  ['bridge', () => { const rd = window.__road('bay'), [x, z, yaw] = window.__on(rd, 20, 2); window.__at(x, z, yaw, 0.1); }],
].filter(s => !ONLY || ONLY.split(',').includes(s[0]));
const spotsIn = process.env.SPOTS_IN ? JSON.parse(fs.readFileSync(process.env.SPOTS_IN, 'utf8')) : null, spots = {};
fs.mkdirSync(OUT, { recursive: true });
for (const [name, put] of shots) {
  const t = Date.now();
  if (spotsIn && spotsIn[name]) await page.evaluate(([x, z, yaw, pitch, up]) => window.__at(x, z, yaw, pitch, up), spotsIn[name]);
  else if (spotsIn) continue;
  else await page.evaluate(put);
  spots[name] = await page.evaluate(() => { const g = window.game, h = g.sim.hero, W = g.sim.world; return [h.x, h.z, g.cam.yaw, g.cam.pitch, window.__hold != null ? h.y - W.floorAt(h.x, h.z, 1e9) : 0]; });
  await page.waitForTimeout(2000);
  await page.evaluate(() => window.__pump(50));
  await page.waitForTimeout(1200);
  await page.evaluate(() => window.__pump(25));
  await page.waitForFunction(() => window.game.firstSight.waiting === 0, null, { timeout: 120000 }).catch(() => {});
  await page.waitForTimeout(WAIT * 1000);
  await page.screenshot({ path: `${OUT}/road-${name}.jpg`, type: 'jpeg', quality: 86, timeout: 300000 });
  const st = await page.evaluate(() => { const g = window.game, h = g.sim.hero; return { hero: [h.x, h.z].map(v => +v.toFixed(0)), programs: g.renderer.info.programs.length, linked: window.__linked, calls: g.renderer.info.render.calls, tris: g.renderer.info.render.triangles }; });
  console.log(name, Math.round((Date.now() - t) / 1000) + ' s', JSON.stringify(st));
}
if (process.env.SPOTS) fs.writeFileSync(process.env.SPOTS, JSON.stringify(spots));
console.log('errors:', errs.length, errs.slice(0, 8));
await browser.close();
