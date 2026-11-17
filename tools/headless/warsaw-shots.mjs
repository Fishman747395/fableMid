// Pictures of the game in Warsaw, where it is played (shared/home.js), for an agent with no browser of the owner's (see
// shots.mjs for how a headless Chrome draws the game: its counts are true, its timings are not): where she comes into
// the world with the tower before her, the row of creatures by it, her beside a house's wall, a street with a parked
// car, a park with its pack, the tower from its foot, the map (M); and the page's errors.
// shot-<name>.jpg in the folder given (or the current one).
//   1. the game's server:   MAP=world PORT=8095 node serve.js      (in the game's folder; any free port)
//      (MAP=world: these pictures stand on the old world's places; the plain server plays the island)
//   2. this script:         URL=http://127.0.0.1:8095/ PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/warsaw-shots.mjs [folder] [a part of the pictures' names: only those]
// GFX=low | medium | high | ultra: the graphics setting (high if not said).
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = process.env.URL || 'http://127.0.0.1:8092/';
const OUT = process.argv[2] || '.', ONLY = process.argv[3] || '';
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs = [];
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('ReadPixels')) errs.push(m.text().slice(0, 200)); });
page.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 300)));
page.on('response', r => { if (r.status() >= 400) errs.push(`${r.status()} ${new globalThis.URL(r.url()).pathname}`); }); // (which file is not there)
await page.addInitScript(gfx => { try { localStorage.setItem('gtamid.gfx', gfx); localStorage.setItem('gtamid.lang', 'ru'); } catch {} }, process.env.GFX || 'high');
const t0 = Date.now();
await page.goto(URL, { waitUntil: 'load' });
await page.waitForFunction(() => window.game, null, { timeout: 240000 });
console.log(`the game is built in ${((Date.now() - t0) / 1000).toFixed(0)} s (by software: the owner's video card is many times quicker)`);
// the first picture is the game as it comes up, nothing touched: the start screen over where she rises
await page.waitForTimeout(6000);
await page.screenshot({ path: `${OUT}/shot-first.jpg`, type: 'jpeg', quality: 80, timeout: 120000 });
await page.evaluate(() => {
  const g = window.game, s = g.sim, W = s.world, H = W.home;
  g.input.locked = true;
  document.head.appendChild(document.createElement('style')).textContent = '#start, #keys { visibility: hidden }'; // (a picture of the game, not of the words over it)
  s.raid.next = Infinity;
  window.H = H;
  window.flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  // she stands at a place, safe, the camera behind her looking her way
  window.put = (x, z, yaw = 0, pitch = 0.1) => { Object.assign(s.hero, { inCar: false, x, z, y: W.surfaceAt(x, z), vx: 0, vz: 0, yaw, safe: 1e9, hp: s.loot.hpMax, dead: 0, air: false }); g.cam.yaw = yaw; g.cam.pitch = pitch; };
  window.to = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
});
const shots = [
  // where she comes into the world: the square, the Palace of Culture before her, the show on her left
  ['start', () => { const g = window.game, st = window.H.start; window.put(st.x, st.z, st.yaw, 0.1); g.input.map = false; }, 8],
  // the same, the camera lifted to the tower's top
  ['start-up', () => { window.game.cam.pitch = -0.5; }, 3],
  // the show from where she starts: the camera turned to the row's middle
  // the show from where she starts: she turns to its middle, then to its weak end (the strong one is before her as she rises)
  ['show-middle', () => { const H = window.H, st = H.start, row = H.packs.filter(p => p.city === 'show'), mid = row[row.length >> 1]; window.put(st.x, st.z, window.to(st, mid), 0.08); }, 5],
  ['show-weak', () => { const H = window.H, st = H.start, row = H.packs.filter(p => p.city === 'show'); window.put(st.x, st.z, window.to(st, row[4]), 0.08); }, 5],
  // the strongest from near: she stands 12 m before the fourth from the row's strong end, looking along the row to its last
  ['show-strong', () => { const H = window.H, row = H.packs.filter(p => p.city === 'show'), a = row[row.length - 5], s = a.stand, x = a.x + Math.sin(s) * 12, z = a.z + Math.cos(s) * 12; window.put(x, z, window.to({ x, z }, row[row.length - 2]), 0.1); }, 6],
  // her beside a house's wall: a step from the first wall ahead of where she starts (the Palace's front)
  ['wall', () => { const g = window.game, W = g.sim.world, st = window.H.start, dx = Math.sin(st.yaw), dz = Math.cos(st.yaw), d = W.col.ray(st.x, st.z, dx, dz, 300) - 1.5; window.put(st.x + dx * d, st.z + dz * d, st.yaw + 0.9, -0.35); }, 6],
  // a street: by the parked car nearest to her that stands over 80 m off, looking along its street
  ['street', () => { const g = window.game, s = g.sim, H = window.H, st = H.start, c = s.cars.filter(k => k.lot !== undefined && window.flat(k, st) > 80).sort((a, b) => window.flat(a, st) - window.flat(b, st))[0];
      window.put(c.x - Math.sin(c.yaw) * 7 + Math.cos(c.yaw) * 2.5, c.z - Math.cos(c.yaw) * 7 - Math.sin(c.yaw) * 2.5, c.yaw - 0.2, 0.08); s.life = 0; }, 25],
  // an avenue with the street's cars: on the pavement of the widest street within 400 m of her start
  ['avenue', () => { const g = window.game, s = g.sim, W = s.world, st = window.H.start; let best = null;
      for (const rd of W.roads) if (rd.real) rd.pts.forEach((p, i) => { const d = Math.hypot(p[0] - st.x, p[1] - st.z); if (d < 400 && !rd.deck[i] && (!best || rd.w > best.rd.w || (rd.w === best.rd.w && d < best.d))) best = { rd, i, d }; });
      const { rd, i } = best, p = rd.pts[i], t = rd.tan[i], o = rd.w / 2 + 1.5; window.put(p[0] - t[1] * o, p[1] + t[0] * o, Math.atan2(t[0], t[1]), 0.06); s.life = 0; }, 40],
  // the street's cars: by the driver nearest to her
  ['traffic', () => { const g = window.game, s = g.sim, h = s.hero, d = s.cars.filter(c => c.driver).sort((a, b) => window.flat(a, h) - window.flat(b, h))[0]; if (d) window.put(d.x + Math.cos(d.yaw) * 6 - Math.sin(d.yaw) * 14, d.z - Math.sin(d.yaw) * 6 - Math.cos(d.yaw) * 14, d.yaw + 0.25, 0.12); }, 2],
  // a park: before the pack of the city nearest to where she starts
  ['park', () => { const g = window.game, s = g.sim, st = window.H.start, p = s.monsters.packs.filter(q => q.city === window.H.city.id).sort((a, b) => window.flat(a, st) - window.flat(b, st))[0], a = window.to(st, p); window.put(p.x - Math.sin(a) * 22, p.z - Math.cos(a) * 22, a, 0.1); }, 8],
  // in her car on the square
  ['car', () => { const g = window.game, s = g.sim, c = s.cars.find(k => k.hers), st = window.H.start; window.put(st.x, st.z, st.yaw, 0.15); Object.assign(c, { ...window.H.car, vx: 0, vz: 0 }); c.y = s.world.groundAt(c.x, c.z); s.hero.x = c.x + Math.cos(c.yaw) * 2.2; s.hero.z = c.z - Math.sin(c.yaw) * 2.2; g.input.pressed.add('KeyF'); }, 6],
  // the map (M), as it opens, then nearer
  ['map', () => { const g = window.game, st = window.H.start; if (g.sim.hero.inCar) g.input.pressed.add('KeyF'); window.put(st.x, st.z, st.yaw); g.input.map = true; }, 5],
  ['map-near', () => { const m = window.game.worldMap; m.zoom(-1); m.zoom(-1); }, 3],
  ['map-far', () => { const m = window.game.worldMap; for (let i = 0; i < 4; i++) m.zoom(1); }, 3],
];
for (const [name, set, secs] of shots) {
  if (ONLY && !name.includes(ONLY)) continue;
  await page.evaluate(set);
  await page.waitForTimeout(secs * 1000);
  await page.screenshot({ path: `${OUT}/shot-${name}.jpg`, type: 'jpeg', quality: 80, timeout: 120000 }); // (by software a frame may take seconds)
  const st = await page.evaluate(() => { const g = window.game, s = g.sim, h = s.hero; return { hero: [h.x, h.y, h.z].map(v => +v.toFixed(1)), inCar: h.inCar, air: h.air, monsters: s.monsters.near.length, cars: s.cars.length, drivers: s.cars.filter(k => k.driver).length, drawn: g.carViews.views.size, waiting: g.firstSight.waiting, fog: Math.round(g.scene.fog.far), tick: s.tick }; });
  console.log(name, JSON.stringify(st));
}
console.log('errors:', errs.length, errs.slice(0, 5));
await browser.close();
