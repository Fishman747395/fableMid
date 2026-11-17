// Pictures of the ground of each of the island's twelve lands, near the ground and from a height:
//   land-<nn>-<key>-near.jpg, land-<nn>-<key>-high.jpg  in the folder given (or the current one), and the page's errors.
// A land's spot is found by what it is: a cell of that land (G.land) on its plain ground with no forest over it, no
// road by it and no water, the one nearest to the middle of all such cells. A thirteenth pair is a border: where the
// Tract leaves Берег Надежды.
// For an agent with no browser of the owner's at hand (a headless Chrome draws by software: what it counts is true,
// what it times is not).
//   1. the game's server on the island:   PORT=8131 node serve.js
//   2. this script:   URL=http://127.0.0.1:8131/ PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/lands-shots.mjs [folder] [low|mid|high|ultra] [a part of a land's key]
// The look of the picture and the hour are the address's: URL='http://127.0.0.1:8131/?look=high&time=12'.
// Before and after a change, side by side:  python3 tools/headless/lands-sheet.py <before> <after> <out.jpg>
import fs from 'node:fs';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = process.env.URL || 'http://127.0.0.1:8092/';
const OUT = process.argv[2] || '.', GFX = process.argv[3] || 'mid', ONLY = process.argv[4] || '';
const HIGH = 70; // m over the ground the second picture is taken from
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 800, height: 450 } });
const errs = [];
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('ReadPixels')) errs.push(m.text().slice(0, 200)); });
page.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 300)));
await page.addInitScript(gfx => {
  try { localStorage.setItem('gtamid.gfx', gfx); localStorage.setItem('gtamid.lang', 'ru'); } catch {}
  const P = WebGL2RenderingContext.prototype, link = P.linkProgram;
  window.__linked = 0;
  P.linkProgram = function (...a) { window.__linked++; return link.apply(this, a); };
}, GFX);
await page.goto(URL, { waitUntil: 'load' });
await page.waitForFunction(() => window.game, null, { timeout: 240000 });
const spots = await page.evaluate(() => {
  const g = window.game, W = g.sim.world, G = W.island, { n, cell, half } = G.g;
  g.input.locked = true;
  for (const id of ['start', 'keys']) document.getElementById(id).style.display = 'none';
  window.__at = (x, z, look, pitch, up = 0) => {
    const h = g.sim.hero;
    Object.assign(h, { x, z, y: W.groundAt(x, z) + up, vx: 0, vz: 0, vy: 0, air: up > 0, inCar: false, yaw: look, safe: 600 });
    g.cam.yaw = look;
    g.cam.pitch = pitch;
    window.__hold = up > 0 ? h.y : null;
  };
  setInterval(() => { if (window.__hold != null) Object.assign(g.sim.hero, { vy: 0, y: window.__hold }); }, 4);
  // the twelve lands by the plan's numbers (1..12 of the generator's list), each at its spot
  const out = [];
  for (let l = 1; l <= 12; l++) {
    const cells = [];
    let sx = 0, sz = 0;
    for (let j = 2; j < n - 2; j += 2)
      for (let i = 2; i < n - 2; i += 2) {
        const c = i + j * n, x = i * cell - half, z = j * cell - half;
        if (G.land[c] !== l || G.forest[c] || G.lake[c] || W.roadNear(x, z, 60) || W.waterAt(x, z) > W.groundAt(x, z)) continue;
        if (l !== 8 && G.biome[c] !== (l === 7 ? 3 : 2)) continue; // (its plain ground; the swamps are wet all over; the pass is rock)
        cells.push([x, z]);
        sx += x;
        sz += z;
      }
    if (!cells.length) continue;
    const mx = sx / cells.length, mz = sz / cells.length;
    cells.sort((a, b) => Math.hypot(a[0] - mx, a[1] - mz) - Math.hypot(b[0] - mx, b[1] - mz));
    out.push({ n: l, x: cells[0][0], z: cells[0][1], look: Math.atan2(-cells[0][0], -cells[0][1]) }); // (looking towards МИД)
  }
  // a border: the Tract's first point out of the first land, looking along it
  const T = W.roads.find(r => r.id === 'tract'), landAt = p => G.land[Math.round((p[0] + half) / cell) + Math.round((p[1] + half) / cell) * n];
  const i = T.pts.findIndex(p => landAt(p) !== 1 && landAt(p) !== 0);
  if (i > 0) out.push({ n: 13, key: 'border', x: T.pts[i][0] - T.tan[i][1] * 14, z: T.pts[i][1] + T.tan[i][0] * 14, look: Math.atan2(T.tan[i][0], T.tan[i][1]) });
  return out;
});
const KEYS = ['', 'hope', 'meadows', 'bay', 'canyons', 'moon', 'steppe', 'swamps', 'pass', 'crystal', 'ash', 'sky', 'heart'];
for (const s of spots) {
  const key = s.key || KEYS[s.n];
  if (ONLY && !key.includes(ONLY)) continue;
  for (const [view, pitch, up] of [['near', 0.3, 0], ['high', 0.62, HIGH]]) {
    const file = `${OUT}/land-${String(s.n).padStart(2, '0')}-${key}-${view}.jpg`;
    if (process.env.KEEP && fs.existsSync(file)) continue; // (KEEP=1: a picture already there is not taken again)
    await page.evaluate(([q, p, u]) => window.__at(q.x, q.z, q.look, p, u), [s, pitch, up]);
    await page.waitForTimeout(4000);
    await page.waitForFunction(() => window.game.firstSight.waiting === 0, null, { timeout: 120000 }).catch(() => {});
    await page.waitForTimeout(Number(process.env.WAIT || 8) * 1000);
    await page.screenshot({ path: file, type: 'jpeg', quality: 85, timeout: 240000 });
    const st = await page.evaluate(() => { const g = window.game, h = g.sim.hero; return { at: [h.x, h.y, h.z].map(v => Math.round(v)), programs: g.renderer.info.programs.length, linked: window.__linked, calls: g.renderer.info.render.calls, tris: g.renderer.info.render.triangles }; });
    console.log(key, view, JSON.stringify(st));
  }
}
console.log('errors:', errs.length, errs.slice(0, 6));
await browser.close();
