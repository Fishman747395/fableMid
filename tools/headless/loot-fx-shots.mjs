// Pictures of the loot moment (client/drops-view.js: what lies on the ground; client/loot-fx.js: a pickup), for an
// agent with no browser of the owner's (a headless Chrome draws by software: its counts are true, its times not): a drop
// of every rarity in a meadow (white, green, blue, red, gold things, a blue card, a gold cube) from near, from 25,
// 60 and 100 m; a kill's burst caught as it lands; a blue thing flying to her; a blue and a gold pickup's moment, and
// the gold one's a second on. NIGHT=1: the same at night, in the look «high» (-night in the names); GFX=mid: another preset (high: the
// default). lootfx-<name>.jpg in the folder given.
//   1. the game's server:   PORT=8225 node serve.js
//   2. this script:   URL=http://127.0.0.1:8225/ PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/loot-fx-shots.mjs [folder] [the beginnings of the pictures' names, with commas: only those]
// As juice-shots.mjs: the game runs on a made clock, one step of the Sim a frame, and a moment is caught to the step;
// the picture is taken with the game paused there (what is drawn stands as it was). It runs on a page of before
// client/loot-fx.js too (the same pictures: what was there then).
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', NIGHT = process.env.NIGHT === '1', GFX = process.env.GFX || 'high';
// (the night: a look whose day goes round, stood at 23 h; the default look, `low`, stands at noon: client/day-clock.js)
const URL = (process.env.URL || 'http://127.0.0.1:8092/') + (NIGHT ? '?look=high&time=23' : '?time=12');
const OUT = process.argv[2] || '.', ONLY = (process.argv[3] || '').split(',').filter(Boolean);
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errs = [];
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('ReadPixels')) errs.push(m.text().slice(0, 300)); });
page.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 400)));
await page.addInitScript(gfx => {
  try { localStorage.setItem('gtamid.gfx', gfx); localStorage.setItem('gtamid.lang', 'ru'); } catch {}
  const raf = window.requestAnimationFrame.bind(window);
  let fake = 0, lastReal = -1;
  window.SLOW = 0;
  window.requestAnimationFrame = cb => raf(real => { if (real !== lastReal) { fake += window.SLOW ? (window.SLOW * 1000) / 60 + 0.01 : Math.min(100, real - Math.max(0, lastReal)); lastReal = real; } cb(fake); });
}, GFX);
await page.goto(URL, { waitUntil: 'load' });
await page.waitForFunction(() => window.game && window.game.things, null, { timeout: 1800000, polling: 1000 });
console.log('the game is in');
await page.evaluate(() => {
  const g = window.game, s = g.sim, W = s.world, h = s.hero;
  document.head.appendChild(document.createElement('style')).textContent = '#start, #keys, #talk, #quest, #classes, #classNote, #thing { visibility: hidden }';
  if (!g.menu.done) g.menu.choose('');
  g.intro.state = 'done';
  s.raid.next = Infinity;
  s.monsters.packs = []; s.monsters.loose = [];
  // an open meadow by where she starts: no wall, no road, no water, no tree near (as loot-shots.mjs)
  const bare = (x, z) => { const ci = Math.floor(x / W.VC), cj = Math.floor(z / W.VC); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (W.trees.cell(ci + a, cj + b).trees.some(t => Math.hypot(t.x - x, t.z - z) < 25)) return true; return false; };
  const open = (x, z) => !W.col.blocked(x, z) && W.roadClear(x, z, 12) && W.waterAt(x, z) < W.groundAt(x, z) && W.slopeAt(x, z).s < 0.08 && W.biomeW(x, z).forest < 0.01 && !bare(x, z);
  let at = null;
  for (let d = 30; d < 3000 && !at; d += 20) for (let a = 0; a < 16 && !at; a++) { const x = h.x + Math.cos(a / 2.546) * d, z = h.z + Math.sin(a / 2.546) * d; if (open(x, z) && open(x, z + 14) && open(x + 6, z + 10) && open(x - 6, z + 10) && open(x, z - 100)) at = { x, z }; }
  window.meadow = at;
  window.put = (x, z, yaw, pitch, dist = 6) => {
    Object.assign(h, { inCar: false, x, z, y: W.floorAt(x, z, 1e9), vx: 0, vz: 0, vy: 0, yaw, safe: 1e9, dead: 0, air: false });
    g.cam.yaw = yaw; g.cam.pitch = pitch;
    g.cam.zoom = dist / 6; // (camera.js CAM.foot.dist: the camera eases to this share of it)
    g.cam.dist = dist;
  };
  window.thing = (slot, tier) => { let it; do it = s.loot.roll(tier, 30); while (it.slot !== slot); return it; };
  window.lying = d => ((d.at = s.tick - 200), d); // (landed long ago: its beam grown)
  // a thing lying by her side, in her reach (a drop falls a little way off the body: put back where it is asked to lie)
  window.byHer = it => { const d = window.lying(s.drops.item(it, { x: h.x, y: h.y, z: h.z, r: 0 })); d.x = h.x + 1.2; d.z = h.z + 1; d.y = W.floorAt(d.x, d.z, h.y + 2); return d; };
  window.clear = () => { s.drops.list.length = 0; if (g.dropsView.pulls) for (const p of g.dropsView.pulls.splice(0)) g.dropsView.drop(p.s); }; // (a thing caught on its way to her goes, its place given back)
  window.go = () => { g.input.locked = true; window.t0 = s.tick; };
  window.stop = () => !(g.input.locked = false);
  // the row of every rarity, 12 m before where she stands at the meadow's middle
  window.row = () => {
    window.clear();
    const m = window.meadow, y = h.y, by = (dx, dz) => ({ x: m.x + dx, y, z: m.z + dz, r: 0 });
    // (each laid where it is asked to lie: a drop falls a little way off the body, put back on its spot)
    const spot = (d, dx, dz) => { d.x = m.x + dx; d.z = m.z + dz; d.y = W.floorAt(d.x, d.z, y + 2); return window.lying(d); };
    // (white to gold from her right to her left; the card and the cube further, between them: no two beams one behind
    // the other seen from near nor from 100 m behind her)
    [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5]].forEach(([slot, tier], i) => spot(s.drops.item(window.thing(slot, tier), by(-12 + i * 6, 12)), -12 + i * 6, 12));
    spot(s.drops.card('naga', by(-3, 18)), -3, 18);
    spot(s.drops.cube(5, by(3, 18)), 3, 18);
  };
});
await page.evaluate(() => { window.row(); const m = window.meadow; window.put(m.x, m.z + 4, 0, 0.3); });
console.log('the meadow:', JSON.stringify(await page.evaluate(() => window.meadow)));
await page.waitForFunction(() => [...window.game.dropsView.of.values()].filter(v => v.d && v.d.what === 'item').every(v => v.model), null, { timeout: 900000, polling: 1000 }).catch(() => console.log('not every model came'));
console.log('the models are in');
await page.evaluate(() => { window.SLOW = 1; });
const T = n => `window.game.sim.tick - window.t0 >= ${n} && stop()`;
// [name, what is set, the moment waited for]
const shots = [
  ['ground', `row(); put(meadow.x, meadow.z, 0, 0.24, 6); go();`, T(40)],
  ['near', `row(); put(meadow.x, meadow.z + 1, 0, 0.36, 4.5); go();`, T(40)],
  ['far25', `row(); put(meadow.x, meadow.z - 15, 0, 0.12, 6); go();`, T(40)],
  ['far60', `row(); put(meadow.x, meadow.z - 50, 0, 0.1, 6); go();`, T(40)],
  ['far100', `row(); put(meadow.x, meadow.z - 90, 0, 0.08, 6); go();`, T(40)],
  // a burst out of a body 3 m up, 8 m before her: caught just as they land (DROPS.fly: 36 steps)
  ['land', `clear(); put(meadow.x, meadow.z, 0, 0.25, 6); go(); const s = game.sim, L = s.loot, by = { x: meadow.x, y: s.hero.y, z: meadow.z + 8, r: 1.2, h: 3 }; for (let i = 0; i < 5; i++) s.drops.item(window.thing(i, i + 1), by); s.drops.card('naga', by); s.drops.cube(4, by);`, T(39)],
  ['land-late', `clear(); put(meadow.x, meadow.z, 0, 0.25, 6); go(); const s = game.sim, L = s.loot, by = { x: meadow.x, y: s.hero.y, z: meadow.z + 8, r: 1.2, h: 3 }; for (let i = 0; i < 5; i++) s.drops.item(window.thing(i, i + 1), by); s.drops.card('naga', by); s.drops.cube(4, by);`, T(58)],
  // a blue thing by her feet, F: on its way to her, then its moment
  ['pull', `clear(); put(meadow.x, meadow.z, 0.5, 0.3, 4.2); byHer(window.thing(1, 3)); go(); setTimeout(() => game.input.pressed.add('KeyF'), 300);`, `(() => { const P = game.dropsView.pulls, p = P && P[0]; return (!P && !game.sim.drops.list.length && stop()) || (p && p.k > 0.45 && stop()); })()`],
  ['pick-blue', `clear(); put(meadow.x, meadow.z, 0.5, 0.3, 4.2); byHer(window.thing(1, 3)); go(); window.n0 = game.lootFx ? game.lootFx.count[3] : 0; window.f0 = null; setTimeout(() => game.input.pressed.add('KeyF'), 300);`, `(() => { const s = game.sim; if (!s.drops.list.length && window.f0 === null) window.f0 = s.tick; return window.f0 !== null && s.tick - window.f0 >= 18 && stop(); })()`],
  ['pick-gold', `clear(); put(meadow.x, meadow.z, 0.5, 0.3, 4.2); byHer(window.thing(0, 5)); go(); window.f0 = null; setTimeout(() => game.input.pressed.add('KeyF'), 300);`, `(() => { const s = game.sim; if (!s.drops.list.length && window.f0 === null) window.f0 = s.tick; return window.f0 !== null && s.tick - window.f0 >= 20 && stop(); })()`],
  ['pick-gold-late', `clear(); put(meadow.x, meadow.z, 0.5, 0.3, 4.2); byHer(window.thing(0, 5)); go(); window.f0 = null; setTimeout(() => game.input.pressed.add('KeyF'), 300);`, `(() => { const s = game.sim; if (!s.drops.list.length && window.f0 === null) window.f0 = s.tick; return window.f0 !== null && s.tick - window.f0 >= 70 && stop(); })()`],
];
for (const [name, set, when] of shots) {
  if (ONLY.length && !ONLY.some(o => name.startsWith(o))) continue;
  await page.evaluate(set);
  await page.waitForFunction(when, null, { timeout: +(process.env.WAIT || 240000), polling: 'raf' }).catch(() => console.log(name, ': the moment did not come'));
  await page.waitForTimeout(1500);
  const file = `${OUT}/lootfx-${name}${NIGHT ? '-night' : ''}.jpg`;
  await page.screenshot({ path: file, type: 'jpeg', quality: 86, timeout: 240000 });
  const st = await page.evaluate(() => {
    const g = window.game, L = g.lootFx, v = g.dropsView;
    return { tick: g.sim.tick - window.t0, drops: g.sim.drops.list.length, drawn: v.of.size, pulls: v.pulls ? v.pulls.length : '-', moments: L ? L.count.join('') : '-', call: L && !L.call.el.hidden ? L.call.name.textContent : '', edge: L ? L.edge.el.style.opacity : '' };
  });
  console.log('shot', name, JSON.stringify(st));
}
console.log(errs.length ? 'errors:\n' + errs.join('\n') : 'no errors');
await browser.close();
