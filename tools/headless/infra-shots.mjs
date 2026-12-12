// Pictures of the infrastructure (shared/infra.js; drawn by client/infra-view.js): the gas station and the checkpoint
// from the Tract at 1400 m from the port (the owner's paint-overs' own camera: her car on the Tract, the chase
// camera), a motel and a billboard on the other roads, the farms from the ring road and over the wall, the scrapyard,
// the market, the cemetery, the pumping station, the power line: infra-<name>.jpg in the folder, each with the draw
// calls and triangles of its frame. NIGHT=1: the same at night (infra-<name>-night.jpg). Every place is found from
// the map's own roads and the town's middle, or from W.infra when the map has it: the same script run on a copy
// without the layer takes the «before» pictures of the same moments (tools/headless/ba-sheet.py lays the pairs;
// PLACES=<file.json> written by a run with the layer gives a run without it the same places).
//   1. the game's server:   PORT=8802 node serve.js
//   2. this script:   URL='http://127.0.0.1:8802/?look=high' PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/infra-shots.mjs [folder] [low|mid|high|ultra] [a part of a shot's name]
import fs from 'node:fs';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', NIGHT = process.env.NIGHT === '1';
const BASE = process.env.URL || 'http://127.0.0.1:8092/?look=high', URL = BASE + (BASE.includes('?') ? '&' : '?') + 'map=island' + (NIGHT ? '&time=23' : '&time=12');
const OUT = process.argv[2] || '.', GFX = process.argv[3] || 'high', ONLY = process.argv[4] || '', WAIT = Number(process.env.WAIT || 5);
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: Number(process.env.W || 960), height: Number(process.env.H || 540) } });
const errs = [];
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('ReadPixels') && !m.text().includes('CONNECTION_REFUSED')) errs.push(m.text().slice(0, 300)); });
page.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 400)));
await page.addInitScript(gfx => {
  try { localStorage.setItem('gtamid.gfx', gfx); localStorage.setItem('gtamid.lang', 'ru'); } catch {}
}, GFX);
const t0 = Date.now();
await page.goto(URL, { waitUntil: 'load', timeout: 600000 });
await page.waitForFunction(() => window.game, null, { timeout: 300000 });
console.log('the game is built in', Date.now() - t0, 'ms');
const info = await page.evaluate(() => {
  const g = window.game, W = g.sim.world, h = g.sim.hero, C = W.cities.hope;
  g.input.locked = true; // (the game's own camera, not the start screen's)
  for (const id of ['start', 'keys']) { const el = document.getElementById(id); if (el) el.style.display = 'none'; }
  document.body.classList.remove('menu');
  g.sim.hero.lvl = Math.max(5, g.sim.hero.lvl); // (she has come from the trainee island: the young packs are there for her)
  // the Tract from the port to the town, and where it crosses the wall's line (the gate): the same on a map without the wall
  const T = W.roads.find(r => r.id === 'tract'), H = W.cities.harbour;
  let p = T.pts.slice();
  if (Math.hypot(p[0][0] - H.x, p[0][1] - H.z) > Math.hypot(p[p.length - 1][0] - H.x, p[p.length - 1][1] - H.z)) p.reverse();
  const far = q => Math.hypot(q[0] - C.x, q[1] - C.z), R = 198;
  let gi = p.findIndex((q, i) => i + 1 < p.length && far(q) >= R && far(p[i + 1]) < R);
  if (gi < 0) gi = p.length - 20;
  const a = p[gi], b = p[gi + 1], k = (R - far(a)) / (far(b) - far(a) || 1), gx = a[0] + (b[0] - a[0]) * k, gz = a[1] + (b[1] - a[1]) * k, o = p[gi - 3], ol = Math.hypot(o[0] - gx, o[1] - gz);
  const G = (window.__gate = { x: gx, z: gz, ox: (o[0] - gx) / ol, oz: (o[1] - gz) / ol }); // (ox, oz: out of the town along the road)
  G.rx = -G.oz; G.rz = G.ox;
  /** A place of the gate's own frame: `f` m out along the road, `r` m to the right of one who looks out. */
  window.__g = (f, r = 0) => [G.x + G.ox * f + G.rx * r, G.z + G.oz * f + G.rz * r];
  window.__in = Math.atan2(-G.ox, -G.oz); // (the yaw of one who looks in through the gate)
  /** Her car on the Tract `s` m from the port's end, the chase camera behind it (the orchestrator's own camera of the paint-overs). */
  window.__tract = s => {
    let d = 0, i = 1;
    for (; i < p.length - 1 && d < s; i++) d += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
    const q = p[i - 1], n = p[i + 3] || p[i];
    window.__drive(q[0], q[1], Math.atan2(n[0] - q[0], n[1] - q[1]));
  };
  window.__drive = (x, z, yaw) => {
    const c = g.sim.car;
    Object.assign(c, { x, z, y: W.groundAt(x, z), yaw, vx: 0, vz: 0, vy: 0, steer: 0, spin: 0, air: false });
    Object.assign(h, { inCar: true, x, z });
    Object.assign(g.cam, { yaw, pitch: 0.08, zoom: 1 });
  };
  window.__at = (x, z, yaw, pitch = 0.1, dist, y) => {
    Object.assign(h, { x, z, y: y ?? W.floorAt(x, z, 1e9), vx: 0, vz: 0, vy: 0, air: false, inCar: false, yaw });
    Object.assign(g.cam, { yaw, pitch, zoom: 1 });
    if (dist) g.cam.dist = dist;
  };
  return { gate: [gx, gz].map(Math.round), wall: !!W.hopeWall, guards: g.sim.guards ? g.sim.guards.list.length : 0, map: document.body.dataset.map };
});
console.log(JSON.stringify(info));
await page.evaluate(() => { const r = window.game.sim.roadEvents; if (r) r.on = false; }); // (no chance meeting on the road in a picture)
// (every detail fetched after the game began has come: the town's houses, its wall, the other classes' models)
await page.waitForFunction(() => { const el = document.getElementById('details'); return !el || el.hidden || !el.textContent; }, null, { timeout: 300000 }).catch(() => console.log('the details did not all come'));
// (the places: from the layer, or the file a run with the layer wrote)
const PLACES = process.env.PLACES || OUT + '/places.json';
let places = await page.evaluate(() => {
  const W = window.game.sim.world, I = W.infra;
  if (!I) return null;
  const of = (kind, pick = l => l[0]) => { const l = I.sites.filter(s => s.kind === kind); return l.length ? pick(l) : null; };
  const far = l => l.find(s => s.road !== 'tract' && s.road !== 'hope-ring' && s.road) || l[0];
  return { station: of('station'), cp: of('checkpoint'), motel: of('motel', far), billboard: of('billboard', far), bus: of('bus-stop', far), farm: of('farm'), farm2: of('farm', l => l[1] || l[0]), scrap: of('scrapyard'), market: of('market'), cemetery: of('cemetery'), water: of('pumping'), wind: of('windfarm'), line: of('powerline') };
});
if (places) fs.mkdirSync(OUT, { recursive: true }), fs.writeFileSync(PLACES, JSON.stringify(places));
else if (fs.existsSync(PLACES)) places = JSON.parse(fs.readFileSync(PLACES, 'utf8'));
await page.evaluate(P => {
  const g = window.game, W = g.sim.world, C = W.cities.hope;
  window.__P = P || {};
  /** On foot `d` m before a site's front (the way it looks), `side` m to the side, looking at it; `up`: the camera's pitch. */
  window.__site = (name, d, side = 0, pitch = 0.1, dist = 9) => {
    const s = window.__P[name];
    if (!s) return false;
    const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw), x = s.x + fx * d + fz * side, z = s.z + fz * d - fx * side;
    window.__at(x, z, Math.atan2(s.x - x, s.z - z), pitch, dist);
    return true;
  };
  /** Her car on a site's road, `back` m before it, driving towards it. */
  window.__road = (name, back) => {
    const s = window.__P[name], rd = s && W.roads.find(r => r.id === s.road);
    if (!rd) return false;
    const i = Math.max(1, rd.len.findIndex(l => l >= s.at - back)), q = rd.pts[i], n = rd.pts[Math.min(rd.pts.length - 1, i + 3)];
    window.__drive(q[0], q[1], Math.atan2(n[0] - q[0], n[1] - q[1]));
    return true;
  };
  /** From a place by the town: `a` the bearing from its middle (0 east, turning to the south), `r` m out, looking the way `look` (a bearing) or at the town. */
  window.__hope = (a, r, pitch = 0.08, dist = 10, to = null) => {
    const x = C.x + Math.cos(a) * r, z = C.z + Math.sin(a) * r;
    window.__at(x, z, to ? Math.atan2(to[0] - x, to[1] - z) : Math.atan2(C.x - x, C.z - z), pitch, dist);
  };
}, places);
/** @type {[string, string, number?][]} a shot: its name, what puts her there (in the page), s to wait more */
const SHOTS = [
  ['tract-1400', 'window.__tract(1400)'],
  ['tract-1300', 'window.__tract(1300)'],
  ['station', 'window.__site("station", 30, -16, 0.08, 10)'],
  ['checkpoint', 'window.__site("cp", 16, 8, 0.06, 8)'],
  ['motel', 'window.__road("motel", 70)'],
  ['motel-foot', 'window.__site("motel", 34, 10, 0.08, 10)'],
  ['billboard', 'window.__road("billboard", 55)'],
  ['bus-stop', 'window.__road("bus", 30)'],
  ['farm-ring', 'window.__site("farm", 60, 20, 0.1, 12)'],
  ['farm-near', 'window.__site("farm", 26, -8, 0.06, 9)'],
  // (over the wall: from the wall's foot outside, the camera high and far behind her, looking out at the farm)
  ['farm-wall', '(() => { const s = window.__P.farm, W = window.game.sim.world, C = W.cities.hope; if (!s) return; const a = Math.atan2(s.z - C.z, s.x - C.x), r = W.hopeWall.out + 10, x = C.x + Math.cos(a) * r, z = C.z + Math.sin(a) * r; window.__at(x, z, Math.atan2(s.x - x, s.z - z), 0.42, 34); })()'],
  ['farm2', 'window.__site("farm2", 50, 0, 0.12, 12)'],
  ['scrapyard', 'window.__site("scrap", 46, 14, 0.12, 12)'],
  ['scrapyard-in', 'window.__site("scrap", 8, -6, 0.05, 8)'],
  ['market', 'window.__site("market", 30, 8, 0.1, 10)'],
  ['cemetery', 'window.__site("cemetery", 28, 6, 0.1, 10)'],
  ['pumping', 'window.__site("water", 30, -8, 0.08, 10)'],
  // (the line: from beside its first pylon by the wall, looking along it to the turbines; and back along it to the wall)
  ['powerline', '(() => { const l = window.__P.line, w = window.__P.wind; if (!l || !w) return; const d = Math.hypot(w.x - l.x, w.z - l.z), ux = (w.x - l.x) / d, uz = (w.z - l.z) / d, x = l.x - ux * 14 + uz * 26, z = l.z - uz * 14 - ux * 26; window.__at(x, z, Math.atan2(l.x + ux * 120 - x, l.z + uz * 120 - z), -0.12, 10); })()'],
  ['powerline-wall', '(() => { const l = window.__P.line, w = window.__P.wind; if (!l || !w) return; const d = Math.hypot(w.x - l.x, w.z - l.z), ux = (w.x - l.x) / d, uz = (w.z - l.z) / d, x = l.x + ux * 150 - uz * 34, z = l.z + uz * 150 + ux * 34; window.__at(x, z, Math.atan2(l.x - x, l.z - z), -0.1, 10); })()'],
  ['windfarm', 'window.__site("wind", 90, 20, -0.05, 12)'],
].filter(s => !ONLY || ONLY.split(',').some(o => s[0].includes(o)));
fs.mkdirSync(OUT, { recursive: true });
for (const [name, put, more] of SHOTS) {
  const t = Date.now();
  await page.evaluate(put);
  await page.waitForTimeout(2500);
  await page.waitForFunction(() => window.game.firstSight.waiting === 0, null, { timeout: 120000 }).catch(() => {});
  await page.waitForTimeout((WAIT + (more || 0)) * 1000);
  const file = `${OUT}/infra-${name}${NIGHT ? '-night' : ''}.jpg`;
  await page.screenshot({ path: file, type: 'jpeg', quality: 86, timeout: 300000 });
  // (the draw calls and triangles of a frame, every pass of it: counted over a second and a half of frames)
  const st = await page.evaluate(async () => {
    const g = window.game, h = g.sim.hero, i = g.renderer.info;
    let n = 0, on = true;
    const tick = () => (n++, on && requestAnimationFrame(tick));
    i.autoReset = false;
    i.reset();
    requestAnimationFrame(tick);
    await new Promise(r => setTimeout(r, 1500));
    on = false;
    const out = { hero: [h.x, h.y, h.z].map(v => +v.toFixed(1)), frames: n, calls: Math.round(i.render.calls / Math.max(1, n)), tris: Math.round(i.render.triangles / Math.max(1, n)), blows: g.sim.guards ? g.sim.guards.struck : null };
    i.autoReset = true;
    return out;
  });
  console.log(name, Math.round((Date.now() - t) / 1000) + ' s', JSON.stringify(st));
}
console.log('errors:', errs.length, errs.slice(0, 8));
await browser.close();
