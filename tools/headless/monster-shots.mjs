// Pictures of the creatures for an agent with no browser of the owner's (see shots.mjs for how a headless Chrome draws
// the game): all nineteen kinds in three rows on the old world's runway (flat tarmac, nothing in the way), a fight with a pack, the look of a blow, her pet and the list of
// her things, the taming (its cast and its mark), her chain and her three spells, an invasion with its leader (stunned too), her fall.  shot-<name>.jpg in the folder given (or the current one).
//   1. the game's server:   MAP=world node serve.js            (in the game's folder)
//      (MAP=world: these pictures stand on the old world's places; the plain server plays the island)
//   2. this script:         PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/monster-shots.mjs [folder] [a part of the pictures' names: only those]
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = process.env.URL || 'http://127.0.0.1:8092/';
const OUT = process.argv[2] || '.', ONLY = process.argv[3] || '';
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errs = [];
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('ReadPixels')) errs.push(m.text().slice(0, 200)); });
page.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 300)));
// (LOOK=low | fine: the creatures' look, client/monster-looks.js; none: the look of a first visit)
await page.addInitScript(look => { try { localStorage.setItem('gtamid.gfx', 'high'); localStorage.setItem('gtamid.lang', 'ru'); if (look) localStorage.setItem('gtamidfable.look', look); } catch {} }, process.env.LOOK || '');
await page.goto(URL, { waitUntil: 'load' });
await page.waitForFunction(() => window.game, null, { timeout: 180000 });
await page.evaluate(() => {
  const g = window.game, s = g.sim, W = s.world, F = W.decor.airfield;
  g.input.locked = true;
  document.head.appendChild(document.createElement('style')).textContent = '#start, #keys { visibility: hidden }'; // (a picture of a stopped game shows the game, not the words over it: neither the start's nor the keys' help)
  s.raid.next = Infinity;
  s.life = Infinity;
  // she stands on the runway, the camera looks along +z
  window.put = (x, z, yaw = 0, pitch = 0.12) => { Object.assign(s.hero, { inCar: false, x, z, y: W.surfaceAt(x, z), vx: 0, vz: 0, yaw, safe: 1e9, hp: s.loot.hpMax, dead: 0 }); g.cam.yaw = yaw; g.cam.pitch = pitch; };
  // a row of creatures facing her, standing still
  window.row = (kinds, x0, z, gap) => kinds.map((k, i) => { const m = s.monsters.add(k, x0 + (i - (kinds.length - 1) / 2) * gap, z, { home: { x: x0, z } }); m.yaw = Math.PI; m.stroll = 1e9; return m; });
  window.F = F;
  // strong creatures that do not hurt, at places by (x, z): what her blows are shown on
  window.foes = (kind, x, z, at) => at.map(([dx, dz]) => { const m = s.monsters.add(kind, x + dx, z + dz, { home: { x: x + dx, z: z + dz }, hp: 50 }); m.dmg = 0; return m; });
  // a key pressed once, when the game runs and `ready()` says so (a spell needs the creatures about her counted)
  window.press = (code, ready = () => true) => { clearInterval(window.cast); window.cast = setInterval(() => { if (!g.input.locked || !ready()) return; g.input.pressed.add(code); clearInterval(window.cast); }, 30); };
  // her fight begins anew: her mana full, her spells ready, no ring on her finger, nobody about
  window.fresh = (x, z, pitch) => { g.input.locked = true; s.loot.worn.fill(null); s.loot.sum(); s.monsters.loose = []; window.put(x, z, 0, pitch); Object.assign(s.hero, { safe: 0, mp: 100, dashCd: 0, combo: 0, chainT: 99, swing: -1, spell: null, rush: null }); Object.assign(s.hero.cds, { lunge: 0, storm: 0, phantom: 0 }); };
});
const shots = [
  // where she comes into the world: the square in Warsaw, the tower before her, the show on her left (more of Warsaw: warsaw-shots.mjs)
  ['start', () => { const g = window.game; g.cam.yaw = g.sim.hero.yaw; g.cam.pitch = 0.12; }, 5],
  ['zoo-D', () => { const x = window.F.x + 30, z = window.F.z; window.put(x, z - 4); window.row(['wolf', 'orc', 'yeti', 'skeleton', 'wispBlue', 'wispRed', 'kraken', 'pirate'], x, z + 4, 2.4); }, 6],
  ['zoo-CB', () => { const g = window.game; g.sim.monsters.loose = []; const x = window.F.x + 60, z = window.F.z; window.put(x, z - 5); window.row(['salamander', 'predator', 'nightmare', 'unicorn', 'centaur', 'naga'], x, z + 4, 3); }, 6],
  ['zoo-AS', () => { const g = window.game; g.sim.monsters.loose = []; const x = window.F.x + 95, z = window.F.z; window.put(x, z - 9, 0, 0.1); window.row(['cerberus', 'djinn', 'angel', 'dragon', 'deathTyrant'], x, z + 4, 4.6); }, 6],
  ['fight', () => { const g = window.game, s = g.sim; s.monsters.loose = []; const x = window.F.x + 30, z = window.F.z; window.put(x, z, 0, 0.25); s.hero.safe = 0;
      ['wolf', 'wolf', 'orc', 'wispBlue'].forEach((k, i) => s.monsters.add(k, x - 4 + i * 3, z + 9 + (i % 2) * 5, { home: { x, z: z + 9 } })); }, 5],
  // the look of a blow. Each picture is taken with the game stopped at the moment (the page's own pause: nothing
  // moves, what is seen stays): the trail in the middle of a swing; sparks and the number a moment after a blow
  // landed; a critical blow that fells (the ring, the flash). The creature stands a little to her side: seen past her
  ['blow-trail', () => { const g = window.game, s = g.sim; s.monsters.loose = []; const x = window.F.x + 30, z = window.F.z; window.put(x, z, 0, 0.22); s.hero.safe = 0;
      const m = s.monsters.add('yeti', x - 1.7, z + 2.3, { home: { x: x - 1.7, z: z + 2.3 }, hp: 50 }); m.dmg = 0; m.yaw = Math.PI; window.foe = m; window.cut = setInterval(() => g.input.locked && g.input.pressed.add('Mouse0'), 50); }, 0.2,
    () => { const g = window.game, h = g.sim.hero; return g.bladeFx.trail.visible && h.swing > 0.2 && !(g.input.locked = false); }],
  ['blow-hit', () => { const g = window.game; window.from = g.sim.monsters.struck; g.input.locked = true; }, 0.2,
    () => { const g = window.game, H = g.sim.monsters.hits; return g.sim.monsters.struck > window.from && g.sim.tick - H.at(-1).tick >= 7 && !(g.input.locked = false); }],
  ['blow-crit-fell', () => { const g = window.game, s = g.sim; s.loot.take({ slot: 4, tier: 3, lv: 10, v: 100, af: [] }); window.foe.hp = 20; window.from = s.monsters.struck; g.input.locked = true; }, 0.2,
    () => { const g = window.game, H = g.sim.monsters.hits; return g.sim.monsters.struck > window.from && g.sim.tick - H.at(-1).tick >= 6 && !(g.input.locked = false); }],
  // the third cut of a chain (the wide trail, the creature shoved back), then her spells, each stopped in its middle
  ['chain-heavy', () => { const x = window.F.x + 30, z = window.F.z; window.fresh(x, z, 0.22); window.foes('yeti', x, z, [[-1.7, 2.3]])[0].yaw = Math.PI;
      clearInterval(window.cut); window.cut = setInterval(() => window.game.input.locked && window.game.input.pressed.add('Mouse0'), 50); }, 0.2,
    () => { const g = window.game, h = g.sim.hero; return h.combo === 2 && g.bladeFx.trail.visible && h.swing > 0.34 && !(g.input.locked = false); }],
  ['spell-storm', () => { clearInterval(window.cut); const x = window.F.x + 30, z = window.F.z; window.fresh(x, z, 0.3); window.foes('wolf', x, z, [[2.5, 0], [-2.5, 0.5], [0, 3], [0.5, -2.8], [2, 2.4]]); window.press('KeyE', () => window.game.sim.monsters.near.length >= 5); }, 0.2,
    () => { const g = window.game, h = g.sim.hero; return h.spell && h.spell.kind === 'storm' && h.spell.t > 0.65 && !(g.input.locked = false); }],
  ['spell-lunge', () => { const x = window.F.x + 30, z = window.F.z; window.fresh(x, z, 0.28); window.foes('orc', x, z, [[-0.6, 3], [0.5, 5.5], [0, 8]]); window.press('Mouse2', () => window.game.sim.monsters.near.length >= 3); }, 0.2,
    () => { const g = window.game, h = g.sim.hero; return h.spell && h.spell.kind === 'lunge' && h.spell.t > 0.1 && !(g.input.locked = false); }],
  ['spell-phantom', () => { const x = window.F.x + 30, z = window.F.z; window.fresh(x, z, 0.3); window.foes('wolf', x, z, [[-5, 6], [5, 7], [0, 10]]); window.press('KeyR', () => window.game.sim.monsters.near.length >= 3); }, 0.2,
    () => { const g = window.game, h = g.sim.hero; return h.spell && h.spell.kind === 'phantom' && h.spell.n >= 3 && !(g.input.locked = false); }],
  ['pet-bag', () => { clearInterval(window.cut); const g = window.game, s = g.sim; g.input.locked = true; s.loot.worn.fill(null); s.loot.sum(); s.monsters.loose = []; const x = window.F.x + 60, z = window.F.z; window.put(x, z, 0.6, 0.2);
      const p = (s.pet.it = s.pet.make('cerberus', { x: x + 2.5, y: s.hero.y, z: z + 3, yaw: 2 })); p.lvl = 42; s.pet.grow(p); p.hp = p.max * 0.7;
      for (let i = 0; i < 12; i++) s.loot.take(s.loot.roll(1 + (i % 3), 10 + i * 4));
      s.loot.cards = { wolf: 4, orc: 2, dragon: 1, unicorn: 3 }; g.input.bag = true; }, 4],
  // the taming: a card of the wolf's kind, T by it (at full health, calm), the picture taken in the middle of the cast
  // (the circle under it, the thread, the bar over her); then the mark the cast leaves on it
  ['tame-cast', () => { const g = window.game, s = g.sim; g.input.locked = true; g.input.bag = false; s.pet.it = null; s.monsters.loose = []; const x = window.F.x + 30, z = window.F.z; window.put(x, z, 0.55, 0.42);
      const m = s.monsters.add('wolf', x + 2.2, z + 3.6, { home: { x: x + 2.2, z: z + 3.6 } }); m.yaw = Math.PI + 0.5; m.stroll = 1e9; window.foe = m; s.loot.cards = { wolf: 2, orc: 1, dragon: 1 }; window.press('KeyT', () => s.monsters.near.includes(m)); }, 0.2,
    () => { const c = window.game.sim.pet.cast; return !!c && c.t > 1.8 && !(window.game.input.locked = false); }],
  ['tame-mark', () => { window.game.input.locked = true; }, 0.3, () => { const s = window.game.sim; return s.pet.mark === window.foe && s.pet.mark.hp === s.pet.mark.max && !(window.game.input.locked = false); }],
  ['raid', () => { const g = window.game, s = g.sim, W = s.world; g.input.bag = false; s.pet.it = null; window.put(W.spawn.x, W.spawn.z, Math.PI, 0.1); s.hero.safe = 0; s.raid.next = 0; }, 3],
  // (the leader's circle: she is put by it, the camera looks down at it from behind her; the picture is taken as the blow is wound up)
  ['raid-slam', () => { const g = window.game, s = g.sim, R = s.raid.on, h = s.hero; if (!R) return; const b = R.boss; Object.assign(h, { x: b.x + 5, z: b.z + 5, hp: s.loot.hpMax, safe: 0 }); b.slamCd = 0; g.cam.yaw = Math.atan2(b.x - h.x, b.z - h.z); g.cam.pitch = 0.5; }, 0.3,
    () => { const R = window.game.sim.raid.on; return !R || R.boss.slam > 0.4; }],
  // (the leader's guard worn through: it hangs stunned, the screen says so)
  ['raid-open', () => { const g = window.game, s = g.sim, R = s.raid.on, h = s.hero; if (!R) return; const b = R.boss; while (!b.open) s.monsters.damage(b, 1, 'hero', false, 'heavy'); h.safe = 1e9; g.cam.yaw = Math.atan2(b.x - h.x, b.z - h.z); g.cam.pitch = 0.1; }, 1.5],
  ['raid-crowd', () => { const g = window.game, s = g.sim, R = s.raid.on, h = s.hero; if (!R) return; h.safe = 1e9; h.hp = s.loot.hpMax; g.cam.pitch = 0.2; }, 3],
  ['dead', () => { const g = window.game, s = g.sim; s.hero.hp = 1; s.hero.safe = 0; }, 3],
];
for (const [name, set, secs, when] of shots) {
  if (!name.includes(ONLY)) continue;
  await page.evaluate(set);
  if (when) await page.waitForFunction(when, null, { timeout: 60000 }).catch(() => console.log(name, ': the moment did not come'));
  await page.waitForTimeout(secs * 1000);
  await page.screenshot({ path: `${OUT}/shot-${name}.jpg`, type: 'jpeg', quality: 80 });
  const st = await page.evaluate(() => { const g = window.game, s = g.sim, h = s.hero; return { tick: s.tick, hero: [h.x, h.y, h.z].map(v => +v.toFixed(1)), hp: Math.round(h.hp), dead: +h.dead.toFixed(1), near: s.monsters.near.length, drawn: g.monsterViews.views.size, shots: s.monsters.shots.length, raid: s.raid.on ? `${s.raid.on.boss.kind} ${Math.round(s.raid.on.boss.hp)}/${s.raid.on.boss.max} k=${s.raid.on.boss.k.toFixed(2)} mob ${s.raid.on.mob.length}` : '', pet: s.pet.it ? `${s.pet.it.kind} ${s.pet.it.lvl}` : '', events: s.events.slice(-4).map(e => e.kind).join(','), fx: `${g.fightFx.sparks.length} sparks, ${g.fightFx.numbers.length} numbers, ${g.fightFx.rings.filter(r => r.mesh.visible).length} rings, trail ${g.bladeFx.trail.visible}, flash ${g.fightFx.flash.toFixed(2)}, shake ${g.fightFx.trauma.toFixed(2)}` }; });
  console.log(name, JSON.stringify(st));
}
console.log('errors:', errs.length, errs.slice(0, 5));
await browser.close();
