// Pictures of the start frame at Тихая Гавань, by the game's own start camera (nothing of it is overridden: she
// stands where the game puts her, the camera where the game's own puts it), for the work on the harbour's look
// against the reference painting (tools/headless/out/harbour/REF-220.md, ref-compare.py).
//   1. the game's server:  PORT=<a free one> node serve.js
//   2. this script:        PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs URL=http://127.0.0.1:<port>/ \
//                          node tools/headless/harbour-shots.mjs <folder> [name]
// It writes, for each hour of HOURS (default "23.5,13": the night the reference shows, and the day):
//   <name>-<hour>.jpg        960×540 with the game's own words on it (as the «before» pictures were taken)
//   <name>-<hour>-clean.jpg  960×640 (the reference's 3:2: the same camera, a taller window) with no words: what
//                            ref-compare.py measures
// and prints the frame's draw calls and triangles (the whole frame: every pass of it).
// A headless Chrome draws by software: its counts are true, its timings are not. PUT: JavaScript run in the page
// before the pictures (to look from another place); WAIT: s the picture settles.
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL0 = process.env.URL || 'http://127.0.0.1:8092/';
const OUT = process.argv[2] || '.', NAME = process.argv[3] || 'start', HOURS = (process.env.HOURS || '23.5,13').split(','), WAIT = Number(process.env.WAIT || 4);
const fs = await import('node:fs');
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
for (const hour of HOURS) {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const errs = [];
  page.on('console', m => { if (m.type() === 'error' && !m.text().includes('ReadPixels') && !m.text().includes('CONNECTION_REFUSED')) errs.push(m.text().slice(0, 300)); });
  page.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 400)));
  await page.addInitScript(() => { try { localStorage.setItem('gtamid.gfx', 'high'); localStorage.setItem('gtamid.lang', 'ru'); } catch {} });
  const url = URL0 + (URL0.includes('?') ? '&' : '?') + 'look=' + (process.env.LOOK || 'high') + '&time=' + hour;
  await page.goto(url, { waitUntil: 'load', timeout: 600000 });
  await page.waitForFunction(() => window.game, null, { timeout: 300000 });
  await page.evaluate(() => {
    const g = window.game;
    g.input.locked = true;
    for (const id of ['start', 'keys']) { const el = document.getElementById(id); if (el) el.style.display = 'none'; }
    document.body.classList.remove('menu');
  });
  if (process.env.PUT) await page.evaluate(process.env.PUT);
  const settle = async () => {
    await page.waitForTimeout(2500);
    await page.waitForFunction(() => window.game.firstSight.waiting === 0, null, { timeout: 180000 }).catch(() => {});
    await page.waitForTimeout(WAIT * 1000);
  };
  await settle();
  if (process.env.READY) await page.waitForFunction(process.env.READY, null, { timeout: 300000 }).catch(() => console.log('not ready:', process.env.READY));
  if (process.env.READY) await page.waitForTimeout(WAIT * 1000);
  await page.screenshot({ path: `${OUT}/${NAME}-${hour}.jpg`, type: 'jpeg', quality: 88, timeout: 300000 });
  // the whole frame's counts: every pass of one frame (the renderer's own count is of its last pass only)
  const st = await page.evaluate(() => new Promise(done => {
    const g = window.game, info = g.renderer.info, h = g.sim.hero;
    info.autoReset = false;
    info.reset();
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const out = { hero: [h.x, h.y, h.z, h.yaw].map(v => +v.toFixed(2)), cam: [g.cam.yaw, g.cam.pitch, g.cam.dist].map(v => +(+v).toFixed(3)), calls: info.render.calls, tris: info.render.triangles, geometries: info.memory.geometries, textures: info.memory.textures, programs: info.programs.length };
      info.autoReset = true;
      done(out);
    }));
    info.reset();
  }));
  // (two frames were counted)
  st.calls = Math.round(st.calls / 2), st.tris = Math.round(st.tris / 2);
  console.log(NAME, hour, JSON.stringify(st));
  await page.setViewportSize({ width: 960, height: 640 });
  await page.addStyleTag({ content: 'body > *:not(canvas) { visibility: hidden !important; }' });
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `${OUT}/${NAME}-${hour}-clean.jpg`, type: 'jpeg', quality: 90, timeout: 300000 });
  console.log('errors:', errs.length, errs.slice(0, 6));
  await page.close();
}
await browser.close();
