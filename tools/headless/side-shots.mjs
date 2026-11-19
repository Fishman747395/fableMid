// Pictures of the side tasks (shared/side-quests.js) for an agent with no browser of the owner's at hand: a giver with
// the «!» over his head (the hunter by her hut near Hope), F by him and the talk of her task played as a scene, her
// task's line under the main one at the top right, a «?» over him when it is ready, a task's thing on the ground (the
// goat's bell), and the map (M) with the givers' marks and her side tasks' goals, a giver's card under the cursor.
// side-<n>-<what>.jpg in the folder given (or the current one), and side-quests.jpg there (or at SHEET): the pictures
// side by side (needs python3 with PIL). A headless Chrome draws by software, a frame a second or so: what it COUNTS is
// true (the page's errors, the shaders built: none in the frames after the first look), what it TIMES is not.
//   1. the game's server (the island):   PORT=8137 node serve.js
//   2. this script:   URL=http://127.0.0.1:8137/ PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs [SHEET=...] node tools/headless/side-shots.mjs [folder] [low|mid|high|ultra]
import { execFileSync } from 'node:child_process';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = process.env.URL || 'http://127.0.0.1:8092/';
const OUT = process.argv[2] || '.', GFX = process.argv[3] || 'mid', SHEET = process.env.SHEET || `${OUT}/side-quests.jpg`;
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
  const file = `${OUT}/side-${shots.length}-${what}.jpg`;
  await page.screenshot({ path: file, type: 'jpeg', quality: 85, timeout: 240000 });
  const st = await page.evaluate(() => { const g = window.game, T = g.talk, S = g.sim.quests.side; return { talk: T.phase, line: T.i, speaker: T.speaker, side: S.save(), hint: document.getElementById('hint')?.textContent, linked: window.__linked }; });
  shots.push([file, what]);
  console.log(what, JSON.stringify(st));
  return st;
};

// 1. the hunter with a «!»
const hunter = await standBy('hunter', 6);
console.log('the hunter at', hunter);
await settle();
await shot('giver-mark');
// 2. F by him: the talk of her task
await standBy('hunter', 1.8);
await frames(3);
await page.keyboard.press('KeyF');
await page.waitForFunction(() => window.game.talk.phase === 'talk', null, { timeout: 120000 });
await page.waitForFunction(() => window.game.talk.shotT > 0.15, null, { timeout: 60000 });
await shot('talk-first');
await page.evaluate(() => window.game.talk.key('Enter', false));
await page.waitForFunction(() => window.game.talk.i === 1 && window.game.talk.shotT > 0.15, null, { timeout: 60000 });
await shot('talk-second');
await page.evaluate(() => window.game.talk.key('Escape', false));
await page.waitForFunction(() => window.game.talk.phase === '', null, { timeout: 60000 });
// 3. her side task's line under the main one; and the goat's task too, its bell on the ground
await page.evaluate(() => {
  const g = window.game, S = g.sim.quests.side;
  if (!S.on.some(t => t.id === 'goat')) S.on.push({ id: 'goat', got: 0 });
  S.on.find(t => t.id === 'wisps').got = 4;
});
await standBy('hunter', 7);
await frames(4);
await shot('hud-line');
const bell = await page.evaluate(() => {
  const g = window.game, T = g.npcs.things.goat.at, h = g.sim.hero, W = g.sim.world, x = T.x + 5, z = T.z + 1.5;
  Object.assign(h, { x, z, y: W.surfaceAt(x, z), vx: 0, vz: 0, yaw: Math.atan2(T.x - x, T.z - z) });
  g.cam.yaw = h.yaw;
  return T;
});
console.log('the bell at', bell);
await settle();
await shot('thing');
// 4. ready: a «?» over the hunter
await page.evaluate(() => (window.game.sim.quests.side.on.find(t => t.id === 'wisps').got = 6));
await standBy('hunter', 6);
await settle();
await shot('ready-mark');
// 5. the map: the givers' marks, her goals, the hunter's card
await page.keyboard.press('KeyM');
await page.evaluate(() => { const i = window.game.input; if (i.onMap) i.locked = false; });
await page.evaluate(() => { const m = window.game.worldMap; m.zoom(-1); });
await frames(6);
await page.waitForTimeout(3000);
const at = await page.evaluate(c => { const v = window.game.worldMap.view; return [Math.round(v.w / 2 + (c.x - v.cx) * v.s), Math.round(v.h / 2 + (c.z - v.cz) * v.s)]; }, hunter);
await page.mouse.move(at[0] + 2, at[1] - 2);
await frames(4);
console.log('the card:', JSON.stringify(await page.evaluate(() => window.game.worldMap.card)), 'marks:', JSON.stringify(await page.evaluate(() => window.game.worldMap.marks.filter(m => m.k === 'giver' || m.k === 'side'))));
await shot('map');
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
