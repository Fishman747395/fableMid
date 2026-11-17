// Pictures of МИД and the dungeons, for an agent with no browser of the owner's (see shots.mjs for how a headless Chrome
// draws the game: its counts are true, its timings are not): where she comes into the world with the Defenders' HQ before
// her, its sign near, the row of portals by the road, one portal near, inside each of the six dungeons by its entrance
// and further in among its creatures, a seal's grate; and the page's errors. shot-<name>.jpg in the folder given.
//   1. the game's server:   MAP=world PORT=8095 node serve.js      (in the game's folder; any free port)
//      (MAP=world: these pictures stand on the old world's places; the plain server plays the island)
//   2. this script:         URL=http://127.0.0.1:8095/ PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/dungeon-shots.mjs [folder] [a part of the pictures' names: only those]
// GFX=low | medium | high | ultra: the graphics setting (high if not said).
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = process.env.URL || 'http://127.0.0.1:8092/';
const OUT = process.argv[2] || '.', ONLY = process.argv[3] || '';
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs = [];
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('ReadPixels')) errs.push(m.text().slice(0, 200)); });
page.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 300)));
page.on('response', r => { if (r.status() >= 400) errs.push(`${r.status()} ${new globalThis.URL(r.url()).pathname}`); });
await page.addInitScript(gfx => { try { localStorage.setItem('gtamid.gfx', gfx); localStorage.setItem('gtamid.lang', 'ru'); } catch {} }, process.env.GFX || 'high');
const t0 = Date.now();
await page.goto(URL, { waitUntil: 'load' });
await page.waitForFunction(() => window.game, null, { timeout: 240000 });
console.log(`the game is built in ${((Date.now() - t0) / 1000).toFixed(0)} s (by software)`);
await page.waitForTimeout(6000);
await page.screenshot({ path: `${OUT}/shot-first.jpg`, type: 'jpeg', quality: 80, timeout: 120000 });
await page.evaluate(() => {
  const g = window.game, s = g.sim, W = s.world;
  g.input.locked = true;
  document.head.appendChild(document.createElement('style')).textContent = '#start, #keys { visibility: hidden }'; // (a picture of the game, not of the words over it)
  s.raid.next = Infinity;
  // she stands at a place, safe, the camera behind her looking her way
  window.put = (x, z, yaw = 0, pitch = 0.1) => { Object.assign(s.hero, { inCar: false, x, z, y: W.surfaceAt(x, z), vx: 0, vz: 0, yaw, safe: 1e9, hp: s.loot.hpMax, dead: 0, air: false }); g.cam.yaw = yaw; g.cam.pitch = pitch; };
  window.to = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
  window.ins = W.portals.filter(p => p.di !== undefined && p.id.endsWith('_in') && !p.inner);
});
const shots = [
  // where she comes into the world: the Defenders' HQ before her, the camera lifted to its sign
  ['start', () => { const st = window.game.sim.world.hq.start; window.put(st.x, st.z, st.yaw, -0.18); }, 8],
  ['hq-sign', () => { const W = window.game.sim.world, T = W.hq.tower, st = W.hq.start, a = window.to(st, T), d = Math.hypot(T.x - st.x, T.z - st.z) - 34; window.put(st.x + Math.sin(a) * d, st.z + Math.cos(a) * d, a, -0.42); }, 6],
  // the row of the six portals by the road out of МИД: from across the road, then from its end
  ['portals', () => { const P = window.ins, m = { x: (P[0].x + P[5].x) / 2, z: (P[0].z + P[5].z) / 2 }, y = P[2].yaw, x = m.x + Math.sin(y) * 34, z = m.z + Math.cos(y) * 34; window.put(x, z, y + Math.PI, 0.05); }, 8],
  ['portals-row', () => { const P = window.ins, a = window.to(P[0], P[5]), x = P[0].x - Math.sin(a) * 14 + Math.sin(P[0].yaw) * 6, z = P[0].z - Math.cos(a) * 14 + Math.cos(P[0].yaw) * 6; window.put(x, z, window.to({ x, z }, P[3]), 0.05); }, 6],
  ['portal-near', () => { const p = window.ins[0], x = p.x + Math.sin(p.yaw) * 9, z = p.z + Math.cos(p.yaw) * 9; window.put(x, z, p.yaw + Math.PI, -0.05); }, 6],
  // inside each dungeon: by its entrance (the portal back behind her), then among its creatures further in
  ...[0, 1, 2, 3, 4, 5].flatMap(i => [
    // (her level the dungeon's first: the creatures of the tiers it has opened are there for her)
    [`dun${i + 1}-entrance`, i => { const s = window.game.sim, p = window.ins[i]; s.hero.lvl = Math.max(s.hero.lvl, p.lv[0]); window.put(p.to.x, p.to.z, p.to.yaw, 0.1); }, 8, i],
    [`dun${i + 1}-inside`, i => {
      const g = window.game, s = g.sim, W = s.world, d = W.dungeons[i], den = s.monsters.dens[i];
      s.hero.lvl = Math.max(s.hero.lvl, d.lv[0]);
      // (the creature nearest to the entrance but 25 m off it, seen from 11 m on the entrance's side)
      const m = den.packs.flatMap(p => p.members).filter(o => !o.dead && Math.hypot(o.x - d.ent.x, o.z - d.ent.z) > 25).sort((a, b) => Math.hypot(a.x - d.ent.x, a.z - d.ent.z) - Math.hypot(b.x - d.ent.x, b.z - d.ent.z))[0];
      let best = null;
      for (let k = 0; k < 16; k++) { const a = (k * Math.PI) / 8, x = m.x + Math.sin(a) * 11, z = m.z + Math.cos(a) * 11; if (d.isFloor(x, z) && !W.col.blocked(x, z) && (!best || Math.hypot(x - d.ent.x, z - d.ent.z) < best.e)) best = { x, z, e: Math.hypot(x - d.ent.x, z - d.ent.z) }; }
      m.home.aggro = 0.001; // (it lets her be looked at)
      window.put(best.x, best.z, window.to(best, m), 0.12);
    }, 8, i],
  ]),
  // a seal: the grate across the Casemates' gate, its wardens standing
  ['seal', () => {
    const W = window.game.sim.world, d = W.dungeons[0];
    for (let k = 0; k < d.w * d.h; k++) {
      if (d.seal[k] !== 1) continue;
      const i = k % d.w, j = (k - i) / d.w, c = (q, r) => ({ x: d.x0 + (i + q + 0.5) * d.cell, z: d.z0 + (j + r + 0.5) * d.cell });
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const at = c(-a * 5, -b * 5);
        if (d.sealAt(at.x, at.z) === 0 && [1, 2, 3, 4].every(q => d.sealAt(c(-a * q, -b * q).x, c(-a * q, -b * q).z) === 0)) return window.put(at.x, at.z, window.to(at, c(0, 0)), 0.05);
      }
    }
  }, 8],
];
for (const [name, set, secs, arg] of shots) {
  if (ONLY && !name.includes(ONLY)) continue;
  await page.evaluate(set, arg);
  await page.waitForTimeout(secs * 1000);
  await page.screenshot({ path: `${OUT}/shot-${name}.jpg`, type: 'jpeg', quality: 80, timeout: 120000 }); // (by software a frame may take seconds)
  const st = await page.evaluate(() => { const g = window.game, s = g.sim, h = s.hero, W = s.world, d = W.dunAt(h.x, h.z); return { hero: [h.x, h.y, h.z].map(v => +v.toFixed(1)), dungeon: d ? d.id : '', monsters: s.monsters.near.length, shut: s.dungeons.shut, events: s.events.slice(-2).map(e => e.kind) }; });
  console.log(name, JSON.stringify(st));
}
console.log('errors:', errs.length, errs.slice(0, 5));
await browser.close();
