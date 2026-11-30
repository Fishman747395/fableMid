// Pictures of one kind of creature on bones in the real page, for an agent with no browser of the owner's (see
// shots.mjs for how a headless Chrome draws the game): it stands, comes at her, winds its blow up, the frame after
// the blow has landed, its trick wound up, its death.  rig-<kind>-<name>.jpg in the folder given.
//   1. the game's server:   MAP=world PORT=<a free one> node serve.js      (the old world's runway: flat, nothing in the way)
//   2. this script:         URL=http://127.0.0.1:<port>/ PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/rig-shots.mjs <folder> <kind> [a part of the pictures' names]
// GFX=low: the low-poly models («Низкие»); FAR=<m>: how far from her it stands (a big kind: further).
// A headless Chrome draws a frame a second, so the game is not left to run: the Sim is stepped here, step by step,
// and the creatures' views with it (as the page's frame does, a sixtieth of a second each), until the moment has
// come; the page's own pause then holds it for the picture.
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = process.env.URL || 'http://127.0.0.1:8092/';
const OUT = process.argv[2] || '.', KIND = process.argv[3] || 'wolf', ONLY = process.argv[4] || '', FAR = +(process.env.FAR || 0);
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errs = [];
page.on('console', m => { if (m.type() === 'error' && !/ReadPixels|CONNECTION_REFUSED/.test(m.text())) errs.push(m.text().slice(0, 200)); });
page.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 300)));
await page.addInitScript(gfx => { try { localStorage.setItem('gtamid.gfx', gfx); localStorage.setItem('gtamid.lang', 'ru'); } catch {} }, process.env.GFX || 'high');
await page.goto(URL, { waitUntil: 'load' });
await page.waitForFunction(() => window.game, null, { timeout: 180000 });
await page.evaluate(async ([kind, far]) => {
  const g = window.game, s = g.sim, W = s.world, F = W.decor.airfield;
  const { SPECIES } = await import('/shared/config/bestiary.js');
  const S = (window.S = SPECIES[kind]), X = F.x + 30, Z = F.z, D = far || Math.max(3.2, S.h * 2.2);
  g.input.locked = false; // (the page's own pause: its frames draw the game as it stands, and step nothing)
  document.head.appendChild(document.createElement('style')).textContent = '#start, #keys { visibility: hidden }';
  s.raid.next = Infinity;
  s.life = Infinity;
  s.monsters.loose = [];
  const put = (yaw, pitch, safe) => { Object.assign(s.hero, { inCar: false, x: X, z: Z, y: W.surfaceAt(X, Z), vx: 0, vz: 0, yaw, safe, hp: s.loot.hpMax, dead: 0 }); g.cam.yaw = yaw; g.cam.pitch = pitch; };
  // one of the kind, harmless, at (dx, dz) from her, looking by `yaw`
  const one = (dx, dz, yaw, more = {}) => { s.monsters.loose = []; const m = s.monsters.add(kind, X + dx, Z + dz, { home: { x: X + dx, z: Z + dz }, hp: 1e6, ...more }); m.dmg = 0; m.yaw = yaw; window.m = m; return m; };
  const { NO_INPUT } = await import('/shared/sim.js');
  const { FEATS } = await import('/shared/config/bestiary.js');
  window.FEAT = FEATS[S.feat];
  // the game stepped by hand until `done()` (at most `most` steps), the creatures' views with every step
  window.run = (done, most = 900) => { let n = 0; for (; n < most; n++) { s.step({ ...NO_INPUT, aim: g.cam.yaw }); g.monsterViews.update(s, g.camera.position, 1 / 60, performance.now() / 1000); if (done(n)) break; } return n; };
  window.far = () => Math.hypot(window.m.x - s.hero.x, window.m.z - s.hero.z);
  // (she stands in the camera's way: the creature is put to her right, the camera turned to look between them)
  const R = 0.5 + S.r + S.h * 0.25;
  window.set = {
    stand: () => { put(0.25, 0.12, 1e9); one(R + 0.6, D, Math.PI - 0.9).stroll = 1e9; },
    side: () => { put(0.25, 0.12, 1e9); one(R + 0.6, D, Math.PI / 2).stroll = 1e9; },
    come: () => { put(0.5, 0.16, 0); const d = Math.min(D * 3.9, S.aggro * 0.75); one(d * 0.82, d * 0.57, 0).featCd = 600; },
    wind: () => { put(0.5, 0.2, 0); one(R + 0.5, Math.min(D, S.range) * 0.7, Math.PI).featCd = 600; },
    trick: () => { put(0.5, 0.16, 0); const d = Math.min(S.aggro * 0.6, Math.max(D, (window.FEAT.near + window.FEAT.far) / 2 || D)), m = one(d * 0.6, d * 0.8, Math.PI); m.featCd = 0; },
    death: () => { put(0.25, 0.16, 1e9); one(R + 0.6, D, Math.PI - 0.9).stroll = 1e9; },
  };
}, [KIND, FAR]);
// name, what is set (null: the game goes on from the last picture), until when the game is stepped
const shots = [
  ['stand', 'stand', n => n > 90],
  ['side', 'side', n => n > 130],
  ['come', 'come', n => (n > 5 && window.far() < Math.max(4.5, window.S.h * 2.6)) || n > 400],
  ['wind', 'wind', () => window.m.swing > window.S.wind * 0.75],
  ['blow', null, n => n > 0 && window.m.swing < 0],
  ['after', null, n => n >= 7],
  ['trick', 'trick', () => window.m.feat > window.FEAT.wind * 0.8],
  ['trick2', null, n => (window.m.feat < 0 && n > 8) || n > 60],
  ['death', 'death', n => { if (n === 20) window.game.sim.monsters.damage(window.m, window.m.hp, 'hero'); return n > 50; }],
  ['dead', null, n => n > 70],
];
await page.evaluate(() => window.set.stand());
await page.waitForFunction(() => { window.run(n => n > 1); const v = [...window.game.monsterViews.views.values()][0]; return v && v.rig; }, null, { timeout: 240000, polling: 1000 }).catch(() => console.log('its model on bones did not come'));
for (const [name, set, until] of shots) {
  if (!name.includes(ONLY)) continue;
  if (set) {
    // (her place and the camera's are taken by the page's own frames: it plays for a moment, the creature held as it is)
    await page.evaluate(n => { window.set[n](); const m = window.m; window.held = { ...m }; window.game.input.locked = true; }, set);
    await page.waitForTimeout(3000);
    await page.evaluate(() => { window.game.input.locked = false; const m = window.m, h = window.held; Object.assign(m, { x: h.x, y: h.y, z: h.z, yaw: h.yaw, swing: -1, feat: -1, featCd: h.featCd, dash: null, lift: 0 }); });
  }
  const steps = await page.evaluate(`window.run(${until})`);
  await page.waitForTimeout(2500); // (a frame of the stopped game is drawn)
  // (the picture is cut round the creature: where its middle is on the screen, a box some of its heights about)
  const box = await page.evaluate(() => {
    const g = window.game, m = window.m, S = window.S, k = m.k || 1, p = g.camera.position.clone().set(m.x, (m.y || g.sim.hero.y) + S.h * k * 0.5, m.z);
    const far = p.distanceTo(g.camera.position), half = (Math.max(S.h, S.r * 2.4) * k * 1.5 / far / Math.tan((g.camera.fov * Math.PI) / 360)) * 270;
    p.project(g.camera);
    return { x: (p.x + 1) * 480, y: (1 - p.y) * 270, half: Math.min(270, Math.max(90, half)) };
  });
  const w = box.half * 2 * 1.5, h = box.half * 2, x = Math.min(960 - w, Math.max(0, box.x - w / 2)), y = Math.min(540 - h, Math.max(0, box.y - h / 2));
  await page.screenshot({ path: `${OUT}/rig-${KIND}-${name}.jpg`, type: 'jpeg', quality: 85, clip: { x, y, width: Math.min(960, w), height: Math.min(540, h) } });
  const st = await page.evaluate(() => { const g = window.game, m = window.m, v = [...g.monsterViews.views.values()].at(-1); return { far: +window.far().toFixed(1), swing: +m.swing.toFixed(2), feat: +m.feat.toFixed(2), dash: !!m.dash, dead: +m.dead.toFixed(2), look: v && v.look, up: v ? +(v.root.position.y - g.sim.world.surfaceAt(m.x, m.z)).toFixed(2) : 0, rig: v && v.rig ? v.rig.now + '@' + v.rig.at.toFixed(2) : 'none' }; });
  console.log(name, steps, 'steps', JSON.stringify(st));
}
// all of them on one sheet, cut to the middle of the picture
console.log('errors:', errs.length, [...new Set(errs)].slice(0, 5));
await browser.close();
