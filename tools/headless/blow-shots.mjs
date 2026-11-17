// Pictures of every blow and spell of the blade and of the archer, one each at its best moment, for an agent with no
// browser of the owner's (see shots.mjs for how a headless Chrome draws the game): the blade's three cuts with their
// wave (from behind, from above, from her side), a blow that lands, the lunge, the storm, the phantom rush, the dash;
// the archer's shot of each element, the aimed shot drawn and flying, the rain, the piercing arrow, the trap set and
// sprung, the leap back, the quiver; `side-` the same seen from her side, `sand-` off the runway, on bright sand.
// <name>.jpg in the folder given (or the current one).
//   1. the game's server:   MAP=world node serve.js            (in the game's folder)
//      (MAP=world: these pictures stand on the old world's places; the plain server plays the island)
//   2. this script:         PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/blow-shots.mjs [folder] [the beginnings of the pictures' names, with commas: only those]
// The game runs here on a made clock, one step of the Sim a frame: a headless Chrome draws a few frames a second and
// the Sim would go on in jumps of six steps, past the moment wanted. So a moment is caught to the step, and the
// sparks and trails are drawn as at sixty frames a second. A picture takes about half a minute: ask for a dozen at
// a time (a call of an agent's shell lasts ten minutes at most, and what it leaves running is killed).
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
  document.head.appendChild(document.createElement('style')).textContent = '#start, #classes, #classNote, #keys { visibility: hidden }';
  s.raid.next = Infinity;
  s.life = Infinity;
  s.monsters.packs = [];
  window.X = F.x + 30;
  window.Z = F.z;
  window.SLOW = 1;
  window.fresh = (cls, pitch = 0.25, camYaw = 0) => {
    g.input.locked = true;
    g.input.held.clear();
    g.input.pressed.clear();
    s.monsters.loose = [];
    s.archer.arrows.length = s.archer.traps.length = s.archer.rains.length = 0;
    const h = s.hero;
    const x0 = window.X, z0 = window.Z + (window.DX || 0); Object.assign(h, { inCar: false, x: x0, z: z0, y: W.surfaceAt(x0, z0), vx: 0, vz: 0, vy: 0, air: false, yaw: 0, safe: 0, hp: s.loot.hpMax, dead: 0, mp: 100, dashCd: 0, swing: -1, swingCd: 0, spell: null, rush: null, combo: 0, chainT: 99, quiver: 0, dodge: 99 });
    if (h.cls !== cls) setClass(s, cls);
    for (const k in h.cds) h.cds[k] = 0;
    g.cam.yaw = camYaw;
    g.cam.pitch = pitch;
    window.t0 = s.tick;
  };
  window.foes = (kind, at, hp = 50) => at.map(([dx, dz]) => { const x0 = window.X, z0 = window.Z + (window.DX || 0), m = s.monsters.add(kind, x0 + dx, z0 + dz, { home: { x: x0 + dx, z: z0 + dz }, hp }); m.dmg = 0; m.yaw = Math.PI; s.monsters.afflict(m, 'stun', 600); return m; });
  window.press = (code, ready = () => true) => { clearInterval(window.cast); window.cast = setInterval(() => { if (!g.input.locked || s.tick - window.t0 < 40 || !ready()) return; g.input.pressed.add(code); clearInterval(window.cast); }, 15); };
  window.stop = () => !(g.input.locked = false);
  window.H = () => s.hero;
  window.near = n => s.monsters.near.length >= n;
});
const swingAt = p => `(() => { const h = H(); return h.swing >= 0 && h.swing / h.cast >= ${p} && stop(); })()`;
const chain = c => `fresh('blade', 0.3); H().combo = ${c - 1}; H().chainT = ${c ? 0.3 : 99}; press('Mouse0');`;
// [name, what is set, the moment waited for, camera yaw at the picture (or null)]
const shots = [
  ['blade-cut1', chain(0), swingAt(0.5)],
  ['blade-cut2', chain(1), swingAt(0.5)],
  ['blade-cut3', chain(2), swingAt(0.5)],
  ['blade-cut3-side', chain(2), swingAt(0.5), -1.2],
  ['blade-wave', chain(0), swingAt(0.78)],
  ['blade-wave-top', `fresh('blade', 1.25); press('Mouse0');`, swingAt(0.72)],
  ['blade-heavy-wave', chain(2), swingAt(0.8)],
  ['sand-blade-wave', chain(0), swingAt(0.78)],
  ['sand-blade-storm', `fresh('blade', 0.45); press('KeyE');`, `(() => { const h = H(); return h.spell && h.spell.kind === 'storm' && h.spell.t >= 0.66 && stop(); })()`],
  ['sand-archer-shot', `fresh('archer', 0.18); foes('yeti', [[0, 16]], 5000); press('Mouse0', () => near(1));`, `(() => { const a = game.sim.archer.arrows[0]; return a && a.flown > 6 && stop(); })()`],
  ['sand-archer-rain', `fresh('archer', 0.3); foes('wolf', [[0, 11], [2.5, 12.5]], 5000); press('KeyE', () => near(2));`, `(() => { const r = game.sim.archer.rains[0]; return r && r.t > 0.72 && stop(); })()`],
  ['side-archer-shot', `fresh('archer', 0.12); press('Mouse0');`, `(() => { const a = game.sim.archer.arrows[0]; return a && a.flown > 5 && stop(); })()`, -1.35],
  ['side-archer-ice', `fresh('archer', 0.12); H().quiver = 1; press('Mouse0');`, `(() => { const a = game.sim.archer.arrows[0]; return a && a.flown > 5 && stop(); })()`, -1.35],
  ['side-archer-venom', `fresh('archer', 0.12); H().quiver = 2; press('Mouse0');`, `(() => { const a = game.sim.archer.arrows[0]; return a && a.flown > 5 && stop(); })()`, -1.35],
  ['side-archer-aimedfly', `fresh('archer', 0.12); press('Mouse2');`, `(() => { const a = game.sim.archer.arrows.find(o => o.kind === 'aimed'); return a && a.flown > 6 && stop(); })()`, -1.35],
  ['side-archer-pierce', `fresh('archer', 0.12); foes('orc', [[0, 5]], 5000); press('KeyR', () => near(1));`, `(() => { const a = game.sim.archer.arrows.find(o => o.kind === 'pierce'); return a && a.flown > 9 && stop(); })()`, -1.35],
  ['side-archer-rain', `fresh('archer', 0.12); foes('wolf', [[0, 7], [1.5, 8]], 5000); press('KeyE', () => near(2));`, `(() => { const r = game.sim.archer.rains[0]; return r && r.t > 0.72 && stop(); })()`, -1.2],
  ['side-archer-leap', `fresh('archer', 0.12); press('Digit2');`, `(() => { const h = H(); return h.rush && h.rush.left <= 0.05 && stop(); })()`, -1.35],
  ['side-blade-lunge', `fresh('blade', 0.2); foes('orc', [[0, 4], [0.6, 7]], 5000); press('Mouse2', () => near(2));`, `(() => { const h = H(); return h.spell && h.spell.kind === 'lunge' && h.spell.t >= 0.15 && stop(); })()`, -1.35],
  ['side-blade-dash', `fresh('blade', 0.2); game.input.held.add('KeyW'); press('KeyQ');`, `(() => { const h = H(); return h.rush && h.rush.left <= 0.07 && stop(); })()`, -1.35],
  ['side-blade-phantom', `fresh('blade', 0.3); foes('orc', [[0, 6], [4, 7], [-4, 6.5]], 5000); press('KeyR', () => near(3));`, `(() => { const h = H(); return h.spell && h.spell.kind === 'phantom' && h.spell.n >= 3 && h.spell.t >= 0.3 && stop(); })()`, -0.8],
  ['blade-hit', `fresh('blade', 0.3); foes('orc', [[0, 2.4], [1.4, 2.2]], 5000); H().combo = 1; H().chainT = 0.3; press('Mouse0', () => near(2));`, `(() => { const h = H(); return game.sim.monsters.struck > 0 && h.swing / h.cast >= 0.66 && stop(); })()`],
  ['blade-lunge', `fresh('blade', 0.3); foes('orc', [[0, 4], [0.6, 7]], 5000); press('Mouse2', () => near(2));`, `(() => { const h = H(); return h.spell && h.spell.kind === 'lunge' && h.spell.t >= 0.15 && stop(); })()`],
  ['blade-storm', `fresh('blade', 0.45); foes('wolf', [[0, 3], [2.6, 1], [-2.6, 0.5], [0.5, -3]], 5000); press('KeyE', () => near(4));`, `(() => { const h = H(); return h.spell && h.spell.kind === 'storm' && h.spell.t >= 0.66 && stop(); })()`],
  ['blade-phantom', `fresh('blade', 0.4); foes('orc', [[0, 6], [4, 7], [-4, 6.5]], 5000); press('KeyR', () => near(3));`, `(() => { const h = H(); return h.spell && h.spell.kind === 'phantom' && h.spell.n >= 3 && h.spell.t >= 0.33 && stop(); })()`],
  ['blade-dash', `fresh('blade', 0.3); game.input.held.add('KeyW'); press('KeyQ');`, `(() => { const h = H(); return h.rush && h.rush.left <= 0.07 && stop(); })()`],
  ['archer-shot', `fresh('archer', 0.18); foes('yeti', [[0, 16]], 5000); press('Mouse0', () => near(1));`, `(() => { const a = game.sim.archer.arrows[0]; return a && a.flown > 6 && stop(); })()`],
  ['archer-loose', `fresh('archer', 0.18); press('Mouse0');`, `(() => { const a = game.sim.archer.arrows[0]; return a && stop(); })()`],
  ['archer-loose-side', `fresh('archer', 0.12); press('Mouse0');`, `(() => { const a = game.sim.archer.arrows[0]; return a && stop(); })()`, -1.3],
  ['archer-shot-hit', `fresh('archer', 0.18); foes('yeti', [[0, 10]], 5000); window.from = game.sim.monsters.struck; press('Mouse0', () => near(1));`, `(() => { const m = game.sim.monsters; return m.struck > window.from && game.sim.tick - m.hits.at(-1).tick >= 4 && stop(); })()`],
  ['archer-aimed', `fresh('archer', 0.2); foes('orc', [[0, 22]], 5000); press('Mouse2', () => near(1));`, `(() => { const h = H(); return h.spell && h.spell.kind === 'aimed' && h.spell.t > 0.95 && stop(); })()`],
  ['archer-aimed-side', `fresh('archer', 0.12); press('Mouse2');`, `(() => { const h = H(); return h.spell && h.spell.kind === 'aimed' && h.spell.t > 0.95 && stop(); })()`, -1.3],
  ['archer-aimed-fly', `fresh('archer', 0.2); foes('orc', [[0, 30]], 5000); press('Mouse2', () => near(1));`, `(() => { const a = game.sim.archer.arrows.find(o => o.kind === 'aimed'); return a && a.flown > 9 && stop(); })()`],
  ['archer-rain', `fresh('archer', 0.3); foes('wolf', [[0, 11], [2.5, 12.5], [-2.5, 10], [1, 9]], 5000); press('KeyE', () => near(4));`, `(() => { const r = game.sim.archer.rains[0]; return r && r.t > 0.72 && stop(); })()`],
  ['archer-pierce', `fresh('archer', 0.25); foes('orc', [[0, 7], [0.4, 11], [-0.3, 15]], 5000); press('KeyR', () => near(3));`, `(() => { const a = game.sim.archer.arrows.find(o => o.kind === 'pierce'); return a && a.flown > 12 && stop(); })()`],
  ['archer-trap', `fresh('archer', 0.4); press('Digit1'); setTimeout(() => { H().z -= 4; }, 400);`, `(() => { const t = game.sim.archer.traps[0]; return t && t.t > 1.6 && stop(); })()`],
  ['archer-trap-snap', `fresh('archer', 0.4); press('Digit1'); window.from = game.sim.monsters.struck; window.put = 0;`, `(() => { const s = game.sim, t = s.archer.traps[0]; if (t && t.t > 0.8 && !window.put) { window.put = 1; H().z -= 5; foes('orc', [[0.3, 0.2]], 5000); } return s.monsters.struck > window.from && s.tick - s.monsters.hits.at(-1).tick >= 4 && stop(); })()`],
  ['archer-leap', `fresh('archer', 0.3); foes('wolf', [[0, 2.5], [1.5, 2]], 5000); press('Digit2', () => near(2));`, `(() => { const h = H(); return window.game.sim.events.some(e => e.kind === 'leap' && e.tick >= window.t0) && !h.rush && stop(); })()`],
  ['archer-quiver-ice', `fresh('archer', 0.3); press('Digit3');`, `(() => { const s = game.sim, e = s.events.find(e => e.kind === 'quiver' && e.tick >= window.t0); return e && s.tick - e.tick >= 14 && stop(); })()`],
  ['archer-arrow-ice', `fresh('archer', 0.18); H().quiver = 1; foes('yeti', [[0, 16]], 5000); press('Mouse0', () => near(1));`, `(() => { const a = game.sim.archer.arrows[0]; return a && a.flown > 6 && stop(); })()`],
  ['archer-arrow-venom', `fresh('archer', 0.18); H().quiver = 2; foes('yeti', [[0, 16]], 5000); press('Mouse0', () => near(1));`, `(() => { const a = game.sim.archer.arrows[0]; return a && a.flown > 6 && stop(); })()`],
];
for (const [name, set, when, yaw] of shots) {
  if (ONLY[0] && !ONLY.some(o => name.startsWith(o))) continue;
  await page.evaluate(`window.DX = ${name.startsWith('sand') ? 45 : 0}; ${set}`);
  await page.waitForFunction(when, null, { timeout: 120000 }).catch(() => console.log(name, ': the moment did not come'));
  if (yaw != null) await page.evaluate(y => { window.game.cam.yaw = y; }, yaw);
  await page.waitForTimeout(1800);
  await page.screenshot({ path: `${OUT}/${name}.jpg`, type: 'jpeg', quality: 85 });
  const st = await page.evaluate(() => { const g = window.game, s = g.sim, h = s.hero; return { tick: s.tick - window.t0, cls: h.cls, swing: +(h.swing / h.cast).toFixed(2), spell: h.spell && h.spell.kind, t: h.spell && +h.spell.t.toFixed(2), arrows: s.archer.arrows.length, struck: s.monsters.struck }; });
  console.log(name, JSON.stringify(st));
}
console.log('errors:', errs.length, errs.slice(0, 5));
await browser.close();
