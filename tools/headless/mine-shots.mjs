// Pictures of the mine, «Шахта» (shared/mine-map.js; the page: client/mine-view.js, mine-props.js, mine-door.js), for
// an agent with no browser of the owner's at hand: where she comes in, a tunnel, the cart depot, the flooded gallery,
// the ramp, the collapsed shaft, the vein, a fight, the boss in its hall, the vault's chest, the way out; then its door
// on the big island.  mine-<name>.jpg in the folder, each with the draw calls and triangles of its frame.
// A headless Chrome draws the game by software (SwiftShader), a frame a second or so: what it COUNTS is true (the
// page's errors, the calls), what it TIMES is not.
//   PORT=8233 node serve.js   (in the same command, stopped by its own pid), then
//   URL='http://127.0.0.1:8233/' PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/mine-shots.mjs [folder] [low|mid|high|ultra] [a part of a shot's name]
import fs from 'node:fs';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = (process.env.URL || 'http://127.0.0.1:8092/').replace(/\/?$/, '/');
const OUT = process.argv[2] || '.', GFX = process.argv[3] || 'high', ONLY = process.argv[4] || '';
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: Number(process.env.W || 960), height: Number(process.env.H || 540) } });
const errs = [];
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('ReadPixels') && !m.text().includes('ERR_CONNECTION_REFUSED')) errs.push(m.text().slice(0, 300)); });
page.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 400)));
await page.addInitScript(gfx => {
  try { localStorage.setItem('gtamid.gfx', gfx); localStorage.setItem('gtamid.lang', 'ru'); sessionStorage.setItem('gtamidfable.chosen', '1'); } catch {}
}, GFX);
const want = (s, ...keys) => !ONLY || ONLY.split(',').some(o => keys.some(k => k.includes(o)) || s.includes(o));
fs.mkdirSync(OUT, { recursive: true });

// the page built and ready: the game's own camera, the start screen away; she stands at a place looking a way
async function open(address) {
  const t0 = Date.now();
  await page.goto(URL + address, { waitUntil: 'load' });
  await page.waitForFunction(() => window.game, null, { timeout: 400000 });
  console.log(`the game on ${address} is built in ${Date.now() - t0} ms`);
  await page.evaluate(() => {
    const g = window.game, s = g.sim, W = s.world;
    g.input.locked = true;
    for (const id of ['start', 'keys']) { const el = document.getElementById(id); if (el) el.style.display = 'none'; }
    window.__at = (x, z, look, pitch = 0.14, lvl = 8) => {
      const h = s.hero;
      if (h.inCar) h.inCar = false;
      Object.assign(h, { x, z, y: W.floorAt(x, z, 1e9), vx: 0, vz: 0, vy: 0, air: false, yaw: look, hp: s.loot.hpMax, lvl });
      g.cam.yaw = look;
      g.cam.pitch = pitch;
    };
    // (the creatures of a spot of the mine's den, and her blows' way to fell them: as her blows do)
    window.__den = () => s.monsters.dens[0].packs || [];
    window.__fell = test => { for (const p of window.__den()) for (const m of p.members) for (let k = 0; k < 50 && !m.dead && test(p, m); k++) s.monsters.damage(m, m.max, 'hero', false, 'heavy'); };
  });
  await page.waitForFunction(() => { const el = document.getElementById('details'); return !el || el.hidden || !el.textContent; }, null, { timeout: 240000 }).catch(() => console.log('the details did not all come'));
}
const snap = async name => {
  const st = await page.evaluate(() => { const g = window.game, i = g.renderer.info.render, s = g.sim, h = s.hero; return { at: [Math.round(h.x), Math.round(h.y * 10) / 10, Math.round(h.z)], calls: i.calls, tris: i.triangles, near: s.monsters.near.length, shut: s.dungeons.shut, fog: Math.round(g.scene.fog.far) }; });
  await page.screenshot({ path: `${OUT}/mine-${name}.jpg`, type: 'jpeg', quality: 85 });
  console.log(name, JSON.stringify(st));
};

const shots = [
  // where she comes in: the adit's hall, the tunnel ahead, her car in the corner
  ['01-entry', () => { const S = window.game.sim.world.start; window.__at(S.x, S.z, S.yaw, 0.12); }, 4],
  // a tunnel: the timber sets, the lamps, the rails
  ['02-tunnel', () => window.__at(-96, -75, Math.PI / 2, 0.1), 4],
  // the cart depot: the carts on their rails
  ['03-depot', () => window.__at(-68, -66, 2.0, 0.22), 4],
  // the flooded gallery: the water in its middle, the lamps on it
  ['04-flood', () => window.__at(30, -80, Math.PI / 2 + 0.15, 0.2), 4],
  // down the ramp
  ['05-ramp', () => window.__at(-45, -52, 0, 0.16), 4],
  // the collapsed shaft: the daylight down it on the heap
  ['06-shaft', () => window.__at(-45, 28, 0, -0.05), 5],
  // the vein: the crystals in the rock
  ['07-vein', () => window.__at(-92, 43, -Math.PI / 2 - 0.3, 0.12), 4],
  // a fight: she strikes the depot's first pack
  ['08-fight', () => { const p = window.__den()[0]; window.__at(p.x + 5, p.z + 1, -Math.PI / 2, 0.22, 7); window.__hit = setInterval(() => window.game.input.pressed.add('Mouse0'), 400); }, 9, () => clearInterval(window.__hit)],
  // the boss in its hall (the elites felled: the gate open)
  ['09-boss', () => { window.__fell(p => p.ward === 0 || p.ward === 1); window.__at(38, 46, Math.PI / 2, 0.1, 10); }, 6],
  // the vault: the boss felled, its grate gone, the chest and the lift
  ['10-chest', () => { window.__fell(p => p.ward === 2); window.__at(84, 45.5, Math.PI / 2, 0.22, 10); }, 6],
  // the way out: the adit's mouth from the hall, daylight in it
  ['11-out', () => { const m = window.game.sim.world.shaft.mouth; window.__at(m.x + 12, m.z + 3, -Math.PI / 2 - 0.2, 0.08); }, 4],
].filter(s => want(s[0]));
if (shots.length) await open(`?map=mine&at=entry`);
for (const [name, put, secs, after] of shots) {
  await page.evaluate(put);
  await page.waitForTimeout(secs * 1000);
  await snap(name);
  if (after) await page.evaluate(after);
}
if (want('12-door', 'door')) {
  // its door on the big island, from before it
  await open('?map=island');
  await page.evaluate(() => { const p = window.game.sim.world.portals.find(q => q.map === 'mine'); window.__at(p.x + Math.sin(p.yaw) * 11 + Math.cos(p.yaw) * 4, p.z + Math.cos(p.yaw) * 11 - Math.sin(p.yaw) * 4, p.yaw + Math.PI - 0.3, 0.12); });
  await page.waitForTimeout(8000);
  await snap('12-door');
}
console.log('errors:', errs.length, errs.slice(0, 8));
await browser.close();
