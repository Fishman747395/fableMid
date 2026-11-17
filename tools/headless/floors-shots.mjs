// Pictures of Warsaw's towers standing on the ground (shared/floors.js) and of a car on a bridge over the Vistula
// (shared/map.js rails), for an agent with no browser of the owner's (see shots.mjs for how a headless Chrome draws the
// game: its counts are true, its timings are not): the InterContinental from the street east of it, from the south and
// from its foot; the towers north of it; her car in the middle of a bridge; and the page's errors.
// shot-<name>.jpg in the folder given (or the current one).
//   1. the game's server:   MAP=world PORT=8098 node serve.js      (in the game's folder; any free port)
//      (MAP=world: these pictures stand on the old world's places; the plain server plays the island)
//   2. this script:         URL=http://127.0.0.1:8098/ PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/floors-shots.mjs [folder] [a part of the pictures' names: only those]
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = process.env.URL || 'http://127.0.0.1:8092/';
const OUT = process.argv[2] || '.', ONLY = process.argv[3] || '';
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs = [];
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('ReadPixels')) errs.push(m.text().slice(0, 200)); });
page.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 300)));
await page.addInitScript(gfx => { try { localStorage.setItem('gtamid.gfx', gfx); localStorage.setItem('gtamid.lang', 'ru'); } catch {} }, process.env.GFX || 'high');
await page.goto(URL, { waitUntil: 'load' });
await page.waitForFunction(() => window.game, null, { timeout: 240000 });
await page.waitForTimeout(4000);
await page.evaluate(() => {
  const g = window.game, s = g.sim, W = s.world, m = W.home.city;
  g.input.locked = true;
  document.head.appendChild(document.createElement('style')).textContent = '#start, #keys { visibility: hidden }';
  s.raid.next = Infinity;
  // she stands `far` m from a place of the map (its own metres: x east, y north) on the side `from` (radians: 0 south
  // of it, as the yaw), on the first free ground from there outwards, looking at it, the camera lifted by `pitch`
  window.look = (lx, ly, far, from, pitch) => {
    const tx = m.x + lx, tz = m.z - ly;
    let x = tx, z = tz;
    for (let d = far; d < far + 60; d += 1) {
      x = tx + Math.sin(from) * d;
      z = tz + Math.cos(from) * d;
      if (!W.col.resolve({ x, z }, 1.5, Infinity)) break;
    }
    const yaw = Math.atan2(tx - x, tz - z);
    Object.assign(s.hero, { inCar: false, x, z, y: W.surfaceAt(x, z), vx: 0, vz: 0, yaw, safe: 1e9, hp: s.loot.hpMax, dead: 0, air: false });
    g.cam.yaw = yaw;
    g.cam.pitch = pitch;
  };
});
const shots = [
  // the InterContinental (its glass pieces stand round (11, -847) of the map): from the east, across ulica Emilii Plater
  ['hotel-east', () => window.look(11, -847, 75, Math.PI / 2, -0.45), 30],
  ['hotel-south', () => window.look(11, -847, 80, 0, -0.45), 12],
  ['hotel-foot', () => window.look(11, -847, 32, Math.PI / 2, -0.15), 12],
  // the towers north of it that hung 24 m up (round (-45, -725))
  ['towers-north', () => window.look(-45, -725, 90, Math.PI / 2, -0.5), 20],
  // her car in the middle of the longest bridge over the Vistula, its nose along it
  ['bridge-car', () => {
    const g = window.game, s = g.sim, W = s.world, m = W.home.city;
    // (the Vistula: the map's waters of over 5 hectares; its bridges: the streets with a deck over one of them)
    const inside = (r, x, y) => { let hit = false; for (let i = 0, n = r.length, j = n - 2; i < n; j = i, i += 2) if (r[i + 1] > y !== r[j + 1] > y && x < r[i] + ((y - r[i + 1]) / (r[j + 1] - r[i + 1])) * (r[j] - r[i])) hit = !hit; return hit; };
    const area = r => { let a = 0; for (let i = 0, n = r.length; i < n; i += 2) a += r[i] * r[(i + 3) % n] - r[(i + 2) % n] * r[i + 1]; return Math.abs(a) / 200; };
    const river = m.map.water.filter(w => area(w[0]) > 50000), wet = p => river.some(w => inside(w[0], (p[0] - m.x) * 10, (m.z - p[1]) * 10));
    const rd = W.roads.filter(q => q.real === m.id && q.oneway && q.pts.some((p, i) => q.deck[i] && wet(p))).sort((a, b) => b.pts.length - a.pts.length)[0];
    const i = rd.pts.length >> 1, p = rd.pts[i], t = rd.tan[i], dir = rd.oneway || 1, c = s.cars.find(k => k.hers);
    Object.assign(c, { x: p[0], z: p[1], y: rd.hs[i], yaw: Math.atan2(t[0] * dir, t[1] * dir), vx: 0, vz: 0, vy: 0, air: false });
    Object.assign(s.hero, { inCar: true, x: c.x, z: c.z, y: c.y, safe: 1e9 });
    g.cam.yaw = c.yaw;
    g.cam.pitch = 0.2;
  }, 20],
];
for (const [name, set, secs] of shots) {
  if (ONLY && !name.includes(ONLY)) continue;
  await page.evaluate(set);
  await page.waitForTimeout(secs * 1000);
  await page.screenshot({ path: `${OUT}/shot-${name}.jpg`, type: 'jpeg', quality: 80, timeout: 120000 }); // (by software a frame may take seconds)
  const st = await page.evaluate(() => { const g = window.game, s = g.sim, h = s.hero, c = s.cars.find(k => k.hers); return { hero: [h.x, h.y, h.z].map(v => +v.toFixed(1)), inCar: h.inCar, car: [c.x, c.y, c.z].map(v => +v.toFixed(1)), waiting: g.firstSight.waiting, tick: s.tick }; });
  console.log(name, JSON.stringify(st));
}
console.log('errors:', errs.length, errs.slice(0, 5));
await browser.close();
