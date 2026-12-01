// Pictures of the trainee island, Росток (shared/noob-island.js, shared/noob.js; the page: client/noob-view.js), for an
// agent with no browser of the owner's at hand: where she lands, the yard, a fight on the meadow, her pet, her car on
// the ring road, the boss on his hill, the pier and the ship, the sailing, and her arrival in Город Надежды.
//   noob-<name>.jpg in the folder, each with the lesson she is on and the draw calls and triangles of its frame.
// A headless Chrome draws the game by software (SwiftShader), a frame a second or so: what it COUNTS is true (the
// page's errors, the calls), what it TIMES is not.
//   PORT=8231 node serve.js   (in the same command, stopped by its own pid), then
//   URL='http://127.0.0.1:8231/?look=high&time=12' PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/noob-shots.mjs [folder] [low|mid|high|ultra] [a part of a shot's name]
// A browser with nothing kept is a new heroine's: the page chooses the trainee island by itself (client/which-game.js).
import fs from 'node:fs';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = process.env.URL || 'http://127.0.0.1:8092/';
const OUT = process.argv[2] || '.', GFX = process.argv[3] || 'high', ONLY = process.argv[4] || '';
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: Number(process.env.W || 960), height: Number(process.env.H || 540) } });
const errs = [];
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('ReadPixels') && !m.text().includes('ERR_CONNECTION_REFUSED')) errs.push(m.text().slice(0, 300)); });
page.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 400)));
await page.addInitScript(gfx => {
  try { localStorage.setItem('gtamid.gfx', gfx); localStorage.setItem('gtamid.lang', 'ru'); sessionStorage.setItem('gtamidfable.chosen', '1'); } catch {}
}, GFX);
const t0 = Date.now();
await page.goto(URL, { waitUntil: 'load' });
await page.waitForFunction(() => window.game, null, { timeout: 300000 });
const map = await page.evaluate(() => document.body.dataset.map + ' → ' + (window.game.sim.world.noob ? 'noob' : 'not the trainee island'));
console.log('the game is built in', Date.now() - t0, 'ms; the map:', map);
const setUp = () => {
  const g = window.game, s = g.sim, W = s.world;
  g.input.locked = true; // (the game's own camera, not the start screen's)
  for (const id of ['start', 'keys']) { const el = document.getElementById(id); if (el) el.style.display = 'none'; }
  // she stands at a place looking a way (the camera behind her the same), at a level (her place among the lessons)
  window.__at = (x, z, look, pitch = 0.14, lvl = 0, xp = 0) => {
    const h = s.hero;
    if (h.inCar) h.inCar = false;
    Object.assign(h, { x, z, y: W.floorAt(x, z, 1e9), vx: 0, vz: 0, vy: 0, air: false, yaw: look, hp: s.loot.hpMax });
    if (lvl) (h.lvl = lvl), (h.xp = xp);
    g.cam.yaw = look;
    g.cam.pitch = pitch;
  };
  window.__to = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
  window.__back = (p, to, d) => { const y = window.__to(p, to); return { x: p.x - Math.sin(y) * d, z: p.z - Math.cos(y) * d, yaw: y }; };
};
await page.evaluate(setUp);
// (the details, the kit's models among them, come after the first frame: the pictures wait for them)
await page.waitForFunction(() => { const el = document.getElementById('details'); return !el || el.hidden || !el.textContent; }, null, { timeout: 240000 }).catch(() => console.log('the details did not all come'));
const shots = [
  // where she lands: the camp behind her, the yard ahead
  ['1-start', () => { const S = window.game.sim.world.start; window.__at(S.x, S.z, S.yaw, 0.16, 1); }, 4],
  // the camp seen from the yard's side
  ['1-camp', () => { const P = window.game.sim.world.noob.places, q = window.__back(P.camp, P.yard, -24); window.__at(q.x, q.z, q.yaw + Math.PI, 0.2, 1); }, 4],
  // the yard: the dummies inside the fence
  ['2-yard', () => { const P = window.game.sim.world.noob.places, q = window.__back(P.yard, { x: 0, z: 0 }, 11); window.__at(q.x, q.z, q.yaw, 0.18, 1, 9); }, 4],
  // a fight on the meadow: she stands by a pack of the weak ones and strikes
  ['3-fight', () => { const s = window.game.sim, p = s.monsters.packs.find(q => q.layer === 'meadow'), q = window.__back(p, s.world.noob.places.meadow, 7); window.__at(q.x, q.z, q.yaw, 0.2, 2); window.__hit = setInterval(() => window.game.input.pressed.add('Mouse0'), 400); }, 9, () => clearInterval(window.__hit)],
  // the chest by the old wall
  ['4-chest', () => { const T = window.game.sim.world.noob, q = window.__back(T.chest, { x: 0, z: 0 }, -7); window.__at(q.x, q.z, q.yaw + Math.PI, 0.25, 2, 40); }, 4],
  // her pet by her on the glade
  ['5-pet', () => { const s = window.game.sim, P = s.world.noob.places, q = window.__back(P.glade, { x: 0, z: 0 }, 10); window.__at(q.x, q.z, q.yaw, 0.2, 3); s.pet.it = s.pet.make('wolf', { x: q.x + 2, z: q.z + 2, y: s.hero.y }); s.loot.sum(); }, 6],
  // at the wheel on the ring road
  ['6-car', () => { const s = window.game.sim, rd = s.world.roads[0], i = Math.floor(rd.pts.length * 0.42), p = rd.pts[i], t = rd.tan[i], h = s.hero, c = s.car; const yaw = Math.atan2(t[0], t[1]); Object.assign(c, { x: p[0], z: p[1], y: rd.hs[i] + 0.4, yaw, vx: t[0] * 9, vz: t[1] * 9 }); h.lvl = 3; h.xp = 60; h.inCar = true; window.game.cam.yaw = yaw; window.game.cam.pitch = 0.22; window.game.input.held.add('KeyW'); }, 7, () => window.game.input.held.delete('KeyW')],
  // the stronger ones' camp
  ['7-den', () => { const P = window.game.sim.world.noob.places, q = window.__back(P.den, { x: 0, z: 0 }, -34); window.__at(q.x, q.z, q.yaw + Math.PI, 0.22, 3, 90); }, 5],
  // the boss on his hill
  ['8-boss', () => { const P = window.game.sim.world.noob.places, q = window.__back(P.boss, { x: 0, z: 0 }, -16); window.__at(q.x, q.z, q.yaw + Math.PI, 0.16, 4, 70); }, 6],
  // the island from the boss's hill, looking over it to the south
  ['9-view', () => { const P = window.game.sim.world.noob.places; window.__at(P.boss.x + 12, P.boss.z + 26, 0, 0.3, 5); }, 6],
  // the pier and the ship
  ['10-pier', () => { const T = window.game.sim.world.noob, q = window.__back(T.pier.mid, T.pier, 16); window.__at(q.x, q.z, q.yaw, 0.2, 5); }, 6],
].filter(s => !ONLY || ONLY.split(',').some(o => s[0].includes(o)));
fs.mkdirSync(OUT, { recursive: true });
const snap = async name => {
  const st = await page.evaluate(() => { const g = window.game, i = g.renderer.info.render, s = g.sim; return { lesson: s.noob.now && s.noob.now.id, lvl: s.hero.lvl, calls: i.calls, tris: i.triangles, near: s.monsters.near.length }; });
  await page.screenshot({ path: `${OUT}/noob-${name}.jpg`, type: 'jpeg', quality: 85 });
  console.log(name, JSON.stringify(st));
};
for (const [name, put, secs, after] of shots) {
  await page.evaluate(put);
  await page.waitForTimeout(secs * 1000);
  await snap(name);
  if (after) await page.evaluate(after);
}
if (!ONLY || 'sail,hope'.includes(ONLY)) {
  // the sailing: on the pier, the lessons done, F boards; a picture in the middle of the scene, then the page goes
  // on to the big island by itself and she stands in Город Надежды
  await page.evaluate(() => { const T = window.game.sim.world.noob; window.__at(T.pier.mid.x, T.pier.mid.z, T.pier.yaw, 0.2, 5); window.game.input.pressed.add('KeyF'); });
  await page.waitForFunction(() => window.game.sim.events.some(e => e.kind === 'mapWay'), null, { timeout: 60000 }).catch(() => console.log('the ship did not sail'));
  await page.waitForTimeout(3500);
  await snap('11-sail');
  await page.waitForURL(u => String(u).includes('map=island'), { timeout: 240000 }).catch(() => console.log('the page did not go on to the big island'));
  await page.waitForFunction(() => window.game && window.game.sim.world.hope !== undefined && !window.game.sim.world.noob, null, { timeout: 400000 }).catch(() => console.log('the big island was not built'));
  await page.waitForTimeout(8000);
  const there = await page.evaluate(() => { const g = window.game, s = g.sim, W = s.world, h = s.hero; g.input.locked = true; for (const id of ['start', 'keys']) { const el = document.getElementById(id); if (el) el.style.display = 'none'; } return { url: location.search, lvl: h.lvl, fromStart: Math.round(Math.hypot(h.x - (W.begin || W.start).x, h.z - (W.begin || W.start).z)), place: (W.begin || W.start).name, quest: s.quests.now && s.quests.now.id }; });
  await page.waitForTimeout(6000);
  await page.screenshot({ path: `${OUT}/noob-12-hope.jpg`, type: 'jpeg', quality: 85 });
  console.log('12-hope', JSON.stringify(there));
}
console.log('errors:', errs.length, errs.slice(0, 8));
await browser.close();
