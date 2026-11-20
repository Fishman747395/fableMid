// Pictures of the heroes' models for an agent with no browser of the owner's (see shots.mjs for how a headless Chrome
// draws the game): each class's model standing (from the front, from the side, from behind), walking, running, in
// the air and striking, seen from her side.  hero-<class>-<pose>.jpg in the folder given (or the current one), and
// hero-<class>.jpg, the seven side by side.
//   1. the game's server:   MAP=world node serve.js            (in the game's folder)
//      (MAP=world: these pictures stand on the old world's places; the plain server plays the island)
//   2. this script:         PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/hero-shots.mjs [folder] [a class: only it]
// Needs python3 with PIL for the sheets (without it the single pictures are still there).
import { execFileSync } from 'node:child_process';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = process.env.URL || 'http://127.0.0.1:8092/';
const OUT = process.argv[2] || '.', ONLY = process.argv[3] || '', GFX = process.env.GFX || 'high'; // GFX: the graphics preset (low: her low-poly model; else her detailed one)
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errs = [];
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('ReadPixels')) errs.push(m.text().slice(0, 200)); });
page.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 300)));
await page.addInitScript(GFX => { try { localStorage.setItem('gtamid.gfx', GFX); localStorage.setItem('gtamid.lang', 'ru'); } catch {} }, GFX);
await page.goto(URL, { waitUntil: 'load' });
await page.waitForFunction(() => window.game, null, { timeout: 180000 });
const classes = await page.evaluate(async () => {
  const g = window.game, s = g.sim, W = s.world, F = W.decor.airfield;
  document.head.appendChild(document.createElement('style')).textContent = '#start, #classes, #classNote, #keys, #hud, #spells { visibility: hidden }';
  // the camera comes near: it is her model that is looked at (the page's own copy of the module: the one beside main.js)
  const { CAM } = await import(new URL('camera.js', [...document.scripts].find(o => o.type === 'module' && o.src).src).href);
  Object.assign(CAM.foot, { dist: 3.4, lift: 1.05 });
  s.raid.next = Infinity;
  s.life = Infinity;
  s.monsters.packs = [];
  s.monsters.loose = [];
  window.X = F.x + 30;
  window.Z = F.z;
  // she stands on the runway as the class `cls`, looking `yaw` (0: away from the camera), nothing pressed
  window.fresh = (cls, yaw = 0) => {
    g.input.locked = true;
    g.input.held.clear();
    g.classPick.pick(cls);
    const h = s.hero;
    Object.assign(h, { inCar: false, x: window.X, z: window.Z, y: W.surfaceAt(window.X, window.Z), vx: 0, vz: 0, vy: 0, air: false, yaw, safe: 0, hp: s.loot.hpMax, dead: 0, mp: 100, swing: -1, swingCd: 0, spell: null, unseen: 0 });
    g.cam.yaw = 0;
    g.cam.pitch = 0.12;
  };
  window.press = code => { clearInterval(window.cast); window.cast = setInterval(() => { if (!g.input.locked) return; g.input.pressed.add(code); clearInterval(window.cast); }, 30); };
  window.stop = () => !(g.input.locked = false); // the page's own pause: what is seen stays
  return Object.keys(g.heroView.rigs);
});
// [name, what is set, s to wait, the moment waited for]
const poses = [
  ['front', c => window.fresh(c, Math.PI), 2.5],
  ['side', c => window.fresh(c, Math.PI / 2), 2.5],
  ['back', c => window.fresh(c, 0), 2.5],
  ['walk', c => { window.fresh(c, -Math.PI / 2); window.game.input.held.add('KeyD'); window.t0 = window.game.sim.tick; }, 0.3, () => window.game.sim.tick - window.t0 > 50 && window.stop()],
  ['run', c => { window.fresh(c, -Math.PI / 2); window.game.input.held.add('KeyD'); window.game.input.held.add('ShiftLeft'); window.t0 = window.game.sim.tick; }, 0.3, () => window.game.sim.tick - window.t0 > 46 && window.stop()],
  ['air', c => { window.fresh(c, -Math.PI / 2); window.game.input.held.add('KeyD'); window.press('Space'); }, 0.3, () => { const h = window.game.sim.hero; return h.air && h.vy < 1 && window.stop(); }],
  ['strike', c => { window.fresh(c, 0); window.press('Mouse0'); }, 0.3, () => { const h = window.game.sim.hero; return h.swing >= 0 && h.swing / h.cast > 0.55 && window.stop(); }],
];
for (const cls of classes) {
  if (!cls.includes(ONLY)) continue;
  for (const [name, set, secs, when] of poses) {
    await page.evaluate(set, cls);
    if (when) await page.waitForFunction(when, null, { timeout: 60000 }).catch(() => console.log(cls, name, ': the moment did not come'));
    // (the blow is seen from her side: the camera turns, she stands as the Sim left her)
    if (name === 'strike') await page.evaluate(() => { window.game.cam.yaw = -1.2; });
    await page.waitForTimeout(secs * 1000 + 1500);
    await page.screenshot({ path: `${OUT}/hero-${cls}-${name}.jpg`, type: 'jpeg', quality: 85, clip: { x: 280, y: 40, width: 400, height: 460 } });
    const st = await page.evaluate(() => { const g = window.game, h = g.sim.hero, R = g.heroView.rig; return { cls: h.cls, clip: R.now, clips: Object.keys(R.clips).join(','), air: h.air, swing: +h.swing.toFixed(2) }; });
    console.log(cls, name, JSON.stringify(st));
  }
  try {
    execFileSync('python3', ['-c', `
import sys
from PIL import Image
out, cls, names = sys.argv[1], sys.argv[2], sys.argv[3:]
sheet = Image.new('RGB', (400 * len(names), 460))
for i, n in enumerate(names):
    sheet.paste(Image.open(f'{out}/hero-{cls}-{n}.jpg'), (i * 400, 0))
sheet.save(f'{out}/hero-{cls}.jpg', quality=85)
`, OUT, cls, ...poses.map(p => p[0])]);
  } catch (e) { console.log('no sheet:', String(e).slice(0, 120)); }
}
console.log('errors:', errs.length, errs.slice(0, 5));
await browser.close();
