// Does the day turning build a shader? What the page asks of the video card while the hour goes round, at one place:
// the game is built at noon in a look whose day goes round (`?look=high&time=12`), everything made is drawn once
// (first-sight.js), then the hour is set to each of HOURS in turn (game.day.fixed, as `?time=` does) and drawn
// FRAMES frames; for each hour: the shaders compiled and linked meanwhile, the programs, the draw calls and the
// triangles of a frame. A headless Chrome draws by software: its counts are true, its timings are not.
//   1. the game's server:   PORT=8095 node serve.js
//   2. this script:         URL=http://127.0.0.1:8095/ PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/daynight-probe.mjs
// LOOK=high, GFX=high, HOURS=12,18.5,20.5,0,6,12, FRAMES=12.
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = process.env.URL || 'http://127.0.0.1:8092/';
const HOURS = (process.env.HOURS || '12,18.5,20.5,0,6,12').split(',').map(Number), FRAMES = Number(process.env.FRAMES || 12);
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 480, height: 270 } });
page.on('pageerror', e => console.log('[pageerror]', String(e).slice(0, 400)));
await page.addInitScript(gfx => {
  try { localStorage.setItem('gtamid.gfx', gfx); localStorage.setItem('gtamid.lang', 'ru'); } catch {}
  const P = WebGL2RenderingContext.prototype, S = (window.__gl = { compile: 0, link: 0 });
  for (const [name, k] of [['compileShader', 'compile'], ['linkProgram', 'link']]) {
    const f = P[name];
    P[name] = function (...a) { S[k]++; return f.apply(this, a); };
  }
}, process.env.GFX || 'high');
await page.goto(`${URL}?look=${process.env.LOOK || 'high'}&time=${HOURS[0]}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.game, null, { timeout: 600000 });
await page.waitForFunction(() => window.game.firstSight.waiting === 0 && window.game.firstSight.next > 0, null, { timeout: 600000, polling: 1000 });
await page.evaluate(() => (window.game.input.locked = true)); // (then the game plays: what is drawn while she plays)
await page.waitForTimeout(5000);
const frames = n => page.evaluate(n => new Promise(done => { let k = 0; const f = () => (++k >= n ? done() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
for (const h of HOURS) {
  const was = await page.evaluate(h => ((window.game.day.fixed = h), { ...window.__gl }), h);
  await frames(FRAMES);
  const r = await page.evaluate(() => { const g = window.game, i = g.renderer.info; return { gl: { ...window.__gl }, programs: i.programs.length, calls: i.render.calls, triangles: i.render.triangles, night: +g.look.sky.night.toFixed(2), waiting: g.firstSight.waiting }; });
  console.log(`${String(h).padStart(5)} h  compiled ${r.gl.compile - was.compile}, linked ${r.gl.link - was.link}, programs ${r.programs}, draw calls ${r.calls}, triangles ${r.triangles}, night ${r.night}, not drawn yet ${r.waiting}`);
}
await browser.close();
