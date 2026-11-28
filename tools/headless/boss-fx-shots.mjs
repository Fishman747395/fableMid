// A daily boss's blow or move frame by frame (the boss's acting is looked at here, not in a test): the page's frames
// are driven by hand, `ms` of the game each, a picture after every one, so the same build gives the same strip.
// It also counts the shaders linked while the strip was taken (nought: nothing of the move is first seen in the fight).
//   1. the game's server:   PORT=8171 node serve.js
//   2. this script:   URL=http://127.0.0.1:8171/ PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs \
//        node tools/headless/boss-fx-shots.mjs <folder> <boss's key> <scene> [frames=30] [ms=50]
//      scenes: blow (its plain blow), ring (a leader's blow on a circle), feat (its kind's trick), walk (it comes at
//      her), death (it falls), fight (a fight
//      of many seconds: EVERY=10 keeps a picture in ten), or a move's key
//      (config/daily.js MOVES). SIDE=<rad> turns the camera round her (0: behind her, as she plays; default 1.1).
//   3. the sheet:   python3 tools/headless/boss-fx-sheet.py <folder> <name> [columns]
import fs from 'node:fs';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const URL = process.env.URL || 'http://127.0.0.1:8092/', [OUT = '.', BOSS = 'yeti', SCENE = 'blow', N = '30', MS = '50'] = process.argv.slice(2);
const EVERY = Number(process.env.EVERY || 1), SIDE = Number(process.env.SIDE ?? 1.1), GFX = process.env.GFX || 'high', PRE = Number(process.env.PRE || 0);
const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: Number(process.env.W || 640), height: Number(process.env.H || 360) } });
const errs = [];
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('ReadPixels')) errs.push(m.text().slice(0, 300)); });
page.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 400)));
await page.addInitScript(gfx => {
  try { localStorage.setItem('gtamid.gfx', gfx); localStorage.setItem('gtamid.lang', 'ru'); } catch {}
  const P = WebGL2RenderingContext.prototype, link = P.linkProgram;
  window.__linked = 0;
  P.linkProgram = function (...a) { window.__linked++; return link.apply(this, a); };
  // the frames: the browser's own until `__manual`, then only those asked for (`__frame(ms)`), each `ms` of the game later
  const raf = window.requestAnimationFrame.bind(window);
  let waiting = [], clock = 0;
  window.requestAnimationFrame = cb => (window.__manual ? waiting.push(cb) : raf(t => ((clock = t), cb(t))));
  window.__frame = ms => { clock += ms; const run = waiting; waiting = []; for (const cb of run) cb(clock); };
}, GFX);
await page.goto(URL, { waitUntil: 'load' });
await page.waitForFunction(() => window.game, null, { timeout: 300000 });
await page.evaluate(([boss]) => {
  const g = window.game, s = g.sim, S = s.world.dailyStone, h = s.hero;
  g.input.locked = true;
  for (const id of ['start', 'keys', 'talk', 'quest']) { const el = document.getElementById(id); if (el) el.style.display = 'none'; }
  h.lvl = Math.max(h.lvl, 50);
  Object.assign(h, { x: S.x + Math.sin(S.yaw) * 2.2, z: S.z + Math.cos(S.yaw) * 2.2, y: S.y });
  s.daily.start(boss);
  h.safe = 1e9; // (the boss stands until the scene begins)
}, [BOSS]);
await page.waitForFunction(() => window.game.sim.daily.fight && window.game.sim.tick > 300 && window.game.firstSight.waiting === 0, null, { timeout: 300000 });
await page.waitForTimeout(Number(process.env.WAIT || 12) * 1000); // (its model comes, the heat of the pictures)
// the scenes: what makes the boss do the thing at once, she standing `d` m before it
const SCENES = {
  blow: `m.featCd = m.slamCd = 99; m.cd = 0; put(m.range * 0.8 + h.r)`,
  ring: `m.featCd = 99; m.slamCd = 0; m.cd = 99; put(m.range * 0.8 + h.r)`,
  fight: `m.featCd = 0; m.slamCd = 3; m.cd = 0; put(5)`, // (all it has, one after another: for the count of shaders, EVERY=10)
  feat: `m.featCd = 0; m.slamCd = 99; m.cd = 99; put(Number(${JSON.stringify(process.env.FAR || '')}) || 2.5)`,
  walk: `m.featCd = m.slamCd = m.cd = 99; put(10)`, // (it comes at her: its legs, for a kind on bones: client/monster-rig.js)
  death: `m.featCd = m.slamCd = m.cd = 99; put(5); s.monsters.damage(m, 1e9, 'hero', false, 'slash')`, // (its fall)
};
const scene = SCENES[SCENE] || `m.slamCd = 99; m.cd = 99; m.featCd = 0; m.turn = 1 + m.moves.indexOf(${JSON.stringify(SCENE)}); put(Number(${JSON.stringify(process.env.FAR || '')}) || 7)`;
const linked0 = await page.evaluate(([code, side]) => {
  const g = window.game, s = g.sim, h = s.hero, m = s.monsters.loose.find(o => o.id === s.daily.fight.id);
  // eslint-disable-next-line no-unused-vars -- (the scene's words use it)
  const put = d => Object.assign(h, { x: m.x, z: m.z + d, vx: 0, vz: 0, yaw: Math.PI, safe: 0 });
  m.yaw = 0;
  eval(code);
  g.cam.yaw = Math.PI + side;
  g.cam.pitch = 0.2;
  window.__keep = setInterval(() => (h.hp = s.loot.hpMax), 1); // (she stands the whole strip)
  window.__manual = true;
  window.__m = m;
  return window.__linked;
}, [scene, SIDE]);
fs.mkdirSync(OUT, { recursive: true });
const name = `${BOSS}-${SCENE}`, log = [];
await page.waitForTimeout(300);
for (let i = 0; i < PRE; i++) await page.evaluate(ms => window.__frame(ms), +MS);
for (let i = 0; i < +N; i++) {
  const st = await page.evaluate(ms => {
    window.__frame(ms);
    const m = window.__m, r = v => (typeof v === 'number' ? +v.toFixed(2) : v);
    return { swing: r(m.swing), slam: r(m.slam), feat: r(m.feat), act: m.act || '', chain: m.chain, after: r(m.after), dash: !!m.dash, lift: r(m.lift), x: r(m.x), z: r(m.z), hurt: r(window.game.sim.hero.hurt) };
  }, +MS);
  log.push(JSON.stringify(st));
  if (i % EVERY === 0) await page.screenshot({ path: `${OUT}/${name}-${String(i / EVERY).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 84, timeout: 300000 });
}
const linked = await page.evaluate(() => window.__linked);
fs.writeFileSync(`${OUT}/${name}.log`, log.join('\n') + `\nshaders linked in the strip: ${linked - linked0}\nerrors: ${errs.length} ${errs.slice(0, 6).join(' | ')}\n`);
console.log(name, 'frames', N, 'shaders linked in the strip:', linked - linked0, 'errors:', errs.length, errs.slice(0, 6));
await browser.close();
