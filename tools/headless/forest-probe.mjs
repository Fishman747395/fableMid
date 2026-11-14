// The forest, for an agent with no browser of the owner's (see shots.mjs for how a headless Chrome draws the game):
// pictures of a forest road from the car's camera and from hers on foot, off the road between the trunks, and what the
// page asks of the video card there: draw calls and triangles a frame, and, while the camera turns, the shaders built
// and the buffers sent up (a hitch on turning: CLAUDE.md).  shot-forest-<name>.jpg in the folder given.
//   1. the game's server:   node serve.js            (in the game's folder)
//   2. this script:         PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/forest-probe.mjs [folder] [shots|count|all] [low|mid|high|ultra] [a part of the pictures' names: only those]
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
await page.evaluate(() => {
  const g = window.game, s = g.sim, W = s.world;
  document.head.appendChild(document.createElement('style')).textContent = '#start, #classes, #classNote, #keys { visibility: hidden }';
  s.raid.next = Infinity;
  s.life = Infinity;
  s.monsters.packs = [];
  // the place: the middle of road N's way through the forest (the same as tools/forest-test.js ROAD)
  const rd = W.roads.find(r => r.id === 'N'), in1 = rd.pts.map(p => W.biomeAt(p[0], p[1]) === 'forest'), a = in1.indexOf(true), b = in1.lastIndexOf(true), i = (a + b) >> 1;
  const place = k => ({ x: rd.pts[k][0], z: rd.pts[k][1], tx: rd.tan[k][0], tz: rd.tan[k][1], yaw: Math.atan2(rd.tan[k][0], rd.tan[k][1]) });
  window.AT = place(i);
  window.EDGE = place(a + 2); // where the road comes into the forest
  window.OUT = place(a - 30); // on the road before the forest, looking at it
  const still = o => Object.assign(o, { vx: 0, vz: 0, vy: 0 });
  // her car on the road, in its right lane, she at the wheel; the camera behind it
  window.inCar = () => {
    const A = window.AT, c = s.car, px = A.x - A.tz * -2.2, pz = A.z + A.tx * -2.2;
    Object.assign(still(c), { x: px, z: pz, yaw: A.yaw, y: W.groundAt(px, pz), steer: 0, spin: 0, air: false });
    Object.assign(s.hero, { inCar: true, x: px, z: pz });
    g.cam.yaw = A.yaw;
    g.cam.pitch = 0.12;
  };
  // she on foot: `side` m to the left of the road's middle at a place of it, looking along the road turned by `turn`
  window.onFoot = (side = 0, A = window.AT, turn = 0, pitch = 0.1) => {
    const px = A.x + A.tz * side, pz = A.z - A.tx * side;
    Object.assign(s.car, { x: A.x - A.tx * 60, z: A.z - A.tz * 60 });
    Object.assign(still(s.hero), { inCar: false, x: px, z: pz, y: W.surfaceAt(px, pz), yaw: A.yaw + turn, air: false });
    g.cam.yaw = A.yaw + turn;
    g.cam.pitch = pitch;
  };
  window.run = () => (g.input.locked = true);
  window.stop = () => !(g.input.locked = false);
});
// the game runs on at the new place until what is near her is built and the mood has come in (`all`: until every
// block in reach is built and everything has been drawn once: slow here, some minutes)
const settle = async (secs, all = false) => {
  await page.evaluate(() => window.run());
  await page.waitForTimeout(secs * 1000);
  await page.waitForFunction(all => {
    const g = window.game, f = g.forest, h = g.sim.hero, was = window.builtWas;
    if (!f) return g.firstSight.waiting === 0;
    window.builtWas = f.built;
    if (Math.abs(f.deep - g.sim.world.forest.depth(h.x, h.z)) > 0.02) return false;
    return all ? g.firstSight.waiting === 0 && was === f.built : ![...f.blocks.values()].some(b => b.near < f.nearR && f.todo(b));
  }, all, { timeout: all ? 600000 : 240000, polling: 3000 }).catch(() => console.log('still building, or first sight still waiting'));
  await page.evaluate(() => window.stop());
  await page.waitForTimeout(2500);
};
const state = () => page.evaluate(() => {
  const g = window.game, s = g.sim, h = s.hero, W = s.world, f = g.forest;
  return { x: Math.round(h.x), z: Math.round(h.z), biome: W.biomeAt(h.x, h.z), inCar: h.inCar, fog: [Math.round(g.scene.fog.near), Math.round(g.scene.fog.far)], deep: f ? +f.deep.toFixed(2) : null, blocks: f ? [...f.blocks.values()].filter(b => b.trunks && b.trunks.visible).length + '/' + [...f.blocks.values()].filter(b => b.far && b.far.visible).length + '/' + f.blocks.size : null, built: f ? f.built : null,
    programs: g.renderer.info.programs.length, geos: g.renderer.info.memory.geometries, texs: g.renderer.info.memory.textures };
});
if (WHAT !== 'shots') {
  // the counts: standing on the road in the car, the camera first still, then swept round twice
  await page.evaluate(() => window.inCar());
  await settle(14, true);
  const rows = await page.evaluate(async () => {
    const g = window.game, S = window.__gl, info = g.renderer.info, out = [];
    info.autoReset = false;
    g.input.locked = true;
    const t0 = performance.now();
    let last = t0;
    await new Promise(done => {
      const tick = now => {
        const t = (now - t0) / 1000, dt = now - last, f = S.frame, n = k => (f[k] ? f[k][0] : 0);
        last = now;
        S.frame = {};
        const sweep = t > 8;
        if (sweep) g.input.dx += (0.7 / 0.0022) * (dt / 1000); // a steady turn of 0.7 rad/s: twice round in 18 s
        out.push({ t: +t.toFixed(1), sweep, draws: n('drawElements') + n('drawArrays') + n('drawElementsInstanced') + n('drawArraysInstanced'), tris: info.render.triangles, calls: info.render.calls,
          compile: n('compileShader'), link: n('linkProgram'), buf: n('bufferData') + n('bufferSubData'), bufKB: Math.round(((f.bufferData ? f.bufferData[1] : 0) + (f.bufferSubData ? f.bufferSubData[1] : 0)) / 1024),
          tex: n('texImage2D') + n('texSubImage2D') + n('texStorage2D') });
        info.reset();
        if (t < 26) requestAnimationFrame(tick);
        else done();
      };
      requestAnimationFrame(tick);
    });
    info.autoReset = true;
    return out;
  });
  const sum = (r, k) => r.reduce((s, o) => s + o[k], 0), max = (r, k) => r.reduce((s, o) => Math.max(s, o[k]), 0), avg = (r, k) => Math.round(sum(r, k) / (r.length || 1));
  for (const [name, r] of [['still', rows.filter(o => !o.sweep && o.t > 2)], ['turning', rows.filter(o => o.sweep)]])
    console.log(name, 'frames', r.length, '| draw calls a frame: avg', avg(r, 'draws'), 'max', max(r, 'draws'), '| triangles a frame: avg', avg(r, 'tris'), 'max', max(r, 'tris'),
      '| shaders built', sum(r, 'compile'), 'programs linked', sum(r, 'link'), '| buffers sent', sum(r, 'buf'), 'KB', sum(r, 'bufKB'), 'biggest frame KB', max(r, 'bufKB'), '| textures sent', sum(r, 'tex'));
  console.log('state', JSON.stringify(await state()));
}
if (WHAT !== 'count') {
  const shots = [
    ['car', () => window.inCar()],
    ['foot', () => window.onFoot(0, window.AT, 0, 0.06)],
    ['foot-up', () => window.onFoot(0, window.AT, 0.5, -0.45)],
    ['off-road', () => window.onFoot(40, window.AT, 1.2, 0.08)],
    ['down', () => window.onFoot(40, window.AT, 1.2, 0.6)],
    ['edge', () => window.onFoot(0, window.EDGE, 0, 0.1)],
    ['out', () => window.onFoot(0, window.OUT, 0, 0.1)],
  ];
  for (const [name, set] of shots) {
    if (!name.includes(ONLY)) continue;
    await page.evaluate(set);
    await settle(name === 'car' ? 14 : 8);
    await page.screenshot({ path: `${OUT}/shot-forest-${name}.jpg`, type: 'jpeg', quality: 85 });
    console.log(name, JSON.stringify(await state()));
  }
}
console.log('errors:', errs.length, errs.slice(0, 6));
await browser.close();
