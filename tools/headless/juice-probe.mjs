// What a fight costs the video card, frame by frame: the draw calls and triangles of a whole frame (the world, then
// what glows), the shaders the page has, and those built in the fight (a nought: nothing is first seen in it). The
// fight: the blade among six orcs that do not hurt, her chain of cuts again and again, now and then a jump and a blow
// as she falls (her plunge, where there is one), for six seconds of the game. Run it on the code before a change and
// after it: the same keys at the same moments.
//   1. the game's server:   MAP=world node serve.js            (in the game's folder; PORT=… for another port, then URL=…)
//      (MAP=world: these pictures stand on the old world's places; the plain server plays the island)
//   2. this script:         PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/juice-probe.mjs [low|mid|high|ultra]
// A headless Chrome draws by software: its counts are true, its timings are not.
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const GFX = process.argv[2] || 'high', URL = process.env.URL || 'http://127.0.0.1:8092/';
const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
page.on('pageerror', e => console.log('[pageerror]', String(e).slice(0, 400)));
await page.addInitScript(gfx => {
  try { localStorage.setItem('gtamid.gfx', gfx); } catch {}
  const P = WebGL2RenderingContext.prototype, S = (window.__gl = {});
  for (const name of ['compileShader', 'linkProgram']) {
    const f = P[name];
    P[name] = function (...a) { S[name] = (S[name] || 0) + 1; return f.apply(this, a); };
  }
  const raf = window.requestAnimationFrame.bind(window);
  let fake = 0, lastReal = -1;
  window.SLOW = 0;
  window.requestAnimationFrame = cb => raf(real => { if (real !== lastReal) { fake += window.SLOW ? (window.SLOW * 1000) / 60 + 0.01 : Math.min(100, real - Math.max(0, lastReal)); lastReal = real; } cb(fake); });
}, GFX);
await page.goto(URL, { waitUntil: 'load' });
await page.waitForFunction(() => window.game, null, { timeout: 180000 });
await page.evaluate(async () => {
  const g = window.game, s = g.sim, W = s.world, F = W.decor.airfield, r = g.renderer;
  const { setLevel } = await import(new URL('../shared/progress.js', [...document.scripts].find(o => o.type === 'module' && o.src).src).href);
  s.raid.next = Infinity; s.life = Infinity; s.monsters.packs = []; s.monsters.loose = [];
  setLevel(s, 30);
  const X = F.x + 30, Z = F.z, h = s.hero;
  Object.assign(h, { inCar: false, x: X, z: Z, y: W.surfaceAt(X, Z), vx: 0, vz: 0, vy: 0, air: false, yaw: 0, safe: 0, hp: s.loot.hpMax, dead: 0, dodge: 1e9 });
  g.cam.yaw = 0; g.cam.pitch = 0.3;
  g.input.locked = true;
  // (a whole frame's draws: the world, and the glow's passes)
  r.info.autoReset = false;
  const draw = g.glow.render.bind(g.glow);
  window.frames = [];
  g.glow.render = () => { r.info.reset(); draw(); if (window.count) window.frames.push([r.info.render.calls, r.info.render.triangles]); };
  window.orcs = () => [[0, 2.6], [2, 2.2], [-2, 2.4], [1, -2.6], [-1.2, -2.4], [2.6, 0]].map(([dx, dz]) => { const m = s.monsters.add('orc', X + dx, Z + dz, { home: { x: X + dx, z: Z + dz }, hp: 5000 }); m.dmg = 0; s.monsters.afflict(m, 'stun', 600); return m; });
  window.SLOW = 1;
});
await page.waitForFunction(() => window.game.sim.tick > 400 && window.game.firstSight.waiting === 0, null, { timeout: 300000 });
const got = await page.evaluate(async () => {
  const g = window.game, s = g.sim, S = window.__gl, r = g.renderer, ticks = n => new Promise(done => { const t = s.tick, wait = () => (s.tick - t >= n ? done() : setTimeout(wait, 50)); wait(); });
  window.orcs();
  await ticks(60); // (the orcs are seen once before the counting)
  const programs = r.info.programs.length;
  for (const k in S) S[k] = 0;
  window.count = true;
  window.SLOW = 2; // (two steps a frame: a software Chrome draws a few frames a second)
  const t0 = s.tick, struck = s.monsters.struck;
  // the keys: her cut every 12 steps; every 150 steps a jump, and her blow as she falls
  const keys = setInterval(() => {
    const i = s.tick - t0, h = s.hero;
    if (i % 150 === 10) g.input.pressed.add('Space');
    else if (h.air && h.vy <= 0 && !h.plunge && !window.fell) (g.input.pressed.add('Mouse0'), (window.fell = true));
    else if (!h.air && i % 12 === 0) (g.input.pressed.add('Mouse0'), (window.fell = false));
    for (const m of s.monsters.loose) if (m.hp < m.max * 0.2) m.hp = m.max; // (none falls: the fight goes on)
  }, 5);
  await ticks(360);
  clearInterval(keys);
  window.count = false;
  const F = window.frames, calls = F.map(f => f[0]), tris = F.map(f => f[1]);
  const mean = a => Math.round(a.reduce((x, y) => x + y, 0) / a.length);
  return { frames: F.length, blows: s.monsters.struck - struck, calls: { mean: mean(calls), max: Math.max(...calls) }, triangles: { mean: mean(tris), max: Math.max(...tris) }, programs: { before: programs, after: r.info.programs.length }, builtInFight: { compileShader: S.compileShader || 0, linkProgram: S.linkProgram || 0 } };
});
console.log(GFX, JSON.stringify(got));
await browser.close();
