// Pictures of the game at the places worth a look (the start, a kerb, her car, a hill, a bridge, under it, the street's
// cars), and the page's errors:  shot-<name>.jpg in the folder given (or the current one).
// For an agent with no browser of the owner's at hand: a headless Chrome draws the game by software (SwiftShader), about
// a frame a second. So what it COUNTS is true (shaders built, buffers sent up, errors of the page) and what it TIMES is
// not: how fast the game runs is seen only on the owner's video card.
//   1. the game's server:   MAP=world node serve.js            (in the game's folder)
//      (MAP=world: these pictures stand on the old world's places; the plain server plays the island)
//   2. this script:         PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/shots.mjs [folder]
// Playwright is not a dependency of the game: the agent's workspace has it (and /usr/bin/google-chrome); CHROME and URL
// may name another browser and another address.
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = process.env.URL || 'http://127.0.0.1:8092/';
const OUT = process.argv[2] || '.';
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
const errs = [];
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('ReadPixels')) errs.push(m.text().slice(0, 200)); });
page.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 300)));
await page.addInitScript(() => { try { localStorage.setItem('gtamid.gfx', 'high'); localStorage.setItem('gtamid.lang', 'ru'); } catch {} });
await page.goto(URL, { waitUntil: 'load' });
await page.waitForFunction(() => window.game, null, { timeout: 180000 });
await page.evaluate(() => { window.game.input.locked = true; });
const shots = [
  ['start', () => { const g = window.game; g.cam.yaw = Math.PI + 0.5; g.cam.pitch = 0.25; }, 8],
  ['kerb-walk', () => { const g = window.game, h = g.sim.hero; Object.assign(h, { x: 10.5, z: -200, y: 0.25 }); g.cam.yaw = -Math.PI / 2; g.cam.pitch = 0.3; g.input.held.add('KeyW'); }, 4],
  ['in-car', () => { const g = window.game, s = g.sim; g.input.held.clear(); Object.assign(s.hero, { x: s.car.x + 2.2, z: s.car.z }); g.input.pressed.add('KeyF'); g.cam.yaw = Math.PI - 0.7; g.cam.pitch = 0.3; }, 5],
  ['hill-car', () => { const g = window.game, s = g.sim, W = s.world, c = s.car; Object.assign(c, { x: 300, z: 2671, yaw: Math.atan2(0.5676, -0.8233), vx: 0, vz: 0 }); c.y = W.groundAt(c.x, c.z); g.cam.yaw = c.yaw + 2.2; g.cam.pitch = 0.2; }, 14],
  ['bridge-car', () => { const g = window.game, s = g.sim, W = s.world, c = s.car, rd = W.roads.find(r => r.id === 'M1'), i = (rd.deck.indexOf(true) + rd.deck.lastIndexOf(true)) >> 1;
      Object.assign(c, { x: rd.pts[i][0] + 3, z: rd.pts[i][1] + 2, yaw: Math.atan2(rd.tan[i][0], rd.tan[i][1]), vx: 0, vz: 0, y: rd.hs[i] }); g.cam.yaw = c.yaw + 0.9; g.cam.pitch = 0.35; }, 14],
  ['under-bridge', () => { const g = window.game, s = g.sim, W = s.world, c = s.car, h = s.hero; g.input.pressed.add('KeyF'); setTimeout(() => { Object.assign(h, { inCar: false, x: c.x + 6, z: c.z + 14, vx: 0, vz: 0 }); h.y = W.surfaceAt(h.x, h.z); h.air = false; g.cam.yaw = Math.atan2(c.x - h.x, c.z - h.z); g.cam.pitch = -0.25; }, 2500); }, 10],
  ['traffic', () => { const g = window.game, s = g.sim, h = s.hero; Object.assign(h, { inCar: false, x: 12, z: -70, vx: 0, vz: 0, y: 0.25, air: false }); g.cam.yaw = Math.PI / 2 + 0.6; g.cam.pitch = 0.15; }, 30],
  ['traffic-car', () => { const g = window.game, s = g.sim, h = s.hero; const d = s.cars.filter(c => c.driver).sort((a, b) => Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(b.x - h.x, b.z - h.z))[0]; if (d) { Object.assign(h, { x: d.x + 5, z: d.z + 5 }); h.y = s.world.surfaceAt(h.x, h.z); g.cam.yaw = Math.atan2(d.x - h.x, d.z - h.z) + 0.2; g.cam.pitch = 0.3; window.__d = d.id; } }, 3],
];
for (const [name, set, secs] of shots) {
  await page.evaluate(set);
  await page.waitForTimeout(secs * 1000);
  await page.screenshot({ path: `${OUT}/shot-${name}.jpg`, type: 'jpeg', quality: 70 });
  const st = await page.evaluate(() => { const g = window.game, s = g.sim, h = s.hero, c = s.car; return { hero: [h.x, h.y, h.z].map(v => +v.toFixed(1)), inCar: h.inCar, air: h.air, car: [c.x, c.y, c.z].map(v => +v.toFixed(1)), carAir: c.air, drivers: s.cars.filter(k => k.driver).length, drawn: g.carViews.views.size, waiting: g.firstSight.waiting, tick: s.tick }; });
  console.log(name, JSON.stringify(st));
}
console.log('errors:', errs.length, errs.slice(0, 5));
await browser.close();
