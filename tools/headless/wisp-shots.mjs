// Strips of the two spirits (wispBlue, wispRed) for an agent with no browser of the owner's: the same camera and the
// same frames every run, so a strip taken before a change and one after it can be laid side by side
// (wisp-sheet.py). The page's frames are not left to the clock here: once the game stands, every frame is asked for
// by hand, a sixtieth of a second each, and a picture is taken at the frames the Sim's own state names (the wind-up
// begun, the blow landed, the blink's jump, the charge under way, the fall).
//   1. the game's server:   MAP=world PORT=8171 node serve.js     (the old world's runway: flat, nothing in the way)
//   2. this script:         URL=http://127.0.0.1:8171/ PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/wisp-shots.mjs <folder> [a part of a scene's name]
// GFX=low | high (the creatures' look: low-poly on «Низкие», detailed above it); BOX=1: the plain shapes (the
// models' files are refused). It also prints, for a crowd of thirty, the draw calls and triangles of a frame, and
// the shaders linked from the first scene on (noughts: nothing is built in a fight).
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const { mkdirSync } = await import('node:fs');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = process.env.URL || 'http://127.0.0.1:8092/';
const OUT = process.argv[2] || '.', ONLY = process.argv[3] || '', GFX = process.env.GFX || 'high';
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 480, height: 360 } });
const errs = [];
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('ReadPixels') && !/ERR_CONNECTION_REFUSED|ERR_FAILED/.test(m.text())) errs.push(m.text().slice(0, 200)); });
page.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 300)));
if (process.env.BOX) await page.route(/models\/mon\/.*wisp.*\.glb/, r => r.abort());
await page.addInitScript(gfx => {
  try { localStorage.setItem('gtamid.gfx', gfx); localStorage.setItem('gtamid.lang', 'ru'); } catch {}
  // what the video card is asked for: shaders linked, draw calls, triangles
  const P = WebGL2RenderingContext.prototype, S = (window.__gl = { link: 0, draws: 0, tris: 0 });
  const link = P.linkProgram;
  P.linkProgram = function (...a) { S.link++; return link.apply(this, a); };
  for (const name of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
    const f = P[name];
    P[name] = function (...a) { S.draws++; const n = name.startsWith('drawElements') ? a[1] : a[2]; S.tris += (a[0] === 4 ? n / 3 : 0) * (name.endsWith('Instanced') ? a[a.length - 1] : 1); return f.apply(this, a); };
  }
  // the frames: the browser's own until HAND is set, then only those asked for (window.adv), 1/60 s each
  const raf = window.requestAnimationFrame.bind(window);
  let waiting = [], fake = 0;
  window.HAND = false;
  window.requestAnimationFrame = f => (window.HAND ? waiting.push(f) : raf(t => ((fake = Math.max(fake, t)), f(fake))));
  window.adv = (n = 1) => { for (let i = 0; i < n; i++) { const now = waiting; waiting = []; fake += 1000 / 60; for (const f of now) f(fake); } };
}, GFX);
await page.goto(URL, { waitUntil: 'load' });
await page.waitForFunction(() => window.game, null, { timeout: 180000 });
await page.evaluate(() => {
  const g = window.game, s = g.sim, W = s.world, F = W.decor.airfield;
  g.input.locked = true;
  document.head.appendChild(document.createElement('style')).textContent = '#start, #keys, #hud, .hud { visibility: hidden }';
  s.raid.next = Infinity; s.life = Infinity; s.monsters.packs = []; s.monsters.loose = [];
  const X = (window.X = F.x + 30), Z = (window.Z = F.z), Y = (window.Y = W.surfaceAt(X, Z));
  // she stands at (X, Z) looking along +z; safe: the creatures leave her alone
  window.her = (safe, dx = 0, dz = 0) => Object.assign(s.hero, { inCar: false, x: X + dx, z: Z + dz, y: W.surfaceAt(X + dx, Z + dz), vx: 0, vz: 0, vy: 0, air: false, yaw: 0, safe: safe ? 1e9 : 0, hp: s.loot.hpMax, dead: 0, mp: 100 });
  // a creature that hurts nobody, its trick far off unless asked for
  window.mon = (kind, dx, dz, trick = false) => { const m = s.monsters.add(kind, X + dx, Z + dz, { home: { x: X + dx, z: Z + dz } }); m.dmg = 0; m.yaw = Math.PI; m.stroll = 1e9; m.featCd = trick ? 0 : 600; return m; };
  // the camera stands where it is put (the game's own follows her): at (X, Z) + from, looking at (X, Z) + to
  g.cam.update = () => {};
  window.eye = (from, to) => { g.camera.position.set(X + from[0], Y + from[1], Z + from[2]); g.camera.lookAt(X + to[0], Y + to[1], Z + to[2]); g.camera.updateMatrixWorld(); };
  window.clear = () => { s.monsters.loose = []; s.monsters.shots.length = 0; };
});
// the creatures' models have come (or, BOX, never will): two spirits are put and looked at until they are drawn in their look
await page.evaluate(() => { window.her(true); window.eye([0, 2, -6], [0, 1, 4]); window.mon('wispBlue', -1, 4); window.mon('wispRed', 1, 4); });
if (process.env.BOX) await page.waitForTimeout(4000);
else await page.waitForFunction(() => { const V = [...window.game.monsterViews.views.values()]; return V.length >= 2 && V.every(v => v.look !== 'box'); }, null, { timeout: 240000 });
await page.waitForFunction(() => window.game.sim.tick > 200 && window.game.firstSight.waiting === 0, null, { timeout: 300000 });
await page.waitForTimeout(3000);
await page.evaluate(() => { window.HAND = true; });
await page.waitForTimeout(1500); // (the frames the browser already owed have come)
await page.evaluate(() => { window.clear(); window.adv(3); window.__gl.link = 0; });

