// Pictures of the talk of Hope played as a scene (client/talk-scene.js), for an agent with no browser of the owner's
// at hand: she walks up to the elder, the bars come in, the camera shows the two of them and then the one who speaks
// on each line (Enter), Esc ends it and the camera comes back behind her. talk-<n>-<what>.jpg in the folder given (or
// the current one), and talk-scene.jpg there (or at SHEET): the pictures side by side (needs python3 with PIL). A headless Chrome
// draws by software, a frame a second or so: what it COUNTS is true (the page's errors, the shaders built in the
// scene's frames: there must be none), what it TIMES is not (the scene's moments are waited for by its own state).
//   1. the game's server (the island):   PORT=8137 node serve.js
//   2. this script:   URL=http://127.0.0.1:8137/ PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs [SHEET=tools/headless/out/talk-scene.jpg] node tools/headless/talk-shots.mjs [folder] [low|mid|high|ultra]
import { execFileSync } from 'node:child_process';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = process.env.URL || 'http://127.0.0.1:8092/';
const OUT = process.argv[2] || '.', GFX = process.argv[3] || 'mid', SHEET = process.env.SHEET || `${OUT}/talk-scene.jpg`;
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errs = [];
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('ReadPixels')) errs.push(m.text().slice(0, 200)); });
page.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 300)));
await page.addInitScript(gfx => {
  try { localStorage.setItem('gtamid.gfx', gfx); localStorage.setItem('gtamid.lang', 'ru'); } catch {}
  // (the shaders built are counted: none may be built in the scene's frames)
  const P = WebGL2RenderingContext.prototype, link = P.linkProgram;
  window.__linked = 0;
  P.linkProgram = function (...a) { window.__linked++; return link.apply(this, a); };
}, GFX);
await page.goto(URL, { waitUntil: 'load' });
await page.waitForFunction(() => window.game, null, { timeout: 240000 });
// she stands `far` m from the elder on the side he faces (his village's road), facing him, the camera behind her
const n = await page.evaluate(far => {
  const g = window.game, W = g.sim.world, n = g.npcs.of('elder'), h = g.sim.hero, x = n.x + Math.sin(n.yaw) * far, z = n.z + Math.cos(n.yaw) * far;
  for (const id of ['start', 'keys']) document.getElementById(id).style.display = 'none'; // (the start screen's and the keys' words would lie over the picture)
  g.input.locked = true;
  Object.assign(h, { x, z, y: W.surfaceAt(x, z), vx: 0, vz: 0, vy: 0, air: false, inCar: false, yaw: Math.atan2(n.x - x, n.z - z) });
  g.cam.yaw = h.yaw;
  return { x: n.x, z: n.z };
}, 4.2);
await page.waitForTimeout(3000);
await page.waitForFunction(() => window.game.firstSight.waiting === 0, null, { timeout: 120000 }).catch(() => {});
await page.waitForTimeout(8000);
const shots = [];
const shot = async what => {
  const file = `${OUT}/talk-${shots.length}-${what}.jpg`;
  await page.screenshot({ path: file, type: 'jpeg', quality: 85, timeout: 240000 });
  const st = await page.evaluate(() => { const g = window.game, T = g.talk; return { phase: T.phase, line: T.i, shot: T.shot, speaker: T.speaker, linked: window.__linked, programs: g.renderer.info.programs.length }; });
  shots.push([file, what]);
  console.log(what, JSON.stringify(st));
  return st;
};
await shot('walking-up');
// she walks up to him: the talk begins
await page.evaluate(() => window.game.input.held.add('KeyW'));
await page.waitForFunction(() => window.game.talk.on, null, { timeout: 120000 });
await page.evaluate(() => window.game.input.held.delete('KeyW'));
const before = await page.evaluate(() => window.__linked);
await page.waitForFunction(() => window.game.talk.phase === 'in' && window.game.talk.t > 0.02, null, { timeout: 60000 }).catch(() => {});
await shot('bars-coming');
await page.waitForFunction(() => window.game.talk.phase === 'talk', null, { timeout: 60000 });
const lines = await page.evaluate(() => window.game.talk.lines.length);
for (let i = 0; i < lines; i++) {
  if (i) await page.evaluate(() => window.game.talk.key('Enter', false));
  await page.waitForFunction(k => window.game.talk.i === k && window.game.talk.shotT > 0.15, i, { timeout: 60000 });
  const st = await shot(`line${i}-${await page.evaluate(() => window.game.talk.speaker)}`);
  if (st.line !== i) console.log('  (the line went on by itself before the picture)');
}
const during = await page.evaluate(() => window.__linked);
await page.evaluate(() => window.game.talk.key('Escape', false));
await page.waitForFunction(() => window.game.talk.phase === 'out' && window.game.talk.t > 0.02, null, { timeout: 60000 }).catch(() => {});
await shot('bars-going');
await page.waitForFunction(() => window.game.talk.phase === '', null, { timeout: 60000 });
await page.waitForTimeout(3000);
await shot('behind-her');
const after = await page.evaluate(() => window.__linked);
console.log(`shaders built: in the scene's frames ${during - before}, as it ended ${after - during}; the elder at ${n.x.toFixed(1)}, ${n.z.toFixed(1)}`);
console.log('errors:', errs.length, errs.slice(0, 6));
await browser.close();
// the sheet: the pictures side by side, three a row, each with its name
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
