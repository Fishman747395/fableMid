// Pictures of parkour on the obstacle course by Город Надежды (shared/parkour.js, shared/island-course.js; her poses:
// client/hero-climb.js): the course from its start, a vault, a mantle, a hang (from behind, from her side, and with the
// camera turned to where the wall is: it must stay out of it), a shimmy, a leap up, the landing roll.
// parkour-<name>.jpg in the folder given (or the current one), and parkour.jpg, all of them on one sheet.
// For an agent with no browser of the owner's at hand: a headless Chrome draws the game by software (SwiftShader), a
// frame a second or so. What it COUNTS is true (the page's errors, the state printed with each picture), what it TIMES is not.
//   1. the game's server:   PORT=8231 node serve.js            (in the game's folder: the island)
//   2. this script:         URL=http://127.0.0.1:8231/ PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/parkour-shots.mjs [folder] [low|mid|high] [a part of a shot's name]
// Each shot puts her on the course, presses the keys a player would (through the page's own input), waits for the
// moment by the Sim's state and holds the game there (the page's pause).
import { execFileSync } from 'node:child_process';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = process.env.URL || 'http://127.0.0.1:8092/';
const OUT = process.argv[2] || '.', GFX = process.argv[3] || 'high', ONLY = process.argv[4] || '';
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errs = [];
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('ReadPixels')) errs.push(m.text().slice(0, 300)); });
page.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 400)));
const lost = new Set(); // (what the page asked for and did not get: said by its path alone)
page.on('requestfailed', r => lost.add(new globalThis.URL(r.url()).pathname));
await page.addInitScript(gfx => { try { localStorage.setItem('gtamid.gfx', gfx); localStorage.setItem('gtamid.lang', 'ru'); } catch {} }, GFX);
await page.goto(URL, { waitUntil: 'load' });
await page.waitForFunction(() => window.game, null, { timeout: 300000 });
const has = await page.evaluate(() => {
  const g = window.game, s = g.sim, W = s.world, C = W.course;
  if (!C) return false;
  document.head.appendChild(document.createElement('style')).textContent = '#start, #classes, #classNote, #keys, #hud, #spells, #quest, #talk { visibility: hidden }';
  s.life = Infinity;
  s.quests.given = false; // (no tasks: these are pictures of her moves)
  s.monsters.packs = [];
  s.monsters.loose = [];
  if (s.raid) s.raid.next = Infinity;
  const part = (window.part = Object.fromEntries(C.parts.map(p => [p.id, p])));
  window.lane = C.z + 7;
  window.EAST = Math.PI / 2;
  // she stands on the course at x (of the world), on the line z, looking east; the camera `turn` eighths of a turn off
  // behind her to her right (0: behind her, 2: at her right side, -2: at her left), `pitch` up; nothing pressed. Her
  // keys go by the camera, so `east` is the keys that take her east as it stands
  window.put = (x, z = window.lane, turn = 0, pitch = 0.18) => {
    g.input.locked = true;
    g.input.held.clear();
    const h = s.hero;
    Object.assign(h, { inCar: false, x, z, y: W.col.floor(x, z, Infinity, -Infinity), vx: 0, vz: 0, vy: 0, air: false, yaw: window.EAST, park: null, rush: null, spell: null, swing: -1, plunge: false, jumpCd: 0, again: 1, dead: 0, safe: 0 });
    g.cam.yaw = window.EAST + (turn * Math.PI) / 4;
    window.east = { 0: ['KeyW'], 1: ['KeyW', 'KeyD'], 2: ['KeyD'], '-1': ['KeyW', 'KeyA'], '-2': ['KeyA'] }[turn];
    g.cam.pitch = pitch;
    window.t0 = s.tick;
  };
  window.hold = (...codes) => [...window.east, ...codes].forEach(c => g.input.held.add(c));
  // a key pressed once, in a frame in which the game is played
  window.press = code => { clearInterval(window.cast); window.cast = setInterval(() => { if (!g.input.locked) return; g.input.pressed.add(code); clearInterval(window.cast); }, 30); };
  window.stop = () => !(g.input.locked = false); // the page's own pause: what is seen stays
  window.park = () => s.hero.park || { k: '', t: 0, T: 1, s: 0, top: 0 };
  window.r = 0.4;
  return Object.keys(part).length;
});
if (!has) throw new Error('this map has no course (the island: a plain `node serve.js`)');
// the course's mesh and her poses come after the game has begun (client/late-models.js)
await page.waitForFunction(() => !!window.game.scene.getObjectByName('course'), null, { timeout: 120000 }).catch(() => console.log('the course\'s mesh did not come'));
// [name, what is set, the moment waited for, where the camera is put for the picture (after the moment)]
const shots = [
  ['course', () => { window.put(window.part.floor.minX + 2, window.lane, 0, 0.3); }, () => window.game.sim.tick - window.t0 > 20 && window.stop()],
  ['vault', () => { window.put(window.part.vault1.minX - 4, window.lane, 1, 0.25); window.hold('ShiftLeft'); }, () => { const p = window.park(); return p.k === 'vault' && p.t / p.T > 0.45 && window.stop(); }],
  ['vault-chest', () => { window.put(window.part.vault3.minX - 4, window.lane, -1); window.hold('ShiftLeft'); }, () => { const p = window.park(); return p.k === 'vault' && p.t / p.T > 0.5 && window.stop(); }],
  ['mantle', () => { window.put(window.part.block.minX - 0.6, window.lane, 2, 0.12); window.hold(); window.press('Space'); }, () => { const p = window.park(); return p.k === 'mantle' && p.t / p.T > 0.4 && window.stop(); }],
  ['mantle-up', () => { window.put(window.part.block.minX - 0.6, window.lane, 1); window.hold(); window.press('Space'); }, () => { const p = window.park(); return p.k === 'mantle' && p.t / p.T > 0.7 && window.stop(); }],
  ['hang', () => { window.put(window.part.ledge1.minX - 0.7, window.part.ledge1.minZ + 1.5, 0, 0.1); window.hold(); window.press('Space'); }, () => { const p = window.park(); return p.k === 'hang' && p.t > 0.5 && window.stop(); }],
  ['hang-side', () => { window.put(window.part.ledge1.minX - 0.7, window.part.ledge1.minZ + 1.5, 2, 0.05); window.hold(); window.press('Space'); }, () => { const p = window.park(); if (p.k === 'hang') window.game.input.held.clear(); return p.k === 'hang' && p.t > 0.5 && window.stop(); }],
  // (the camera asked to stand east of her, where the wall is: it must stay on her side of the planks' wall)
  ['hang-camera-at-wall', () => { window.put(window.part.ledge1.minX - 0.7, window.part.ledge1.minZ + 1.5, 0, 0.1); window.hold(); window.press('Space'); }, () => { const g = window.game, p = window.park(); if (p.k === 'hang') (g.input.held.clear(), (g.cam.yaw = -window.EAST + 0.5)); return p.k === 'hang' && p.t > 1.2 && window.stop(); }],
  ['shimmy', () => { window.put(window.part.ledge1.minX - 0.7, window.part.ledge1.minZ + 0.6, 0, 0.1); window.hold(); window.press('Space'); }, () => { const g = window.game, p = window.park(); if (p.k === 'hang' && !g.input.held.has('KeyD')) (g.input.held.clear(), g.input.held.add('KeyD')); return p.k === 'hang' && p.s && g.sim.hero.z > window.part.ledge1.minZ + 1.4 && window.stop(); }],
  ['leap-up', () => { window.put(window.part.ledge2.minX - 0.7, window.part.ledge2.minZ + 1.2, 1, 0.2); window.hold(); window.press('Space'); }, () => { const g = window.game, p = window.park(); if (p.k === 'hang' && p.t > 0.2 && Math.abs(p.top - window.part.ledge2.top) < 0.01) (g.input.held.clear(), g.input.pressed.add('Space')); return p.k === 'leap' && p.t / p.T > 0.5 && window.stop(); }],
  ['wall-top', () => { window.put(window.part.ledge2.minX - 0.7, window.part.ledge2.minZ + 1.2, 1, 0.3); window.hold(); window.press('Space'); }, () => { const g = window.game, p = window.park(); if (p.k === 'hang' && p.t > 0.2) (g.input.held.clear(), g.input.pressed.add('Space')); return p.k === 'mantle' && p.t / p.T > 0.5 && window.stop(); }],
  ['roll', () => { window.put(window.part.tower.maxX - 2.5, window.part.tower.minZ + 2, 2, 0.2); window.hold('ShiftLeft'); }, () => { const h = window.game.sim.hero; return h.rush && h.rush.roll === 2 && h.rush.left < 0.26 && window.stop(); }],
];
const made = [];
for (const [name, set, when] of shots) {
  if (!name.includes(ONLY)) continue;
  await page.evaluate(set);
  await page.waitForFunction(when, null, { timeout: 120000, polling: 30 }).catch(() => console.log(name, ': the moment did not come'));
  await page.waitForTimeout(3500); // (the picture of the held moment: a few frames by software)
  await page.screenshot({ path: `${OUT}/parkour-${name}.jpg`, type: 'jpeg', quality: 88 });
  made.push(name);
  const st = await page.evaluate(() => {
    const g = window.game, h = g.sim.hero, W = g.sim.world, C = W.course, c = g.camera.position, R = g.heroView.rig;
    return { park: h.park ? h.park.k : '', t: h.park ? +h.park.t.toFixed(2) : 0, at: [+(h.x - C.x).toFixed(2), +(h.z - C.z).toFixed(2), +(h.y - C.y).toFixed(2)], clip: R.now, poses: !!R.climb,
      camera: [+(c.x - C.x).toFixed(2), +(c.z - C.z).toFixed(2), +(c.y - C.y).toFixed(2)], cameraInAWall: W.col.blocked(c.x, c.z, true, c.y) };
  });
  console.log(name, JSON.stringify(st));
}
try {
  execFileSync('python3', ['-c', `
import sys
from PIL import Image
out, names = sys.argv[1], sys.argv[2:]
w, h, per = 480, 270, 4
sheet = Image.new('RGB', (w * per, h * ((len(names) + per - 1) // per)))
for i, n in enumerate(names):
    sheet.paste(Image.open(f'{out}/parkour-{n}.jpg').resize((w, h)), ((i % per) * w, (i // per) * h))
sheet.save(f'{out}/parkour.jpg', quality=88)
`, OUT, ...made]);
} catch (e) { console.log('no sheet:', String(e).slice(0, 120)); }
if (lost.size) console.log('not fetched:', [...lost].join(', '));
console.log(errs.length ? 'the page\'s errors:\n' + errs.join('\n') : 'no errors of the page');
await browser.close();
