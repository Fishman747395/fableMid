// Driving up to a forest, a picture every few metres: do the trees change their look on the way (a far tree turning
// into a near one must not be seen: client/trees.js)? Her car is put on a road before the first long forest it enters
// (the Tract on the island, the road N on the old map), on the straight line to the forest's edge, and moved along it
// from FROM m to TO m before the edge, STEP m a picture; the camera sits behind the car and looks the same way all the
// time. approach-<m>.jpg in the folder given, and approach.json: where it was, and for every picture how many blocks
// of trees were drawn whole.
// For an agent with no browser of the owner's (see shots.mjs for how a headless Chrome draws the game).
//   1. the game's server:   PORT=8181 node serve.js            (the island: MAP=island)
//   2. this script:         URL=http://127.0.0.1:8181/ PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/tree-approach.mjs [folder] [low|mid|high|ultra]
//   3. the strip and the measure:   python3 tools/headless/tree-approach-sheet.py <folder> [another folder to lay under it] <the sheet.jpg>
// FROM, TO, STEP (m; 200, 40, 5), ROAD (a road's id) and SIDE (m to the road's left) may be set. The look of the
// picture and the hour are the address's: URL='http://127.0.0.1:8181/?look=high&time=12'.
// A picture that is in the folder already is not taken again (a run cut short is gone on with: run it once more).
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = process.env.URL || 'http://127.0.0.1:8092/';
const OUT = process.argv[2] || '.', GFX = process.argv[3] || 'high';
const FROM = Number(process.env.FROM || 200), TO = Number(process.env.TO || 40), STEP = Number(process.env.STEP || 5), SIDE = Number(process.env.SIDE || 0);
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errs = [];
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('ReadPixels')) errs.push(m.text().slice(0, 200)); });
page.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 300)));
await page.addInitScript(gfx => {
  try { localStorage.setItem('gtamid.gfx', gfx); localStorage.setItem('gtamid.lang', 'ru'); } catch {}
  // (the shaders built are counted: none may be built on the way)
  const P = WebGL2RenderingContext.prototype, link = P.linkProgram;
  window.__linked = 0;
  P.linkProgram = function (...a) { window.__linked++; return link.apply(this, a); };
}, GFX);
await page.goto(URL, { waitUntil: 'load' });
await page.waitForFunction(() => window.game, null, { timeout: 240000 });
const place = await page.evaluate(({ id, side }) => {
  const g = window.game, s = g.sim, W = s.world;
  document.head.appendChild(document.createElement('style')).textContent = '#start, #classes, #classNote, #keys { visibility: hidden }';
  g.input.locked = true;
  if (s.raid) s.raid.next = Infinity;
  s.monsters.packs = [];
  s.cars = [s.car];
  // the road's first point in a forest that goes on along it for 500 m, with 300 m of open land before it
  const rd = W.roads.find(r => r.id === (id || (W.island ? 'tract' : 'N'))), len = i => (rd.len ? rd.len[i] : i * 10), inF = rd.pts.map(p => W.forest.depth(p[0], p[1]) > 0);
  let edge = -1;
  for (let i = 1; i < rd.pts.length && edge < 0; i++) {
    if (!inF[i] || inF[i - 1]) continue;
    let a = i - 1, b = i;
    while (a > 0 && !inF[a - 1]) a--;
    while (b < rd.pts.length - 1 && inF[b + 1]) b++;
    if (len(i) - len(a) >= 300 && len(b) - len(i) >= 500) edge = i;
  }
  let back = edge;
  while (back > 0 && len(edge) - len(back) < 200) back--;
  const [ex, ez] = rd.pts[edge], [bx, bz] = rd.pts[back], l = Math.hypot(ex - bx, ez - bz), dx = (ex - bx) / l, dz = (ez - bz) / l;
  window.__way = { ex: ex - dz * side, ez: ez + dx * side, dx, dz, yaw: Math.atan2(dx, dz) };
  // her car `m` m before the edge, she in it; it is held there (the game runs on: the land is built, the trees too)
  window.__put = m => {
    const A = window.__way, x = A.ex - A.dx * m, z = A.ez - A.dz * m;
    window.__pin = { x, z, y: W.floorAt ? W.floorAt(x, z, 1e9) : W.groundAt(x, z), yaw: A.yaw };
  };
  setInterval(() => {
    const p = window.__pin;
    if (!p) return;
    Object.assign(s.car, { x: p.x, z: p.z, yaw: p.yaw, vx: 0, vz: 0, spin: 0 });
    if (!s.hero.inCar) Object.assign(s.hero, { x: p.x, y: p.y, z: p.z, yaw: p.yaw, vx: 0, vz: 0, inCar: true });
    g.cam.yaw = p.yaw;
    g.cam.pitch = 0.1;
  }, 4);
  return { road: rd.id, edge, x: Math.round(ex), z: Math.round(ez), yaw: +window.__way.yaw.toFixed(2), map: document.body.dataset.map || 'world' };
}, { id: process.env.ROAD || '', side: SIDE });
console.log('the forest\'s edge:', JSON.stringify(place));
// At a place everything in reach is built and drawn once before the picture. The trees are built a step a frame
// and a headless frame takes seconds: here they are asked to build on at once, with no frame between the steps
// (the same steps in the same order; the game does it over some hundreds of frames).
const settle = async first => {
  await page.waitForTimeout(first ? 15000 : 1500);
  for (let round = 0; round < (first ? 4 : 2); round++) {
    await page.evaluate(() => {
      const g = window.game, t = g.trees;
      for (let i = 0; i < 400 && (i < 2 || [...t.blocks.values()].some(b => t.todo(b))); i++) t.update(g.camera.position, 0);
    });
    await page.waitForFunction(() => {
      const g = window.game, was = window.__builtWas;
      window.__builtWas = g.trees.built;
      return g.firstSight.waiting === 0 && was === g.trees.built;
    }, null, { timeout: 240000, polling: 1500 }).catch(() => console.log('still building, or first sight still waiting'));
  }
  await page.waitForTimeout(1200);
};
const rows = [];
let first = true, linked0 = 0;
for (let m = FROM; m >= TO; m -= STEP) {
  const name = `approach-${String(m).padStart(3, '0')}.jpg`, note = `${OUT}/approach-${String(m).padStart(3, '0')}.json`;
  if (existsSync(`${OUT}/${name}`) && existsSync(note)) {
    rows.push(JSON.parse(readFileSync(note, 'utf8')));
    continue;
  }
  await page.evaluate(q => window.__put(q), m);
  await settle(first);
  if (first) linked0 = await page.evaluate(() => window.__linked);
  first = false;
  await page.screenshot({ path: `${OUT}/${name}`, type: 'jpeg', quality: 92, timeout: 120000 });
  const st = await page.evaluate(() => {
    const g = window.game, t = g.trees, bl = [...t.blocks.values()], i = g.renderer.info;
    return { whole: bl.filter(b => b.whole).length, blocks: bl.length, calls: i.render.calls, tris: i.render.triangles, linked: window.__linked, fog: Math.round(g.scene.fog.far), car: [g.sim.car.x, g.sim.car.z].map(Math.round) };
  });
  rows.push({ m, name, ...st, linked: st.linked - linked0 });
  writeFileSync(note, JSON.stringify(rows[rows.length - 1]));
  console.log(m, JSON.stringify(rows[rows.length - 1]));
}
writeFileSync(`${OUT}/approach.json`, JSON.stringify({ place, gfx: GFX, url: URL.replace(/^[^?]*/, ''), rows }, null, 1));
console.log('shaders built on the way (in this run):', Math.max(0, ...rows.map(r => r.linked)), '| errors:', errs.length, errs.slice(0, 6));
await browser.close();
