// Pictures of the healer for an agent with no browser of the owner's (see shots.mjs for how a headless Chrome draws
// the game): the cards of the start screen, her model from the front, her bolt in flight and as it lands (from
// behind her and from her side), the quick heal, the great heal being gathered and landing, the renewal, the shield
// whole and struck, the cleansing's wave, the sanctuary, the raising of her pet, a shield and a renewal on her pet;
// `sand-` the same off the runway, on bright sand.  shot-healer-<name>.jpg in the folder given (or the current one).
// The page's clock is led by the frames here (one step of the Sim a frame, or `SLOW` of them): a moment is caught
// exactly, however slowly the software draws.
//   1. the game's server:   MAP=world node serve.js            (in the game's folder)
//      (MAP=world: these pictures stand on the old world's places; the plain server plays the island)
//   2. this script:         PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/healer-shots.mjs [folder] [the beginnings of the pictures' names: only those]
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = process.env.URL || 'http://127.0.0.1:8092/';
const OUT = process.argv[2] || '.', ONLY = process.argv.slice(3);
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errs = [];
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('ReadPixels')) errs.push(m.text().slice(0, 200)); });
page.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 300)));
await page.addInitScript(() => {
  try { localStorage.setItem('gtamid.gfx', 'high'); localStorage.setItem('gtamid.lang', 'ru'); } catch {}
  const raf = window.requestAnimationFrame.bind(window);
  let fake = 0, lastReal = -1;
  window.SLOW = 0;
  window.requestAnimationFrame = cb => raf(real => { if (real !== lastReal) { fake += window.SLOW ? (window.SLOW * 1000) / 60 + 0.01 : Math.min(100, real - Math.max(0, lastReal)); lastReal = real; } cb(fake); });
});
await page.goto(URL, { waitUntil: 'load' });
await page.waitForFunction(() => window.game, null, { timeout: 180000 });
await page.evaluate(async () => {
  const g = window.game, s = g.sim, W = s.world, F = W.decor.airfield;
  const { setClass } = await import(new URL('../shared/classes.js', [...document.scripts].find(o => o.type === 'module' && o.src).src).href);
  const hide = document.head.appendChild(document.createElement('style'));
  window.words = on => (hide.textContent = on ? '' : '#start, #classes, #classNote, #keys { visibility: hidden }'); // (a picture of a stopped game shows the game, not the words over it)
  s.raid.next = Infinity;
  s.life = Infinity;
  s.monsters.packs = [];
  window.X = F.x + 30;
  window.Z = F.z;
  window.H = () => s.hero;
  // her fight begins anew on the runway (`DX` m aside of it: on the sand), the camera behind her looking along +z:
  // the healer, whole (or with `hp` health), her mana full, her spells ready, nobody about, nothing of hers in the world
  window.fresh = (pitch = 0.25, camYaw = 0, hp = 0) => {
    window.words(false);
    window.SLOW = 1;
    g.input.locked = true;
    g.input.held.clear();
    g.input.pressed.clear();
    s.monsters.loose = [];
    s.monsters.near.length = 0;
    s.pet.it = null;
    s.loot.sum();
    Object.assign(s.healer, { bolts: [], renews: [], wards: [], haven: null });
    const h = s.hero, x0 = window.X, z0 = window.Z + (window.DX || 0);
    if (h.cls !== 'healer') setClass(s, 'healer');
    Object.assign(h, { inCar: false, x: x0, z: z0, y: W.surfaceAt(x0, z0), vx: 0, vz: 0, vy: 0, air: false, yaw: 0, safe: 0, hp: hp || s.loot.hpMax, calm: -600, dead: 0, mp: 100, dashCd: 0, swing: -1, swingCd: 0, spell: null, rush: null, combo: 0 });
    for (const k in h.cds) h.cds[k] = 0;
    g.cam.yaw = camYaw;
    g.cam.pitch = pitch;
    window.n0 = s.told;
    window.t0 = s.tick;
  };
  // strong creatures that do not hurt and do not move, at places before her, looking at her
  window.foes = (kind, at) => at.map(([dx, dz]) => { const h = s.hero, m = s.monsters.add(kind, h.x + dx, h.z + dz, { home: { x: h.x + dx, z: h.z + dz }, hp: 50 }); m.dmg = 0; m.yaw = Math.PI; s.monsters.afflict(m, 'stun', 600); return m; });
  // her pet, `dx` m to her right, with this share of its health (0: fallen)
  window.pet = (dx, share) => { const h = s.hero, p = (s.pet.it = s.pet.make('wolf', { x: h.x - dx, y: h.y, z: h.z + 1, yaw: 0 })); p.lvl = 20; s.pet.grow(p); p.hp = p.max * share; if (!share) s.pet.hurt(1e9); return p; };
  // a key pressed once, when the game runs and `ready()` says so
  window.press = (code, ready = () => true) => { clearInterval(window.cast); window.cast = setInterval(() => { if (!g.input.locked || !ready()) return; g.input.pressed.add(code); clearInterval(window.cast); }, 30); };
  window.stop = () => !(g.input.locked = false); // the page's own pause: what is seen stays
  window.told = (kind, ticks = 1) => { const e = s.events.findLast(o => o.kind === kind && o.n > window.n0); return e && s.tick - e.tick >= ticks; }; // (since this picture's fight began)
  window.near = n => s.monsters.near.length >= n;
});
// [its name, what sets it up, the moment it waits for (it stops the game there), the camera's yaw for the picture]
const bolt = far => `fresh(0.2); foes('yeti', [[0, ${far}]]); press('Mouse0', () => near(1));`;
const flies = `(() => { const b = game.sim.healer.bolts[0]; return b && b.flown > 5 && stop(); })()`;
const lands = `(() => { const s = game.sim, b = s.monsters.hits.at(-1); return b && b.kind === 'bolt' && b.tick >= window.t0 && s.tick - b.tick >= 1 && stop(); })()`;
const shots = [
  ['cards', `fresh(0.1); H().yaw = Math.PI; stop(); words(true);`, 'true'],
  ['front', `fresh(0.08); H().yaw = Math.PI;`, `game.sim.tick - window.t0 > 20 && stop()`],
  ['cast', bolt(14), `(() => { const h = H(); return h.swing / h.cast > 0.45 && stop(); })()`, 2.2],
  ['bolt', bolt(16), flies],
  ['bolt-hit', bolt(12), lands],
  ['bolt-side', bolt(12), flies, 1.4],
  ['bolt-hit-side', bolt(12), lands, 1.4],
  ['mend', `fresh(0.25, 0, 120); press('Mouse2');`, `told('heal', 8) && stop()`],
  ['mend-late', `fresh(0.25, 0, 120); press('Mouse2');`, `told('heal', 26) && stop()`],
  ['grace-cast', `fresh(0.3, 0, 100); press('KeyE');`, `(() => { const h = H(); return h.spell && h.spell.kind === 'grace' && h.spell.t > 1.1 && stop(); })()`],
  ['grace', `fresh(0.3, 0, 100); pet(2.5, 0.5); press('KeyE');`, `told('heal', 10) && stop()`],
  ['renew', `fresh(0.3, 0, 200); press('KeyR');`, `(() => { const r = game.sim.healer.renews[0]; return r && r.left < 8.6 && stop(); })()`],
  ['ward', `fresh(0.22); press('Digit1');`, `(() => { const w = game.sim.healer.wards[0]; return w && w.left < 7.2 && stop(); })()`],
  ['ward-hit', `fresh(0.22); foes('orc', [[0, 2.2]]); press('Digit1'); window.hit = 0;`, `(() => { const L = game.sim.healer, w = L.wards[0]; if (w && w.left < 7.4 && !window.hit) (L.ward('hero', 60), (window.hit = game.sim.tick)); return window.hit && game.sim.tick - window.hit >= 3 && stop(); })()`],
  ['ward-break', `fresh(0.22); foes('orc', [[0, 2.2]]); press('Digit1'); window.hit = 0;`, `(() => { const L = game.sim.healer, w = L.wards[0]; if (w && w.left < 7.6 && !window.hit) (L.ward('hero', 600), (window.hit = game.sim.tick)); return window.hit && game.sim.tick - window.hit >= 6 && stop(); })()`],
  ['purge', `fresh(0.4); foes('wolf', [[0, 4], [3, 2.5], [-3.5, 1.5], [2, -3]]); press('Digit2', () => near(4));`, `told('purge', 14) && stop()`],
  ['haven', `fresh(0.45); foes('wolf', [[0, 7.5]]); press('Digit4');`, `(() => { const v = game.sim.healer.haven; return v && v.t > 1.6 && stop(); })()`],
  ['haven-side', `fresh(0.3); press('Digit4');`, `(() => { const v = game.sim.healer.haven; return v && v.t > 1.6 && stop(); })()`, 1.2],
  ['kept', `fresh(0.3, 0, 60); press('Digit4'); window.hit = 0;`, `(() => { const s = game.sim, v = s.healer.haven; if (v && v.t > 0.8 && !window.hit) { s.hero.dodge = 0; s.monsters.strike('hero', 1e6); window.hit = s.tick; } return window.hit && s.tick - window.hit >= 14 && stop(); })()`],
  ['raise', `fresh(0.3); pet(3, 0); press('Digit3');`, `told('raised', 12) && stop()`],
  ['pet', `fresh(0.3); pet(3, 0.4); press('Digit1'); setTimeout(() => press('KeyR'), 1500);`, `(() => { const L = game.sim.healer; return L.wards.some(o => o.who === 'pet') && L.renews.some(o => o.who === 'pet' && o.left < 9) && stop(); })()`],
  ['dash', `fresh(0.3); game.input.held.add('KeyW'); press('KeyQ');`, `(() => { const h = H(); return h.rush && h.rush.left < 0.08 && stop(); })()`],
  ['sand-bolt', bolt(16), flies],
  ['sand-bolt-hit', bolt(12), lands],
  ['sand-mend', `fresh(0.25, 0, 120); press('Mouse2');`, `told('heal', 8) && stop()`],
  ['sand-ward', `fresh(0.22); press('Digit1');`, `(() => { const w = game.sim.healer.wards[0]; return w && w.left < 7.2 && stop(); })()`],
  ['sand-haven', `fresh(0.45); press('Digit4');`, `(() => { const v = game.sim.healer.haven; return v && v.t > 1.6 && stop(); })()`],
  ['sand-purge', `fresh(0.4); foes('wolf', [[0, 4], [3, 2.5]]); press('Digit2', () => near(2));`, `told('purge', 14) && stop()`],
];
for (const [name, set, when, yaw] of shots) {
  if (ONLY[0] && !ONLY.some(o => name.startsWith(o))) continue;
  await page.setViewportSize(name === 'cards' ? { width: 1920, height: 1080 } : { width: 960, height: 540 }); // (the cards: as on the owner's screen)
  await page.evaluate(`window.DX = ${name.startsWith('sand') ? 45 : 0}; ${set}`);
  await page.waitForFunction(when, null, { timeout: 180000 }).catch(() => console.log(name, ': the moment did not come'));
  if (yaw != null) await page.evaluate(y => { window.game.cam.yaw = y; }, yaw);
  await page.waitForTimeout(1800);
  await page.screenshot({ path: `${OUT}/shot-healer-${name}.jpg`, type: 'jpeg', quality: 85 });
  const st = await page.evaluate(() => { const g = window.game, s = g.sim, h = s.hero, L = s.healer; return { tick: s.tick - window.t0, cls: h.cls, hp: Math.round(h.hp), bolts: L.bolts.length, wards: L.wards.length, renews: L.renews.length, haven: !!L.haven, last: s.events.at(-1) && s.events.at(-1).kind, spells: document.getElementById('spells').textContent.slice(-40) }; });
  console.log(name, JSON.stringify(st));
}
console.log('errors:', errs.length, errs.slice(0, 5));
await browser.close();
