// What the page asks of the video card, frame by frame, while she drives and the camera turns:  the cause of a hitch on turning.
// Prints, for a stretch of driving straight and a stretch of sweeping the camera: shaders built, buffers and MB sent up.
// For an agent with no browser of the owner's at hand: a headless Chrome draws the game by software (SwiftShader), about
// a frame a second. So what it COUNTS is true (shaders built, buffers sent up, errors of the page) and what it TIMES is
// not: how fast the game runs is seen only on the owner's video card.
//   1. the game's server:   node serve.js            (in the game's folder)
//   2. this script:         PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/gl-probe.mjs [seconds] [low|mid|high|ultra]
// (the graphics setting; the look of the picture and the hour are the address's: URL='http://127.0.0.1:8092/?look=high&time=0')
// PHONE=1: a phone held sideways (844×390 CSS px, 3 screen px to one, touch, no mouse: client/phone.js), played as it is
// on one (its graphics `low` and its pixel ratio cap: client/gfx.js); its picture's size is printed
// Playwright is not a dependency of the game: the agent's workspace has it (and /usr/bin/google-chrome); CHROME and URL
// may name another browser and another address.
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = process.env.URL || 'http://127.0.0.1:8092/';
const SECS = Number(process.argv[2] || 30), GFX = process.argv[3] || 'ultra';
const AT = process.env.AT || '', STILL = process.env.STILL === '1'; // (AT=<a road's id>: her car is put on that road in the middle of its longest run deep in the forest: AT=N on the old map, AT=tract-n or AT=rail on the island; AT=x,z,yaw: at that place of the map, looking that way: the same place on two versions of the game)
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const PHONE = !!process.env.PHONE;
const page = await browser.newPage(PHONE ? { viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true } : { viewport: { width: 240, height: 135 } });
page.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !m.text().includes('ReadPixels')) console.log('[console]', m.type(), m.text().slice(0, 300)); });
page.on('pageerror', e => console.log('[pageerror]', String(e).slice(0, 400)));
await page.addInitScript(gfx => {
  try { localStorage.setItem('gtamid.gfx', gfx); localStorage.setItem('gtamid.lang', 'ru'); } catch {}
  const P = WebGL2RenderingContext.prototype, S = (window.__gl = { frame: {}, frames: [] });
  for (const name of ['compileShader', 'linkProgram', 'deleteProgram', 'bufferData', 'bufferSubData', 'texImage2D', 'texSubImage2D', 'texStorage2D', 'texImage3D', 'drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
    const f = P[name];
    if (!f) continue;
    P[name] = function (...a) {
      const t = performance.now(), r = f.apply(this, a), c = (S.frame[name] ||= [0, 0, 0]);
      c[0]++; c[1] += performance.now() - t;
      if (name === 'bufferData' && a[1] && a[1].byteLength) c[2] += a[1].byteLength;
      // (triangles drawn, every pass of the frame: the shadows', the glow's; renderer.info counts the last pass only)
      if (a[0] === 4) S.frame.tris = (S.frame.tris || 0) + (name === 'drawElements' ? a[1] : name === 'drawArrays' ? a[2] : name === 'drawElementsInstanced' ? a[1] * a[4] : name === 'drawArraysInstanced' ? a[2] * a[3] : 0) / 3;
      return r;
    };
  }
}, GFX);
await page.goto(URL, { waitUntil: 'load' });
await page.waitForFunction(() => window.game, null, { timeout: 180000 });
console.log('game built', await page.evaluate(() => { const r = window.game.renderer, c = r.domElement; return `${c.width}×${c.height} px drawn (pixel ratio ${r.getPixelRatio()}), a phone: ${!!window.game.touch}`; }));
await page.evaluate(() => { window.game.renderer.shadowMap.enabled = false; window.game.scene.traverse(o => { if (o.isDirectionalLight) o.castShadow = false; }); });
await page.waitForTimeout(6000);
const t1 = Date.now();
await page.waitForFunction(() => window.game.firstSight && window.game.firstSight.waiting === 0 && window.game.firstSight.next > 0, null, { timeout: 120000 });
await page.waitForTimeout(3000);
console.log('everything made so far is drawn once:', Date.now() - t1, 'ms; geometries', await page.evaluate(() => window.game.renderer.info.memory.geometries), 'programs', await page.evaluate(() => window.game.renderer.info.programs.length));
if (AT) {
  const at = await page.evaluate(id => {
    const sim = window.game.sim, W = sim.world, rd = W.roads.find(r => r.id === id), place = id.split(',').map(Number);
    if (place.length === 3 && place.every(v => v === v)) {
      const [x, z, yaw] = place, y = W.groundAt(x, z);
      Object.assign(sim.car, { x, z, y, yaw, vx: 0, vz: 0, vy: 0, spin: 0, air: false });
      Object.assign(sim.hero, { x: x + 2.2, z, y, vx: 0, vz: 0, vy: 0, air: false, inCar: false });
      window.game.cam.yaw = yaw;
      return { place: [x, z, yaw] };
    }
    let best = 0, len = 0, run = 0;
    rd.pts.forEach((p, i) => { run = W.forest.depth(p[0], p[1]) >= 1 && !(rd.deck && rd.deck[i]) ? run + 1 : 0; if (run > len) (len = run), (best = i - (run >> 1)); });
    const [x, z] = rd.pts[best], t = rd.tan ? rd.tan[best] : [rd.pts[best + 1][0] - x, rd.pts[best + 1][1] - z], yaw = Math.atan2(t[0], t[1]), y = W.groundAt(x, z);
    Object.assign(sim.car, { x, z, y, yaw, vx: 0, vz: 0, vy: 0, spin: 0, air: false });
    Object.assign(sim.hero, { x: x + 2.2, z, y, vx: 0, vz: 0, vy: 0, air: false, inCar: false });
    window.game.cam.yaw = yaw;
    return { road: id, point: best, run: len, depth: W.forest.depth(x, z), trees: W.trees.cell(Math.floor(x / W.VC), Math.floor(z / W.VC)).trees.length };
  }, AT);
  console.log('placed:', JSON.stringify(at));
  await page.waitForTimeout(8000);
  await page.waitForFunction(() => window.game.firstSight.waiting === 0, null, { timeout: 180000 }).catch(() => {});
  await page.waitForTimeout(4000);
}
const out = await page.evaluate(async ([SECS, STILL]) => {
  const g = window.game, S = window.__gl, sim = g.sim, rows = [];
  g.input.locked = true;
  // into her car, the gas down
  Object.assign(sim.hero, { x: sim.car.x + 2.2, z: sim.car.z, vx: 0, vz: 0 });
  g.input.pressed.add('KeyF');
  if (!STILL) g.input.held.add('KeyW'); // (STILL=1: her car stands where it was put, the camera sweeps round the place)
  const t0 = performance.now();
  let last = t0;
  await new Promise(done => {
    const tick = now => {
      const t = (now - t0) / 1000, dt = now - last; last = now;
      // phases: 0-25% straight, no turning; then the camera sweeps side to side as the owner's hand did
      const sweep = t > SECS * 0.25;
      if (sweep) g.input.dx += (Math.floor(t / 6) % 2 ? 1 : -1) * (0.8 / 0.0022) * (dt / 1000); // a steady turn of 0.8 rad/s, to and fro
      const f = S.frame; S.frame = {};
      const n = k => (f[k] ? f[k][0] : 0), ms = k => (f[k] ? f[k][1] : 0);
      rows.push({ t: +t.toFixed(2), dt: Math.round(dt), sweep, yaw: +g.cam.yaw.toFixed(2), kmh: Math.round(Math.hypot(sim.car.vx, sim.car.vz) * 3.6),
        compile: n('compileShader'), link: n('linkProgram'), del: n('deleteProgram'), buf: n('bufferData'), bufKB: Math.round((f.bufferData ? f.bufferData[2] : 0) / 1024),
        tex: n('texImage2D') + n('texSubImage2D') + n('texStorage2D') + n('texImage3D'), draws: n('drawElements') + n('drawArrays') + n('drawElementsInstanced') + n('drawArraysInstanced'),
        glms: +(ms('compileShader') + ms('linkProgram') + ms('bufferData') + ms('texImage2D') + ms('texSubImage2D')).toFixed(1),
        programs: g.renderer.info.programs.length, geos: g.renderer.info.memory.geometries, tris: Math.round(f.tris || 0), texs: g.renderer.info.memory.textures, drawn: g.carViews.views.size, wait: g.firstSight.waiting });
      if (t < SECS) requestAnimationFrame(tick); else done();
    };
    requestAnimationFrame(tick);
  });
  return rows;
}, [SECS, STILL]);
await browser.close();
const sum = (rows, k) => rows.reduce((s, r) => s + r[k], 0);
for (const [name, rows] of [['straight', out.filter(r => !r.sweep && r.t > 2)], ['sweeping', out.filter(r => r.sweep)]]) {
  const secs = rows.length ? rows[rows.length - 1].t - rows[0].t : 0;
  console.log(name, 'frames', rows.length, 'secs', secs.toFixed(1), 'compile', sum(rows, 'compile'), 'link', sum(rows, 'link'), 'deleteProgram', sum(rows, 'del'), 'bufferData', sum(rows, 'buf'), 'MB', (sum(rows, 'bufKB') / 1024).toFixed(1), 'tex', sum(rows, 'tex'),
    'programs', rows.length ? rows[0].programs + '→' + rows[rows.length - 1].programs : '', 'geos', rows.length ? rows[0].geos + '→' + rows[rows.length - 1].geos : '', 'kmh', rows.length ? rows[rows.length - 1].kmh : '',
    'draws/frame', rows.length ? Math.round(sum(rows, 'draws') / rows.length) : '', 'triangles/frame', rows.length ? Math.round(sum(rows, 'tris') / rows.length) : '');
}
console.log('frames with a compile or link:', out.filter(r => r.compile || r.link).map(r => `${r.t}s yaw${r.yaw} c${r.compile} l${r.link} d${r.del} p${r.programs}`).join(' | ').slice(0, 1800));
console.log('biggest upload frames:', [...out].sort((a, b) => b.bufKB - a.bufKB).slice(0, 12).map(r => `${r.t}s ${r.bufKB}KB buf${r.buf} tex${r.tex} sweep${+r.sweep}`).join(' | '));
