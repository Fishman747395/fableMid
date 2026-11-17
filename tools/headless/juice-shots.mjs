// Pictures of the juice of a blow (client/juice-fx.js, numbers.js, kills.js; the creatures thrown: shared/knock.js; her
// plunge: shared/aerial.js), one each at its best moment, for an agent with no browser of the owner's: the star of a
// heavy cut, a wolf thrown up and turning over, the ring where it comes down, a critical blow's cyan star and its
// number, her plunge diving and landing (the shock ring), the numbers of a storm, a heal's green number, the ribbon of
// the assassin's dagger, the streak of an arrow, the count of kills. <name>.jpg in the folder given (or the current one).
//   1. the game's server:   MAP=world node serve.js            (in the game's folder; PORT=… for another port, then URL=…)
//      (MAP=world: these pictures stand on the old world's places; the plain server plays the island)
//   2. this script:         PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/juice-shots.mjs [folder] [the beginnings of the pictures' names, with commas: only those]
// As blow-shots.mjs: the game runs on a made clock, one step of the Sim a frame, and a moment is caught to the step;
// the picture is taken with the game paused there (what is drawn stands as it was).
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = process.env.URL || 'http://127.0.0.1:8092/';
const OUT = process.argv[2] || '.', ONLY = (process.argv[3] || '').split(',');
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
  const { setLevel } = await import(new URL('../shared/progress.js', [...document.scripts].find(o => o.type === 'module' && o.src).src).href);
  document.head.appendChild(document.createElement('style')).textContent = '#start, #classes, #classNote, #keys { visibility: hidden }';
  s.raid.next = Infinity;
  s.life = Infinity;
  s.monsters.packs = [];
  setLevel(s, 30); // (her spells open)
  window.X = F.x + 30;
  window.Z = F.z;
  window.SLOW = 1;
  window.fresh = (cls, pitch = 0.25, camYaw = 0) => {
    g.input.locked = true;
    g.input.held.clear();
    g.input.pressed.clear();
    s.monsters.loose = [];
    s.archer.arrows.length = s.archer.traps.length = s.archer.rains.length = 0;
    const h = s.hero, x0 = window.X, z0 = window.Z;
    Object.assign(h, { inCar: false, x: x0, z: z0, y: W.surfaceAt(x0, z0), vx: 0, vz: 0, vy: 0, air: false, yaw: 0, safe: 0, hp: s.loot.hpMax, dead: 0, mp: 100, dashCd: 0, swing: -1, swingCd: 0, spell: null, rush: null, combo: 0, chainT: 99, quiver: 0, dodge: 99, plunge: false, calm: 99 });
    if (h.cls !== cls) setClass(s, cls);
    for (const k in h.cds) h.cds[k] = 0;
    g.cam.yaw = camYaw;
    g.cam.pitch = pitch;
    window.t0 = s.tick;
  };
  // creatures that do not hurt, at places from her, stunned (they stand for the picture; a blow still throws them)
  window.foes = (kind, at, hp = 50) => at.map(([dx, dz]) => { const m = s.monsters.add(kind, window.X + dx, window.Z + dz, { home: { x: window.X + dx, z: window.Z + dz }, hp }); m.dmg = 0; m.yaw = Math.PI; s.monsters.afflict(m, 'stun', 600); return m; });
  window.press = (code, ready = () => true) => { clearInterval(window.cast); window.cast = setInterval(() => { if (!g.input.locked || s.tick - window.t0 < 40 || !ready()) return; g.input.pressed.add(code); clearInterval(window.cast); }, 15); };
  // her plunge: a jump, then her blow as she falls
  window.plunge = () => { window.press('Space'); clearInterval(window.dive); window.dive = setInterval(() => { const h = s.hero; if (h.air && h.vy <= 0 && !h.plunge) { g.input.pressed.add('Mouse0'); clearInterval(window.dive); } }, 5); };
  window.stop = () => !(g.input.locked = false);
  window.H = () => s.hero;
  window.near = n => s.monsters.near.length >= n;
  window.hitNow = (kind, ticks = 1) => { const b = s.monsters.hits.at(-1); return b && b.tick >= window.t0 + 40 && (!kind || b.kind === kind) && s.tick - b.tick >= ticks; };
});
const heavy = `fresh('blade', 0.22, 0); window.W1 = foes('wolf', [[0, 2.6]])[0]; H().combo = 1; H().chainT = 0.3; press('Mouse0', () => near(1));`;
// [name, what is set, the moment waited for, camera yaw at the picture (or null)]
const shots = [
  ['heavy-star', heavy, `hitNow('heavy', 1) && stop()`],
  ['heavy-star-side', heavy, `hitNow('heavy', 2) && stop()`, -1.3],
  ['thrown-air', heavy, `(() => { const m = window.W1; return m.knock && m.knock.air && m.lift > 1.6 && stop(); })()`, -1.3],
  ['thrown-land', heavy, `(() => { const m = window.W1; return !m.knock && m.down > 0 && m.down < 0.5 && stop(); })()`, -1.3],
  ['plunge-dive', `fresh('blade', 0.3, -1.2); foes('orc', [[0, 2.2], [1.6, -1.2], [-1.8, -0.6]]); plunge();`, `(() => { const h = H(); return h.plunge && h.y - game.sim.world.surfaceAt(h.x, h.z) < 1.2 && stop(); })()`],
  ['plunge-slam', `fresh('blade', 0.35, -1.2); foes('wolf', [[0, 2.2], [1.6, -1.2], [-1.8, -0.6]]); plunge();`, `(() => { const e = game.sim.events.at(-1); return e && e.kind === 'slam' && e.tick > window.t0 && game.sim.tick - e.tick >= 2 && stop(); })()`],
  ['plunge-slam-late', `fresh('blade', 0.35, -1.2); foes('wolf', [[0, 2.2], [1.6, -1.2], [-1.8, -0.6]]); plunge();`, `(() => { const e = game.sim.events.at(-1); return e && e.kind === 'slam' && e.tick > window.t0 && game.sim.tick - e.tick >= 9 && stop(); })()`],
  ['archer-plunge', `fresh('archer', 0.35, -1.2); foes('wolf', [[0, 2.2], [1.6, -1.2]]); plunge();`, `(() => { const e = game.sim.events.at(-1); return e && e.kind === 'slam' && e.tick > window.t0 && game.sim.tick - e.tick >= 3 && stop(); })()`],
  ['storm-numbers', `fresh('blade', 0.4); foes('wolf', [[0, 3], [2.6, 1], [-2.6, 0.5], [0.5, -3]], 5000); press('KeyE', () => near(4));`, `(() => { const h = H(); return h.spell && h.spell.kind === 'storm' && h.spell.t >= 0.95 && stop(); })()`],
  ['heal-number', `fresh('healer', 0.3); H().hp = 120; press('Mouse2');`, `game.fightFx.numbers.some(n => n.kind === 'heal') && game.sim.tick - window.t0 > 52 && stop()`],
  ['assassin-ribbon', `fresh('assassin', 0.25, -0.5); foes('orc', [[0, 2]], 5000); press('Mouse0', () => near(1));`, `(() => { const h = H(); return h.swing >= 0 && h.swing / h.cast >= 0.8 && stop(); })()`],
  ['warlock-ribbon', `fresh('warlock', 0.25, -0.6); foes('orc', [[0, 9]], 5000); press('Mouse0', () => near(1));`, `(() => { const h = H(); return h.swing >= 0 && h.swing / h.cast >= 0.75 && stop(); })()`],
  ['archer-streak', `fresh('archer', 0.12, -1.35); foes('yeti', [[0, 18]], 5000); press('Mouse0', () => near(1));`, `(() => { const a = game.sim.archer.arrows[0]; return a && a.flown > 7 && stop(); })()`, -0.75],
  ['archer-aimed-throw', `fresh('archer', 0.15, 0); window.W1 = foes('wolf', [[0, 9]], 50)[0]; press('Mouse2', () => near(1));`, `(() => { const m = window.W1; return m.knock && m.knock.air && m.lift > 1.2 && stop(); })()`, -1.2],
  // (a critical blow: her ring makes every blow one; last, it stays on her)
  ['crit-star', `fresh('blade', 0.22); game.sim.loot.take({ slot: 4, tier: 3, lv: 10, v: 100, af: [] }); foes('orc', [[0, 2.4]], 5000); press('Mouse0', () => near(1));`, `hitNow('slash', 1) && stop()`],
  ['kills', `fresh('blade', 0.3); foes('wolf', [[0, 3], [2, 3], [-2, 3]], 1).forEach((m, i) => setTimeout(() => game.sim.monsters.damage(m, 1e9, 'hero'), 900 + i * 150));`, `game.kills.n >= 3 && game.kills.pop > 0.15 && stop()`],
];
for (const [name, set, when, yaw] of shots) {
  if (ONLY[0] && !ONLY.some(o => name.startsWith(o))) continue;
  await page.evaluate(set);
  await page.waitForFunction(when, null, { timeout: +(process.env.WAIT || 120000) }).catch(() => console.log(name, ': the moment did not come'));
  if (yaw != null) await page.evaluate(y => { window.game.cam.yaw = y; }, yaw);
  await page.waitForTimeout(1800);
  await page.screenshot({ path: `${OUT}/${name}.jpg`, type: 'jpeg', quality: 85 });
  const st = await page.evaluate(() => { const g = window.game, s = g.sim, h = s.hero, J = g.juice; return { tick: s.tick - window.t0, cls: h.cls, plunge: h.plunge, stars: J.stars.filter(o => o.mesh.visible).length, rings: J.rings.filter(o => o.mesh.visible).length, ribbon: J.ribbon.mesh.visible, streaks: J.streaks.filter(o => o.visible).length, numbers: g.fightFx.numbers.length, kills: g.kills.n, thrown: s.monsters.near.filter(m => m.knock).length, hold: +J.hold.toFixed(3) }; });
  console.log(name, JSON.stringify(st));
}
console.log('errors:', errs.length, errs.slice(0, 5));
await browser.close();
