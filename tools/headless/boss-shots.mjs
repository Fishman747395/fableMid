// Pictures of the field bosses (shared/field-bosses.js) for an agent with no browser of the owner's (see shots.mjs for
// how a headless Chrome draws the game): each land's boss where it walks, beside a plain creature of its kind and
// form (the size and the look; «before»: the plain creature alone, the same place and camera), the super boss, a
// fight with a boss (its guard, its bar), and the map with the bosses' marks.
//   shot-<land>-before.jpg, shot-<land>.jpg, shot-fight-<land>.jpg, shot-map.jpg  in the folder given (or tools/headless/out/bosses)
//   1. the game's server (the island):   PORT=<a free one> node serve.js     (in the game's folder; stop it by its own pid)
//   2. this script:   URL='http://127.0.0.1:<port>/?map=island&look=high&time=13' PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/boss-shots.mjs [folder] [parts of the pictures' names, with commas: only those]
//      (?map=island: a new heroine would begin on the trainee island; LOOK=low: the creatures' low-poly models)
//   3. the pairs:   python3 tools/headless/ba-sheet.py <folder>/shot-<land>-before.jpg <folder>/shot-<land>.jpg "<a Russian line>" <folder>/ba-<land>.jpg
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = process.env.URL || 'http://127.0.0.1:8092/?map=island&look=high&time=13';
const OUT = process.argv[2] || 'tools/headless/out/bosses', ONLY = (process.argv[3] || '').split(','), only = name => ONLY.some(o => name.includes(o));
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errs = [];
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('ReadPixels')) errs.push(m.text().slice(0, 200) + ' ' + (m.location().url || '').slice(0, 120)); });
page.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 300)));
await page.addInitScript(low => {
  try { localStorage.setItem('gtamid.gfx', low ? 'low' : 'high'); localStorage.setItem('gtamid.lang', 'ru'); } catch {}
  const P = WebGL2RenderingContext.prototype, link = P.linkProgram;
  window.__linked = 0; // (the shaders built: a boss first seen must build none in the frame it is met)
  P.linkProgram = function (...a) { window.__linked++; return link.apply(this, a); };
}, process.env.LOOK === 'low');
await page.goto(URL, { waitUntil: 'load' });
await page.waitForFunction(() => window.game, null, { timeout: 240000 });
const keys = await page.evaluate(async () => {
  const g = window.game, s = g.sim, W = s.world;
  const { setLevel } = await import('./shared/progress.js');
  g.input.locked = true;
  document.head.appendChild(document.createElement('style')).textContent = '#start, #keys { visibility: hidden }';
  s.raid.next = Infinity;
  s.life = Infinity;
  s.monsters.packs = []; // (nobody about but the bosses and what a picture puts by them)
  setLevel(s, 100); // (every tier is there for her)
  const stood = { leash: 60, still: true };
  window.put = (x, z, pitch = 0.1, safe = 1e9) => { Object.assign(s.hero, { inCar: false, x, z, y: W.surfaceAt(x, z), vx: 0, vy: 0, vz: 0, air: false, yaw: 0, safe, hp: s.loot.hpMax, dead: 0 }); g.cam.yaw = 0; g.cam.pitch = pitch; };
  window.extra = [];
  /**
   * The boss `key` stands where it walks, looking at her, a plain creature of its kind and form on its left;
   * `boss`: false, the plain one alone (the boss is out of the game for the picture).
   */
  window.pose = (key, boss) => {
    for (const o of window.extra) o.gone = true;
    const b = s.bosses.list.find(q => q.key === key), m = b.m, [x, z] = window.at[key] || (window.at[key] = [m.x, m.z]), gap = m.r * 2.2 + 1.5, back = 1 + m.h * 1.15, side = gap / 2 + m.r + 1.6; // (she stands off to the left: they are seen past her)
    s.bosses.on = boss;
    s.monsters.loose = s.monsters.loose.filter(o => !o.field);
    for (const q of s.bosses.list) q.up = false;
    Object.assign(m, { x: x + gap / 2, z, yaw: Math.PI, foe: null, back: false, home: { x: x + gap / 2, z, ...stood } });
    const plain = s.monsters.add(b.kind, x - gap / 2, z, { sub: b.sub, lv: b.lv, home: { x: x - gap / 2, z }, den: stood });
    Object.assign(plain, { yaw: Math.PI, dmg: 0 });
    window.extra = [plain];
    window.put(x - side, z - back, m.h > 4 ? 0.02 : 0.1);
    return { key, kind: b.kind + (b.sub ? '/' + b.sub : ''), boss: { k: m.k, h: +m.h.toFixed(2), hp: m.max, dmg: +m.dmg.toFixed(1), lv: m.lv }, plain: { k: plain.k, h: +plain.h.toFixed(2), hp: plain.max, dmg: +plain.dmg.toFixed(1) } };
  };
  /** The fight: she stands before the boss, it is after her, her blade swings. */
  window.fight = key => {
    for (const o of window.extra) o.gone = true;
    window.extra = [];
    const b = s.bosses.list.find(q => q.key === key), m = b.m, [x, z] = window.at[key] || (window.at[key] = [m.x, m.z]);
    s.bosses.on = true;
    Object.assign(m, { x, z, yaw: Math.PI, home: { x, z, ...stood }, hp: m.max });
    window.put(x, z - m.r - 3.2, m.h > 2.5 ? 0.12 : 0.5, 0);
    clearInterval(window.cut);
    window.cut = setInterval(() => { if (g.input.locked) g.input.pressed.add('Mouse0'); Object.assign(s.hero, { hp: s.loot.hpMax, dead: 0 }); }, 50);
    window.foe = m;
  };
  window.at = {};
  return s.bosses.list.map(b => b.key);
});
const state = () => page.evaluate(() => { const g = window.game, s = g.sim; return { near: s.monsters.near.map(m => `${m.kind}/${m.sub || '-'}${m.field ? ' BOSS' + m.field : ''} k=${m.k.toFixed(2)} h=${m.h.toFixed(1)} hp=${Math.round(m.hp)}/${m.max}`), linked: window.__linked, bar: document.getElementById('bossText')?.textContent || '', foe: document.getElementById('foe')?.textContent || '' }; });
const snap = async (name, secs) => {
  await page.evaluate(() => (window.game.input.locked = true)); // (the game runs: the models come, the views are made)
  await page.waitForTimeout(secs * 1000);
  await page.evaluate(() => (window.game.input.locked = false)); // (stopped: nothing moves in the picture)
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${OUT}/shot-${name}.jpg`, type: 'jpeg', quality: 86 });
  console.log(name, JSON.stringify(await state()));
};
console.log('bosses:', keys.join(', '));
for (const key of keys) {
  if (only(key)) {
    console.log(JSON.stringify(await page.evaluate(k => window.pose(k, false), key)));
    await snap(`${key}-before`, 7);
    await page.evaluate(k => window.pose(k, true), key);
    await snap(key, 7);
  }
  if (['meadows', 'swamps', 'super'].includes(key) && only('fight-' + key)) {
    await page.evaluate(k => window.fight(k), key);
    await page.evaluate(() => (window.game.input.locked = true));
    // (stopped as its blow on a circle is wound up, or after a while of the fight)
    await page.waitForFunction(() => window.foe.slam > 0.5 || window.foe.open > 0, null, { timeout: 40000 }).catch(() => {});
    await snap(`fight-${key}`, 0.05);
    await page.evaluate(() => clearInterval(window.cut));
  }
}
if (only('map')) {
  // the map, the whole island: the bosses' marks where they walk
  await page.evaluate(() => { const g = window.game, s = g.sim; s.bosses.on = true; for (const o of window.extra) o.gone = true; window.put(s.world.start.x, s.world.start.z); g.input.locked = true; });
  await page.waitForTimeout(1500);
  // (M as the key opens it; a headless page has no pointer lock to let go: the page's own flags, as farm-zone-shots.mjs)
  await page.evaluate(() => { window.game.input.locked = true; document.getElementById('start').hidden = true; });
  await page.keyboard.press('KeyM');
  await page.evaluate(() => { const i = window.game.input; if (i.onMap) i.locked = false; });
  await page.waitForTimeout(800);
  await page.evaluate(() => { const m = window.game.worldMap; m.follow = false; m.pin = null; m.cx = 0; m.cz = 0; m.ls = m.lsTo = Math.log(10400); document.getElementById('map').style.visibility = 'visible'; }); // (the whole island; the map seen whatever the start screen's style hid)
  await page.waitForTimeout(6000);
  await page.screenshot({ path: `${OUT}/shot-map.jpg`, type: 'jpeg', quality: 86 });
  console.log('map', JSON.stringify(await page.evaluate(async () => (await import('./client/world-map.js')).marksOf(window.game.sim).filter(m => m.k === 'field').map(m => `${m.name} ${Math.round(m.x)},${Math.round(m.z)}`))));
}
console.log('errors:', errs.length, [...new Set(errs)].slice(0, 8)); // (a stream's overlay that is not running is refused: not the game's)
await browser.close();
