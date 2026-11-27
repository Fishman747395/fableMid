// Pictures of what makes Warsaw read as Warsaw, the same places before and after a change of its look (city-shots.mjs: its houses
// one by one): the Palace of Culture from the parade square, a tram's green track, a red cycle path, a long wall of tenements,
// a park's trees, a street with the palace over it. LOOK=low | high (the address's ?look=, high if not said), as city-shots.mjs's
// own head says for the rest. Was: Pictures of Warsaw's houses, for an agent with no browser of the owner's (see shots.mjs for how a headless Chrome draws the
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
await page.goto(URL + (URL.includes('?') ? '&' : '?') + 'look=' + (process.env.LOOK || 'high'), { waitUntil: 'load' });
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
await page.evaluate(() => {
  const g = window.game, s = g.sim, W = s.world, m = W.home.city, D = m.map, K = D.roadKinds;
  // her `back` m back from a way's middle point, `side` m to its side, looking along it (a way of map.r or map.rail: dm)
  window.along = (l, back = 12, side = 0, pitch = 0.05) => {
    const i = Math.max(0, ((l.length / 4) | 0) * 2 - 2), a = m.toWorld(l[i] / 10, l[i + 1] / 10), b = m.toWorld(l[i + 2] / 10, l[i + 3] / 10);
    const L = Math.hypot(b.x - a.x, b.z - a.z) || 1, tx = (b.x - a.x) / L, tz = (b.z - a.z) / L, mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
    window.put(mx - tx * back + tz * side, mz - tz * back - tx * side, Math.atan2(tx, tz), pitch);
  };
  const st = W.home.start, near = l => { const p = m.toWorld(l[0] / 10, l[1] / 10); return Math.hypot(p.x - st.x, p.z - st.z); };
  const long = l => { let n = 0; for (let i = 2; i < l.length; i += 2) n += Math.hypot(l[i] - l[i - 2], l[i + 1] - l[i - 1]) / 10; return n; };
  // the nearest cycleway of 60 m or more, the nearest tram track of 80 m or more (the camera then decides what it sees)
  window.bike = D.r.filter(r => K[r[1]] === 'cycleway' && long(r[2]) > 60).sort((a, b) => near(a[2]) - near(b[2]))[0];
  window.tram = D.rail.filter(r => r[0] && long(r[1]) > 80).sort((a, b) => near(a[1]) - near(b[1]))[0];
  // her `off` m before the middle of the nearest wall `lo`…`hi` m long of a house `is` says yes to, looking at it a little askew
  window.wall = (is, lo, hi, off = 30, turn = 0.45, pitch = -0.1) => {
    let best = null;
    D.b.forEach((b, bi) => {
      const [h, base, , r] = b;
      if (base > 0 || !is(D.buildingKinds[D.bk[bi]], h / 10)) return;
      for (let i = 0; i < r.length; i += 2) {
        const k = (i + 2) % r.length, a = m.toWorld(r[i] / 10, r[i + 1] / 10), c = m.toWorld(r[k] / 10, r[k + 1] / 10), l = Math.hypot(c.x - a.x, c.z - a.z);
        if (l < lo || l > hi) continue;
        const mx = (a.x + c.x) / 2, mz = (a.z + c.z) / 2, d = Math.hypot(mx - st.x, mz - st.z);
        if (best && d >= best.d) continue;
        for (const sg of [1, -1]) {
          const nx = (sg * (c.z - a.z)) / l, nz = (-sg * (c.x - a.x)) / l;
          if (W.col.ray(mx + nx * 0.6, mz + nz * 0.6, nx, nz, off + 1) > off) best = { d, x: mx + nx * off, z: mz + nz * off, nx, nz };
        }
      }
    });
    if (best) window.put(best.x, best.z, Math.atan2(-best.nx, -best.nz) + turn, pitch);
  };
  window.trams = D.rail.filter(r => r[0] && long(r[1]) > 80).sort((a, b) => near(a[1]) - near(b[1]));
});
const shots = [
  ['palace', `(async () => { const L = (await import('/shared/config/landmarks.js')).LANDMARKS.palace, m = window.game.sim.world.home.city, c = m.toWorld(L.x, L.y), fx = Math.sin(L.yaw), fz = Math.cos(L.yaw), x = c.x + fx * 330, z = c.z + fz * 330; window.put(x, z, Math.atan2(c.x - x, c.z - z), -0.28); })()`, 10],
  ['palace-side', `(async () => { const L = (await import('/shared/config/landmarks.js')).LANDMARKS.palace, m = window.game.sim.world.home.city, c = m.toWorld(L.x, L.y), fx = Math.sin(L.yaw), fz = Math.cos(L.yaw), x = c.x + fx * 260 + fz * -260, z = c.z + fz * 260 - fx * -260; window.put(x, z, Math.atan2(c.x - x, c.z - z), -0.4); })()`, 8],
  ['tram', `window.along(window.tram[1], 14, 0, 0.12)`, 10],
  ['tram2', `window.along(window.trams[3][1], 14, 0, 0.12)`, 10],
  ['bike', `window.along(window.bike[2], 10, 0, 0.12)`, 10],
  ['row', `window.wall((k, h) => k === 'apartments' && h > 12 && h < 26, 50, 110)`, 8],
  ['plaster', `window.door((k, h) => k === 'apartments' && h > 10 && h < 20, 22, 0, 30, 0.5, -0.12)`, 6],
  ['tall', `(() => { const st = window.game.sim.world.home.start; window.put(st.x, st.z, st.yaw + 2.2, -0.35); })()`, 8],
  ['street', `(() => { const st = window.game.sim.world.home.start; window.put(st.x, st.z, st.yaw, 0.05); })()`, 8],
];
for (const [name, set, secs] of shots) {
  if (ONLY && !name.includes(ONLY)) continue;
  await page.evaluate(set);
  // (a landmark's model is streamed after the game starts, the map's house under it already gone: wait for it to come)
  if (name.startsWith('palace') && (await page.evaluate(async () => (await import('/shared/config/landmarks.js')).LANDMARKS.palace.show)))
    await page.waitForFunction(() => window.game.scene.getObjectByName('landmark-palace'), null, { timeout: 400000 }).catch(() => console.log('the palace has not come'));
  await page.waitForTimeout(secs * 1000);
  await page.screenshot({ path: `${OUT}/view-${name}-${process.env.LOOK || 'high'}${NIGHT ? '-night' : ''}.jpg`, type: 'jpeg', quality: 82, timeout: 120000 });
  // (where she stands, and what the last frame asked of the video card: its draw calls and triangles — true counts, by software)
  console.log(name, JSON.stringify(await page.evaluate(() => { const g = window.game, h = g.sim.hero, r = g.renderer.info.render; return { at: [h.x, h.z].map(v => +v.toFixed(1)), calls: r.calls, tris: r.triangles }; })));
}
console.log('errors:', errs.length, errs.slice(0, 5));
await browser.close();
