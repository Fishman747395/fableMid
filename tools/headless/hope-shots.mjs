// Pictures of Город Надежды, the town (shared/hope-town.js lays it, client/hope-town-view.js draws it; its people who
// give tasks: shared/hope-folk.js): the main street, the square, a townsman with a task («!» over his head), the talk
// with him, the task handed in, from above:  hope-<name>.jpg in the folder, each with the draw calls and triangles of
// its frame. NIGHT=1: the same at night (hope-<name>-night.jpg).
// For an agent with no browser of the owner's at hand: a headless Chrome draws the game by software (SwiftShader),
// a frame a second or so. What it COUNTS is true (errors of the page, shaders built), what it TIMES is not.
//   1. the game's server:   PORT=8213 node serve.js
//   2. this script:   URL='http://127.0.0.1:8213/?look=high' PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/hope-shots.mjs [folder] [low|mid|high|ultra] [a part of a shot's name]
import fs from 'node:fs';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', NIGHT = process.env.NIGHT === '1';
const BASE = process.env.URL || 'http://127.0.0.1:8092/?look=high', URL = BASE + (BASE.includes('?') ? '&' : '?') + 'map=island' + (NIGHT ? '&time=23' : '&time=12'); // (the big island: a new heroine would begin on the trainee one)
const OUT = process.argv[2] || '.', GFX = process.argv[3] || 'high', ONLY = process.argv[4] || '', WAIT = Number(process.env.WAIT || 5);
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: Number(process.env.W || 960), height: Number(process.env.H || 540) } });
const errs = [];
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('ReadPixels')) errs.push(m.text().slice(0, 300)); });
page.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 400)));
await page.addInitScript(gfx => {
  try { localStorage.setItem('gtamid.gfx', gfx); localStorage.setItem('gtamid.lang', 'ru'); } catch {}
}, GFX);
const t0 = Date.now();
await page.goto(URL, { waitUntil: 'load', timeout: 600000 });
await page.waitForFunction(() => window.game, null, { timeout: 300000 });
console.log('the game is built in', Date.now() - t0, 'ms');
await page.evaluate(() => {
  const g = window.game, W = g.sim.world, T = W.hopeTown;
  g.input.locked = true; // (the game's own camera, not the start screen's: as if the mouse were the game's)
  for (const id of ['start', 'keys']) { const el = document.getElementById(id); if (el) el.style.display = 'none'; }
  document.body.classList.remove('menu'); // (the start screen's: the game's lines are hidden under it)
  // a place of the town's frame (a along the main street, b across it) in the map, and a way of it as a yaw
  window.__map = (a, b) => [T.x + T.U[0] * a + T.V[0] * b, T.z + T.U[1] * a + T.V[1] * b];
  window.__yaw = (da, db) => Math.atan2(T.U[0] * da + T.V[0] * db, T.U[1] * da + T.V[1] * db);
  // she stands at a place of the frame looking a way (the camera behind her the same)
  window.__at = (a, b, look, pitch = 0.12, dist, y) => {
    if (g.talk.on) g.talk.key('Escape', false); // (a talk of the shot before ends: its camera would take this one)
    const [x, z] = window.__map(a, b), h = g.sim.hero;
    Object.assign(h, { x, z, y: y ?? W.floorAt(x, z, 1e9), vx: 0, vz: 0, vy: 0, air: false, inCar: false, yaw: look });
    g.cam.yaw = look;
    g.cam.pitch = pitch;
    g.cam.zoom = 1;
    if (dist) g.cam.dist = dist;
  };
  // F, as her key: the page's next step takes it
  window.__press = () => window.game.input.press('KeyF');
  window.__pump = n => {
    const eye = g.camera.position, feet = g.sim.hero;
    for (let i = 0; i < n; i++) {
      g.land.update(eye.x, eye.z, 50);
      g.trees.update(eye, 0.016);
      if (g.isle) g.isle.update(eye, g.land.loadR, performance.now() / 1000 + i, 0);
      if (g.forest && g.forest.update) g.forest.update(eye, feet, 0.016, 0.016, performance.now() / 1000, 0);
    }
  };
  // her side tasks open (she has spoken with the elder), level 3: the town's people have tasks for her
  window.__open = () => {
    const Q = g.sim.quests;
    Q.given = true;
    if (Q.i < 1) Q.i = 1;
    g.sim.hero.lvl = Math.max(3, g.sim.hero.lvl);
  };
  // she stands `far` m before a townsman of the town (hope-folk.js), on his way ahead of him, facing him: near
  // enough that he stops and waits for her (FOLK.stop), the camera behind her a little to the side
  window.__meet = (key, far = 2.2, side = 0.35, dist = 6) => {
    window.__open();
    const p = g.sim.quests.who(key), h = g.sim.hero;
    if (!p) return null;
    const x = p.x + Math.sin(p.yaw) * far, z = p.z + Math.cos(p.yaw) * far;
    Object.assign(h, { x, z, y: W.floorAt(x, z, 1e9), vx: 0, vz: 0, vy: 0, air: false, inCar: false, yaw: Math.atan2(p.x - x, p.z - z) });
    g.cam.yaw = h.yaw + side;
    g.cam.pitch = 0.08;
    g.cam.dist = dist;
    return key;
  };
});
// (the townsfolk's models come after the game has begun: late-models.js; a shot before them shows the marks alone)
await page.waitForFunction(() => Object.values(window.game.npcs.people).filter(p => p.walk).every(p => p.root), null, { timeout: 300000 }).catch(() => console.log('  (the townsfolk\'s models did not come)'));
const shots = [
  // the way in from the road: the town's first houses, the park and its café on the left
  ['entry', () => { const A = window.game.sim.world.hopeTown.access; if (!A) return; const h = window.game.sim.hero; window.__at(-96, 0, window.__yaw(1, 0.12), 0.12, 9); const x = A.x1 + (A.x0 - A.x1) * 0.25, z = A.z1 + (A.z0 - A.z1) * 0.25; Object.assign(h, { x, z, y: window.game.sim.world.floorAt(x, z, 1e9), yaw: Math.atan2(A.x0 - A.x1, A.z0 - A.z1) }); window.game.cam.yaw = h.yaw; }],
  // the main street from the way in: shops along both sides, the square on the left, the parked cars
  ['main', () => window.__at(-70, -2.5, window.__yaw(1, 0.04), 0.1)],
  // the square: the fountain, the hall with its tower, the benches and trees
  ['square', () => window.__at(-3, -3, window.__yaw(0.15, 1), 0.08, 9)],
  // a back street, the neon city's alley: walls of shops on both sides
  ['alley', () => window.__at(-30, 52, window.__yaw(1, 0), 0.08, 7)],
  // the portals by the town: the pair to Minsk and Warsaw and the ring to Neon City beside them, seen from the town's side
  ['portals', () => { const sim = window.game.sim, P = sim.world.portals.filter(p => p.map === 'world' || p.map === 'neon'); if (!P.length) return; const mx = P.reduce((s, p) => s + p.x, 0) / P.length, mz = P.reduce((s, p) => s + p.z, 0) / P.length, yaw = P[0].yaw, x = mx + Math.sin(yaw) * 16, z = mz + Math.cos(yaw) * 16, h = sim.hero; Object.assign(h, { x, z, y: sim.world.floorAt(x, z, 1e9), vx: 0, vz: 0, vy: 0, air: false, inCar: false, yaw: yaw + Math.PI }); Object.assign(window.game.cam, { yaw: yaw + Math.PI, pitch: 0.12, zoom: 1, dist: 6 }); }],
  // the vending machines of the first alley, seen from the pavement aslant, their lit fronts to her right
  ['vending', () => { const sim = window.game.sim, T = sim.world.hopeTown, y = T.alleys[0]; if (!y) return; const v = T.props.filter(p => p.kind === 'vending').sort((p, q) => Math.hypot(p.x - y.mouth[0], p.z - y.mouth[1]) - Math.hypot(q.x - y.mouth[0], q.z - y.mouth[1]))[0], l = Math.hypot(y.end[0] - y.mouth[0], y.end[1] - y.mouth[1]), ix = (y.end[0] - y.mouth[0]) / l, iz = (y.end[1] - y.mouth[1]) / l, x = v.x + Math.sin(v.yaw) * 4 - ix * 4.5, z = v.z + Math.cos(v.yaw) * 4 - iz * 4.5, h = sim.hero, look = Math.atan2(v.x - x, v.z - z) + 0.35; Object.assign(h, { x, z, y: sim.world.floorAt(x, z, 1e9), vx: 0, vz: 0, vy: 0, air: false, inCar: false, yaw: look }); Object.assign(window.game.cam, { yaw: look, pitch: 0.1, zoom: 1, dist: 3.5 }); }],
  // an alley's mouth: the first alley of the town (W.hopeTown.alleys), she on the street before it looking in
  ['mouth', () => { const T = window.game.sim.world.hopeTown, y = T.alleys[0]; if (!y) return; const [a, b] = [y.mouth, y.end].map(([x, z]) => [(x - T.x) * T.U[0] + (z - T.z) * T.U[1], (x - T.x) * T.V[0] + (z - T.z) * T.V[1]]); const da = b[0] - a[0], db = b[1] - a[1], l = Math.hypot(da, db); window.__at(a[0] - (da / l) * 4, a[1] - (db / l) * 4, window.__yaw(da, db), 0.06, 5); }],
  // a cross street, the houses round their yards
  ['cross', () => window.__at(42, -60, window.__yaw(0.02, 1), 0.1)],
  // a townsman with a task: «!» over his head
  ['giver', () => window.__meet('warden', 4, -0.5, 5)],
  // the talk with him: F by him (the talk's camera frames them, its line at the bottom)
  ['talk', async () => { window.__meet('warden'); window.__press(); }, true],
  // the task done: its creatures felled, handed in (his thanks; the news «Задание выполнено»)
  ['done', async () => { const g = window.game, Q = g.sim.quests; g.talk.key('Escape', false); window.__meet('warden'); let t = Q.side.on.find(x => Q.side.task(x.id).by === 'warden'); if (!t) Q.side.on.push((t = { id: 'h-wolves', got: 0 })); t.got = Q.side.task(t.id).n; window.__press(); }, true],
  // from above: she stands on the square before the hall, the camera high over the main street behind her
  ['above', () => { window.__at(-6, 16, window.__yaw(0.35, 1), 0.62); window.game.cam.zoom = 8; }],
].filter(s => !ONLY || ONLY.split(',').some(o => s[0].includes(o)));
fs.mkdirSync(OUT, { recursive: true });
for (const [name, put, talk] of shots) {
  const t = Date.now();
  await page.evaluate(put);
  if (talk) await page.waitForFunction(() => window.game.talk.phase === 'talk' && window.game.talk.shotT > 0.15, null, { timeout: 120000 }).catch(async () => console.log('  (no talk began)', await page.evaluate(() => JSON.stringify([window.game.talk.phase, window.game.sim.events.slice(-4).map(e => e.kind + ' ' + (e.q || e.by))]))));
  else {
    await page.waitForTimeout(2000);
    await page.evaluate(() => window.__pump(50));
    await page.waitForTimeout(1200);
    await page.evaluate(() => window.__pump(25));
    await page.waitForFunction(() => window.game.firstSight.waiting === 0, null, { timeout: 120000 }).catch(() => {});
    await page.waitForTimeout(WAIT * 1000);
  }
  const file = `${OUT}/hope-${name}${NIGHT ? '-night' : ''}.jpg`;
  await page.screenshot({ path: file, type: 'jpeg', quality: 86, timeout: 300000 });
  const st = await page.evaluate(() => { const g = window.game, h = g.sim.hero; return { hero: [h.x, h.z].map(v => +v.toFixed(0)), marks: ['warden', 'medic', 'farmer', 'goatwife', 'child'].map(k => g.sim.quests.side.mark(k)).join(''), talk: [g.talk.phase, g.talk.i, g.talk.speaker, (g.talk.lines || []).length], side: g.sim.quests.side.on.map(t => t.id + ':' + t.got).join(' '), programs: g.renderer.info.programs.length, calls: g.renderer.info.render.calls, tris: g.renderer.info.render.triangles }; });
  console.log(name, Math.round((Date.now() - t) / 1000) + ' s', JSON.stringify(st));
}
console.log('errors:', errs.length, errs.slice(0, 8));
await browser.close();
