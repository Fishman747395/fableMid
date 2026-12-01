// Pictures of the big island's plan (config/worldgen.js: the lands, the towns, the passes, МИД's crater), for an agent
// with no browser of the owner's at hand: the quay of Тихая Гавань, the Tract to Город Надежды, its footprint, the
// mine's hillside, a town of each way, the desert, the ice land, a pass of the ridge, МИД seen from the Bastion.
//   world-<name>.jpg in the folder, each with her land, her height and the draw calls and triangles of its frame.
// A headless Chrome draws by software, a frame a second or so: what it COUNTS is true, what it TIMES is not.
//   PORT=8231 node serve.js   (stopped by its own pid), then
//   URL='http://127.0.0.1:8231/?map=island&look=high&time=12' PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/world-shots.mjs [folder] [low|mid|high|ultra] [a part of a shot's name]
import fs from 'node:fs';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = process.env.URL || 'http://127.0.0.1:8092/?map=island';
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
await page.waitForFunction(() => window.game, null, { timeout: 400000 });
console.log('the game is built in', Date.now() - t0, 'ms; the map:', await page.evaluate(() => document.body.dataset.map + (window.game.sim.world.noob ? ' (the trainee island: not the one wanted)' : '')));
await page.evaluate(() => {
  const g = window.game, s = g.sim, W = s.world;
  g.input.locked = true; // (the game's own camera, not the start screen's)
  for (const id of ['start', 'keys']) { const el = document.getElementById(id); if (el) el.style.display = 'none'; }
  // she stands d m before a place on the way from another, looking at it (the camera behind her the same)
  window.__see = (p, from, d = 30, pitch = 0.16) => {
    const yaw = Math.atan2(p.x - from.x, p.z - from.z), x = p.x - Math.sin(yaw) * d, z = p.z - Math.cos(yaw) * d, h = s.hero;
    if (h.inCar) h.inCar = false;
    Object.assign(h, { x, z, y: W.floorAt(x, z, 1e9), vx: 0, vz: 0, vy: 0, air: false, yaw, hp: s.loot.hpMax, safe: 1e9 });
    g.cam.yaw = yaw;
    g.cam.pitch = pitch;
  };
  window.__site = key => W.sites.find(q => q.key === key) || W.island.places.find(q => q.key === key);
});
await page.waitForFunction(() => { const el = document.getElementById('details'); return !el || el.hidden || !el.textContent; }, null, { timeout: 300000 }).catch(() => console.log('the details did not all come'));
const shots = [
  // where she comes ashore: the quay, looking inland as she arrives
  ['1-quay', () => { const W = window.game.sim.world, B = W.begin || W.start; window.__see({ x: B.x + Math.sin(B.yaw) * 40, z: B.z + Math.cos(B.yaw) * 40 }, B, 40, 0.14); }],
  // Тихая Гавань from inland, the sea behind it
  ['2-harbour', () => { const W = window.game.sim.world, C = W.cities; window.__see(C.harbour, C.hope, 170, 0.24); }],
  // the Tract, half-way, looking on to Город Надежды
  ['3-tract', () => { const W = window.game.sim.world, C = W.cities; window.__see({ x: (C.harbour.x + C.hope.x) / 2, z: (C.harbour.z + C.hope.z) / 2 }, C.harbour, 0, 0.12); }],
  // Город Надежды's level ground (the city itself is another task's)
  ['4-hope', () => { const C = window.game.sim.world.cities; window.__see(C.hope, C.harbour, 190, 0.26); }],
  // the mine's hillside by the harbour
  ['5-mine', () => { const W = window.game.sim.world; window.__see(W.mine, { x: W.mine.x - Math.sin(W.mine.yaw) * 10, z: W.mine.z - Math.cos(W.mine.yaw) * 10 }, 45, 0.12); }],
  // a town of the east way, and of the west
  ['6-backwater', () => window.__see(window.__site('cove'), window.game.sim.world.cities.hope, 90, 0.22)],
  ['7-desert', () => window.__see(window.__site('sands'), window.game.sim.world.cities.hope, 110, 0.2)],
  // the ice land: Зимовье from the south
  ['8-ice', () => window.__see(window.__site('winter'), window.__site('steppe'), 110, 0.2)],
  // the ridge's south pass, from the desert's side
  ['9-pass', () => window.__see(window.__site('gates'), window.__site('sands'), 260, 0.1)],
  // the pass in the rim, on the way up from the Last Bastion
  ['10-gate', () => { const W = window.game.sim.world, rd = W.roads.find(r => r.name === 'Дорога к МИДу'), a = rd.pts[Math.floor(rd.pts.length * 0.3)], b = rd.pts[Math.floor(rd.pts.length * 0.3) + 6]; window.__see({ x: a[0], z: a[1] }, { x: 2 * a[0] - b[0], z: 2 * a[1] - b[1] }, 0, 0.02); }],
  // inside the crater: МИД's spire from the camp «Рубеж»
  ['11-mid', () => { const W = window.game.sim.world, rd = W.roads.filter(r => r.name === 'Дорога к МИДу').pop(), e = rd.pts[rd.pts.length - 1], M = { x: e[0], z: e[1] }; window.__see(window.__site('west'), { x: 2 * window.__site('west').x - M.x, z: 2 * window.__site('west').z - M.z }, 60, -0.05); }],
].filter(s => !ONLY || ONLY.split(',').some(o => s[0].includes(o)));
fs.mkdirSync(OUT, { recursive: true });
for (const [name, put] of shots) {
  await page.evaluate(put).catch(e => console.log(name, 'not put:', String(e).slice(0, 200)));
  await page.waitForTimeout(Number(process.env.WAIT || 14) * 1000); // (the far land's tiles and the trees come in over some frames)
  const st = await page.evaluate(() => { const g = window.game, i = g.renderer.info.render, s = g.sim, h = s.hero, W = s.world; return { x: Math.round(h.x), z: Math.round(h.z), y: Math.round(h.y), zone: W.zoneAt(h.x, h.z), calls: i.calls, tris: i.triangles, near: s.monsters.near.length }; });
  await page.screenshot({ path: `${OUT}/world-${name}.jpg`, type: 'jpeg', quality: 85 });
  console.log(name, JSON.stringify(st));
}
console.log('errors:', errs.length, errs.slice(0, 8));
await browser.close();
