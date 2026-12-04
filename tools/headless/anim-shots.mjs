// Strips of frames of how they MOVE, for an agent with no browser of the owner's (see shots.mjs for how a headless
// Chrome draws the game): the heroine jogging, running, cutting as she stands and as she runs, struck; a creature on
// bones coming at her, winding its blow up and striking, flinching, dying. Each strip is eight moments of the Sim a
// few steps apart, side by side:  anim-<who>-<what>.jpg in the folder given.
//   1. the game's server:   MAP=world PORT=<a free one> node serve.js      (the old world's runway: flat, nothing in the way)
//   2. this script:         URL=http://127.0.0.1:<port>/ PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/anim-shots.mjs <folder> [blade|archer|...|wolf|skeleton|...: all of the pilot] [one strip's name]
// GFX=low: the low-poly models («Низкие»). Needs python3 with PIL (the strips are joined by it).
// A headless Chrome draws a frame a second, so the game is not left to run: the page is paused and the Sim stepped
// here, step by step, her view and the creatures' with every step (a sixtieth of a second each, as the page's frame
// does), and a picture taken every few steps. She is drawn where she stood when the page was paused (the page's own
// frame puts her there): her legs go, the ground does not; a strip shows her pose, not her way.
import { execFileSync } from 'node:child_process';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = process.env.URL || 'http://127.0.0.1:8092/';
const OUT = process.argv[2] || '.', WHO = process.argv[3] ? [process.argv[3]] : ['archer', 'blade', 'wolf', 'skeleton'], ONLY = process.argv[4] || '';
const FRAMES = 8, SIDE = 1.35; // pictures a strip; rad the camera stands round from behind her (she is seen from her side)
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
page.setDefaultTimeout(240000); // (a frame a second at best, and other work beside it on the same cores)
const errs = [];
page.on('console', m => { if (m.type() === 'error' && !/ReadPixels|CONNECTION_REFUSED/.test(m.text())) errs.push(m.text().slice(0, 200)); });
page.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 300)));
await page.addInitScript(gfx => { try { localStorage.setItem('gtamid.gfx', gfx); localStorage.setItem('gtamid.lang', 'ru'); } catch {} }, process.env.GFX || 'high');
await page.goto(URL, { waitUntil: 'load' });
await page.waitForFunction(() => window.game, null, { timeout: 180000 });
const classes = await page.evaluate(async side => {
  const g = window.game, s = g.sim, W = s.world, F = W.decor.airfield, X = F.x + 30, Z = F.z;
  document.head.appendChild(document.createElement('style')).textContent = '#start, #classes, #classNote, #keys, #hud, #spells { visibility: hidden }';
  const { CAM } = await import(new URL('camera.js', [...document.scripts].find(o => o.type === 'module' && o.src).src).href);
  const { NO_INPUT } = await import('/shared/sim.js'), { SPECIES } = await import('/shared/config/bestiary.js'), { FIGHT } = await import('/shared/config/bestiary.js');
  s.classes = null; // (every class may be looked at: the players' list is the game's, not the pictures')
  s.raid.next = Infinity;
  s.life = Infinity;
  s.monsters.packs = [];
  s.monsters.loose = [];
  // she stands on the runway looking along +z, the camera at her side; nothing hurts her unless asked
  window.fresh = (cls, dist = 3.6, safe = 1e9) => {
    Object.assign(CAM.foot, { dist, lift: 1.05 });
    g.input.locked = true;
    g.input.held.clear();
    if (cls && s.hero.cls !== cls) g.classPick.pick(cls);
    s.monsters.loose = [];
    Object.assign(s.hero, { inCar: false, x: X, z: Z, y: W.surfaceAt(X, Z), vx: 0, vz: 0, vy: 0, air: false, yaw: 0, safe, hp: s.loot.hpMax, dead: 0, mp: 100, swing: -1, swingCd: 0, combo: 0, chainT: 99, spell: null, unseen: 0, hurt: 0 });
    g.cam.yaw = side;
    g.cam.pitch = 0.1;
  };
  // one creature, harmless unless asked, at (dx, dz) from her, looking by `yaw`
  window.one = (kind, dx, dz, yaw, more = {}) => {
    s.monsters.loose = [];
    const m = s.monsters.add(kind, X + dx, Z + dz, { home: { x: X + dx, z: Z + dz }, hp: 1e6, ...more });
    m.yaw = yaw;
    m.featCd = 600;
    return (window.m = m);
  };
  window.S = kind => SPECIES[kind];
  window.hurt = () => (s.hero.hurt = FIGHT.flash);
  // the game stepped by hand: `n` steps with `inp`, her view and the creatures' with each (the page stands meanwhile)
  window.run = (n, inp = {}) => {
    for (let i = 0; i < n; i++) {
      s.step({ ...NO_INPUT, aim: 0, ...inp });
      const h = s.hero;
      g.heroView.update(h, { x: X, y: h.y, z: Z, yaw: h.yaw }, 1 / 60);
      g.monsterViews.update(s, g.camera.position, 1 / 60, performance.now() / 1000);
    }
  };
  // (the page's own pause: its frames draw the game as it stands; two of them, so that what was stepped is on the screen)
  window.pause = () => (g.input.locked = false);
  window.drawn = () => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done(0))));
  return Object.keys(g.heroView.rigs);
}, SIDE);

