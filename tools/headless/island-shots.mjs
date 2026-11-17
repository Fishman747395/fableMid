// Pictures of the island at its named places (the start, the shore, the big lake, the sea bay and its bridge, the rim
// from its foot, its cliffs, a cape of the half-ring in the north sea, the pass's summit, МИД's top, МИД's spire from
// near and far), and the page's errors:  isle-<name>.jpg in the folder given (or the current one).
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
const { MID } = await import('../../shared/config/worldgen.js');
await page.evaluate(([mx, mz]) => {
  const g = window.game, W = g.sim.world, RAD = Math.PI / 180;
  window.__mid = { x: mx, z: mz }; // (МИД: config/worldgen.js MID)
  g.input.locked = true;
  for (const id of ['start', 'keys', 'talk']) document.getElementById(id).style.display = 'none'; // (the start screen's, the keys' and the elder's words would lie over the picture)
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
  window.__deck = kind => W.decks.filter(d => d.kind === kind).sort((a, b) => b.i1 - b.i0 - (a.i1 - a.i0))[0];
  window.__polar = (r, deg) => ({ x: mx + r * Math.cos(deg * RAD), z: mz - r * Math.sin(deg * RAD) }); // (round МИД)
  window.__to = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);
  window.__toMid = (x, z) => window.__to(x, z, mx, mz);
  // (slice 3) a road's point in the middle of its longest run deep in the forest (0: none)
  window.__deepOn = rd => {
    let best = 0, len = 0, run = 0;
    rd.pts.forEach((p, i) => { run = W.forest.depth(p[0], p[1]) >= 1 && !rd.deck[i] ? run + 1 : 0; if (run > len) (len = run), (best = i - (run >> 1)); });
    return best;
  };
  // the pass's summit: the highest point of the land across the ring on its bearing
  window.__summit = () => { let best = null; for (let r = 4500; r < 5800; r += 20) { const p = window.__polar(r, 270), y = W.groundAt(p.x, p.z); if (!best || y > best.y) best = { ...p, y }; } return best; };
  // (stage 3 «А») the lands' own things (W.props): the thing of a kind in a land with the most of its kind within 40 m of it (its group's
  // middle one), found once; she `far` m from it, on the side where the land is dry, open and highest, looking at it
  const groups = {};
  window.__prop = (land, kind) => {
    const key = land + '/' + kind;
    if (groups[key]) return groups[key];
    const list = W.props.list.filter(p => p.land === land && p.kind === kind);
    let best = null, most = -1;
    list.forEach((p, i) => {
      if (i % 7) return; // (every seventh: a land has thousands)
      let n = 0;
      for (const q of list) if (Math.abs(q.x - p.x) < 40 && Math.hypot(q.x - p.x, q.z - p.z) < 40) n++;
      if (n > most && !W.roadNear(p.x, p.z, 120)) (most = n), (best = p);
    });
    return (groups[key] = best);
  };
  window.__byProp = (land, kind, far, pitch = 0.1) => {
    const p = window.__prop(land, kind);
    let at = null;
    for (let a = 0; a < 6.28; a += 0.3927) {
      const x = p.x + Math.sin(a) * far, z = p.z + Math.cos(a) * far, y = W.groundAt(x, z);
      if (W.waterAt(x, z) > y - 0.2 || W.col.blocked(x, z) || W.biomeW(x, z).forest > 0.5) continue;
      if (!at || y > at.y) at = { x, z, y };
    }
    at ||= { x: p.x + far, z: p.z };
    window.__at(at.x, at.z, window.__to(at.x, at.z, p.x, p.z), pitch);
  };
  // where the things stand thickest: the square of the page's (ISLE.props.cell) with the most of them in it and the eight round it
  window.__thick = () => {
    const C = 192, count = new Map();
    for (const p of W.props.list) { const k = Math.floor(p.x / C) * 4096 + Math.floor(p.z / C); count.set(k, (count.get(k) || 0) + 1); }
    let best = 0, most = -1;
    for (const k of count.keys()) { let n = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) n += count.get(k + a * 4096 + b) || 0; if (n > most) (most = n), (best = k); }
    const ix = Math.round(best / 4096), iz = best - ix * 4096;
    return { x: (ix + 0.5) * C, z: (iz + 0.5) * C, n: most };
  };
  // (a picture from over the ground: she is held in the air while window.__hold is set)
  setInterval(() => { if (window.__hold) Object.assign(g.sim.hero, { vy: 0, y: window.__holdY ?? (window.__holdY = g.sim.hero.y) }); else window.__holdY = undefined; }, 4);
}, MID);
const shots = [
  ['start', () => { const W = window.game.sim.world, s = W.start; window.__at(s.x, s.z, s.yaw); }],
  ['start-north', () => { const W = window.game.sim.world, s = W.start; window.__at(s.x, s.z, window.__toMid(s.x, s.z), 0.05); }],
  ['shore', () => { const W = window.game.sim.world; let x = W.start.x; while (!W.seaAt(x, W.start.z)) x -= 10; window.__at(x + 25, W.start.z, Math.PI * 0.8, 0.2); }],
  // the big lake from its west shore, and from over its south shore
  ['lake', () => { window.__hold = 0; const W = window.game.sim.world, L = W.island.lakes.find(l => l.area > 1e6); let x = L.x; while (W.waterAt(x, L.z) - W.groundAt(x, L.z) > 0) x -= 4; window.__at(x - 12, L.z, Math.PI / 2, 0.15); }],
  ['lake-high', () => { const W = window.game.sim.world, L = W.island.lakes.find(l => l.area > 1e6); let z = L.z; while (W.waterAt(L.x, z) - W.groundAt(L.x, z) > 0) z += 4; window.__at(L.x, z + 300, Math.PI, 0.35); window.game.sim.hero.y = W.groundAt(L.x, z + 300) + 60; window.game.sim.hero.air = true; window.__hold = 1; }],
  // the sea bay: from its bridge's deck, and from its south shore looking at the bridge
  ['bay', () => { window.__hold = 0; const W = window.game.sim.world, D = window.__deck('bay'), rd = W.roads[D.ri]; window.__onRoad(rd, D.i0 + 60, 1, -2, 0.1); }],
  ['bay-shore', () => { const W = window.game.sim.world, D = window.__deck('bay'), rd = W.roads[D.ri], [x, z] = rd.pts[D.i0], t = rd.tan[D.i0], sx = x - t[1] * 160 - t[0] * 20, sz = z + t[0] * 160 - t[1] * 20; window.__at(sx, sz, window.__to(sx, sz, ...rd.pts[(D.i0 + D.i1) >> 1]), 0.05); }],
  ['rim-foot', () => { const p = window.__polar(6300, 225); window.__at(p.x, p.z, window.__toMid(p.x, p.z), 0.02); }],
  ['cliffs', () => { const W = window.game.sim.world; let r = 6300; const at = q => { const p = window.__polar(q, 225); return W.groundAt(p.x, p.z); }; while (at(r - 8) - at(r) < 30) r -= 4; const p = window.__polar(r + 60, 225); window.__at(p.x, p.z, window.__toMid(p.x, p.z) + 0.5, -0.1); }],
  // a cape of the half-ring in the north sea: from the crater's shore, looking along the coast at it
  ['cape', () => { const W = window.game.sim.world, m = window.__mid; let x = m.x - 3200, z = -W.edge; while (W.seaAt(x, z)) z += 4; window.__at(x, z + 30, -Math.PI / 2 - 0.15, 0.02); }],
  ['pass', () => { const b = window.__summit(); window.__at(b.x, b.z, window.__toMid(b.x, b.z), 0.1); }],
  ['pass-out', () => { const b = window.__summit(); window.__at(b.x, b.z, window.__toMid(b.x, b.z) + Math.PI, 0.1); }],
  // МИД's top: on its square by the spire (its foot is a wall: she stands beside it), looking at the spire and down to the rift
  ['mid-top', () => { const W = window.game.sim.world, rd = window.__road('mid'), [x, z] = rd.pts.at(-1); window.__at(x, z, window.__toMid(x, z), -0.25); window.game.sim.hero.y = W.floorAt(x, z, 1e9); }],
  ['mid-south', () => { const W = window.game.sim.world, rd = window.__road('mid'), [x, z] = rd.pts.at(-1); window.__at(x, z, window.__toMid(x, z) + Math.PI, 0.12); window.game.sim.hero.y = W.floorAt(x, z, 1e9); }],
  // МИД's spire (client/island-spire.js): from the start, from a far town, from the rim's foot (hidden), from the pass, from the crater, at its foot
  ['spire-start', () => { const W = window.game.sim.world, s = W.start; window.__at(s.x, s.z, window.__toMid(s.x, s.z), 0.02); }],
  ['spire-port', () => { const W = window.game.sim.world, p = W.island.places.find(q => q.key === 'port'); window.__at(p.x, p.z, window.__toMid(p.x, p.z), 0.02); }],
  ['spire-rimfoot', () => { const p = window.__polar(6200, 225); window.__at(p.x, p.z, window.__toMid(p.x, p.z), -0.15); }],
  ['spire-pass', () => { const b = window.__summit(); window.__at(b.x, b.z, window.__toMid(b.x, b.z), -0.02); }],
  ['spire-crater', () => { const p = window.__polar(4000, 200); window.__at(p.x, p.z, window.__toMid(p.x, p.z), -0.05); }],
  ['spire-foot', () => { const p = window.__polar(520, 270); window.__at(p.x, p.z, window.__toMid(p.x, p.z), -0.5); }],
  // the roads (client/island-roads.js): the Tract by the start; the rift's bridge on its deck and from its side; a hairpin of the pass
  // from the slope over it; the railway; МИД's top road; the map
  ['road-start', () => window.__onRoad(window.__road('tract'), 16, 1, -2)],
  ['road-rift', () => { const rd = window.__road('bridge'); window.__onRoad(rd, 2, 1, -2, 0.16); }],
  ['road-rift-side', () => { const rd = window.__road('bridge'), [x, z] = rd.pts[4], t = rd.tan[4], b = rd.pts[16]; window.__at(x - t[1] * 60, z + t[0] * 60, window.__to(x - t[1] * 60, z + t[0] * 60, b[0], b[1]), 0.1); }],
  ['road-hairpin', () => {
    // the pass's sharpest loop: where the Tract turns most within 120 m; she stands on the slope over it, 55 m from its middle, where the ground is highest
    const W = window.game.sim.world, T = window.__road('tract-n'), turn = i => { const a = T.pts[i - 1], b = T.pts[i], c = T.pts[i + 1]; return Math.abs(Math.atan2((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]), (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]))); };
    let best = 0, at = 0;
    for (let i = 1; i < T.pts.length - 60; i++) { let sum = 0; for (let j = i; T.len[j] - T.len[i] < 120; j++) sum += turn(j); if (sum > best) (best = sum), (at = i); }
    let j = at; while (T.len[j] - T.len[at] < 60) j++;
    const [cx, cz] = T.pts[j]; let hi = null;
    for (let a = 0; a < 6.28; a += 0.2) { const x = cx + Math.sin(a) * 55, z = cz + Math.cos(a) * 55, y = W.groundAt(x, z); if (!hi || y > hi.y) hi = { x, z, y }; }
    window.__at(hi.x, hi.z, window.__to(hi.x, hi.z, cx, cz), 0.5);
  }],
  ['road-rail', () => window.__onRoad(window.__road('rail'), 120, 1, 0, 0.22)],
  ['road-mid-top', () => { const rd = window.__road('mid'); window.__onRoad(rd, rd.pts.length - 30, 1, -2, 0.12); }],
  // the forest (slice 3): the Tract through the forest, from the road and from over it; deep in the forest on foot; the railway in it
  ['forest-tract', () => { const T = window.__road('tract-n'), i = window.__deepOn(T); window.__onRoad(T, i, 1, -2, 0.12); }],
  ['forest-tract-high', () => { const W = window.game.sim.world, T = window.__road('tract-n'), i = window.__deepOn(T), [x, z] = T.pts[i], t = T.tan[i]; window.__at(x - t[0] * 30, z - t[1] * 30, Math.atan2(t[0], t[1]), 0.75); window.game.sim.hero.y = W.groundAt(x - t[0] * 30, z - t[1] * 30) + 38; window.game.sim.hero.air = true; window.__hold = 1; }],
  ['forest-deep', () => { window.__hold = 0; const T = window.__road('tract-n'), i = window.__deepOn(T), [x, z] = T.pts[i], t = T.tan[i]; window.__at(x - t[1] * 120, z + t[0] * 120, Math.atan2(-t[1], t[0]), 0.1); }],
  ['forest-rail', () => { const rd = window.__road('rail'), i = window.__deepOn(rd); window.__onRoad(rd, i, 1, 0, 0.2); }],
  // the places (slice 4): Город Надежды from the start and on its yard; a village from across its road and its board from the road; a town; the
  // hub; a camp in the crater; a dungeon's door, the last one at the half-ring's inner foot, a dungeon from inside; the Warsaw stone; a pack in its land; the map
  ['place-start', () => { const W = window.game.sim.world, s = W.start, c = window.__site('hope'); window.__at(s.x, s.z, window.__to(s.x, s.z, c.x, c.z), 0.1); }],
  ['place-hope-yard', () => { const c = window.__site('hope'); window.__at(c.x - c.nx * 14, c.z - c.nz * 14, Math.atan2(c.nx, c.nz), 0.18); }],
  ['place-village', () => window.__across(window.__site('ford'), 16)],
  ['place-village-board', () => { const c = window.__site('yar'); window.__at(c.qx - c.tx * 42 + c.nx * 2, c.qz - c.tz * 42 + c.nz * 2, Math.atan2(c.tx, c.tz) , 0.1); }],
  ['place-town', () => window.__across(window.__site('fishers'), 18)],
  ['place-town-high', () => { const W = window.game.sim.world, c = window.__site('gates'); window.__at(c.qx - c.nx * 40, c.qz - c.nz * 40, Math.atan2(c.nx, c.nz), 0.6); window.game.sim.hero.y = W.groundAt(c.qx - c.nx * 40, c.qz - c.nz * 40) + 30; window.game.sim.hero.air = true; window.__hold = 1; }],
  ['place-hub', () => { window.__hold = 0; window.__across(window.__site('port'), 18); }],
  ['place-camp', () => window.__across(window.__site('west'), 14)],
  ['place-door', () => window.__ring('bobr_in', 13)],
  ['place-door-mines', () => window.__ring('minsk_in', 13)],
  ['place-door-throne', () => window.__ring('throne_in', 13)],
  ['place-dungeon', () => { const W = window.game.sim.world, d = W.dungeons[0], p = W.portals.find(q => q.id === 'bobr_in'); window.__at(d.ent.x, d.ent.z, p.to.yaw, 0.1); }],
  ['place-warsaw', () => window.__ring('warsaw_in', 13)],
  ['place-pack', () => { const g = window.game, W = g.sim.world, s = W.start, p = g.sim.monsters.packs.filter(q => q.kind === 'wolf').sort((a, b) => Math.hypot(a.x - s.x, a.z - s.z) - Math.hypot(b.x - s.x, b.z - s.z))[0]; window.__at(p.x + 11, p.z + 3, window.__to(p.x + 11, p.z + 3, p.x, p.z), 0.2); g.sim.hero.safe = 600; }],
  // the lands' own things (stage 3 «А»: client/island-props.js): each land's kind from near and from afar; where they stand thickest
  ...[['canyons', 'hoodoo'], ['moon', 'moon-shrooms'], ['crystal', 'crystals'], ['steppe', 'skull'], ['swamps', 'swamp-tree'], ['ash', 'charred-tree'], ['sky', 'column'], ['heart', 'obsidian'], ['bay', 'boat-wreck'], ['hope', 'boulder']].flatMap(([land, kind]) => [
    [`props-${land}-near`, `window.__hold = 0; window.__byProp('${land}', '${kind}', 16, 0.16)`],
    [`props-${land}-far`, `window.__byProp('${land}', '${kind}', 130, 0.06)`],
  ]),
  ['props-thick', () => { const p = window.__thick(); window.__at(p.x, p.z, 0.6, 0.1); }],
  ['place-map', () => { const g = window.game, c = window.__site('port'); window.__at(c.x, c.z, 0); g.input.map = true; }],
  ['road-map', () => { const g = window.game, s = g.sim.world.start; window.__at(s.x, s.z, s.yaw); g.input.map = true; }],
  ['road-map-far', () => { const m = window.game.worldMap; for (let i = 0; i < 6; i++) m.zoom(1); }],
];
// (SPOTS_OUT=<file>: where she stood and looked at each picture is written there; SPOTS_IN=<file>: she is put there
// instead: the same pictures of a copy of the game that cannot find the places itself, to compare the counts)
const fs = await import('node:fs');
const spotsIn = process.env.SPOTS_IN ? JSON.parse(fs.readFileSync(process.env.SPOTS_IN, 'utf8')) : null, spotsOut = {};
for (const [name, set] of shots) {
  if (ONLY && !ONLY.split(',').some(part => name.includes(part))) continue; // (parts of names, with commas between)
  if (spotsIn && spotsIn[name]) await page.evaluate(q => window.__at(...q), spotsIn[name]);
  else await page.evaluate(set);
  spotsOut[name] = await page.evaluate(() => { const g = window.game, h = g.sim.hero; return [h.x, h.z, g.cam.yaw, g.cam.pitch]; });
  // (the land round her is loaded a square a frame or so: until no square is asked for any more, 90 s at most)
  const t = Date.now();
  await page.waitForTimeout(4000);
  await page.waitForFunction(() => window.game.firstSight.waiting === 0, null, { timeout: 120000 }).catch(() => {});
  await page.waitForTimeout(Number(process.env.WAIT || 25) * 1000);
  await page.screenshot({ path: `${OUT}/isle-${name}.jpg`, type: 'jpeg', quality: 80, timeout: 240000 }); // (deep in the forest a frame drawn by software takes many seconds)
  // (the lands' own things in this picture: [things drawn in the camera's cone, their triangles, those of them that throw a shadow]: a call each, and one more a shadow)
  const own = await page.evaluate(async () => {
    const THREE = await import('three'), g = window.game, root = g.scene.getObjectByName('island-props'), out = [0, 0, 0];
    if (!root) return null;
    const cone = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(g.camera.projectionMatrix, g.camera.matrixWorldInverse));
    for (const im of root.children) {
      if (!im.visible || !im.boundingSphere || !cone.intersectsSphere(im.boundingSphere)) continue;
      out[0]++;
      out[1] += (im.count * (im.geometry.index ? im.geometry.index.count : im.geometry.attributes.position.count)) / 3;
      if (im.castShadow) out[2]++;
    }
    return out;
  });
  const st = await page.evaluate(() => { const g = window.game, h = g.sim.hero, W = g.sim.world; return { hero: [h.x, h.y, h.z].map(v => +v.toFixed(1)), ground: +W.groundAt(h.x, h.z).toFixed(1), land: W.biomeAt(h.x, h.z), fog: +g.scene.fog.far.toFixed(0), programs: g.renderer.info.programs.length, linked: window.__linked, calls: g.renderer.info.render.calls, tris: g.renderer.info.render.triangles }; });
  console.log(name, Math.round((Date.now() - t) / 1000) + ' s', JSON.stringify(own ? { ...st, props: own } : st));
}
if (process.env.SPOTS_OUT) fs.writeFileSync(process.env.SPOTS_OUT, JSON.stringify(spotsOut));
console.log('errors:', errs.length, errs.slice(0, 6));
await browser.close();
