// What her model costs and what it sends to the video card after the game has begun: the triangles and the draw
// calls of a frame with her low-poly model and with her detailed one (client/hero-looks.js) in the same place, and
// the shaders built, pictures and shapes sent up while she stands (her calm idle gives way to another and comes
// back: client/hero-life.js), while her head turns to a creature, while she walks and shoots, and when the other
// model takes her model's place (what a change of the graphics preset does to her). A line of noughts: nothing of it
// is a first sight, it cannot hang the picture (CLAUDE.md, «A hitch»; texSubImage2D is never nought: her bones go
// up every frame).
//   1. the game's server:   MAP=world node serve.js            (in the game's folder; PORT=… for another port, then URL=…)
//   2. this script:         PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/hero-gl.mjs [low|mid|high|ultra] [a class]
// It takes about four minutes.
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const GFX = process.argv[2] || 'high', CLS = process.argv[3] || 'archer', URL = process.env.URL || 'http://127.0.0.1:8092/';
const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 320, height: 180 } });
page.on('pageerror', e => console.log('[pageerror]', String(e).slice(0, 400)));
await page.addInitScript(gfx => {
  try { localStorage.setItem('gtamid.gfx', gfx); } catch {}
  const P = WebGL2RenderingContext.prototype, S = (window.__gl = {});
  for (const name of ['compileShader', 'linkProgram', 'bufferData', 'texImage2D', 'texSubImage2D', 'texStorage2D']) {
    const f = P[name];
    P[name] = function (...a) { S[name] = (S[name] || 0) + 1; if (name === 'bufferData' && a[1] && a[1].byteLength) S.kb = (S.kb || 0) + a[1].byteLength / 1024; return f.apply(this, a); };
  }
  const raf = window.requestAnimationFrame.bind(window);
  let fake = 0, lastReal = -1;
  window.SLOW = 0;
  window.requestAnimationFrame = cb => raf(real => { if (real !== lastReal) { fake += window.SLOW ? (window.SLOW * 1000) / 60 + 0.01 : Math.min(100, real - Math.max(0, lastReal)); lastReal = real; } cb(fake); });
}, GFX);
await page.goto(URL, { waitUntil: 'load' });
await page.waitForFunction(() => window.game, null, { timeout: 180000 });
await page.evaluate(async cls => {
  const g = window.game, s = g.sim, W = s.world, F = W.decor.airfield, src = [...document.scripts].find(o => o.type === 'module' && o.src).src;
  const { setClass } = await import(new URL('../shared/classes.js', src).href);
  window.looks = await import(new URL('hero-looks.js', src).href);
  s.raid.next = Infinity; s.life = Infinity; s.monsters.packs = []; s.monsters.loose = [];
  const X = F.x + 30, Z = F.z;
  window.fresh = () => {
    g.input.locked = true; g.input.held.clear();
    s.monsters.loose = [];
    const h = s.hero;
    Object.assign(h, { inCar: false, x: X, z: Z, y: W.surfaceAt(X, Z), vx: 0, vz: 0, vy: 0, air: false, yaw: 0, safe: 0, hp: s.loot.hpMax, dead: 0, mp: 100, dashCd: 0, swing: -1, swingCd: 0, spell: null, rush: null });
    if (h.cls !== cls) setClass(s, cls);
    g.cam.yaw = 0; g.cam.pitch = 0.3;
  };
  window.foe = (dx, dz) => { const m = s.monsters.add('orc', X + dx, Z + dz, { home: { x: X + dx, z: Z + dz }, hp: 5000 }); m.dmg = 0; s.monsters.afflict(m, 'stun', 600); return m; };
  // what a frame draws, all its passes together (the sun's shadows, the picture, what glows)
  const R = g.renderer, draw = R.render.bind(R), now = { calls: 0, tris: 0 };
  window.frameCost = { calls: 0, tris: 0 };
  R.render = (...a) => { draw(...a); now.calls += R.info.render.calls; now.tris += R.info.render.triangles; };
  const tick = () => { window.frameCost = { ...now }; now.calls = now.tris = 0; requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  window.fresh();
  window.SLOW = 3;
}, CLS);
await page.waitForFunction(() => window.game.sim.tick > 400 && window.game.firstSight.waiting === 0, null, { timeout: +(process.env.WAIT || 300000) });
// her cost: the same frame in each look
for (const low of [true, false]) {
  const c = await page.evaluate(async low => {
    const g = window.game;
    window.fresh();
    window.looks.useHeroLook(low);
    await new Promise(r => setTimeout(r, 1500));
    let own = 0;
    g.heroView.root.traverse(o => o.isMesh && (own += (o.geometry.index || o.geometry.attributes.position).count / 3));
    return { ...window.frameCost, own, fine: g.heroView.rig === g.heroView.fine[g.sim.hero.cls] };
  }, low);
  console.log(`a frame, her ${c.fine ? 'detailed' : 'low-poly'} model (${c.own} triangles):`.padEnd(52), `${c.calls} draw calls, ${c.tris} triangles`);
}
await page.evaluate(gfx => window.looks.useHeroLook(gfx === 'low'), GFX);
// [what, what is set, steps of the Sim counted, what is put and drawn before the counting (its own first sight is not hers)]
const acts = [
  ['(nothing)', `fresh()`, 120],
  ['stands: calm, another idle, calm', `fresh(); game.heroView.rig.life.stir()`, 60 * 16],
  ['her head turns to a creature', `H.yaw = 0`, 180, `foe(9, 2); H.yaw = Math.PI`],
  ['walks', `fresh(); game.input.held.add('KeyW')`, 180],
  ['shoots', `fresh(); foe(0, 12); game.input.pressed.add('Mouse0')`, 120],
  ['the other model takes her place', `fresh(); looks.useHeroLook(looks.heroLookNow() === 'fine')`, 120],
  ['and hers comes back', `fresh(); looks.useHeroLook(looks.heroLookNow() === 'fine')`, 120],
];
for (const [name, act, steps, before] of acts) {
  const got = await page.evaluate(async ([act, steps, before]) => {
    const g = window.game, S = window.__gl, H = g.sim.hero, ticks = n => new Promise(done => { const t = g.sim.tick, wait = () => (g.sim.tick - t > n ? done() : setTimeout(wait, 100)); wait(); });
    void H; // (what an act names)
    window.fresh();
    if (before) eval(before);
    await new Promise(r => setTimeout(r, before ? 3000 : 300));
    for (const k in S) S[k] = 0;
    const clips = new Set(), watch = setInterval(() => clips.add(g.heroView.rig.now), 50);
    eval(act);
    await ticks(steps);
    clearInterval(watch);
    return { ...S, kb: Math.round(S.kb || 0), clips: [...clips].join(' '), head: +g.heroView.rig.life.yaw.toFixed(2) };
  }, [act, steps, before]);
  console.log(name.padEnd(34), JSON.stringify(got));
}
await browser.close();