// (her blows' own sparks fly from the creature to her: the struck and the felled are looked at from the side)
// a scene: what is put (it names its creature `m`), where the camera stands, and the frames taken: [a name, the
// Sim's state that asks for it] (a number: that many frames after the one before)
const blow = `(m.swing < 0 && c.was >= 0)`;
const scenes = [
  ['idle', `her(true); c.b = mon('wispBlue', -0.9, 3); c.r = mon('wispRed', 0.9, 3)`, [[0, 1.5, 0.9], [0, 1.4, 3]], [['a', 20], ['b', 9], ['c', 9], ['d', 9], ['e', 9], ['f', 9]]],
  ['blue-shot', `her(false); m = mon('wispBlue', 0, 6); m.cd = 0.3`, [[2.8, 1.6, 5.0], [0, 1.4, 5.5]], [['calm', `m.cd > 0 && m.cd < 0.1`], ['wind-1', `m.swing > 0.12`], ['wind-2', `m.swing > 0.3`], ['wind-3', `m.swing > 0.45`], ['shot', blow], ['after-2', 2], ['after-6', 4], ['after-14', 8]]],
  ['red-bite', `her(false); m = mon('wispRed', 0, 1.25); m.cd = 0.3`, [[2.8, 1.6, 0.3], [0, 1.3, 0.6]], [['restless', `m.cd > 0 && m.cd < 0.1`], ['wind-1', `m.swing > 0.08`], ['wind-2', `m.swing > 0.2`], ['bite', blow], ['after-2', 2], ['after-5', 3], ['after-10', 5]]],
  ['blink', `her(false); m = mon('wispBlue', 0, 7, true); m.cd = 9`, [[7.5, 3.2, 2.6], [0, 1.1, 2.6]], [['begun', `m.feat >= 0`], ['wind-1', `m.feat > 0.2`], ['wind-2', `m.feat > 0.4`], ['gone', `m.feat < 0 && c.wasFeat >= 0`], ['there-3', 3], ['there-8', 5], ['there-16', 8]]],
  ['charge', `her(false); m = mon('wispRed', 0, 11, true); m.cd = 9`, [[8.5, 3.0, 5], [0, 1.1, 5]], [['begun', `m.feat >= 0`], ['wind-1', `m.feat > 0.35`], ['wind-2', `m.feat > 0.65`], ['dash-3', `m.dash && m.dash.t > 0.05`], ['dash-9', 6], ['dash-15', 6], ['dash-21', 6]]],
  ['hit', `her(true); c.b = mon('wispBlue', 0, 2.4); c.r = mon('wispRed', 0, 4.4); c.b.max = c.b.hp = c.r.max = c.r.hp = 1e5`, [[3.2, 1.6, 3.4], [0, 1.4, 3.4]], [['before', 12], ['struck', `(game.sim.monsters.damage(c.b, 5, 'pet', false, 'slash'), game.sim.monsters.damage(c.r, 5, 'pet', false, 'slash'), true)`], ['after-3', 3], ['after-7', 4], ['after-14', 7]]],
  ['death', `her(true); c.b = mon('wispBlue', 0, 2.4); c.r = mon('wispRed', 0, 4.4)`, [[3.2, 1.6, 3.4], [0, 1.4, 3.4]], [['before', 12], ['felled', `(game.sim.monsters.damage(c.b, 1e6, 'pet', false, 'slash'), game.sim.monsters.damage(c.r, 1e6, 'pet', false, 'slash'), true)`], ['after-4', 4], ['after-10', 6], ['after-20', 10], ['after-34', 14], ['after-55', 21]]],
];
for (const [name, put, cam, frames] of scenes) {
  if (ONLY && !name.includes(ONLY)) continue;
  await page.evaluate(([put, cam]) => { const c = (window.c = { was: -1, wasFeat: -1 }); void c; window.clear(); let m = null; eval(put); window.m = m; window.eye(cam[0], cam[1]); window.adv(2); }, [put, cam]);
  let i = 0;
  for (const [label, when] of frames) {
    const ok = await page.evaluate(when => {
      const g = window.game, m = window.m, c = window.c; void c; // (a frame's condition names them)
      if (typeof when === 'number') return window.adv(when), true;
      for (let n = 0; n < 900; n++) {
        if (m) (c.was = m.swing), (c.wasFeat = m.feat);
        window.adv(1);
        g.sim.hero.hp = g.sim.loot.hpMax;
        if (eval(when)) return true;
      }
      return false;
    }, when);
    if (!ok) console.log(`[${name}] the frame «${label}» never came`);
    await page.screenshot({ path: `${OUT}/${name}-${i++}-${label}.jpg`, quality: 88, type: 'jpeg' });
  }
  console.log(name, frames.length, 'frames');
}
// a crowd: thirty spirits round her, wound up and struck as a fight has them: the frame's draw calls and triangles
if (!ONLY || 'crowd'.includes(ONLY)) {
  const got = await page.evaluate(() => {
    const g = window.game, S = window.__gl, per = () => { S.draws = S.tris = 0; window.adv(1); return [S.draws, Math.round(S.tris)]; };
    window.clear(); window.her(true); window.eye([0, 9, -9], [0, 0.5, 3]); window.adv(5);
    const none = per();
    for (let i = 0; i < 30; i++) window.mon(i % 2 ? 'wispRed' : 'wispBlue', ((i % 6) - 2.5) * 1.8, 1 + Math.floor(i / 6) * 1.8);
    window.adv(30);
    const stand = per();
    window.her(false); let most = stand;
    for (let n = 0; n < 150; n++) { const p = per(); g.sim.hero.hp = g.sim.loot.hpMax; if (p[0] > most[0]) most = p; if (n === 60) for (const m of g.sim.monsters.loose.slice(0, 10)) g.sim.monsters.damage(m, 1e6, 'pet', false, 'slash'); }
    return { none, stand, most, link: S.link };
  });
  await page.screenshot({ path: `${OUT}/crowd.jpg`, quality: 88, type: 'jpeg' });
  console.log('a frame with no creature [draws, triangles]:', got.none, ' thirty spirits standing:', got.stand, ' the dearest frame of their fight:', got.most);
  console.log('shaders linked since the first scene:', got.link);
}
console.log(errs.length ? 'the page\'s errors:\n' + errs.join('\n') : 'no errors on the page');
await browser.close();
