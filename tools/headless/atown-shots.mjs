// Pictures of the abandoned town by the Tract (shared/atown.js, client/atown-view.js), for the work on its look
// against the owner's reference paintings (tools/gpt/raw/atown2-*.png, ref-compare.py):
//   1. the game's server:  PORT=<a free one> node serve.js
//   2. this script:        PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs URL=http://127.0.0.1:<port>/ \
//                          node tools/headless/atown-shots.mjs <folder> [names, by commas]
// The views (each <name>-<hour>.jpg, 960×540; HOURS: default "13"; e.g. HOURS=13,23.5):
//   road    her car on the Tract BACK m (default 70) before the town's junction, the chase camera: the reference's
//   street  on foot at the main street's mouth, looking up it to the square
//   square  on the square, the dead fountain ahead
//   boss    before the town's boss
//   above   the town from high over the Tract
// A copy of the game with no such town (the «before» pictures) is given the place by hand: AT=<m along the Tract>
// SIDE=<1 | -1>; a copy with the town says its own. CLEAN=1 hides the game's words. It prints each frame's draw calls
// and triangles (every pass of it). A headless Chrome draws by software: its counts are true, its timings are not.
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL0 = process.env.URL || 'http://127.0.0.1:8092/';
const OUT = process.argv[2] || '.', ONLY = (process.argv[3] || '').split(',').filter(Boolean), HOURS = (process.env.HOURS || '13').split(','), WAIT = Number(process.env.WAIT || 4);
const AT = Number(process.env.AT || 0), SIDE = Number(process.env.SIDE || 1), BACK = Number(process.env.BACK || 70);
const fs = await import('node:fs');
fs.mkdirSync(OUT, { recursive: true });
// each view: [its name, how she is put: (place, hero, drive, world) run in the page]
const VIEWS = [
  ['road', `F.drive(-${BACK})`],
  ['street', 'F.stand(0, 13, 0, 1, 0.1)'],
  ['square', 'F.stand(-10, 44, 0.45, 1, 0.14)'],
  ['boss', 'F.stand(-3, 58, 0.6, 1, 0.12)'],
  ['above', 'F.stand(0, 14, 0, 1, 0.78, 15)'],
].filter(v => !ONLY.length || ONLY.includes(v[0]));
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
for (const hour of HOURS) {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const errs = [];
  page.on('console', m => { if (m.type() === 'error' && !m.text().includes('ReadPixels') && !m.text().includes('CONNECTION_REFUSED')) errs.push(m.text().slice(0, 300)); });
  page.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 400)));
  await page.addInitScript(() => { try { localStorage.setItem('gtamid.gfx', 'high'); localStorage.setItem('gtamid.lang', 'ru'); } catch {} });
  const url = URL0 + (URL0.includes('?') ? '&' : '?') + 'look=' + (process.env.LOOK || 'high') + '&time=' + hour;
  const t0 = Date.now();
  await page.goto(url, { waitUntil: 'load', timeout: 600000 });
  await page.waitForFunction(() => window.game, null, { timeout: 300000 });
  const where = await page.evaluate(([AT, SIDE, CLEAN]) => {
    const g = window.game, W = g.sim.world, h = g.sim.hero, T = W.atown, road = W.roads.find(r => r.id === 'tract');
    g.input.locked = true;
    for (const id of ['start', 'keys']) { const el = document.getElementById(id); if (el) el.style.display = 'none'; }
    document.body.classList.remove('menu');
    if (CLEAN) document.body.insertAdjacentHTML('beforeend', '<style>body > *:not(canvas) { visibility: hidden !important }</style>');
    // the town's frame: its own, or by the place given (a copy with no town)
    const at = T ? T.at : AT, side = T ? T.side : SIDE;
    let i = 0;
    while (i < road.pts.length - 1 && road.len[i] < at) i++;
    const j = T ? T.j : { x: road.pts[i][0], z: road.pts[i][1] }, U = T ? T.U : road.tan[i], V = T ? T.V : [-U[1] * side, U[0] * side];
    const map = (a, b) => [j.x + U[0] * a + V[0] * b, j.z + U[1] * a + V[1] * b];
    Object.assign(h, { max: 1e7, hp: 1e7 }); // (the pictures' own: nothing fells her while she stands for them)
    window.F = {
      // she stands at a place of the frame, looking along (da, db), the camera's pitch and how many times its distance
      stand(a, b, da, db, pitch = 0.1, zoom = 1) {
        const [x, z] = map(a, b), yaw = Math.atan2(U[0] * da + V[0] * db, U[1] * da + V[1] * db);
        Object.assign(h, { x, z, y: W.floorAt(x, z, 1e9), vx: 0, vz: 0, vy: 0, air: false, inCar: false, yaw, hp: h.max });
        Object.assign(g.cam, { yaw, pitch, zoom });
      },
      // her car on the Tract `s` m from the junction (minus: before it), looking along the road to Город Надежды
      drive(s) {
        let k = 0;
        while (k < road.pts.length - 4 && road.len[k] < at + s) k++;
        const a = road.pts[k], b = road.pts[k + 3], yaw = Math.atan2(b[0] - a[0], b[1] - a[1]), c = g.sim.car;
        Object.assign(c, { x: a[0], z: a[1], y: W.groundAt(a[0], a[1]), yaw, vx: 0, vz: 0, vy: 0, steer: 0, spin: 0, air: false });
        Object.assign(h, { inCar: true, x: a[0], z: a[1] });
        Object.assign(g.cam, { yaw, pitch: 0.08, zoom: 1 });
      },
    };
    return { town: T ? { x: T.x, z: T.z, at: T.at, side: T.side, houses: T.houses.length } : null, at, side };
  }, [AT, SIDE, !!process.env.CLEAN]);
  console.log('built in', Math.round((Date.now() - t0) / 1000), 's', JSON.stringify(where));
  for (const [name, put] of VIEWS) {
    const t = Date.now();
    await page.evaluate(put);
    await page.waitForTimeout(2500);
    await page.waitForFunction(() => window.game.firstSight.waiting === 0, null, { timeout: 180000 }).catch(() => {});
    if (where.town) await page.waitForFunction(() => !!window.game.heroView.scene.getObjectByName('atown-plaster'), null, { timeout: 300000 }).catch(() => console.log('the town\'s meshes did not come'));
    await page.waitForTimeout(WAIT * 1000);
    await page.evaluate(put); // (again: what moved her while the picture settled is undone)
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${OUT}/${name}-${hour}.jpg`, type: 'jpeg', quality: 88, timeout: 300000 });
    // the whole frame's counts: every pass of one frame (the renderer's own count is of its last pass only)
    const st = await page.evaluate(() => new Promise(done => {
      const info = window.game.renderer.info;
      info.autoReset = false;
      info.reset();
      requestAnimationFrame(() => requestAnimationFrame(() => {
        const out = { calls: Math.round(info.render.calls / 2), tris: Math.round(info.render.triangles / 2), geometries: info.memory.geometries, textures: info.memory.textures, programs: info.programs.length };
        info.autoReset = true;
        done(out);
      }));
    }));
    console.log(name, hour, Math.round((Date.now() - t) / 1000) + ' s', JSON.stringify(st));
  }
  console.log('errors:', errs.length, errs.slice(0, 6));
  await page.close();
}
await browser.close();
