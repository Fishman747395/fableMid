// The trees, for an agent with no browser of the owner's (see shots.mjs for how a headless Chrome draws the game):
// a picture of each kind of place the map has trees in (the fields, a city street, Port-Mid's palms, the coast, the
// swamp, the forest's edge), and what the page asks of the video card there: draw calls and triangles a frame, and,
// while the camera turns, the shaders built and the buffers sent up (a hitch on turning: CLAUDE.md).
// shot-trees-<place>.jpg in the folder given.
//   1. the game's server:   node serve.js            (in the game's folder)
//   2. this script:         PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/tree-probe.mjs [folder] [shots|count|all] [low|mid|high|ultra] [a part of the places' names: only those]
// A headless Chrome draws by software: its counts are true, its timings are not.
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = process.env.URL || 'http://127.0.0.1:8092/';
const OUT = process.argv[2] || '.', WHAT = process.argv[3] || 'all', GFX = process.argv[4] || 'high', ONLY = process.argv[5] || '';
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errs = [];
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('ReadPixels')) errs.push(m.text().slice(0, 200)); });
page.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 300)));
await page.addInitScript(gfx => {
  try { localStorage.setItem('gtamid.gfx', gfx); localStorage.setItem('gtamid.lang', 'ru'); } catch {}
  // every call of the video card that sends something up or draws, counted a frame
  const P = WebGL2RenderingContext.prototype, S = (window.__gl = { frame: {} });
  for (const name of ['compileShader', 'linkProgram', 'bufferData', 'bufferSubData', 'texImage2D', 'texSubImage2D', 'texStorage2D', 'drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
    const f = P[name];
    if (!f) continue;
    P[name] = function (...a) {
      const c = (S.frame[name] ||= [0, 0]);
      c[0]++;
      if ((name === 'bufferData' || name === 'bufferSubData') && a[1] && a[1].byteLength) c[1] += a[1].byteLength;
      return f.apply(this, a);
    };
  }
}, GFX);
await page.goto(URL, { waitUntil: 'load' });
await page.waitForFunction(() => window.game, null, { timeout: 180000 });
const places = await page.evaluate(() => {
  const g = window.game, s = g.sim, W = s.world;
  document.head.appendChild(document.createElement('style')).textContent = '#start, #classes, #classNote, #keys { visibility: hidden }';
  s.raid.next = Infinity;
  s.life = Infinity;
  s.monsters.packs = [];
  s.cars = [s.car];
  // a place of a road well inside a land: the first point of a road out of the cities with that land 150 m before and after it
  const onRoad = land => {
    for (const rd of W.roads) {
      if (rd.city || !rd.tan) continue;
      for (let i = 15; i < rd.pts.length - 15; i += 5)
        if ([-15, -8, 0, 8, 15].every(k => W.biomeAt(rd.pts[i + k][0], rd.pts[i + k][1]) === land && !W.cityAt?.(rd.pts[i + k][0], rd.pts[i + k][1])) && Math.abs(rd.pts[i][0]) < W.edge - 300 && Math.abs(rd.pts[i][1]) < W.edge - 300)
          return { x: rd.pts[i][0], z: rd.pts[i][1], yaw: Math.atan2(rd.tan[i][0], rd.tan[i][1]) };
    }
    return null;
  };
  const N = W.roads.find(r => r.id === 'N'), a = N.pts.findIndex(p => W.biomeAt(p[0], p[1]) === 'forest') - 30;
  const port = W.cities.find(c => c.id === 'port'), park = port.parks[0];
  window.PLACES = {
    fields: onRoad('fields'), coast: onRoad('coast'), swamp: onRoad('swamp'), hills: onRoad('hills'), taiga: onRoad('taiga'),
    // a street of Mid-City with trees along its pavements, looked along from its middle
    street: { x: 60, z: -390, yaw: Math.PI / 2 },
    // a park of Port-Mid from 45 m to its north
    port: { x: park.cx, z: park.cz - 45, yaw: 0 },
    edge: { x: N.pts[a][0], z: N.pts[a][1], yaw: Math.atan2(N.tan[a][0], N.tan[a][1]) },
    forest: (i => ({ x: N.pts[i][0], z: N.pts[i][1], yaw: Math.atan2(N.tan[i][0], N.tan[i][1]) }))((a + 30 + N.pts.map(p => W.biomeAt(p[0], p[1]) === 'forest').lastIndexOf(true)) >> 1), // the middle of the forest road
  };
  // she on foot at a place, looking along it
  window.goTo = name => {
    const A = window.PLACES[name], h = s.hero;
    Object.assign(s.car, { x: A.x - Math.sin(A.yaw) * 80, z: A.z - Math.cos(A.yaw) * 80, vx: 0, vz: 0 });
    Object.assign(h, { inCar: false, x: A.x, z: A.z, y: W.surfaceAt(A.x, A.z), yaw: A.yaw, vx: 0, vz: 0, vy: 0, air: false });
    g.cam.yaw = A.yaw;
    g.cam.pitch = 0.02;
  };
  return window.PLACES;
});
console.log('places', JSON.stringify(places, (k, v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v)));
// the game runs on at the new place until everything in reach is built and has been drawn once
const settle = async secs => {
  await page.evaluate(() => (window.game.input.locked = true));
  await page.waitForTimeout(secs * 1000);
  // (the trees are built a step a frame and a headless frame takes seconds: here they are asked to build on at once)
  await page.evaluate(() => {
    const g = window.game, t = g.trees || g.forest;
    for (let i = 0; i < 3000 && (i < 2 || [...t.blocks.values()].some(b => t.todo(b))); i++) t.update(g.camera.position, 0);
  });
  await page.waitForFunction(() => {
    const g = window.game, f = g.trees || g.forest, was = window.builtWas;
    window.builtWas = f.built;
    return g.firstSight.waiting === 0 && was === f.built;
  }, null, { timeout: 150000, polling: 3000 }).catch(() => console.log('still building, or first sight still waiting'));
  await page.evaluate(() => (window.game.input.locked = false));
  await page.waitForTimeout(2500);
};
const count = async () => {
  const rows = await page.evaluate(async () => {
    const g = window.game, S = window.__gl, info = g.renderer.info, out = [];
    info.autoReset = false;
    g.input.locked = true;
    // (by frames, not by the clock: a headless Chrome draws a frame or two a second)
    let i = 0;
    await new Promise(done => {
      const tick = () => {
        const f = S.frame, n = k => (f[k] ? f[k][0] : 0);
        S.frame = {};
        const sweep = i >= 40;
        if (sweep) g.input.dx += (4 * Math.PI) / 120 / 0.0022; // twice round in 120 frames
        if (i > 0) out.push({ t: i, sweep, draws: n('drawElements') + n('drawArrays') + n('drawElementsInstanced') + n('drawArraysInstanced'), tris: info.render.triangles,
          compile: n('compileShader'), link: n('linkProgram'), buf: n('bufferData') + n('bufferSubData'), bufKB: Math.round(((f.bufferData ? f.bufferData[1] : 0) + (f.bufferSubData ? f.bufferSubData[1] : 0)) / 1024),
          tex: n('texImage2D') + n('texSubImage2D') + n('texStorage2D') });
        info.reset();
        if (++i <= 160) requestAnimationFrame(tick);
        else done();
      };
      requestAnimationFrame(tick);
    });
    info.autoReset = true;
    g.input.locked = false;
    return out;
  });
  const sum = (r, k) => r.reduce((s, o) => s + o[k], 0), max = (r, k) => r.reduce((s, o) => Math.max(s, o[k]), 0), avg = (r, k) => Math.round(sum(r, k) / (r.length || 1));
  for (const [name, r] of [['still', rows.filter(o => !o.sweep && o.t > 10)], ['turning', rows.filter(o => o.sweep)]])
    console.log('   ', name, 'frames', r.length, '| draw calls a frame: avg', avg(r, 'draws'), 'max', max(r, 'draws'), '| triangles a frame: avg', avg(r, 'tris'), 'max', max(r, 'tris'),
      '| shaders built', sum(r, 'compile'), 'programs linked', sum(r, 'link'), '| buffers sent', sum(r, 'buf'), 'KB', sum(r, 'bufKB'), 'biggest frame KB', max(r, 'bufKB'), '| textures sent', sum(r, 'tex'));
};
for (const name of Object.keys(places)) {
  if (!places[name] || !name.includes(ONLY)) continue;
  await page.evaluate(n => window.goTo(n), name);
  await settle(10);
  await page.evaluate(n => window.goTo(n), name); // (the camera as it was set: the game ran on meanwhile)
  await page.waitForTimeout(1500);
  if (WHAT !== 'count') await page.screenshot({ path: `${OUT}/shot-trees-${name}.jpg`, type: 'jpeg', quality: 85 });
  console.log(name, JSON.stringify(await page.evaluate(() => {
    const g = window.game, h = g.sim.hero, t = g.trees || g.forest, bl = [...t.blocks.values()];
    return { x: Math.round(h.x), z: Math.round(h.z), land: g.sim.world.biomeAt(h.x, h.z), fog: Math.round(g.scene.fog.far), whole: bl.filter(b => b.whole).length, far: bl.filter(b => b.far && b.far.visible).length, blocks: bl.length, programs: g.renderer.info.programs.length };
  })));
  if (WHAT !== 'shots') await count();
}
console.log('errors:', errs.length, errs.slice(0, 6));
await browser.close();
