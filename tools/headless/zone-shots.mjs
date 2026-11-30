// Pictures of the first zone as it is dressed (ROADMAP B5; tools/worldgen/ZONE1-TASK.md), from where a camera like
// the one of each concept picture would stand, and of its kits one by one:  zone-<name>.jpg in the folder given.
// For an agent with no browser of the owner's at hand: a headless Chrome draws the game by software (SwiftShader), a
// frame a second or so. What it COUNTS is true (errors of the page, shaders built), what it TIMES is not.
//   1. the game's server:   PORT=8141 node serve.js
//   2. this script:   URL=http://127.0.0.1:8141/ PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/zone-shots.mjs [folder] [low|mid|high|ultra] [a part of a shot's name]
//   3. the sheet beside the concept art:   python3 tools/headless/zone-sheet.py [folder]
// The look of the picture and the hour are the address's: URL='http://127.0.0.1:8141/?look=high&time=12'.
// SPOTS=<file>: the shots' places are written there (and read from there if SPOTS_IN is set: the same cameras on
// another build of the game, to take the pictures «before»).
import fs from 'node:fs';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = process.env.URL || 'http://127.0.0.1:8092/';
const OUT = process.argv[2] || '.', GFX = process.argv[3] || 'high', ONLY = process.argv[4] || '', WAIT = Number(process.env.WAIT || 6);
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: Number(process.env.W || 960), height: Number(process.env.H || 540) } });
const errs = [];
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('ReadPixels')) errs.push(m.text().slice(0, 300)); });
page.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 400)));
await page.addInitScript(gfx => {
  try { localStorage.setItem('gtamid.gfx', gfx); localStorage.setItem('gtamid.lang', 'ru'); } catch {}
  const P = WebGL2RenderingContext.prototype, link = P.linkProgram;
  window.__linked = 0;
  P.linkProgram = function (...a) { window.__linked++; return link.apply(this, a); };
}, GFX);
const t0 = Date.now();
await page.goto(URL, { waitUntil: 'load' });
await page.waitForFunction(() => window.game, null, { timeout: 300000 });
console.log('the game is built in', Date.now() - t0, 'ms');
await page.evaluate(() => {
  const g = window.game, W = g.sim.world;
  g.input.locked = true;
  for (const id of ['start', 'keys', 'talk', 'quest']) { const el = document.getElementById(id); if (el) el.style.display = 'none'; }
  // she is put at a place, looking a way (the camera behind her looks the same way), its pitch; `up`: m over the ground (held there)
  window.__at = (x, z, look, pitch = 0.12, up = 0) => {
    const h = g.sim.hero;
    Object.assign(h, { x, z, y: W.floorAt(x, z, 1e9) + up, vx: 0, vz: 0, vy: 0, air: up > 0, inCar: false, yaw: look });
    window.__hold = up > 0 ? h.y : null;
    g.cam.yaw = look;
    g.cam.pitch = pitch;
  };
  setInterval(() => { if (window.__hold != null) Object.assign(g.sim.hero, { vy: 0, y: window.__hold, air: true }); }, 4);
  window.__to = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);
  window.__site = key => W.sites.find(s => s.key === key);
  window.__kits = kind => (W.kits ? W.kits.sets.filter(s => s.kind === kind) : []);
  // a dry open place `far` m from (x, z), the highest of those round it: where one stands to look at a kit
  window.__lookAt = (x, z, far, pitch = 0.1, turn = 0, up = 0) => {
    let at = null;
    for (let a = 0; a < 6.28; a += 0.3927) {
      const px = x + Math.sin(a) * far, pz = z + Math.cos(a) * far, y = W.groundAt(px, pz);
      if (W.waterAt(px, pz) > y - 0.2 || W.col.blocked(px, pz) || W.biomeW(px, pz).forest > 0.4) continue;
      if (!at || y > at.y) at = { x: px, z: pz, y };
    }
    at ||= { x: x + far, z };
    window.__at(at.x, at.z, window.__to(at.x, at.z, x, z) + turn, pitch, up);
  };
  // the page's builders asked many times with no picture drawn: what is made a step a frame is made now
  window.__pump = n => {
    const eye = g.camera.position, feet = g.sim.hero;
    for (let i = 0; i < n; i++) {
      g.land.update(eye.x, eye.z, 50);
      g.trees.update(eye, 0.016);
      if (g.isle) g.isle.update(eye, g.land.loadR, performance.now() / 1000 + i, 0);
      if (g.forest && g.forest.update) g.forest.update(eye, feet, 0.016, 0.016, performance.now() / 1000, 0);
    }
  };
});
// the shots: [name, what puts her there]. The four concept pictures' cameras first.
const shots = [
  // 2-village-hope: in the village of Hope, the houses round its square, the elder in its middle
  ['hope-square', () => { const s = window.__site('hope'); window.__at(s.x - s.nx * 13 + s.tx * 5, s.z - s.nz * 13 + s.tz * 5, Math.atan2(s.nx - s.tx * 0.25, s.nz - s.tz * 0.25), 0.1); }],
  ['hope-high', () => { const s = window.__site('hope'); window.__at(s.x - s.nx * 34 - s.tx * 22, s.z - s.nz * 34 - s.tz * 22, Math.atan2(s.nx + s.tx * 0.6, s.nz + s.tz * 0.6), 0.32, 9); }],
  // 6-southern-meadows: behind her on a way through the meadows, a farm and a camp in view
  ['meadows', () => {
    const W = window.game.sim.world, camps = window.__kits('orc-camp'), farms = [...window.__kits('farm'), ...window.__kits('homestead'), ...window.__kits('fields')];
    let best = null;
    for (const c of camps) for (const f of farms) {
      const d = Math.hypot(c.x - f.x, c.z - f.z);
      if (d < 60 || d > 420) continue;
      // she stands so that both lie before her, the camp nearer
      const mx = (c.x * 2 + f.x) / 3, mz = (c.z * 2 + f.z) / 3, ux = (c.x - f.x) / d, uz = (c.z - f.z) / d;
      for (const side of [1, -1]) {
        const x = mx - uz * side * 75, z = mz + ux * side * 75, y = W.groundAt(x, z);
        if (W.waterAt(x, z) > y - 0.2 || W.col.blocked(x, z) || W.biomeW(x, z).forest > 0.3) continue;
        const score = y - d * 0.02 - (W.biomeW(mx, mz).forest > 0.2 ? 30 : 0);
        if (!best || score > best.score) best = { x, z, look: window.__to(x, z, mx, mz), score };
      }
    }
    if (best) window.__at(best.x, best.z, best.look, 0.08);
  }],
  // 5-shore-of-hope: on a height over a beach, a pier below, the land beyond
  ['shore', () => {
    const W = window.game.sim.world, p = window.__kits('pier')[0] || window.__kits('wreck')[0];
    if (!p) return;
    let at = null;
    for (let a = 0; a < 6.28; a += 0.2) for (const far of [45, 70, 100]) {
      const x = p.x + Math.sin(a) * far, z = p.z + Math.cos(a) * far, y = W.groundAt(x, z);
      if (W.seaAt(x, z) || W.waterAt(x, z) > y - 0.3 || W.col.blocked(x, z)) continue;
      if (!at || y > at.y) at = { x, z, y };
    }
    if (at) window.__at(at.x, at.z, window.__to(at.x, at.z, p.x, p.z) + 0.25, 0.16);
  }],
  // 7-southern-gates: at a town's gate, its square before her
  ['town', () => { const s = window.__site('gates'); window.__at(s.qx + s.nx * (s.half + 4), s.qz + s.nz * (s.half + 4), Math.atan2(s.nx, s.nz), 0.08); }],
  // the town's gate (KITS.gate): on its road before it, the arch, its towers and the wall ahead; and from the meadow by it
  ['gate', () => {
    const W = window.game.sim.world, a = W.kits.list.find(p => p.kind === 'gate-arch');
    if (!a) return;
    const tx = Math.sin(a.yaw), tz = Math.cos(a.yaw), s = window.__site('gates'), e = tx * (s.x - a.x) + tz * (s.z - a.z) > 0 ? 1 : -1;
    window.__at(a.x - tx * e * 48 - tz * 2.5, a.z - tz * e * 48 + tx * 2.5, Math.atan2(tx * e, tz * e), 0.02);
  }],
  ['gate-side', () => {
    const W = window.game.sim.world, a = W.kits.list.find(p => p.kind === 'gate-arch');
    if (!a) return;
    const tx = Math.sin(a.yaw), tz = Math.cos(a.yaw), s = window.__site('gates'), e = tx * (s.x - a.x) + tz * (s.z - a.z) > 0 ? 1 : -1, nx = -tz, nz = tx;
    const x = a.x - tx * e * 70 - nx * 60, z = a.z - tz * e * 70 - nz * 60;
    window.__at(x, z, window.__to(x, z, a.x + (s.x - a.x) * 0.35, a.z + (s.z - a.z) * 0.35), 0.06, 3);
  }],
  // a farm's pen and its beasts' places, a pasture by the road, a farm's fence along the road with its gate
  ['pen', () => { const W = window.game.sim.world, p = W.kits.list.find(q => q.kind === 'shelter' && W.kits.sets[q.set].kind === 'farm') || W.kits.list.find(q => q.kind === 'shelter'); window.__lookAt(p.x, p.z, 22, 0.2, 0, 2); }],
  ['pasture', () => { const k = window.__kits('pasture')[1] || window.__kits('pasture')[0]; window.__lookAt(k.x, k.z, 40, 0.14, 0, 2); }],
  ['road-fence', () => {
    const W = window.game.sim.world, g = W.kits.list.find(q => q.kind === 'farm-gate' && W.kits.sets[q.set].kind === 'farm') || W.kits.list.find(q => q.kind === 'farm-gate'), by = W.roadNear(g.x, g.z, 40);
    window.__at(by.x + by.tx * 26, by.z + by.tz * 26, window.__to(by.x + by.tx * 26, by.z + by.tz * 26, g.x, g.z) + 0.25, 0.08);
  }],
  ['town-square', () => { const s = window.__site('gates'); window.__at(s.x + s.tx * 9 - s.nx * 4, s.z + s.tz * 9 - s.nz * 4, Math.atan2(-s.tx + s.nx * 0.5, -s.tz + s.nz * 0.5), 0.1); }],
  // the kits one by one
  ['farm', () => { const k = window.__kits('farm')[3] || window.__kits('farm')[0]; window.__lookAt(k.x, k.z, 46, 0.14); }],
  ['farm-b', () => { const k = window.__kits('farm')[5] || window.__kits('farm')[0]; window.__lookAt(k.x, k.z, 70, 0.2, 0.2); }],
  ['camp', () => { const k = window.__kits('orc-camp')[2]; window.__lookAt(k.x, k.z, 30, 0.14); }],
  ['camp-in', () => { const k = window.__kits('orc-camp')[2]; window.__lookAt(k.x, k.z, 21, 0.34, 0, 6); }],
  ['den', () => { const k = window.__kits('wolf-den')[0]; window.__lookAt(k.x, k.z, 22, 0.14); }],
  ['ruin', () => { const k = window.__kits('ruin')[1]; window.__lookAt(k.x, k.z, 27, 0.12); }],
  ['windmill', () => { const k = window.__kits('windmill')[0]; window.__lookAt(k.x, k.z, 48, 0.02); }],
  ['watch', () => { const k = window.__kits('watch')[0]; window.__lookAt(k.x, k.z, 34, 0.02); }],
  ['pier', () => { const k = window.__kits('pier')[0]; window.__lookAt(k.x, k.z, 24, 0.3, 0, 5); }],
  ['homestead', () => { const k = window.__kits('homestead')[1]; window.__lookAt(k.x, k.z, 24, 0.12); }],
  ['fields', () => { const k = window.__kits('fields')[0]; window.__lookAt(k.x, k.z, 42, 0.18); }],
  ['wayside', () => { const k = window.__kits('wayside')[0]; window.__lookAt(k.x, k.z, 11, 0.14); }],
  ['shrine', () => { const k = window.__kits('shrine')[0]; window.__lookAt(k.x, k.z, 13, 0.14); }],
  ['henge', () => { const k = window.__kits('henge')[0]; window.__lookAt(k.x, k.z, 34, 0.12); }],
  ['village', () => { const s = window.__site('ford'); window.__at(s.x - s.nx * 11, s.z - s.nz * 11, Math.atan2(s.nx, s.nz), 0.1); }],
  // the horizon (the half-ring of mountains and МИД's spire over the near hills): from the start, and from the
  // highest open ground of the meadows, looking at МИД (config/worldgen.js MID)
  ['north', async () => {
    // (by the Tract within 6 km of the start: the point whose view to МИД runs furthest before a forest)
    const { MID } = await import('/shared/config/worldgen.js'), W = window.game.sim.world, rd = W.roads.find(r => r.id === 'tract');
    const open = (x, z) => { const d = Math.hypot(MID[0] - x, MID[1] - z); let t = 0; while (t < 2000 && W.biomeW(x + ((MID[0] - x) / d) * t, z + ((MID[1] - z) / d) * t).forest <= 0.2) t += 20; return t; };
    let at = null;
    for (let i = 0; i < rd.pts.length && rd.len[i] < 6000; i += 5) for (const side of [12, -12]) {
      const x = rd.pts[i][0] + rd.tan[i][1] * side, z = rd.pts[i][1] - rd.tan[i][0] * side, far = open(x, z);
      if ((!at || far > at[2]) && !W.col.blocked(x, z)) at = [x, z, far];
    }
    window.__at(at[0], at[1], window.__to(at[0], at[1], MID[0], MID[1]), 0.03);
  }],
  // the view from the start (config/worldgen.js FOREST.view): where she begins, looking at МИД's spire over the half-ring
  ['start-view', async () => {
    const { MID } = await import('/shared/config/worldgen.js'), s = window.game.sim.world.start;
    window.__at(s.x, s.z, window.__to(s.x, s.z, MID[0], MID[1]), 0.02);
  }],
  // the Southern Gates from the hill by them: the town below, the half-ring and МИД's spire beyond. The open place within
  // 800 m of the town from which the land towards МИД stands lowest (and no forest for 400 m that way); she looks
  // between МИД and the town, both in the frame
  ['gates-view', async () => {
    const { MID } = await import('/shared/config/worldgen.js'), W = window.game.sim.world, s = window.__site('gates');
    let best = null;
    for (let dx = -800; dx <= 800; dx += 40) for (let dz = -800; dz <= 800; dz += 40) {
      const x = s.x + dx, z = s.z + dz, y = W.groundAt(x, z);
      if (W.biomeW(x, z).forest > 0.2 || W.waterAt(x, z) > y - 0.2 || W.col.blocked(x, z)) continue;
      const d = Math.hypot(MID[0] - x, MID[1] - z), ux = (MID[0] - x) / d, uz = (MID[1] - z) / d;
      let up = -9, wood = 0;
      for (let t = 20; t < 3000; t += 20) up = Math.max(up, (W.groundAt(x + ux * t, z + uz * t) - y - 4) / t);
      for (let t = 20; t < 400; t += 20) for (const o of [-60, 0, 60]) if (W.biomeW(x + ux * t - uz * o, z + uz * t + ux * o).forest > 0.2) wood++;
      if (!best || wood < best.wood || (wood === best.wood && up < best.up)) best = { x, z, up, wood };
    }
    const toMid = window.__to(best.x, best.z, MID[0], MID[1]), turn = window.__to(best.x, best.z, s.x, s.z) - toMid;
    window.__at(best.x, best.z, toMid + Math.max(-0.3, Math.min(0.3, Math.atan2(Math.sin(turn), Math.cos(turn)) * 0.35)), 0.03, 2);
  }],
  ['crest', async () => {
    const { MID, LAND } = await import('/shared/config/worldgen.js'), W = window.game.sim.world, G = W.island, { n, cell, half } = G.g;
    let best = null;
    for (let iz = 0; iz < n; iz += 2) for (let ix = 0; ix < n; ix += 2) {
      const c = ix + iz * n, x = ix * cell - half, z = iz * cell - half;
      if (G.land[c] !== LAND.meadows || G.lake[c] || (best && G.h[c] <= best.y) || W.biomeW(x, z).forest > 0.3 || W.col.blocked(x, z)) continue;
      best = { x, z, y: G.h[c] };
    }
    window.__at(best.x, best.z, window.__to(best.x, best.z, MID[0], MID[1]), 0.03);
  }],
  ['tract', () => { const W = window.game.sim.world, rd = W.roads.find(r => r.id === 'tract'), i = 330, [x, z] = rd.pts[i], t = rd.tan[i]; window.__at(x - t[1] * 2, z + t[0] * 2, Math.atan2(t[0], t[1]), 0.1); }],
  // the second pass (tools/worldgen/FILL-TASK.md): a patchwork of fields from over it, a path to a camp, a ring of stones, a strand, a crossing
  ['patchwork', () => { const k = window.__kits('fields')[1] || window.__kits('fields')[0]; window.__lookAt(k.x, k.z, 120, 0.2, 0, 16); }],
  // (6-southern-meadows' camera: on a path that leads to a camp, the camp ahead, the land's fields, farms and mills about it: the camp with most of them)
  ['camp-path', () => {
    const W = window.game.sim.world, about = c => W.kits.sets.filter(q => ['fields', 'farm', 'windmill', 'circle', 'hill-ruin', 'ruin', 'wisp-stones'].includes(q.kind) && Math.hypot(q.x - c.x, q.z - c.z) < 420).length;
    const k = window.__kits('orc-camp').reduce((b, c) => (about(c) > about(b) ? c : b), window.__kits('orc-camp')[0]);
    const p = W.dress.list.find(q => q.t === 'path' && q.kind === 'trod' && Math.hypot(q.pts[0][0] - k.x, q.pts[0][1] - k.z) < 22);
    if (!p) return window.__lookAt(k.x, k.z, 40, 0.1);
    const [x, z] = p.pts.find(q => Math.hypot(q[0] - k.x, q[1] - k.z) > 42) || p.pts[p.pts.length - 1];
    window.__at(x, z, window.__to(x, z, k.x, k.z), 0.06);
  }],
  ['circle', () => { const k = window.__kits('circle')[0] || window.__kits('henge')[0]; window.__lookAt(k.x, k.z, 30, 0.1); }],
  ['strand', () => { const k = window.__kits('strand')[3] || window.__kits('strand')[0]; window.__lookAt(k.x, k.z, 14, 0.18); }],
  ['crossing', () => { const k = window.__kits('crossing')[0]; window.__lookAt(k.x, k.z, 13, 0.12); }],
  ['woodcut', () => { const k = window.__kits('woodcut')[0]; window.__lookAt(k.x, k.z, 12, 0.14); }],
].filter(s => s[0].includes(ONLY) || ONLY.split(',').includes(s[0]));
for (const s of (await import('./zone-shots-more.mjs')).MORE_SHOTS) if (s[0].includes(ONLY) || ONLY.split(',').includes(s[0])) shots.push(s); // (the second filling's: zone-shots-more.mjs)
for (const s of (await import('./zone-shots-settle.mjs')).SETTLE_SHOTS) if (s[0].includes(ONLY) || ONLY.split(',').includes(s[0])) shots.push(s); // (the settlements' and the quest places': zone-shots-settle.mjs)
for (const s of (await import('./zone-shots-road.mjs')).ROAD_SHOTS) if (s[0].includes(ONLY) || ONLY.split(',').includes(s[0])) shots.push(s); // (the road's fullness: zone-shots-road.mjs)
for (const s of (await import('./zone-shots-daily.mjs')).DAILY_SHOTS) if (s[0].includes(ONLY) || ONLY.split(',').includes(s[0])) shots.push(s); // (the daily boss's stone and arena: zone-shots-daily.mjs)
for (const s of (await import('./zone-shots-hunt.mjs')).HUNT_SHOTS) if (s[0].includes(ONLY) || ONLY.split(',').includes(s[0])) shots.push(s); // (the hunt's fields, elites and camps: zone-shots-hunt.mjs)
for (const s of (await import('./zone-shots-villa.mjs')).VILLA_SHOTS) if (s[0].includes(ONLY) || ONLY.split(',').includes(s[0])) shots.push(s); // (the villas: zone-shots-villa.mjs)
for (const s of (await import('./zone-shots-town.mjs')).TOWN_SHOTS) if (s[0].includes(ONLY) || ONLY.split(',').includes(s[0])) shots.push(s); // (the half-abandoned town: zone-shots-town.mjs)
const spotsIn = process.env.SPOTS_IN ? JSON.parse(fs.readFileSync(process.env.SPOTS_IN, 'utf8')) : null, spots = {};
fs.mkdirSync(OUT, { recursive: true });
for (const [name, put] of shots) {
  const t = Date.now();
  if (spotsIn && spotsIn[name]) await page.evaluate(([x, z, yaw, pitch, up]) => window.__at(x, z, yaw, pitch, up), spotsIn[name]);
  else if (spotsIn) continue;
  else await page.evaluate(put);
  spots[name] = await page.evaluate(() => { const g = window.game, h = g.sim.hero, W = g.sim.world; return [h.x, h.z, g.cam.yaw, g.cam.pitch, window.__hold != null ? h.y - W.floorAt(h.x, h.z, 1e9) : 0]; });
  await page.waitForTimeout(2000);
  await page.evaluate(() => window.__pump(50));
  await page.waitForTimeout(1200);
  await page.evaluate(() => window.__pump(25));
  await page.waitForFunction(() => window.game.firstSight.waiting === 0, null, { timeout: 120000 }).catch(() => {});
  await page.waitForTimeout(WAIT * 1000);
  await page.screenshot({ path: `${OUT}/zone-${name}.jpg`, type: 'jpeg', quality: 86, timeout: 300000 });
  const st = await page.evaluate(() => { const g = window.game, h = g.sim.hero; return { hero: [h.x, h.z].map(v => +v.toFixed(0)), programs: g.renderer.info.programs.length, linked: window.__linked, calls: g.renderer.info.render.calls, tris: g.renderer.info.render.triangles }; });
  console.log(name, Math.round((Date.now() - t) / 1000) + ' s', JSON.stringify(st));
}
if (process.env.SPOTS) fs.writeFileSync(process.env.SPOTS, JSON.stringify(spots));
console.log('errors:', errs.length, errs.slice(0, 8));
await browser.close();
