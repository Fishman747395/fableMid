// Pictures of the island at its named places (the start, the shore, a river, a lake, the rim from its foot, its
// cliffs, the pass's summit, МИД's top, МИД's spire from near and far), and the page's errors:  isle-<name>.jpg in the folder given (or the current one).
// For an agent with no browser of the owner's at hand: a headless Chrome draws the game by software (SwiftShader), a
// few frames a second. What it COUNTS is true (errors of the page, shaders built), what it TIMES is not.
//   1. the game's server on the island:   MAP=island PORT=8131 node serve.js
//   2. this script:   URL=http://127.0.0.1:8131/ PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/island-shots.mjs [folder] [low|mid|high|ultra] [a part of a place's name]
// The look of the picture and the hour are the address's: URL='http://127.0.0.1:8131/?look=high&time=12'.
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = process.env.URL || 'http://127.0.0.1:8092/';
const OUT = process.argv[2] || '.', GFX = process.argv[3] || 'mid', ONLY = process.argv[4] || '';
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 800, height: 450 } });
const errs = [];
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('ReadPixels')) errs.push(m.text().slice(0, 200)); });
page.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 300)));
await page.addInitScript(gfx => {
  try { localStorage.setItem('gtamid.gfx', gfx); localStorage.setItem('gtamid.lang', 'ru'); } catch {}
  // (the shaders built are counted: none may be built once the game is drawn)
  const P = WebGL2RenderingContext.prototype, link = P.linkProgram;
  window.__linked = 0;
  P.linkProgram = function (...a) { window.__linked++; return link.apply(this, a); };
}, GFX);
const t0 = Date.now();
await page.goto(URL, { waitUntil: 'load' });
await page.waitForFunction(() => window.game, null, { timeout: 240000 });
console.log('the game is built in', Date.now() - t0, 'ms; map:', await page.evaluate(() => document.body.dataset.map));
await page.evaluate(() => {
  const g = window.game, W = g.sim.world, RAD = Math.PI / 180;
  g.input.locked = true;
  for (const id of ['start', 'keys']) document.getElementById(id).style.display = 'none'; // (the start screen's and the keys' words would lie over the picture)
  // she is put at a place, looking a way (the camera behind her looks the same way), its pitch
  window.__at = (x, z, look, pitch = 0.12) => {
    const h = g.sim.hero;
    Object.assign(h, { x, z, y: W.groundAt(x, z), vx: 0, vz: 0, vy: 0, air: false, inCar: false, yaw: look });
    g.cam.yaw = look;
    g.cam.pitch = pitch;
  };
  // the roads (slice 2): a road by its name; she on a road's point i, `side` m to its left (on a bridge: on its deck), looking along it (dir 1) or back
  window.__road = id => W.roads.find(r => r.id === id);
  window.__onRoad = (rd, i, dir = 1, side = 0, pitch = 0.14, turn = 0) => {
    const [x, z] = rd.pts[i], t = rd.tan[i], px = x - t[1] * side, pz = z + t[0] * side;
    window.__at(px, pz, Math.atan2(t[0] * dir, t[1] * dir) + turn, pitch);
    g.sim.hero.y = W.floorAt(px, pz, 1e9);
  };
  // (slice 4) a place of the map by its key; she across its road from it, `far` m from the road's middle, looking at its lot; she before a ring of the map, looking at it
  window.__site = key => W.sites.find(s => s.key === key);
  window.__across = (c, far) => window.__at(c.qx - c.nx * far, c.qz - c.nz * far, Math.atan2(c.nx, c.nz), 0.14);
  window.__ring = (id, far) => { const p = W.portals.find(q => q.id === id), x = p.x + Math.sin(p.yaw) * far, z = p.z + Math.cos(p.yaw) * far; window.__at(x, z, window.__to(x, z, p.x, p.z), 0.1); };
  window.__deck = (id, kind = 'river') => W.decks.filter(d => d.kind === kind && (!id || W.roads[d.ri].id === id)).sort((a, b) => b.i1 - b.i0 - (a.i1 - a.i0))[0];
  window.__polar = (r, deg) => ({ x: r * Math.cos(deg * RAD), z: -r * Math.sin(deg * RAD) });
  window.__to = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);
  // (slice 3) a road's point in the middle of its longest run deep in the forest (0: none); the widest river's middle point with the way across it
  window.__deepOn = rd => {
    let best = 0, len = 0, run = 0;
    rd.pts.forEach((p, i) => { run = W.forest.depth(p[0], p[1]) >= 1 && !rd.deck[i] ? run + 1 : 0; if (run > len) (len = run), (best = i - (run >> 1)); });
    return best;
  };
  window.__wide = () => {
    let best = null;
    for (const r of W.rivers) for (let i = 20; i < r.pts.length - 20; i += 5) if ((!best || r.ws[i] > best.w) && !W.roadNear(r.pts[i][0], r.pts[i][1], 150)) { const a = r.pts[i - 1], b = r.pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); best = { x: r.pts[i][0], z: r.pts[i][1], w: r.ws[i], nx: -(b[1] - a[1]) / l, nz: (b[0] - a[0]) / l }; }
    return best;
  };
  // (a picture from over the ground: she is held in the air while window.__hold is set)
  setInterval(() => { if (window.__hold) Object.assign(g.sim.hero, { vy: 0, y: window.__holdY ?? (window.__holdY = g.sim.hero.y) }); else window.__holdY = undefined; }, 4);
});
const shots = [
  ['start', () => { const W = window.game.sim.world, s = W.start; window.__at(s.x, s.z, s.yaw); }],
  ['start-north', () => { const W = window.game.sim.world, s = W.start; window.__at(s.x, s.z, window.__to(s.x, s.z, 0, 0), 0.05); }],
  ['shore', () => { const W = window.game.sim.world; let x = W.start.x; while (!W.seaAt(x, W.start.z)) x -= 10; window.__at(x + 25, W.start.z, Math.PI * 0.8, 0.2); }],
  ['river', () => { const W = window.game.sim.world, r = W.rivers[0], i = r.pts.length >> 1, p = r.pts[i], q = r.pts[i + 6]; window.__at(p[0] + 18, p[1] + 6, window.__to(p[0], p[1], q[0], q[1]), 0.3); }],
  ['lake', () => { const W = window.game.sim.world, L = W.island.lakes[0]; let x = L.x; while (W.waterAt(x, L.z) - W.groundAt(x, L.z) > 0) x -= 4; window.__at(x - 12, L.z, Math.PI / 2, 0.25); }],
  ['rim-foot', () => { const p = window.__polar(6600, 250); window.__at(p.x, p.z, window.__to(p.x, p.z, 0, 0), 0.02); }],
  ['cliffs', () => { const W = window.game.sim.world; let r = 6500; const at = q => { const p = window.__polar(q, 250); return W.groundAt(p.x, p.z); }; while (at(r - 8) - at(r) < 30) r -= 4; const p = window.__polar(r + 60, 250); window.__at(p.x, p.z, window.__to(p.x, p.z, 0, 0) + 0.5, -0.1); }],
  ['pass', () => { const W = window.game.sim.world; let best = null; for (let r = 4700; r < 5900; r += 20) { const p = window.__polar(r, 140), y = W.groundAt(p.x, p.z); if (!best || y > best.y) best = { ...p, y }; } window.__at(best.x, best.z, window.__to(best.x, best.z, 0, 0), 0.1); }],
  ['pass-out', () => { const h = window.game.sim.hero; window.__at(h.x, h.z, window.__to(0, 0, h.x, h.z), 0.1); }],
  // (МИД's middle is the spire's foot, a wall: she stands beside it)
  ['mid-top', () => { const p = window.__polar(320, 140); window.__at(p.x, p.z, window.__to(0, 0, ...Object.values(window.__polar(5300, 140))), 0.1); }],
  ['mid-south', () => { window.__at(0, 320, 0, 0.12); }],
  // МИД's spire (client/island-spire.js): from the start, from a far town, from the rim's foot (hidden), from the pass, from the crater, at its foot
  ['spire-start', () => { const W = window.game.sim.world, s = W.start; window.__at(s.x, s.z, window.__to(s.x, s.z, 0, 0), 0.02); }],
  ['spire-port', () => { const W = window.game.sim.world, p = W.island.places.find(q => q.key === 'port'); window.__at(p.x, p.z, window.__to(p.x, p.z, 0, 0), 0.02); }],
  ['spire-rimfoot', () => { const p = window.__polar(6200, 225); window.__at(p.x, p.z, window.__to(p.x, p.z, 0, 0), -0.15); }],
  ['spire-pass', () => { const W = window.game.sim.world; let best = null; for (let r = 4700; r < 5900; r += 20) { const p = window.__polar(r, 140), y = W.groundAt(p.x, p.z); if (!best || y > best.y) best = { ...p, y }; } window.__at(best.x, best.z, window.__to(best.x, best.z, 0, 0), -0.02); }],
  ['spire-crater', () => { window.__at(-4200, 0, window.__to(-4200, 0, 0, 0), -0.05); }],
  ['spire-foot', () => { window.__at(0, 520, window.__to(0, 520, 0, 0), -0.5); }],
  // the roads (client/island-roads.js): the Tract by the start; a river bridge from the bank and from its deck; a ford; the gorge's and
  // the rift's bridges; a hairpin of the pass from the slope over it; a shut tunnel's mouth; the railway; МИД's top road; a meeting of roads; the map
  ['road-start', () => window.__onRoad(window.__road('tract'), 16, 1, -2)],
  ['road-bridge-bank', () => { const W = window.game.sim.world, D = window.__deck('tract'), rd = W.roads[D.ri], i = (D.i0 + D.i1) >> 1, [x, z] = rd.pts[i], t = rd.tan[i]; window.__at(x - t[1] * 26 - t[0] * 22, z + t[0] * 26 - t[1] * 22, window.__to(x - t[1] * 26 - t[0] * 22, z + t[0] * 26 - t[1] * 22, x, z), 0.1); }],
  ['road-bridge-deck', () => { const W = window.game.sim.world, D = window.__deck('tract'); window.__onRoad(W.roads[D.ri], D.i0 + 1, 1, -2, 0.2); }],
  ['road-ford', () => { const W = window.game.sim.world, rd = W.roads.find(r => r.ford.some(Boolean) && r.ford.indexOf(true) > 3), i = rd.ford.indexOf(true); window.__onRoad(rd, i - 3, 1, 0, 0.25); }],
  ['road-gorge', () => { const rd = window.__road('gorge'); window.__onRoad(rd, 1, 1, -2, 0.12); }],
  ['road-gorge-side', () => { const W = window.game.sim.world, D = window.__deck('gorge', 'gorge'), rd = W.roads[D.ri], i = D.i0 + 6, [x, z] = rd.pts[i], t = rd.tan[i], q = rd.pts[D.i0 + 16]; window.__at(x - t[1] * 70, z + t[0] * 70, window.__to(x - t[1] * 70, z + t[0] * 70, q[0], q[1]), 0.0); }],
  ['road-rift', () => { const rd = window.__road('bridge'); window.__onRoad(rd, 2, 1, -2, 0.16); }],
  ['road-rift-side', () => { const rd = window.__road('mid-out'), n = rd.pts.length, [x, z] = rd.pts[n - 4], t = rd.tan[n - 4], b = window.__road('bridge').pts[12]; window.__at(x - t[1] * 60, z + t[0] * 60, window.__to(x - t[1] * 60, z + t[0] * 60, b[0], b[1]), 0.1); }],
  ['road-hairpin', () => {
    // the pass's sharpest loop: where the Tract turns most within 120 m; she stands on the slope over it, 55 m from its middle, where the ground is highest
    const W = window.game.sim.world, T = window.__road('tract'), turn = i => { const a = T.pts[i - 1], b = T.pts[i], c = T.pts[i + 1]; return Math.abs(Math.atan2((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]), (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]))); };
    let best = 0, at = 0;
    for (let i = 4400; i < T.pts.length - 60; i++) { let sum = 0; for (let j = i; T.len[j] - T.len[i] < 120; j++) sum += turn(j); if (sum > best) (best = sum), (at = i); }
    let j = at; while (T.len[j] - T.len[at] < 60) j++;
    const [cx, cz] = T.pts[j]; let hi = null;
    for (let a = 0; a < 6.28; a += 0.2) { const x = cx + Math.sin(a) * 55, z = cz + Math.cos(a) * 55, y = W.groundAt(x, z); if (!hi || y > hi.y) hi = { x, z, y }; }
    window.__at(hi.x, hi.z, window.__to(hi.x, hi.z, cx, cz), 0.5);
  }],
  ['road-tunnel', () => { const W = window.game.sim.world, m = W.tunnels[0].mouths[0]; window.__at(m.x - m.dx * 26 + m.dz * 2, m.z - m.dz * 26 - m.dx * 2, Math.atan2(m.dx, m.dz), 0.08); }],
  ['road-tunnel-in', () => { const W = window.game.sim.world, m = W.tunnels[2].mouths[1]; window.__at(m.x - m.dx * 34 - m.dz * 5, m.z - m.dz * 34 + m.dx * 5, Math.atan2(m.dx, m.dz) + 0.12, 0.1); }],
  ['road-rail', () => window.__onRoad(window.__road('rail-w'), 120, 1, 0, 0.22)],
  ['road-rail-side', () => { const rd = window.__road('rail-e'), [x, z] = rd.pts[300], t = rd.tan[300]; window.__at(x - t[1] * 22 - t[0] * 18, z + t[0] * 22 - t[1] * 18, window.__to(x - t[1] * 22 - t[0] * 18, z + t[0] * 22 - t[1] * 18, x + t[0] * 10, z + t[1] * 10), 0.12); }],
  ['road-mid-top', () => { const rd = window.__road('mid-in'); window.__onRoad(rd, rd.pts.length - 30, 1, -2, 0.12); }],
  ['road-meeting', () => { const rd = window.__road('gate-s'); window.__onRoad(rd, 6, -1, 0, 0.3); }],
  ['road-dirt', () => window.__onRoad(window.__road('dirt-1'), 60, 1, 0, 0.2)],
  // the forest and the beds (slice 3): the Tract through the Moon forest, from the road and from over it; deep in the forest on foot; the
  // forest's edge; a wide river from its bank, along it and across it; a lake's shore from over it; the west wall from the shore and from the plateau
  ['forest-tract', () => { const T = window.__road('tract'), i = window.__deepOn(T); window.__onRoad(T, i, 1, -2, 0.12); }],
  ['forest-tract-high', () => { const W = window.game.sim.world, T = window.__road('tract'), i = window.__deepOn(T), [x, z] = T.pts[i], t = T.tan[i]; window.__at(x - t[0] * 30, z - t[1] * 30, Math.atan2(t[0], t[1]), 0.75); window.game.sim.hero.y = W.groundAt(x - t[0] * 30, z - t[1] * 30) + 38; window.game.sim.hero.air = true; window.__hold = 1; }],
  ['forest-deep', () => { window.__hold = 0; const T = window.__road('tract'), i = window.__deepOn(T), [x, z] = T.pts[i], t = T.tan[i]; window.__at(x - t[1] * 120, z + t[0] * 120, Math.atan2(-t[1], t[0]), 0.1); }],
  ['forest-moon-road', () => { const rd = window.__road('moon'), i = window.__deepOn(rd); window.__onRoad(rd, i, 1, -1.5, 0.12); }],
  ['forest-rail', () => { const W = window.game.sim.world, rd = W.roads.filter(r => r.rail).map(r => [r, window.__deepOn(r)]).find(q => q[1] > 0); window.__onRoad(rd[0], rd[1], 1, 0, 0.2); }],
  ['ford-close', () => { const W = window.game.sim.world, rd = W.roads.find(r => r.ford.some(Boolean) && r.ford.indexOf(true) > 3), i = rd.ford.indexOf(true), [x, z] = rd.pts[i - 2], t = rd.tan[i - 2]; window.__at(x - t[1] * 7, z + t[0] * 7, Math.atan2(t[0], t[1]) - 0.35, 0.45); }],
  ['river-wide', () => { const p = window.__wide(); window.__at(p.x + p.nx * (p.w / 2 + 14), p.z + p.nz * (p.w / 2 + 14), Math.atan2(-p.nx, -p.nz) + 0.9, 0.22); }],
  ['river-across', () => { const p = window.__wide(); window.__at(p.x + p.nx * (p.w / 2 + 9), p.z + p.nz * (p.w / 2 + 9), Math.atan2(-p.nx, -p.nz), 0.35); }],
  ['river-narrow', () => { const W = window.game.sim.world, r = W.rivers.find(q => q.w < 7.5 && q.pts.length > 300), i = 200, a = r.pts[i - 1], b = r.pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); window.__at(r.pts[i][0] - (b[1] - a[1]) / l * 9, r.pts[i][1] + (b[0] - a[0]) / l * 9, Math.atan2(b[0] - a[0], b[1] - a[1]) - 0.5, 0.3); }],
  ['lake-shore', () => { const W = window.game.sim.world, L = W.island.lakes[1]; let z = L.z; while (W.waterAt(L.x, z) - W.groundAt(L.x, z) > 0) z += 4; window.__at(L.x + 30, z + 25, Math.PI * 0.9, 0.4); }],
  ['wall-shore', () => { const W = window.game.sim.world, a = W.wall, deg = (Math.atan2(-a.z1, a.x1) * 180) / Math.PI + 2.4; let r = 7800; while (W.groundAt(window.__polar(r, deg).x, window.__polar(r, deg).z) > 0.5) r += 2; const p = window.__polar(r, deg), q = window.__polar(r - 120, deg - 2.4); window.__at(p.x, p.z, window.__to(p.x, p.z, q.x, q.z), 0.0); }],
  ['wall-plateau', () => { const W = window.game.sim.world, a = W.wall, l = Math.hypot(a.x1 - a.x0, a.z1 - a.z0), ux = (a.x1 - a.x0) / l, uz = (a.z1 - a.z0) / l; window.__at(a.x0 + ux * 1500 - uz * 220, a.z0 + uz * 1500 + ux * 220, Math.atan2(uz + ux * 0.6, -ux + uz * 0.6), 0.02); }],
  // the places (slice 4): Город Надежды from the start and on its yard; a village from across its road and its board from the road; a town; the
  // hub; a camp in the crater; a dungeon's door, the last one on МИД's peak, a dungeon from inside; the Warsaw stone; a pack in its land; the map
  ['place-start', () => { const W = window.game.sim.world, s = W.start, c = window.__site('hope'); window.__at(s.x, s.z, window.__to(s.x, s.z, c.x, c.z), 0.1); }],
  ['place-hope-yard', () => { const c = window.__site('hope'); window.__at(c.x - c.nx * 14, c.z - c.nz * 14, Math.atan2(c.nx, c.nz), 0.18); }],
  ['place-village', () => window.__across(window.__site('ford'), 16)],
  ['place-village-board', () => { const c = window.__site('yar'); window.__at(c.qx - c.tx * 42 + c.nx * 2, c.qz - c.tz * 42 + c.nz * 2, Math.atan2(c.tx, c.tz) , 0.1); }],
  ['place-town', () => window.__across(window.__site('fishers'), 18)],
  ['place-town-high', () => { const W = window.game.sim.world, c = window.__site('cedars'); window.__at(c.qx - c.nx * 40, c.qz - c.nz * 40, Math.atan2(c.nx, c.nz), 0.6); window.game.sim.hero.y = W.groundAt(c.qx - c.nx * 40, c.qz - c.nz * 40) + 30; window.game.sim.hero.air = true; window.__hold = 1; }],
  ['place-hub', () => { window.__hold = 0; window.__across(window.__site('port'), 18); }],
  ['place-camp', () => window.__across(window.__site('west'), 14)],
  ['place-door', () => window.__ring('bobr_in', 13)],
  ['place-door-mines', () => window.__ring('minsk_in', 13)],
  ['place-door-throne', () => window.__ring('throne_in', 13)],
  ['place-dungeon', () => { const W = window.game.sim.world, d = W.dungeons[0], p = W.portals.find(q => q.id === 'bobr_in'); window.__at(d.ent.x, d.ent.z, p.to.yaw, 0.1); }],
  ['place-warsaw', () => window.__ring('warsaw_in', 13)],
  ['place-pack', () => { const g = window.game, W = g.sim.world, s = W.start, p = g.sim.monsters.packs.filter(q => q.kind === 'wolf').sort((a, b) => Math.hypot(a.x - s.x, a.z - s.z) - Math.hypot(b.x - s.x, b.z - s.z))[0]; window.__at(p.x + 11, p.z + 3, window.__to(p.x + 11, p.z + 3, p.x, p.z), 0.2); g.sim.hero.safe = 600; }],
  ['place-map', () => { const g = window.game, c = window.__site('port'); window.__at(c.x, c.z, 0); g.input.map = true; }],
  ['road-map', () => { const g = window.game, s = g.sim.world.start; window.__at(s.x, s.z, s.yaw); g.input.map = true; }],
  ['road-map-far', () => { const m = window.game.worldMap; for (let i = 0; i < 6; i++) m.zoom(1); }],
];
for (const [name, set] of shots) {
  if (ONLY && !name.includes(ONLY)) continue;
  await page.evaluate(set);
  // (the land round her is loaded a square a frame or so: until no square is asked for any more, 90 s at most)
  const t = Date.now();
  await page.waitForTimeout(4000);
  await page.waitForFunction(() => window.game.firstSight.waiting === 0, null, { timeout: 120000 }).catch(() => {});
  await page.waitForTimeout(Number(process.env.WAIT || 25) * 1000);
  await page.screenshot({ path: `${OUT}/isle-${name}.jpg`, type: 'jpeg', quality: 80 });
  const st = await page.evaluate(() => { const g = window.game, h = g.sim.hero, W = g.sim.world; return { hero: [h.x, h.y, h.z].map(v => +v.toFixed(1)), ground: +W.groundAt(h.x, h.z).toFixed(1), land: W.biomeAt(h.x, h.z), fog: +g.scene.fog.far.toFixed(0), programs: g.renderer.info.programs.length, linked: window.__linked, calls: g.renderer.info.render.calls, tris: g.renderer.info.render.triangles }; });
  console.log(name, Math.round((Date.now() - t) / 1000) + ' s', JSON.stringify(st));
}
console.log('errors:', errs.length, errs.slice(0, 6));
await browser.close();
