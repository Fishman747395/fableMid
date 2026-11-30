// Pictures of the things of stage 1 (client/item-models.js, item-card.js, hero-wear.js), for an agent with no browser
// of the owner's (a headless Chrome draws by software: its counts are true, its times not): the things' models on the
// ground (a row a rarity), a thing's card by her, the card in her bag, and she wearing nothing, blue and gold.
// things-<name>.jpg in the folder given.
//   1. the game's server:   PORT=8226 node serve.js
//   2. this script:   URL=http://127.0.0.1:8226/ PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/things-shots.mjs [folder] [low|mid|high|ultra]
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = process.env.URL || 'http://127.0.0.1:8092/';
const OUT = process.argv[2] || '.', GFX = process.argv[3] || 'high';
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errs = [];
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('ReadPixels')) errs.push(m.text().slice(0, 300)); });
page.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 400)));
page.on('requestfailed', r => errs.push('FAILED ' + r.url().slice(0, 200)));
await page.addInitScript(gfx => { try { localStorage.setItem('gtamid.gfx', gfx); localStorage.setItem('gtamid.lang', 'ru'); } catch {} }, GFX);
await page.goto(URL, { waitUntil: 'load', timeout: 300000 });
await page.waitForFunction(() => window.game && window.game.things, null, { timeout: 600000 });
await page.evaluate(() => {
  const g = window.game, s = g.sim, W = s.world, h = s.hero;
  g.input.locked = true;
  for (const id of ['start', 'keys', 'talk', 'quest']) { const el = document.getElementById(id); if (el) el.style.display = 'none'; }
  s.raid.next = Infinity;
  g.intro.state = 'done'; // (no opening film)
  if (!g.menu.done) g.menu.choose(''); // (the menu hides the HUD)
  // an open meadow by where she starts (as loot-shots.mjs finds it)
  const bare = (x, z) => { const ci = Math.floor(x / W.VC), cj = Math.floor(z / W.VC); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (W.trees.cell(ci + a, cj + b).trees.some(t => Math.hypot(t.x - x, t.z - z) < 25)) return true; return false; };
  const open = (x, z) => !W.col.blocked(x, z) && W.roadClear(x, z, 12) && W.waterAt(x, z) < W.groundAt(x, z) && W.slopeAt(x, z).s < 0.08 && W.biomeW(x, z).forest < 0.01 && !bare(x, z);
  let at = null;
  for (let d = 30; d < 3000 && !at; d += 20) for (let a = 0; a < 16 && !at; a++) { const x = h.x + Math.cos(a / 2.546) * d, z = h.z + Math.sin(a / 2.546) * d; if (open(x, z) && open(x, z + 14) && open(x + 6, z + 10) && open(x - 6, z + 10)) at = { x, z }; }
  window.meadow = at;
  window.put = (x, z, yaw, pitch, dist = 0) => { Object.assign(h, { inCar: false, x, z, y: W.floorAt(x, z, 1e9), vx: 0, vz: 0, yaw, safe: 1e9, dead: 0 }); g.cam.yaw = yaw; g.cam.pitch = pitch; if (dist) g.cam.dist = dist; };
  window.thing = (slot, tier, lv = 40) => { let it; do it = s.loot.roll(tier, lv); while (it.slot !== slot); return it; };
  window.clear = () => { s.drops.list.length = 0; };
  window.wear = tier => { for (let i = 0; i < 6; i++) s.loot.worn[i] = tier ? window.thing(i, tier) : null; s.loot.sum(); };
  window.put(at.x, at.z, 0, 0.18);
});
await page.evaluate(() => window.game.details.idle()); // (the details have come: a thing's model then comes at once)
const ONLY = process.env.ONLY || ''; // (a part of the pictures' names: only those)
const shot = async (name, fn, wait = 3) => {
  if (!name.includes(ONLY)) return;
  await page.evaluate(fn);
  if (name.includes('card') || name === 'bag') await page.waitForFunction(() => window.game.things.card.drawn, null, { timeout: 300000 }).catch(() => console.log('no model in the card'));
  await page.waitForTimeout(wait * 1000);
  await page.screenshot({ path: `${OUT}/things-${name}.jpg`, quality: 88, timeout: 240000 });
  console.log('shot', name);
};
// every model on the ground: a picture a rarity, its six slots in a row (asked for, pictured when they have come; a
// rarity at a time: a headless Chrome draws by software, and thirty models' pictures at once are more than it holds)
for (const [tier, name] of [[5, 'gold'], [4, 'red'], [3, 'blue'], [2, 'green'], [1, 'white']]) {
  if (!('ground-' + name).includes(ONLY)) continue;
  await page.evaluate(tier => { const m = window.meadow, s = window.game.sim; window.clear(); window.put(m.x, m.z, 0, 0.34, 4.2); for (let slot = 0; slot < 6; slot++) Object.assign(s.drops.lay(window.thing(slot, tier)), { x: m.x + (slot - 2.5) * 1.7, z: m.z + 4.5 }); }, tier);
  await page.waitForFunction(() => [...window.game.dropsView.of.values()].every(v => v.model), null, { timeout: 900000 }).catch(() => console.log('not every model came'));
  await shot('ground-' + name, () => {}, 4);
}
// a thing's card by her: she wears a blue blade, a gold one lies before her; then a white one (worse)
await shot('card-better', () => { const m = window.meadow, s = window.game.sim; window.clear(); window.wear(3); window.put(m.x, m.z, 0, 0.3, 5); Object.assign(s.drops.lay(window.thing(0, 5)), { x: m.x + 1.2, z: m.z + 1.6 }); }, 8);
await shot('card-worse', () => { const m = window.meadow, s = window.game.sim; window.clear(); Object.assign(s.drops.lay(window.thing(2, 1, 5)), { x: m.x + 1.2, z: m.z + 1.6 }); }, 8);
// she, wearing nothing, blue, gold (her armour's glow and halo, her weapon's glow): from the front, near
for (const [name, tier] of [['none', 0], ['blue', 3], ['red', 4], ['gold', 5]])
  { await page.evaluate(tier => { const m = window.meadow; window.clear(); window.wear(tier); window.put(m.x, m.z, 0, 0.12, 3.2); window.game.cam.yaw = Math.PI * 0.8; }, tier); await shot("worn-" + name, () => {}, 4); }
// her bag: a gold helmet pointed at, against the blue one she wears
await shot('bag', () => { const g = window.game, s = g.sim; window.wear(3); s.loot.bag = [window.thing(1, 5), window.thing(4, 4), window.thing(5, 2), window.thing(2, 1)]; g.input.bag = true; g.inventory.show('bag'); g.inventory.sel = { at: 'bag', i: 0 }; }, 8);
console.log(await page.evaluate(() => { const g = window.game, out = []; g.heroView.rig.root.traverse(o => o.isMesh && out.push([o.name, o.material.type, o.material.emissive && o.material.emissive.getHexString(), o.material.emissiveIntensity, !!o.material.emissiveMap, o === (g.heroView.rig.grip && g.heroView.rig.grip.mesh)].join(' '))); return out.join(' | ') + ' // card: ' + JSON.stringify([g.things.card.drawn, !!g.things.card.stage, g.things.wear.now]); }));
console.log(errs.length ? 'errors:\n' + errs.join('\n') : 'no errors');
await browser.close();
