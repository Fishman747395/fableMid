// What the video card is given, and how many draw calls a frame, while things drop and are picked up
// (client/drops-view.js: the ground, client/loot-fx.js: the moment of a pickup), counted after the game has begun:
// shaders built, pictures and shapes sent up. Noughts under `shaders` and `programs` past the first act: no drop, no
// landing, no pickup is the first sight of anything (CLAUDE.md, «A hitch»). The things' models are asked for first
// (one of every slot and rarity, far off), so that what is counted after is the drops' own and not a model coming.
//   1. the game's server:   PORT=8227 node serve.js
//   2. this script:   URL=http://127.0.0.1:8227/ PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/loot-gl.mjs [low|mid|high|ultra]
// It runs on a page of before this module too (the same acts, nothing of the new is asked by name).
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const GFX = process.argv[2] || 'high', URL = process.env.URL || 'http://127.0.0.1:8092/';
const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 480, height: 270 } });
page.on('pageerror', e => console.log('[pageerror]', String(e).slice(0, 400)));
await page.addInitScript(gfx => {
  try { localStorage.setItem('gtamid.gfx', gfx); localStorage.setItem('gtamid.lang', 'ru'); } catch {}
  const P = WebGL2RenderingContext.prototype, S = (window.__gl = {});
  for (const name of ['compileShader', 'linkProgram', 'bufferData', 'texImage2D', 'texStorage2D', 'drawElements', 'drawArrays']) {
    const f = P[name];
    P[name] = function (...a) { S[name] = (S[name] || 0) + 1; return f.apply(this, a); };
  }
}, GFX);
await page.goto(URL, { waitUntil: 'load', timeout: 300000 });
await page.waitForFunction(() => window.game && window.game.things, null, { timeout: 600000 });
await page.evaluate(() => {
  const g = window.game, s = g.sim, W = s.world, h = s.hero;
  g.input.locked = true;
  for (const id of ['start', 'keys', 'talk', 'quest']) { const el = document.getElementById(id); if (el) el.style.display = 'none'; }
  s.raid.next = Infinity;
  g.intro.state = 'done';
  if (!g.menu.done) g.menu.choose('');
  s.monsters.packs = []; s.monsters.loose = []; // (nobody about: only the things are counted)
  window.thing = (slot, tier) => { let it; do it = s.loot.roll(tier, 40); while (it.slot !== slot); return it; };
  window.count = () => { const S = window.__gl, was = { ...S }; return () => Object.fromEntries(Object.keys(S).map(k => [k, S[k] - (was[k] || 0)])); };
  window.frames = n => new Promise(done => { const step = () => (n-- > 0 ? requestAnimationFrame(step) : done()); step(); });
  // an open meadow by where she starts (as loot-shots.mjs)
  const open = (x, z) => !W.col.blocked(x, z) && W.roadClear(x, z, 12) && W.waterAt(x, z) < W.groundAt(x, z) && W.slopeAt(x, z).s < 0.08;
  let at = null;
  for (let d = 30; d < 3000 && !at; d += 20) for (let a = 0; a < 16 && !at; a++) { const x = h.x + Math.cos(a / 2.546) * d, z = h.z + Math.sin(a / 2.546) * d; if (open(x, z) && open(x, z + 14) && open(x + 6, z + 10) && open(x - 6, z + 10)) at = { x, z }; }
  window.meadow = at;
  Object.assign(h, { inCar: false, x: at.x, z: at.z, y: W.floorAt(at.x, at.z, 1e9), vx: 0, vz: 0, yaw: 0, safe: 1e9, dead: 0 });
  g.cam.yaw = 0; g.cam.pitch = 0.2;
  // (one drop at her feet that has already landed: `at` set back past its arc and its beam's growth)
  window.lying = (d, ago = 120) => ((d.at = s.tick - ago), d);
  window.at = (dx, dz, r = 0) => ({ x: at.x + dx, y: h.y, z: at.z + dz, r, h: 2 });
});
await page.evaluate(() => window.game.details.idle());
await page.evaluate(() => window.frames(30));
const act = async (name, fn, until = null, frames = 20) => {
  const out = await page.evaluate(async ([src, wait, n]) => {
    const end = window.count();
    let k = 0;
    await (0, eval)(`(${src})`)();
    const done = wait ? (0, eval)(`(${wait})`) : null;
    for (let i = 0; i < (done ? 900 : n) && !(done && done() && i > 3); i++, k++) await window.frames(1);
    return { ...end(), frames: k };
  }, [fn.toString(), until ? until.toString() : null, frames]);
  const draws = Math.round((out.drawElements + out.drawArrays) / Math.max(1, out.frames));
  console.log(`${name.padEnd(50)} shaders ${out.compileShader} programs ${out.linkProgram} | pictures ${out.texImage2D + out.texStorage2D} buffers ${out.bufferData} | ${out.frames} frames, ${draws} draw calls a frame`);
  return draws;
};
console.log(`preset ${GFX}`);
await act('nothing (the frame as it is)', () => {});
// every model asked for once, 400 m off (they come, one a frame): from here on a drop is no model's first coming
await act('every thing\'s model asked for (far off; they come)', () => {
  const s = window.game.sim, m = window.meadow;
  for (let tier = 1; tier <= 5; tier++) for (let slot = 0; slot < 6; slot++) window.lying(s.drops.item(window.thing(slot, tier), { x: m.x + 400, y: s.hero.y, z: m.z + 400, r: 0 }));
}, () => { const v = window.game.dropsView; return [...v.of.values()].every(o => o.model || !o.body); }, 0);
await act('...they go (the ground bare again)', () => { window.game.sim.drops.list.length = 0; }, null, 30);
const bare = await act('nothing on the ground (a frame\'s cost)', () => {}, null, 10);
await act('a kill\'s burst: 30 drops, every slot and rarity, cards, cubes', () => {
  const s = window.game.sim, by = window.at(0, 14, 1.2);
  for (let tier = 1; tier <= 5; tier++) for (let slot = 0; slot < 4; slot++) s.drops.item(window.thing(slot, tier), by);
  for (let tier = 1; tier <= 5; tier++) s.drops.card(['wolf', 'orc', 'yeti', 'unicorn', 'dragon'][tier - 1], by);
  for (let tier = 1; tier <= 5; tier++) s.drops.cube(tier, by);
}, null, 70);
const lying = await act('the 30 lying (a frame\'s cost)', () => {}, null, 10);
console.log(`  draw calls of 30 drops lying: ${lying - bare}`);
await act('a blue thing picked up (F)', () => {
  const s = window.game.sim, h = s.hero;
  const d = window.lying(s.drops.item(window.thing(1, 3), { x: h.x + 1, y: h.y, z: h.z, r: 0 }));
  window.frames(3).then(() => s.drops.pick());
  return d;
}, null, 50);
await act('a gold thing picked up (F): the fanfare', () => {
  const s = window.game.sim, h = s.hero;
  window.lying(s.drops.item(window.thing(0, 5), { x: h.x + 1, y: h.y, z: h.z, r: 0 }));
  window.frames(3).then(() => s.drops.pick());
}, null, 70);
await act('a green card and a red cube walked over', () => {
  const s = window.game.sim, h = s.hero;
  window.lying(s.drops.card('orc', { x: h.x + 0.6, y: h.y, z: h.z, r: 0 }));
  window.lying(s.drops.cube(4, { x: h.x - 0.6, y: h.y, z: h.z, r: 0 }));
}, null, 50);
await act('nothing on the ground again', () => { window.game.sim.drops.list.length = 0; }, null, 30);
await browser.close();
