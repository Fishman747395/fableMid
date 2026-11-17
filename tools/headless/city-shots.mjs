// Pictures of Warsaw's houses, for an agent with no browser of the owner's (see shots.mjs for how a headless Chrome draws the
// game: its counts are true, its timings are not): her on the pavement before the middle of a wall — where a house's entrance
// stands (client/real-city-facade.js ENTRY) — of each kind of house, a street from her car, tall houses; by day and at night
// (NIGHT=1); the landmarks (client/landmarks.js) from before their fronts; and the page's errors. shot-<name>.jpg in the folder given (or the current one).
//   1. the game's server:   MAP=world PORT=8097 node serve.js      (in the game's folder; any free port)
//      (MAP=world: these pictures stand on the old world's places; the plain server plays the island)
//   2. this script:         URL=http://127.0.0.1:8097/ PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/city-shots.mjs [folder] [a part of the pictures' names: only those]
// GFX=low | medium | high | ultra: the graphics setting (high if not said).
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = process.env.URL || 'http://127.0.0.1:8092/';
const OUT = process.argv[2] || '.', ONLY = process.argv[3] || '', NIGHT = !!process.env.NIGHT;
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs = [];
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('ReadPixels')) errs.push(m.text().slice(0, 200)); });
page.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 300)));
page.on('response', r => { if (r.status() >= 400) errs.push(`${r.status()} ${new globalThis.URL(r.url()).pathname}`); });
await page.addInitScript(gfx => { try { localStorage.setItem('gtamid.gfx', gfx); localStorage.setItem('gtamid.lang', 'ru'); } catch {} }, process.env.GFX || 'high');
await page.goto(URL, { waitUntil: 'load' });
await page.waitForFunction(() => window.game, null, { timeout: 240000 });
await page.waitForTimeout(6000);
await page.evaluate(night => {
  const g = window.game, s = g.sim, W = s.world, H = W.home, m = H.city, D = m.map;
  g.input.locked = true;
  document.head.appendChild(document.createElement('style')).textContent = '#start, #keys { visibility: hidden }';
  s.raid.next = Infinity;
  s.life = 0;
  if (night) g.clock = (1440 * 15) / 24; // (midnight: the clock's zero is nine in the morning, a day 1440 s — client/daynight.js)
  window.put = (x, z, yaw = 0, pitch = 0.1) => { Object.assign(s.hero, { inCar: false, x, z, y: W.surfaceAt(x, z), vx: 0, vz: 0, yaw, safe: 1e9, hp: s.loot.hpMax, dead: 0, air: false }); g.cam.yaw = yaw; g.cam.pitch = pitch; };
  // her before the middle of a wall 10…26 m long (one entrance) of the house nearest to her start that `is` (its kind, its
  // height in m) says yes to, with `free` m of open ground before it: `off` m from the wall, `side` m along it from the
  // middle, looking at the wall a little askew
  window.door = (is, off = 5, side = 1.6, free = 16, turn = 0.35, pitch = 0.02) => {
    let best = null;
    D.b.forEach((b, bi) => {
      const [h, base, , r] = b;
      if (base > 0 || !is(D.buildingKinds[D.bk[bi]], h / 10, D.bc && D.bc[bi])) return;
      for (let i = 0; i < r.length; i += 2) {
        const k = (i + 2) % r.length, a = m.toWorld(r[i] / 10, r[i + 1] / 10), c = m.toWorld(r[k] / 10, r[k + 1] / 10), l = Math.hypot(c.x - a.x, c.z - a.z);
        if (l < 10 || l > 26) continue;
        const mx = (a.x + c.x) / 2, mz = (a.z + c.z) / 2, d = Math.hypot(mx - H.start.x, mz - H.start.z);
        if (best && d >= best.d) continue;
        for (const sg of [1, -1]) {
          const nx = (sg * (c.z - a.z)) / l, nz = (-sg * (c.x - a.x)) / l;
          if (W.col.ray(mx + nx * 0.6, mz + nz * 0.6, nx, nz, free + 1) > free) best = { d, mx, mz, nx, nz, tx: (c.x - a.x) / l, tz: (c.z - a.z) / l };
        }
      }
    });
    if (!best) return;
    const x = best.mx + best.nx * off + best.tx * side, z = best.mz + best.nz * off + best.tz * side;
    window.put(x, z, Math.atan2(-best.nx, -best.nz) + turn, pitch);
  };
  // her `dist` m before a landmark's front (`side` m to its left), looking at it, the camera lifted by `pitch`
  window.mark = async (name, dist, side = 0, pitch = -0.15) => {
    const L = (await import('/shared/config/landmarks.js')).LANDMARKS[name], c = m.toWorld(L.x, L.y), fx = Math.sin(L.yaw), fz = Math.cos(L.yaw);
    const x = c.x + fx * (L.d / 2 + dist) + fz * side, z = c.z + fz * (L.d / 2 + dist) - fx * side;
    window.put(x, z, Math.atan2(c.x - x, c.z - z), pitch);
  };
}, NIGHT);
const shots = [
  // an entrance of each kind of front, her beside it: flats of plaster (low) and of panels (tall), a small house, a factory,
  // an office of stone, a glass tower; a house with shops; and each from further off, the whole front
  ['door-plaster', `window.door((k, h) => k === 'apartments' && h > 10 && h < 20)`, 8],
  ['door-panel', `window.door((k, h) => k === 'apartments' && h > 26 && h < 60)`, 6],
  ['door-house', `window.door((k, h) => (k === 'house' || k === 'detached') && h > 5)`, 6],
  ['door-hall', `window.door((k, h) => (k === 'industrial' || k === 'warehouse') && h > 6)`, 6],
  ['door-office', `window.door((k, h) => (k === 'government' || k === 'university') && h > 12 && h < 40)`, 6],
  ['door-glass', `window.door((k, h, look) => !!look && look[2] === 1 && h > 30, 6)`, 6],
  ['door-shops', `window.door((k, h) => (k === 'retail' || k === 'commercial') && h > 10 && h < 30)`, 6],
  ['front-plaster', `window.door((k, h) => k === 'apartments' && h > 10 && h < 20, 22, 0, 30, 0.5, -0.12)`, 6],
  ['front-panel', `window.door((k, h) => k === 'apartments' && h > 26 && h < 60, 26, 0, 34, 0.5, -0.3)`, 6],
  ['front-shops', `window.door((k, h) => (k === 'retail' || k === 'commercial') && h > 10 && h < 30, 20, 0, 28, 0.5, -0.12)`, 6],
  ['front-office', `window.door((k, h) => k === 'office' && h > 14 && h < 40, 22, 0, 30, 0.5, -0.15)`, 6],
  // the landmarks: the castle from its square and from its corner, the mermaid, the palace from where she starts
  ['mark-castle', `window.mark('castle', 45)`, 12],
  ['mark-castle-side', `window.mark('castle', 30, 70, -0.1)`, 8],
  ['mark-castle-near', `window.mark('castle', 6, 8, -0.3)`, 8],
  ['mark-mermaid', `window.mark('mermaid', 5, 0, -0.05)`, 8],
  ['mark-mermaid-far', `window.mark('mermaid', 22, 6, 0)`, 6],
  ['mark-palace', `(() => { const st = window.game.sim.world.home.start; window.put(st.x, st.z, st.yaw, -0.45); })()`, 8],
  // a street from her car: in it, by the parked car nearest to her start that stands over 80 m off, looking along its street
  ['car-street', `(() => { const g = window.game, s = g.sim, st = s.world.home.start, f = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), p = s.cars.filter(k => k.lot !== undefined && f(k, st) > 80).sort((a, b) => f(a, st) - f(b, st))[0], c = s.cars.find(k => k.hers);
      Object.assign(c, { x: p.x + Math.cos(p.yaw) * 3.2, z: p.z - Math.sin(p.yaw) * 3.2, yaw: p.yaw, vx: 0, vz: 0 }); c.y = s.world.groundAt(c.x, c.z);
      window.put(c.x + Math.cos(c.yaw) * 2.2, c.z - Math.sin(c.yaw) * 2.2, c.yaw, 0.1); g.input.pressed.add('KeyF'); })()`, 10],
  // tall houses: from where she starts, the camera lifted
  ['tall', `(() => { const g = window.game, st = g.sim.world.home.start; if (g.sim.hero.inCar) g.input.pressed.add('KeyF'); window.put(st.x, st.z, st.yaw + 2.2, -0.35); })()`, 8],
];
for (const [name, set, secs] of shots) {
  if (ONLY && !name.includes(ONLY)) continue;
  await page.evaluate(set);
  await page.waitForTimeout(secs * 1000);
  await page.screenshot({ path: `${OUT}/shot-${name}${NIGHT ? '-night' : ''}.jpg`, type: 'jpeg', quality: 82, timeout: 120000 });
  console.log(name, JSON.stringify(await page.evaluate(() => { const g = window.game, h = g.sim.hero; return { hero: [h.x, h.y, h.z].map(v => +v.toFixed(1)), inCar: h.inCar, waiting: g.firstSight.waiting }; })));
}
console.log('errors:', errs.length, errs.slice(0, 5));
await browser.close();
