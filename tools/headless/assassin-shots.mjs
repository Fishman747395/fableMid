// Pictures of the assassin for an agent with no browser of the owner's (see shots.mjs for how a headless Chrome draws
// the game): her model from the front, the three cards of the start screen, a dagger's trail and the marks over a
// creature, she unseen, the blow out of the shadow, the shadow step's streak, the smoke's cloud, the finisher's
// burst, the sign of the mark of death and its end, her poisoned daggers.  shot-assassin-<name>.jpg in the folder
// given (or the current one).
//   1. the game's server:   MAP=world node serve.js            (in the game's folder)
//      (MAP=world: these pictures stand on the old world's places; the plain server plays the island)
//   2. this script:         PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/assassin-shots.mjs [folder] [a part of the pictures' names: only those]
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
  const hide = document.head.appendChild(document.createElement('style'));
  window.words = on => (hide.textContent = on ? '' : '#start, #classes, #classNote, #keys { visibility: hidden }'); // (a picture of a stopped game shows the game, not the words over it)
  s.raid.next = Infinity;
  s.life = Infinity;
  s.monsters.packs = [];
  window.X = F.x + 30;
  window.Z = F.z;
  // her fight begins anew on the runway, the camera behind her looking along +z: the assassin, her mana full, her
  // spells ready, nobody about, nothing of hers in the world
  window.fresh = (pitch = 0.2, camYaw = 0) => {
    window.words(false);
    g.input.held.clear();
    s.monsters.loose = [];
    s.monsters.near.length = 0;
    s.assassin.smokes.length = 0;
    s.assassin.doom = null;
    g.classPick.pick('assassin');
    const h = s.hero;
    Object.assign(h, { inCar: false, x: window.X, z: window.Z, y: W.surfaceAt(window.X, window.Z), vx: 0, vz: 0, yaw: 0, safe: 0, hp: s.loot.hpMax, dead: 0, mp: 100, dashCd: 0, swing: -1, swingCd: 0, spell: null, rush: null, unseen: 0, venom: 0 });
    for (const k in h.cds) h.cds[k] = 0;
    g.cam.yaw = camYaw;
    g.cam.pitch = pitch;
    g.input.locked = true;
    window.n0 = s.told;
    window.t0 = s.tick;
  };
  // strong creatures that do not hurt and do not move, at places before her, looking at her
  window.foes = (kind, at, marks = 0) => at.map(([dx, dz]) => { const m = s.monsters.add(kind, window.X + dx, window.Z + dz, { home: { x: window.X + dx, z: window.Z + dz }, hp: 50 }); m.dmg = 0; m.yaw = Math.PI; m.marks = marks; m.markT = 600; s.monsters.afflict(m, 'stun', 600); return m; });
  // a key pressed once, when the game runs and `ready()` says so
  window.press = (code, ready = () => true) => { clearInterval(window.cast); window.cast = setInterval(() => { if (!g.input.locked || !ready()) return; g.input.pressed.add(code); clearInterval(window.cast); }, 30); };
  window.stop = () => !(g.input.locked = false); // the page's own pause: what is seen stays
  window.told = (kind, ticks = 1) => { const e = s.events.findLast(o => o.kind === kind && o.n > window.n0); return e && s.tick - e.tick >= ticks; }; // (since this picture's fight began)
  window.here = () => s.monsters.near.length >= 1;
});
const shots = [
  // the start screen with its cards; then she is the assassin, seen from the front (she looks at the camera)
  ['cards', () => { window.fresh(0.1); window.game.sim.hero.yaw = Math.PI; window.stop(); window.words(true); }, 2.5],
  ['front', () => { window.fresh(0.08); window.game.sim.hero.yaw = Math.PI; }, 3],
  ['stab', () => { window.fresh(0.2); window.foes('yeti', [[0, 2.7]], 2); window.press('Mouse0', window.here); }, 1.5,
    () => { const h = window.game.sim.hero; return h.swing / h.cast > 0.45 && window.stop(); }],
  ['marks', () => { window.fresh(0.22); window.foes('orc', [[-2.2, 5]], 3); window.foes('yeti', [[1.5, 5]], 5); window.foes('wolf', [[0, 9]], 1); }, 2.5, () => window.game.sim.tick - window.t0 > 40 && window.stop()],
  ['unseen', () => { window.fresh(0.15, 0.5); window.foes('wolf', [[0, 9]]); window.press('Digit1'); }, 1.5, () => window.game.sim.hero.unseen > 0 && window.told('stealth', 30) && window.stop()],
  ['ambush', () => { window.game.input.locked = true; window.game.sim.hero.z += 6.6; window.press('Mouse0'); }, 1.5,
    () => { const H = window.game.sim.monsters.hits; return H.length && H.at(-1).crit && window.game.sim.tick - H.at(-1).tick >= 2 && window.stop(); }],
  ['step', () => { window.fresh(0.3); window.foes('yeti', [[0, 11]]); window.press('Mouse2', window.here); }, 2.5, () => window.told('shadow', 1) && window.stop() && (window.game.cam.yaw = 2.3)],
  ['smoke', () => { window.fresh(0.35); window.foes('wolf', [[0, 3.5], [3, 2], [-3, 1], [1.5, -3]]); window.press('KeyR', window.here); }, 1.5, () => { const c = window.game.sim.assassin.smokes[0]; return c && c.t > 1.5 && window.stop(); }],
  ['smoke-out', () => { window.fresh(0.3); window.foes('wolf', [[0, 3.5], [3, 2], [-3, 1], [1.5, -3]]); window.press('KeyR', window.here); }, 1.5,
    () => { const g = window.game, c = g.sim.assassin.smokes[0]; if (c) g.input.held.add('KeyS'); return c && c.t > 2 && window.stop(); }],
  ['finisher', () => { window.fresh(0.2); window.foes('yeti', [[0, 2.7]], 5); window.press('KeyE', window.here); }, 1.5, () => window.told('finisher', 3) && window.stop()],
  ['finisher-1', () => { window.fresh(0.2); window.foes('yeti', [[0, 2.7]], 1); window.press('KeyE', window.here); }, 1.5, () => window.told('finisher', 3) && window.stop()],
  ['doom', () => { window.fresh(0.2); window.foes('orc', [[0, 6]], 2); window.press('Digit3', window.here); }, 1.5, () => { const d = window.game.sim.assassin.doom; return d && d.left < 4.5 && window.stop(); }],
  ['doom-end', () => { const s = window.game.sim; s.monsters.damage(s.monsters.near[0], 300, 'hero'); s.assassin.doom.left = 0.05; window.game.input.locked = true; }, 1.5, () => window.told('doomEnd', 6) && window.stop()],
  ['poison', () => { window.fresh(0.2); window.foes('yeti', [[0, 2.7]]); window.press('Digit2', window.here); setTimeout(() => window.press('Mouse0'), 900); }, 1.5,
    () => { const h = window.game.sim.hero; return h.venom > 0 && h.swing / h.cast > 0.45 && window.stop(); }],
];
for (const [name, set, secs, when] of shots) {
  if (!name.includes(ONLY)) continue;
  await page.setViewportSize(name === 'cards' ? { width: 1920, height: 1080 } : { width: 960, height: 540 }); // (the cards: as on the owner's screen)
  await page.evaluate(set);
  if (when) await page.waitForFunction(when, null, { timeout: 60000 }).catch(() => console.log(name, ': the moment did not come'));
  await page.waitForTimeout(secs * 1000);
  await page.screenshot({ path: `${OUT}/shot-assassin-${name}.jpg`, type: 'jpeg', quality: 80 });
  const st = await page.evaluate(() => { const g = window.game, s = g.sim, h = s.hero; return { tick: s.tick, cls: h.cls, unseen: +h.unseen.toFixed(1), spells: document.getElementById('spells').textContent.slice(0, 60), foe: document.getElementById('foe').textContent, smokes: s.assassin.smokes.length, doom: !!s.assassin.doom, marks: s.monsters.near.map(m => m.marks).join(), hits: s.monsters.hits.slice(-3).map(b => b.kind + ':' + Math.round(b.dmg) + (b.crit ? '!' : '')) }; });
  console.log(name, JSON.stringify(st));
}
console.log('errors:', errs.length, errs.slice(0, 5));
await browser.close();
