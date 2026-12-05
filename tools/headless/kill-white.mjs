// How much of the picture a kill whites out (FRICTION.md F15): a new player's game on Росток, an orc felled by a
// heavy critical blow of hers, a green cube out of the body; each of the 22 frames after it is photographed and its
// near-white pixels (every channel over 235) counted, less what was white before the kill. The worst frame of each
// kill is kept as a picture. Run it on the code before a change and after it.
//   1. PORT=8473 node serve.js
//   2. URL=http://127.0.0.1:8473/ node tools/headless/kill-white.mjs <folder> [look]     (GFX=mid as a middling card's)
// A headless Chrome draws by software: its counts are true, its timings are not.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const { chromium } = await import(process.env.PLAYWRIGHT || '/opt/npm-tools/node_modules/playwright/index.mjs');
const OUT = process.argv[2] || '.', LOOK = process.argv[3] || '', URL = process.env.URL || 'http://127.0.0.1:8092/';
const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, locale: 'ru-RU' });
page.on('pageerror', e => console.log('[pageerror]', String(e).slice(0, 400)));
await page.addInitScript(([gfx, look]) => {
  try { localStorage.setItem('gtamid.gfx', gfx); if (look) localStorage.setItem('gtamidfable.look', look); } catch {}
  const raf = window.requestAnimationFrame.bind(window);
  let fake = 0, lastReal = -1;
  window.requestAnimationFrame = cb => raf(real => { if (real !== lastReal) (fake += 1000 / 60 + 0.01), (lastReal = real); cb(fake); });
}, [process.env.GFX || 'mid', LOOK]);
await page.goto(URL, { waitUntil: 'load' });
await page.waitForFunction(() => window.game, null, { timeout: 300000, polling: 500 });
// («Создать героя», a new player's game: the page loads again)
if (await page.evaluate(() => document.body.classList.contains('menu'))) {
  await Promise.all([page.waitForNavigation({ timeout: 300000 }), page.click('#menu > :first-child')]);
  await page.waitForFunction(() => window.game, null, { timeout: 300000, polling: 500 });
}
const frames = k => page.evaluate(k => new Promise(done => { let i = 0; const f = () => (++i >= k ? done() : requestAnimationFrame(f)); requestAnimationFrame(f); }), k);
await page.waitForFunction(() => { const el = document.getElementById('details'); return !el || el.hidden || !el.textContent; }, null, { timeout: 60000, polling: 500 }).catch(() => console.log('the details did not all come'));
// she plays (a headless page's mouse is not captured: the switch itself). Two kills, each a heavy critical blow of
// hers dealt as the Sim deals it (monsters.js damage) and a green cube out of the body: `ahead`, an orc six metres
// before her; `near`, one two metres behind her, between her and the camera (as a creature her pet holds there)
await page.evaluate(() => { const g = window.game; g.input.locked = true; g.input.paused = false; g.cam.yaw = g.sim.hero.yaw; g.cam.pitch = 0.3; });
await frames(20);
const white = file => Number(execFileSync('python3', ['-W', 'ignore', '-c', 'import sys\nfrom PIL import Image\nim=Image.open(sys.argv[1]).convert("RGB")\npx=im.getdata()\nprint(sum(1 for r,g,b in px if r>235 and g>235 and b>235)/len(px))', file]).toString());
const out = { look: await page.evaluate(() => window.game.look.key) };
for (const [name, far] of [['ahead', 6], ['near', -2]]) {
  await page.screenshot({ path: `${OUT}/kw-base.png`, timeout: 240000 });
  const base = white(`${OUT}/kw-base.png`); // (what is white with no kill: the sky's clouds, the HUD's letters)
  await page.evaluate(far => {
    const s = window.game.sim, h = s.hero, x = h.x + Math.sin(h.yaw) * far, z = h.z + Math.cos(h.yaw) * far;
    const m = s.monsters.add('orc', x, z, { home: { x, z } });
    m.dmg = 0;
    s.monsters.afflict(m, 'stun', 600);
    s.step(window.game.input.take(window.game.cam.yaw)); // (it is among those near her)
    s.monsters.damage(m, 99999, 'hero', true, 'aimed');
    s.drops.cube(2, m);
  }, far);
  const rows = [];
  for (let i = 0; i < 22; i++) {
    await frames(1);
    const file = `${OUT}/kw-${name}-${String(i).padStart(2, '0')}.png`;
    await page.screenshot({ path: file, timeout: 240000 });
    rows.push({ i, share: white(file) - base, file });
  }
  rows.sort((a, b) => b.share - a.share);
  fs.copyFileSync(rows[0].file, `${OUT}/kill-white-${name}.png`);
  for (const r of rows) fs.rmSync(r.file);
  // % of the picture that a kill makes near-white: in its worst frame, and over the 22 frames after it
  out[name] = { worstFrame: rows[0].i, white: +(rows[0].share * 100).toFixed(2), mean: +((rows.reduce((a, r) => a + r.share, 0) / rows.length) * 100).toFixed(2) };
  await frames(50);
}
fs.rmSync(`${OUT}/kw-base.png`);
console.log(JSON.stringify(out));
await browser.close();
