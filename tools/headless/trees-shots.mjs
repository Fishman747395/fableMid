// The zone's trees looked at for what they are (the night of 17 Nov: crowns of clumps, the summer forest, the far
// trees): a lone tree from close by, a grove, the forest's edge from the meadow and from inside, the line where a
// near tree turns into its far one; and what the page asks of the video card at each: draw calls, triangles, shaders.
// trees-<name>.jpg in the folder given. (How a headless Chrome draws the game: zone-shots.mjs.)
//   1. the game's server:   PORT=8221 node serve.js
//   2. this script:   URL='http://127.0.0.1:8221/?look=high&time=12' PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/trees-shots.mjs [folder] [low|mid|high|ultra] [a part of a shot's name]
// SPOTS=<file>: the cameras are written there; SPOTS_IN=<file>: read from there (the same cameras on another build).
// SWAP=<names>: at those shots also trees-<name>-near.jpg (every tree drawn as its near one as far as its block has
// near things) and -far.jpg (every tree as its far one), and -band.json: the screen boxes of the far crowns standing
// in the band where the one turns into the other ([x0, y0, x1, y1, m from the camera], dots); trees-swap.py measures
// how the two differ there (a band that is seen: the far tree is not the near one seen from afar).
import fs from 'node:fs';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = process.env.URL || 'http://127.0.0.1:8092/';
const OUT = process.argv[2] || '.', GFX = process.argv[3] || 'high', ONLY = process.argv[4] || '', WAIT = Number(process.env.WAIT || 5), SWAP = (process.env.SWAP || '').split(',');
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errs = [];
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('ReadPixels')) errs.push(m.text().slice(0, 300)); });
page.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 400)));
await page.addInitScript(gfx => {
  try { localStorage.setItem('gtamid.gfx', gfx); localStorage.setItem('gtamid.lang', 'ru'); } catch {}
  const P = WebGL2RenderingContext.prototype, link = P.linkProgram;
  window.__linked = 0;
  P.linkProgram = function (...a) { window.__linked++; return link.apply(this, a); };
  // the draw calls and triangles of a whole frame (the world and what glows over it): counted from one frame's
  // beginning to the next's (the callbacks of one frame share its time)
  const S = (window.__gl = { draws: 0, last: null });
  for (const name of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
    const f = P[name];
    P[name] = function (...a) { S.draws++; return f.apply(this, a); };
  }
  const raf = window.requestAnimationFrame.bind(window);
  let at = -1;
  window.requestAnimationFrame = cb => raf(t => {
    const info = window.game && window.game.renderer.info;
    if (t !== at && info) {
      at = t;
      S.last = { draws: S.draws, tris: info.render.triangles };
      info.autoReset = false;
      info.reset();
      S.draws = 0;
    }
    cb(t);
  });
}, GFX);
await page.goto(URL, { waitUntil: 'load' });
await page.waitForFunction(() => window.game, null, { timeout: 300000 });
const found = await page.evaluate(() => {
  const g = window.game, W = g.sim.world, VC = W.VC, S = W.start;
  g.input.locked = true;
  for (const id of ['start', 'keys', 'talk', 'quest']) { const el = document.getElementById(id); if (el) el.style.display = 'none'; }
  g.sim.monsters.packs = [];
  window.__at = (x, z, look, pitch = 0.1) => {
    Object.assign(g.sim.hero, { x, z, y: W.floorAt(x, z, 1e9), vx: 0, vz: 0, vy: 0, inCar: false, yaw: look });
    g.cam.yaw = look;
    g.cam.pitch = pitch;
  };
  // which trees are drawn how (SWAP): 'near': every tree as its near one wherever its block has near things; 'far':
  // near ones up to where the band begins, far ones from there on, with no band; 'none': only the trees before the
  // band; null: as the game draws them
  const F = g.trees.fade, was = ['near', 'far', 'farNear'].map(k => F[k].value.clone()), NEVER = 1e9;
  window.__swap = mode => {
    ['near', 'far', 'farNear'].forEach((k, i) => F[k].value.copy(was[i]));
    const from = was[0].x;
    if (mode === 'near') F.near.value.x = F.farNear.value.x = NEVER;
    if (mode === 'far' || mode === 'none') F.near.value.set(from, 1e6, NEVER, 1), F.farNear.value.set(from, 1e6, was[2].z, was[2].w);
    if (mode === 'none') F.farNear.value.x = NEVER, F.far.value.z = -NEVER;
  };
  // the screen boxes of the far crowns of the trees in the band (their far piece is the crown's box): [x0, y0, x1, y1, m]
  window.__band = () => {
    const cam = g.camera, from = was[0].x, to = from + 1 / was[0].y, f = innerHeight / 2 / Math.tan((cam.fov * Math.PI) / 360), p = cam.position.clone(), out = [];
    for (const b of g.trees.blocks.values()) {
      if (!b.part || !b.whole) continue;
      const a = b.part.im.instanceMatrix.array;
      for (let i = 0; i < b.part.n; i++) {
        const e = a.subarray(32 * i, 32 * i + 16), d = p.set(e[12], e[13], e[14]).distanceTo(cam.position); // (a tree's crown is the first of its two pieces)
        if (e[5] <= 0 || d < from || d > to) continue;
        p.project(cam);
        if (p.z > 1 || Math.abs(p.x) > 1.1 || Math.abs(p.y) > 1.1) continue;
        const x = ((p.x + 1) / 2) * innerWidth, y = ((1 - p.y) / 2) * innerHeight, w = (Math.abs(e[0]) / d) * f, h = (e[5] / d) * f;
        out.push([x - w, y - h, x + w, y + h, d].map(Math.round));
      }
    }
    return out;
  };
  // what the trees cost: their things drawn (calls) and triangles, and the whole frame's (the last one drawn)
  window.__cost = () => {
    let calls = 0, tris = 0;
    g.trees.root.traverseVisible(o => {
      if (!o.isMesh || (o.isInstancedMesh && !o.count)) return;
      const n = o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count;
      calls++;
      tris += (n / 3) * (o.isInstancedMesh ? o.count : 1);
    });
    const i = g.renderer.info, L = window.__gl.last || {};
    return { programs: i.programs.length, linked: window.__linked, frameCalls: L.draws, frameTris: L.tris, treeCalls: calls, treeTris: Math.round(tris) };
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
  // the trees within `far` m of the start, and how deep in the forest a place is
  const trees = [], far = 900, deep = (x, z) => W.forest.depth(x, z);
  for (let ix = Math.floor((S.x - far) / VC); ix <= Math.floor((S.x + far) / VC); ix++)
    for (let iz = Math.floor((S.z - far) / VC); iz <= Math.floor((S.z + far) / VC); iz++) trees.push(...W.trees.cell(ix, iz).trees);
  const lone = trees.filter(t => t.kind !== 'gold' && t.kind !== 'dead' && deep(t.x, t.z) === 0), near = (t, r) => lone.filter(o => o !== t && Math.hypot(o.x - t.x, o.z - t.z) < r);
  const open = (x, z) => deep(x, z) === 0 && !W.col.blocked(x, z) && W.waterAt(x, z) < W.groundAt(x, z) - 0.2;
  // a place `d` m from a tree to look at it from: the first open one round it, from the south on (the sun at noon behind the camera)
  const from = (t, d) => { for (let a = 0; a < 6.28; a += 0.5) { const x = t.x + Math.sin(a) * d, z = t.z + Math.cos(a) * d; if (open(x, z)) return [x, z, Math.atan2(t.x - x, t.z - z)]; } return null; };
  const out = {};
  const put = (name, t, d, pitch) => { const p = t && from(t, d); if (p) out[name] = [...p, pitch]; };
  const by = (kind, least) => lone.filter(t => t.kind === kind && t.c >= least).sort((a, b) => near(a, 30).length - near(b, 30).length);
  // a broad oak and a birch standing alone, from close by; a grove (the tree with most trees round it)
  put('oak', by('oak', 6.5)[0], 24, 0.3);
  put('birch', by('birch', 4)[0], 20, 0.3);
  put('grove', [...lone].sort((a, b) => near(b, 40).length - near(a, 40).length)[0], 46, 0.16);
  // the line where a near tree turns into its far one: a tree with many trees 50..130 m behind it, looked at from 60 m
  const row = t => lone.filter(o => { const d = Math.hypot(o.x - t.x, o.z - t.z); return d > 20 && d < 120; }).length;
  put('band', [...lone].sort((a, b) => row(b) - row(a))[0], 62, 0.1);
  // the forest's edge nearest to the start, from the meadow 55 m before it, and from 25 m inside it
  let edge = null;
  for (let r = 40; r < far && !edge; r += 20) for (let a = 0; a < 6.28 && !edge; a += 0.2) { const x = S.x + Math.sin(a) * r, z = S.z + Math.cos(a) * r; if (deep(x, z) > 0.6 && W.zoneAt(x, z) === 'forest') edge = { x, z, a }; }
  if (edge) {
    let r = 0;
    while (r < 400 && deep(edge.x - Math.sin(edge.a) * r, edge.z - Math.cos(edge.a) * r) > 0) r += 5; // (back towards the start to the forest's edge)
    const at = d => [edge.x - Math.sin(edge.a) * (r + d), edge.z - Math.cos(edge.a) * (r + d)];
    out.edge = [...at(55), edge.a, 0.12];
    out['edge-near'] = [...at(18), edge.a + 0.5, 0.2];
    out.inside = [...at(-60), edge.a, 0.16];
  }
  return out;
});
const spots = process.env.SPOTS_IN ? JSON.parse(fs.readFileSync(process.env.SPOTS_IN, 'utf8')) : found;
if (process.env.SPOTS) fs.writeFileSync(process.env.SPOTS, JSON.stringify(spots));
fs.mkdirSync(OUT, { recursive: true });
for (const name in spots) {
  if (ONLY && !ONLY.split(',').includes(name)) continue;
  const t = Date.now();
  await page.evaluate(([x, z, yaw, pitch]) => window.__at(x, z, yaw, pitch), spots[name]);
  await page.waitForTimeout(2000);
  await page.evaluate(() => window.__pump(60));
  await page.waitForTimeout(1200);
  await page.evaluate(() => window.__pump(30));
  await page.waitForFunction(() => window.game.firstSight.waiting === 0, null, { timeout: 120000 }).catch(() => {});
  await page.waitForTimeout(WAIT * 1000);
  await page.screenshot({ path: `${OUT}/trees-${name}.jpg`, type: 'jpeg', quality: 88, timeout: 300000 });
  const st = await page.evaluate(() => window.__cost());
  console.log(name, Math.round((Date.now() - t) / 1000) + ' s', JSON.stringify(st));
  if (!SWAP.includes(name)) continue;
  fs.writeFileSync(`${OUT}/trees-${name}-band.json`, JSON.stringify(await page.evaluate(() => window.__band())));
  for (const mode of ['near', 'far', 'none']) {
    await page.evaluate(m => window.__swap(m), mode);
    await page.evaluate(() => new Promise(done => requestAnimationFrame(() => done()))); // (a frame drawn so)
    await page.screenshot({ path: `${OUT}/trees-${name}-${mode}.jpg`, type: 'jpeg', quality: 92, timeout: 300000 });
  }
  await page.evaluate(() => window.__swap(null));
  console.log(name, 'near | far | none', Math.round((Date.now() - t) / 1000) + ' s');
}
console.log('errors:', errs.length, errs.slice(0, 8));
await browser.close();
