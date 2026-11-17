// Pictures of the archer for an agent with no browser of the owner's (see shots.mjs for how a headless Chrome draws
// the game): her model from the front and walking, an arrow in flight, the aimed shot's line, a trap set, a rain
// falling, the piercing arrow.  shot-<name>.jpg in the folder given (or the current one).
//   1. the game's server:   MAP=world node serve.js            (in the game's folder)
//      (MAP=world: these pictures stand on the old world's places; the plain server plays the island)
//   2. this script:         PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/archer-shots.mjs [folder] [a part of the pictures' names: only those]
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = process.env.URL || 'http://127.0.0.1:8092/';
const OUT = process.argv[2] || '.', ONLY = process.argv[3] || '';
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errs = [];
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('ReadPixels')) errs.push(m.text().slice(0, 200)); });
page.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 300)));
await page.addInitScript(() => { try { localStorage.setItem('gtamid.gfx', 'high'); localStorage.setItem('gtamid.lang', 'ru'); } catch {} });
await page.goto(URL, { waitUntil: 'load' });
await page.waitForFunction(() => window.game, null, { timeout: 180000 });
await page.evaluate(() => {
  const g = window.game, s = g.sim, W = s.world, F = W.decor.airfield;
  g.input.locked = true;
  document.head.appendChild(document.createElement('style')).textContent = '#start { visibility: hidden }'; // (a picture of a stopped game shows the game, not the words over it)
  s.raid.next = Infinity;
  s.life = Infinity;
  s.monsters.packs = [];
  window.X = F.x + 30;
  window.Z = F.z;
  // her fight begins anew on the runway, the camera behind her looking along +z: her mana full, her spells ready, nobody about
  window.fresh = (pitch = 0.2, camYaw = 0) => {
    g.input.locked = true;
    g.input.held.clear();
    s.monsters.loose = [];
    s.archer.arrows.length = s.archer.traps.length = s.archer.rains.length = 0;
    const h = s.hero;
    Object.assign(h, { inCar: false, x: window.X, z: window.Z, y: W.surfaceAt(window.X, window.Z), vx: 0, vz: 0, yaw: 0, safe: 0, hp: s.loot.hpMax, dead: 0, mp: 100, dashCd: 0, swing: -1, swingCd: 0, spell: null, rush: null });
    for (const k in h.cds) h.cds[k] = 0;
    g.cam.yaw = camYaw;
    g.cam.pitch = pitch;
  };
  // strong creatures that do not hurt and do not move, at places before her
  window.foes = (kind, at) => at.map(([dx, dz]) => { const m = s.monsters.add(kind, window.X + dx, window.Z + dz, { home: { x: window.X + dx, z: window.Z + dz }, hp: 50 }); m.dmg = 0; m.yaw = Math.PI; s.monsters.afflict(m, 'stun', 600); return m; });
  // a key pressed once, when the game runs and `ready()` says so
  window.press = (code, ready = () => true) => { clearInterval(window.cast); window.cast = setInterval(() => { if (!g.input.locked || !ready()) return; g.input.pressed.add(code); clearInterval(window.cast); }, 30); };
  window.stop = () => !(g.input.locked = false); // the page's own pause: what is seen stays
});
const shots = [
  // the choice of a class makes her the archer; seen from the front (she looks at the camera), then walking away from it
  ['class', () => { window.fresh(0.1); window.game.classPick.pick('archer'); }, 2, () => window.game.sim.hero.cls === 'archer'],
  ['front', () => { window.fresh(0.08); window.game.sim.hero.yaw = Math.PI; }, 3],
  ['walk', () => { window.fresh(0.15, 0.6); window.game.input.held.add('KeyW'); }, 2.5],
  ['shot', () => { window.fresh(0.18); window.foes('yeti', [[0, 16]]); window.press('Mouse0', () => window.game.sim.monsters.near.length >= 1); }, 0.2,
    () => { const a = window.game.sim.archer.arrows[0]; return a && a.flown > 6 && window.stop(); }],
  ['shot-hit', () => { window.from = window.game.sim.monsters.struck; window.game.input.locked = true; }, 0.2,
    () => { const g = window.game, H = g.sim.monsters.hits; return g.sim.monsters.struck > window.from && g.sim.tick - H.at(-1).tick >= 5 && window.stop(); }],
  ['aimed', () => { window.fresh(0.2); window.foes('orc', [[0, 22]]); window.press('Mouse2', () => window.game.sim.monsters.near.length >= 1); }, 0.2,
    () => { const h = window.game.sim.hero; return h.spell && h.spell.kind === 'aimed' && h.spell.t > 0.9 && window.stop(); }],
  ['trap', () => { window.fresh(0.35); window.press('Digit1'); setTimeout(() => { const h = window.game.sim.hero; h.z -= 4; }, 600); }, 2.5],
  ['rain', () => { window.fresh(0.3); window.foes('wolf', [[0, 11], [2.5, 12.5], [-2.5, 10], [1, 9]]); window.press('KeyE', () => window.game.sim.monsters.near.length >= 4); }, 0.2,
    () => { const r = window.game.sim.archer.rains[0]; return r && r.t > 0.7 && window.stop(); }],
  ['pierce', () => { window.fresh(0.25); window.foes('orc', [[0, 7], [0.4, 11], [-0.3, 15]]); window.press('KeyR', () => window.game.sim.monsters.near.length >= 3); }, 0.2,
    () => { const a = window.game.sim.archer.arrows.find(o => o.kind === 'pierce'); return a && a.flown > 9 && window.stop(); }],
];
for (const [name, set, secs, when] of shots) {
  if (!name.includes(ONLY)) continue;
  await page.evaluate(set);
  if (when) await page.waitForFunction(when, null, { timeout: 60000 }).catch(() => console.log(name, ': the moment did not come'));
  await page.waitForTimeout(secs * 1000);
  await page.screenshot({ path: `${OUT}/shot-archer-${name}.jpg`, type: 'jpeg', quality: 80 });
  const st = await page.evaluate(() => { const g = window.game, s = g.sim, h = s.hero; return { tick: s.tick, cls: h.cls, spells: document.getElementById('spells').textContent, arrows: s.archer.arrows.length, traps: s.archer.traps.length, rains: s.archer.rains.length, hits: s.monsters.hits.slice(-3).map(b => b.kind + ':' + Math.round(b.dmg)) }; });
  console.log(name, JSON.stringify(st));
}
console.log('errors:', errs.length, errs.slice(0, 5));
await browser.close();