// what a strip shows: [name, what is set (the page plays a moment after it), steps before the first picture, the
// input of every step, steps between two pictures, what is done on the step a picture is taken (by its number)]
const GO = { mz: 1 }, RUN = { mz: 1, run: true };
const hero = cls => [
  ['jog', `fresh('${cls}')`, 50, GO, 5],
  ['run', `fresh('${cls}')`, 50, RUN, 3],
  ['cut', `fresh('${cls}')`, 20, {}, 3, i => (i === 0 ? { attack: true } : {})],
  ['runcut', `fresh('${cls}')`, 50, RUN, 3, i => (i === 0 ? { attack: true } : {})],
  ['struck', `fresh('${cls}')`, 20, {}, 3, i => (i === 0 ? 'hurt' : {})],
];
// (a creature is put to her right and seen from its side; `come`: it is put far and comes at her)
const beast = kind => [
  ['come', `fresh('', 5, 0); one('${kind}', -1.5, 9, Math.PI)`, 12, {}, 3],
  ['blow', `fresh('', 5, 0); one('${kind}', -1.2, Math.min(S('${kind}').range, 1.6) * 0.8, Math.PI).dmg = 0`, 0, {}, 3, null, 'm.swing >= 0'],
  ['hit', `fresh('', 5); one('${kind}', -1.2, 2.2, Math.PI).stroll = 1e9`, 30, {}, 3, i => (i === 0 ? 'cut' : {})],
  ['death', `fresh('', 5); one('${kind}', -1.2, 2.2, Math.PI).stroll = 1e9`, 30, {}, 9, i => (i === 0 ? 'kill' : {})],
];
for (const who of WHO) {
  const mine = classes.includes(who);
  for (const [name, set, before, inp, every, at, until] of mine ? hero(who) : beast(who)) {
    if (ONLY && name !== ONLY) continue;
    await page.evaluate(set);
    await page.waitForTimeout(3000); // (the page plays: her place and the camera's are taken by its own frames)
    await page.evaluate(() => window.pause());
    if (!mine) await page.evaluate(() => { const m = window.m; window.held = { x: m.x, z: m.z, yaw: m.yaw }; });
    await page.evaluate(([n, inp]) => window.run(n, inp), [before, inp]);
    // (a creature's blow: stepped until its wind-up begins)
    if (until) await page.evaluate(`(() => { for (let n = 0; n < 600 && !(${until}); n++) run(1); })()`);
    const files = [];
    for (let i = 0; i < FRAMES; i++) {
      const more = at ? at(i) : {};
      await page.evaluate(([n, inp, more]) => {
        const s = window.game.sim, m = window.m;
        if (more === 'hurt') window.hurt();
        if (more === 'cut') s.monsters.damage(m, 20, 'hero');
        if (more === 'kill') s.monsters.damage(m, m.hp, 'hero');
        window.run(n, { ...inp, ...(typeof more === 'object' ? more : {}) });
      }, [i ? every : 1, inp, more]);
      await page.evaluate(() => window.drawn());
      const file = `${OUT}/anim-${who}-${name}-${i}.jpg`;
      // (a creature's picture is cut round the creature: where its middle is on the screen, a box some of its heights about)
      const box = mine ? { x: 330, y: 110, width: 300, height: 400 } : await page.evaluate(() => {
        const g = window.game, m = window.m, p = g.camera.position.clone().set(m.x, m.y + m.h * 0.5, m.z), far = p.distanceTo(g.camera.position);
        const half = Math.min(200, Math.max(70, ((Math.max(m.h, m.r * 2.4) * 1.25) / far / Math.tan((g.camera.fov * Math.PI) / 360)) * 270));
        p.project(g.camera);
        const x = Math.min(960 - half * 2.6, Math.max(0, (p.x + 1) * 480 - half * 1.3)), y = Math.min(540 - half * 2, Math.max(0, (1 - p.y) * 270 - half));
        return { x, y, width: half * 2.6, height: half * 2 };
      });
      await page.screenshot({ path: file, type: 'jpeg', quality: 85, clip: box });
      files.push(file);
    }
    const st = await page.evaluate(() => { const g = window.game, h = g.sim.hero, R = g.heroView.rig, m = window.m, v = m && [...g.monsterViews.views.values()].at(-1); return { clip: R.now, shown: R.anim ? R.anim.key : '', v: +Math.hypot(h.vx, h.vz).toFixed(1), rig: v && v.rig ? v.rig.now + '@' + v.rig.at.toFixed(2) : '' }; });
    console.log(who, name, JSON.stringify(st));
    try {
      execFileSync('python3', ['-c', `
import sys, os
from PIL import Image
out, files = sys.argv[1], sys.argv[2:]
ims = [Image.open(f) for f in files]
ims = [i.resize((int(i.width * 320 / i.height), 320)) for i in ims]  # (a creature's pictures are cut by how near it is)
sheet = Image.new('RGB', (sum(i.width for i in ims), ims[0].height))
x = 0
for i in ims:
    sheet.paste(i, (x, 0)); x += i.width
sheet.save(out, quality=85)
for f in files: os.remove(f)
`, `${OUT}/anim-${who}-${name}.jpg`, ...files]);
    } catch (e) { console.log('no strip:', String(e).slice(0, 120)); }
  }
}
console.log('errors:', errs.length, [...new Set(errs)].slice(0, 5));
await browser.close();
