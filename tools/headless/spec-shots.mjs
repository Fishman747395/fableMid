// Pictures of the change of class (shared/spec.js) for an agent with no browser of the owner's at hand: an archer of
// level 10 by the elder of Hope, F: his talk of her two ways, its last line asking (1, 2, Esc); 2: she is a sniper,
// the news and the HUD's bar with her new spell on 4; 4: she draws the shot to the heart; the journal (J) naming it.
// spec-<n>-<what>.jpg in the folder given (or the current one), and spec.jpg there (or at SHEET): the pictures side by
// side (needs python3 with PIL). A headless Chrome draws by software, a frame a second or so: what it COUNTS is
// true (the page's errors, the shaders built: none in the frames after the first look), what it TIMES is not.
//   1. the game's server (the island):   PORT=8137 node serve.js
//   2. this script:   URL=http://127.0.0.1:8137/ PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs [SHEET=...] node tools/headless/spec-shots.mjs [folder] [low|mid|high|ultra]
import { execFileSync } from 'node:child_process';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = process.env.URL || 'http://127.0.0.1:8092/';
const OUT = process.argv[2] || '.', GFX = process.argv[3] || 'mid', SHEET = process.env.SHEET || `${OUT}/spec.jpg`;
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errs = [];
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('ReadPixels')) errs.push(m.text().slice(0, 200)); });
page.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 300)));
await page.addInitScript(gfx => {
  try { localStorage.setItem('gtamid.gfx', gfx); localStorage.setItem('gtamid.lang', 'ru'); } catch {}
  const P = WebGL2RenderingContext.prototype, link = P.linkProgram;
  window.__linked = 0;
  P.linkProgram = function (...a) { window.__linked++; return link.apply(this, a); };
}, GFX);
await page.goto(URL, { waitUntil: 'load' });
await page.waitForFunction(() => window.game, null, { timeout: 240000 });
const frames = n => page.evaluate(k => new Promise(done => { let i = 0; const f = () => (++i >= k ? done() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
// she has spoken with the elder (the side tasks are given), and stands `far` m in front of a person, facing him, the camera behind her
const standBy = (key, far) => page.evaluate(([key, far]) => {
  const g = window.game, W = g.sim.world, n = g.npcs.of(key), h = g.sim.hero, x = n.x + Math.sin(n.yaw) * far, z = n.z + Math.cos(n.yaw) * far;
  for (const id of ['start', 'keys']) document.getElementById(id).style.display = 'none';
  g.input.locked = true;
  if (g.sim.quests.i < 1) g.sim.quests.i = 1;
  Object.assign(h, { x, z, y: W.surfaceAt(x, z), vx: 0, vz: 0, vy: 0, air: false, inCar: false, yaw: Math.atan2(n.x - x, n.z - z) });
  g.cam.yaw = h.yaw;
  return { x: n.x, z: n.z, mark: g.sim.quests.side.mark(key) };
}, [key, far]);
const settle = async () => {
  await page.waitForTimeout(2000);
  await page.waitForFunction(() => window.game.firstSight.waiting === 0, null, { timeout: 120000 }).catch(() => {});
  await page.waitForTimeout(4000);
};
const shots = [];
const shot = async what => {
  const file = `${OUT}/spec-${shots.length}-${what}.jpg`;
  await page.screenshot({ path: file, type: 'jpeg', quality: 85, timeout: 240000 });
  const st = await page.evaluate(() => { const g = window.game, T = g.talk, h = g.sim.hero; return { talk: T.phase, line: T.i, asking: T.asking, cls: h.cls, lvl: h.lvl, spec: h.spec, spell: h.spell && h.spell.kind, bar: document.getElementById('spells')?.textContent, linked: window.__linked }; });
  shots.push([file, what]);
  console.log(what, JSON.stringify(st));
  return st;
};


// an archer of level 10, past the elder's first talk
await page.evaluate(async () => {
  const P = await import('/shared/progress.js'), C = await import('/shared/classes.js'), g = window.game;
  if (g.sim.hero.cls !== 'archer') C.setClass(g.sim, 'archer');
  P.setLevel(g.sim, 10);
});
// 1. F by the elder: his talk of the ways
await standBy('elder', 1.8);
await settle();
await page.keyboard.press('KeyF');
await page.waitForFunction(() => window.game.talk.phase === 'talk', null, { timeout: 120000 });
await page.waitForFunction(() => window.game.talk.shotT > 0.15, null, { timeout: 60000 });
await shot('elder-talk');
for (let i = 0; i < 3; i++) {
  await page.evaluate(() => window.game.talk.key('Enter', false));
  await page.waitForFunction(k => window.game.talk.i === k && window.game.talk.shotT > 0.15, i + 1, { timeout: 60000 });
}
// 2. the last line asks: 1, 2 or Esc
await shot('elder-asks');
await page.waitForTimeout(3000);
// 3. 2: the sniper; the news and the bar
await page.keyboard.press('Digit2');
await page.waitForFunction(() => window.game.sim.hero.spec === 'sniper', null, { timeout: 60000 });
await page.waitForFunction(() => window.game.talk.phase === '', null, { timeout: 60000 });
await frames(4);
await shot('chosen-hud');
// 4. 4: the shot to the heart, drawn
await page.evaluate(() => { const h = window.game.sim.hero; h.yaw += Math.PI; window.game.cam.yaw = h.yaw; });
await frames(3);
await page.keyboard.press('Digit4');
await page.waitForFunction(() => window.game.sim.hero.spell?.kind === 'heart' && window.game.sim.hero.spell.t > 1, null, { timeout: 60000 });
await shot('heart-draw');
// 5. the journal names it
await page.keyboard.press('KeyJ');
await frames(4);
await page.waitForTimeout(1000);
await shot('journal');
console.log('errors:', errs.length, errs.slice(0, 6));
await browser.close();
try {
  execFileSync('python3', ['-c', `
import sys
from PIL import Image, ImageDraw
files = sys.argv[2::2]; names = sys.argv[3::2]
ims = [Image.open(f) for f in files]
w, h = 480, 270
cols = 3; rows = (len(ims) + cols - 1) // cols
sheet = Image.new('RGB', (w * cols, (h + 22) * rows), (16, 16, 16))
d = ImageDraw.Draw(sheet)
for k, (im, name) in enumerate(zip(ims, names)):
    x, y = (k % cols) * w, (k // cols) * (h + 22)
    sheet.paste(im.resize((w, h)), (x, y + 22))
    d.text((x + 6, y + 5), f'{k}  {name}', fill=(255, 215, 106))
sheet.save(sys.argv[1], quality=85)
`, SHEET, ...shots.flat()], { stdio: 'inherit' });
  console.log('sheet:', SHEET);
} catch (e) {
  console.log('no sheet (python3 with PIL?):', String(e).slice(0, 200));
}
