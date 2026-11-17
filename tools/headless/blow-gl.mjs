// What the video card is given in the frames of each blow and spell of the blade, the archer and the healer, counted after
// the game has begun: shaders built, pictures and shapes sent up. A line of noughts: that blow is the first sight of
// nothing, it cannot hang the picture (CLAUDE.md, «A hitch»). (texSubImage2D is never nought: the bones of the models
// drawn go up every frame. A few bufferData now and then are the map built round her, not the blow.)
//   1. the game's server:   MAP=world node serve.js            (in the game's folder; PORT=… for another port, then URL=…)
//      (MAP=world: these pictures stand on the old world's places; the plain server plays the island)
//   2. this script:         PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/blow-gl.mjs [low|mid|high|ultra] [a class: only its acts]
// On `low` there is no glow, and nothing builds the shaders of what glows ahead but the things themselves: try both.
// It takes about eight minutes.
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const GFX = process.argv[2] || 'high', ONLY = process.argv[3] || '', URL = process.env.URL || 'http://127.0.0.1:8092/';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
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
await page.evaluate(async () => {
  const g = window.game, s = g.sim, W = s.world, F = W.decor.airfield;
  const { setClass } = await import(new URL('../shared/classes.js', [...document.scripts].find(o => o.type === 'module' && o.src).src).href);
  s.raid.next = Infinity; s.life = Infinity; s.monsters.packs = []; s.monsters.loose = [];
  const X = F.x + 30, Z = F.z;
  window.fresh = cls => {
    g.input.locked = true; g.input.held.clear();
    s.monsters.loose = [];
    const h = s.hero;
    Object.assign(h, { inCar: false, x: X, z: Z, y: W.surfaceAt(X, Z), vx: 0, vz: 0, vy: 0, air: false, yaw: 0, safe: 0, hp: s.loot.hpMax, dead: 0, mp: 100, dashCd: 0, swing: -1, swingCd: 0, spell: null, rush: null, combo: 0, chainT: 99, dodge: 99 });
    if (h.cls !== cls) setClass(s, cls);
    for (const k in h.cds) h.cds[k] = 0;
    g.cam.yaw = 0; g.cam.pitch = 0.3;
  };
  window.foes = at => at.map(([dx, dz]) => { const m = s.monsters.add('orc', X + dx, Z + dz, { home: { x: X + dx, z: Z + dz }, hp: 5000 }); m.dmg = 0; s.monsters.afflict(m, 'stun', 600); return m; });
  window.fresh('blade');
  window.foes([[0, 2.5]]);
  window.SLOW = 3;
});
// the start: the heat of the pictures, the creatures' models and everything else first seen
await page.waitForFunction(() => window.game.sim.tick > 400 && window.game.firstSight.waiting === 0, null, { timeout: +(process.env.WAIT || 300000) });
const acts = [
  ['(nothing)', `fresh('blade')`], ['cut', `fresh('blade'); foes([[0, 2.5]]); game.input.pressed.add('Mouse0')`], ['heavy cut', `fresh('blade'); foes([[0, 2.5]]); H.combo = 1; H.chainT = 0.3; game.input.pressed.add('Mouse0')`],
  ['storm', `fresh('blade'); foes([[0, 2.5]]); game.input.pressed.add('KeyE')`], ['lunge', `fresh('blade'); foes([[0, 4]]); game.input.pressed.add('Mouse2')`],
  ['phantom rush', `fresh('blade'); foes([[0, 5], [4, 6]]); game.input.pressed.add('KeyR')`], ['dash', `fresh('blade'); game.input.pressed.add('KeyQ')`],
  ['archer (the class)', `fresh('archer')`], ['shot, fire', `fresh('archer'); foes([[0, 12]]); game.input.pressed.add('Mouse0')`], ['shot, ice', `fresh('archer'); H.quiver = 1; foes([[0, 12]]); game.input.pressed.add('Mouse0')`],
  ['shot, venom', `fresh('archer'); H.quiver = 2; foes([[0, 12]]); game.input.pressed.add('Mouse0')`], ['aimed', `fresh('archer'); foes([[0, 12]]); game.input.pressed.add('Mouse2')`],
  ['rain', `fresh('archer'); foes([[0, 10]]); game.input.pressed.add('KeyE')`], ['piercing', `fresh('archer'); foes([[0, 8]]); game.input.pressed.add('KeyR')`],
  ['trap', `fresh('archer'); game.input.pressed.add('Digit1')`], ['leap', `fresh('archer'); game.input.pressed.add('Digit2')`], ['quiver', `fresh('archer'); game.input.pressed.add('Digit3')`],
  // (the healer's: what an act puts into the world is drawn first, for half a second of the game; then the counting
  // begins and the key is pressed: a spell that is seen at once is counted whole)
  ['healer (the class)', `fresh('healer')`], ['bolt', `fresh('healer'); foes([[0, 12]])`, 'Mouse0'], ['quick heal', `fresh('healer'); H.hp = 100`, 'Mouse2'], ['great heal', `fresh('healer'); H.hp = 100`, 'KeyE'],
  ['renewal', `fresh('healer'); H.hp = 100`, 'KeyR'], ['shield', `fresh('healer')`, 'Digit1'], ['cleansing', `fresh('healer'); foes([[0, 3]])`, 'Digit2'],
  ['raising', `fresh('healer'); game.sim.pet.grow((game.sim.pet.it = game.sim.pet.make('wolf', { x: H.x - 3, y: H.y, z: H.z, yaw: 0 }))); game.sim.pet.hurt(1e9)`, 'Digit3'], ['sanctuary', `fresh('healer')`, 'Digit4'],
  // the juice of a blow (client/juice-fx.js): her plunge (a jump, her blow as she falls: the dive, the ring, the creatures
  // thrown), a fall (the count of kills), the assassin's dagger (her ribbon), a critical cut (its star; last: it stays)
  ['plunge', `fresh('blade'); foes([[0, 2], [1.5, -1]]); window.dive = setInterval(() => { if (H.air && H.vy <= 0 && !H.plunge) { game.input.pressed.add('Mouse0'); clearInterval(window.dive); } }, 5)`, 'Space'],
  ['a fall (kills)', `fresh('blade'); foes([[0, 2.5]])[0].hp = 1`, 'Mouse0'], ['dagger (assassin)', `fresh('assassin'); foes([[0, 2]])`, 'Mouse0'],
  ['critical cut', `fresh('blade'); game.sim.loot.bonus.crit = 100; foes([[0, 2.5]])`, 'Mouse0'],
];
for (const [name, act, key] of acts) {
  if (ONLY && !act.includes(`fresh('${ONLY}')`)) continue;
  const got = await page.evaluate(async ([act, key]) => {
    const g = window.game, S = window.__gl, ticks = n => new Promise(done => { const t = g.sim.tick, wait = () => (g.sim.tick - t > n ? done() : setTimeout(wait, 100)); wait(); });
    window.H = g.sim.hero; // (what an act names)
    eval(act);
    await new Promise(r => setTimeout(r, 300)); // (the creatures put are drawn: their own first sight is not the blow's)
    if (key) await ticks(30);
    for (const k in S) S[k] = 0;
    if (key) g.input.pressed.add(key);
    await ticks(120);
    return { ...S, kb: Math.round(S.kb || 0) };
  }, [act, key]);
  console.log(name.padEnd(20), JSON.stringify(got));
}
await browser.close();
