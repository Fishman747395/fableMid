// Pictures of the creatures' forms (shared/config/forms.js) for an agent with no browser of the owner's (see shots.mjs
// for how a headless Chrome draws the game): three forms of a kind side by side, small, grown and huge (her beside
// them for the measure), and her pet before and after it grows up at levels 50 and 100.
// shot-<name>.jpg in the folder given (or tools/headless/out/forms).
//   1. the game's server:   MAP=world PORT=<a free one> node serve.js     (in the game's folder; stop it by its own pid)
//      (MAP=world: the pictures stand on the old world's runway, flat tarmac with nothing in the way)
//   2. this script:         URL=http://127.0.0.1:<port>/ PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/forms-shots.mjs [folder] [a part of the pictures' names: only those]
//      (LOOK=low: the creatures' low-poly models, as on «Низкие»)
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = process.env.URL || 'http://127.0.0.1:8092/';
const OUT = process.argv[2] || 'tools/headless/out/forms', ONLY = process.argv[3] || '';
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errs = [];
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('ReadPixels')) errs.push(m.text().slice(0, 200)); });
page.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 300)));
await page.addInitScript(low => { try { localStorage.setItem('gtamid.gfx', low ? 'low' : 'high'); localStorage.setItem('gtamid.lang', 'ru'); } catch {} }, process.env.LOOK === 'low');
await page.goto(URL, { waitUntil: 'load' });
await page.waitForFunction(() => window.game, null, { timeout: 180000 });
await page.evaluate(async () => {
  const g = window.game, s = g.sim, W = s.world, F = W.decor.airfield;
  const { formSub } = await import('./shared/subs.js');
  g.input.locked = true;
  document.head.appendChild(document.createElement('style')).textContent = '#start, #keys { visibility: hidden }';
  s.raid.next = Infinity;
  s.life = Infinity;
  window.F = F;
  window.put = (x, z, yaw = 0, pitch = 0.12) => { Object.assign(s.hero, { inCar: false, x, z, y: W.surfaceAt(x, z), vx: 0, vz: 0, yaw, safe: 1e9, hp: s.loot.hpMax, dead: 0 }); g.cam.yaw = yaw; g.cam.pitch = pitch; };
  // the three forms of a kind in a row before her, small on the left, each standing still, looking at her
  window.forms = (kind, gap, back) => {
    s.monsters.loose = [];
    s.pet.it = null;
    const x = F.x + 60, z = F.z;
    window.put(x, z - back, 0, 0.1);
    [1, 2, 3].forEach((f, i) => { const m = s.monsters.add(kind, x + (0.5 - i) * gap, z + 4, { sub: formSub(kind, f), home: { x, z } }); Object.assign(m, { yaw: Math.PI, stroll: 1e9, dmg: 0 }); });
  };
  // her pet of a kind and a level by her, looking at the camera
  window.pet = (kind, lvl, back) => {
    s.monsters.loose = [];
    const x = F.x + 60, z = F.z;
    window.put(x - 1.6, z - back, 0, 0.1);
    const p = (s.pet.it = s.pet.make(kind, { x: x + 1.6, y: s.hero.y, z: z - back + 0.5, yaw: Math.PI }));
    p.lvl = lvl;
    s.pet.grow(p);
    p.hp = p.max;
    window.petAt = { x: p.x, z: p.z };
  };
});
const KINDS = (process.env.KINDS || 'wolf,djinn,skeleton,dragon').split(',');
const SIZE = { wolf: [3.2, 5], skeleton: [4.5, 8], djinn: [5, 9], dragon: [7, 12], yeti: [5.5, 10], wispRed: [3, 5] };
const shots = [];
for (const kind of KINDS) shots.push([`forms-${kind}`, `window.forms('${kind}', ${(SIZE[kind] || [5, 9])[0]}, ${(SIZE[kind] || [5, 9])[1]})`, 8]);
for (const kind of (process.env.PETS || 'wolf,dragon').split(',')) for (const lvl of [49, 50, 99, 100]) shots.push([`pet-${kind}-${lvl}`, `window.pet('${kind}', ${lvl}, ${kind === 'dragon' ? 4 : 0})`, 6]);
for (const [name, set, secs] of shots) {
  if (!name.includes(ONLY)) continue;
  await page.evaluate(set);
  await page.evaluate(() => (window.game.input.locked = true)); // (the game runs: the models come, the views are made)
  await page.waitForTimeout(secs * 1000);
  // (the pet stays where it was put: it would walk to her heel)
  await page.evaluate(() => { const g = window.game, p = g.sim.pet.it; if (p && window.petAt) Object.assign(p, window.petAt, { yaw: Math.PI }); });
  await page.waitForTimeout(2500);
  await page.evaluate(() => (window.game.input.locked = false)); // (stopped: nothing moves in the picture)
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${OUT}/shot-${name}.jpg`, type: 'jpeg', quality: 85 });
  const st = await page.evaluate(() => { const g = window.game, s = g.sim, p = s.pet.it; return { near: s.monsters.near.map(m => `${m.kind}/${m.sub || '-'} k=${m.k.toFixed(2)} h=${m.h.toFixed(1)}`), pet: p ? `${p.kind}/${p.sub || '-'} lvl ${p.lvl} form ${p.form} k=${p.k.toFixed(2)} hp ${p.max}` : '', looks: [...g.monsterViews.views.values()].map(v => v.look) }; });
  console.log(name, JSON.stringify(st));
}
console.log('errors:', errs.length, errs.slice(0, 5));
await browser.close();
