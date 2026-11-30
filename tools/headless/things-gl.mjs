// What the video card is given when a thing first drops, when its model comes, when its card first opens (by the
// thing, then in her bag) and when she first wears a gold armour and weapon, counted after the game has begun, both
// renderers together (the page's, and the card's own little one): shaders built, pictures and shapes sent up.
// Noughts under `shaders`: none of it can hang the picture (CLAUDE.md, «A hitch»). Pictures go up when a model comes
// (three or four of it, one a frame: client/stream-loader.js) and once more when the card first draws it.
//   1. the game's server:   PORT=8227 node serve.js
//   2. this script:   URL=http://127.0.0.1:8227/ PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/things-gl.mjs [low|mid|high|ultra]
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
  const g = window.game, s = g.sim;
  g.input.locked = true;
  for (const id of ['start', 'keys', 'talk', 'quest']) { const el = document.getElementById(id); if (el) el.style.display = 'none'; }
  s.raid.next = Infinity;
  g.intro.state = 'done';
  if (!g.menu.done) g.menu.choose('');
  s.monsters.packs = []; s.monsters.loose = []; // (nobody about: only the things are counted)
  window.thing = (slot, tier) => { let it; do it = s.loot.roll(tier, 40); while (it.slot !== slot); return it; };
  window.count = () => { const S = window.__gl, was = { ...S }; return () => Object.fromEntries(Object.keys(S).map(k => [k, S[k] - (was[k] || 0)])); };
  window.frames = n => new Promise(done => { const step = () => (n-- > 0 ? requestAnimationFrame(step) : done()); step(); });
});
await page.evaluate(() => window.game.details.idle()); // (the details have come: what is counted below is the things' own)
await page.evaluate(() => window.frames(30));
const act = async (name, fn, until = null) => {
  const out = await page.evaluate(async ([src, wait]) => {
    const end = window.count();
    let frames = 0;
    await (0, eval)(`(${src})`)();
    const done = wait ? (0, eval)(`(${wait})`) : null;
    for (let i = 0; i < (done ? 600 : 20) && !(done && done() && i > 3); i++, frames++) await window.frames(1);
    return { ...end(), frames };
  }, [fn.toString(), until ? until.toString() : null]);
  const draws = Math.round((out.drawElements + out.drawArrays) / Math.max(1, out.frames));
  console.log(`${name.padEnd(46)} shaders ${out.compileShader} programs ${out.linkProgram} | pictures ${out.texImage2D + out.texStorage2D} buffers ${out.bufferData} | ${out.frames} frames, ${draws} draw calls a frame`);
};
console.log(`preset ${GFX}`);
await act('nothing (the frame as it is)', () => {});
await act('a gold ring drops: its plain shape', () => { const s = window.game.sim; window.d = s.drops.lay(window.thing(4, 5)); });
await act('...its model comes and is worn', () => {}, () => { const v = window.game.dropsView.of.get(window.d.id); return v && v.model; });
await act('...the card by it, its model in it', () => { const h = window.game.sim.hero; Object.assign(window.d, { x: h.x + 1, z: h.z }); }, () => window.game.things.card.drawn);
await act('the card stays (a frame\'s cost of it)', () => {});
await act('a second thing of the same model', () => { window.game.sim.drops.lay(window.thing(4, 5)); });
await act('a red blade drops, its model comes', () => { window.e = window.game.sim.drops.lay(window.thing(0, 4)); }, () => { const v = window.game.dropsView.of.get(window.e.id); return v && v.model; });
await act('nothing on the ground again', () => { window.game.sim.drops.list.length = 0; });
await act('she wears gold: armour and weapon', () => { const s = window.game.sim; s.loot.worn[2] = window.thing(2, 5); s.loot.worn[0] = window.thing(0, 5); s.loot.sum(); });
await act('her bag, a gold helmet\'s card in it', () => { const g = window.game, s = g.sim; s.loot.bag = [window.thing(1, 5)]; g.input.bag = true; g.inventory.show('bag'); g.inventory.sel = { at: 'bag', i: 0 }; }, () => window.game.things.card.drawn);
await browser.close();
