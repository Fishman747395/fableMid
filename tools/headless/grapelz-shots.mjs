// Pictures of the starting world of Grapelz (shared/grapelz-map.js lays it, client/grapelz-view.js draws it): where the
// game begins there (the game's own camera, nothing of it moved), the coastal exit and the Tract from her car's
// camera, the diner, the gate, the map from above, and the island's line of portals by Город Надежды with the ring to
// it: grapelz-<name>.jpg in the folder, each with the draw calls and triangles of its frame.
// For an agent with no browser of the owner's at hand: a headless Chrome draws the game by software (SwiftShader), a
// frame a second or so. What it COUNTS is true (errors of the page, shaders built), what it TIMES is not.
//   1. the game's server:   PORT=8302 node serve.js
//   2. this script:   URL='http://127.0.0.1:8302/?look=high' PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/grapelz-shots.mjs [folder] [low|mid|high|ultra] [a part of a shot's name]
//      MAP=island: only the `start` picture, of that map (the «before» of a pair: the island's start by the same camera)
import fs from 'node:fs';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome';
const BASE = process.env.URL || 'http://127.0.0.1:8092/?look=high', MAP = process.env.MAP || 'grapelz', urlOf = map => BASE + (BASE.includes('?') ? '&' : '?') + 'map=' + map;
const OUT = process.argv[2] || '.', GFX = process.argv[3] || 'high', ONLY = process.argv[4] || '', WAIT = Number(process.env.WAIT || 4);
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const errs = [];
fs.mkdirSync(OUT, { recursive: true });

/** A page with the game on a map, begun: the start screen away, the game's own camera. */
async function open(map) {
  const page = await browser.newPage({ viewport: { width: Number(process.env.W || 960), height: Number(process.env.H || 540) } });
  page.on('console', m => { if (m.type() === 'error' && !m.text().includes('ReadPixels') && !m.text().includes('CONNECTION_REFUSED')) errs.push(m.text().slice(0, 300)); });
  page.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 400)));
  await page.addInitScript(gfx => {
    try { localStorage.setItem('gtamid.gfx', gfx); localStorage.setItem('gtamid.lang', 'ru'); } catch {}
  }, GFX);
  const t0 = Date.now();
  await page.goto(urlOf(map), { waitUntil: 'load', timeout: 600000 });
  await page.waitForFunction(() => window.game, null, { timeout: 300000 });
  console.log(map, 'is built in', Date.now() - t0, 'ms');
  await page.evaluate(() => {
    const g = window.game, W = g.sim.world;
    g.input.locked = true; // (the game's own camera, not the start screen's)
    for (const id of ['start', 'keys']) { const el = document.getElementById(id); if (el) el.style.display = 'none'; }
    document.body.classList.remove('menu');
    // the place `s` m along the Tract from where she starts, `off` m to its right, and the road's way there
    window.__spot = (s, off = 0) => {
      const rd = W.roads[0], d = Math.max(0, Math.min(rd.len[rd.len.length - 1], s + W.grapelz.tract.at));
      let i = 1;
      while (i < rd.pts.length - 1 && rd.len[i] < d) i++;
      const a = rd.pts[i - 1], b = rd.pts[i], l = rd.len[i] - rd.len[i - 1], t = (d - rd.len[i - 1]) / l, tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l;
      return { x: a[0] + (b[0] - a[0]) * t - tz * off, z: a[1] + (b[1] - a[1]) * t + tx * off, yaw: Math.atan2(tx, tz) };
    };
    // she stands at (x, z) of the map looking along yaw (0: south, PI: north)
    window.__at = (x, z, yaw, pitch = 0.1, dist) => {
      const h = g.sim.hero;
      Object.assign(h, { x, z, y: W.floorAt(x, z, 1e9), vx: 0, vz: 0, vy: 0, air: false, inCar: false, yaw });
      Object.assign(g.cam, { yaw, pitch, zoom: 1 });
      if (dist) g.cam.dist = dist;
    };
    // she at the wheel of her car `s` m along the Tract, in its right lane, looking along it
    window.__drive = s => {
      const q = window.__spot(s, 2.4), c = g.sim.car, h = g.sim.hero;
      Object.assign(c, { x: q.x, z: q.z, y: W.groundAt(q.x, q.z), yaw: q.yaw, vx: 0, vz: 0, vy: 0, steer: 0, spin: 0, air: false });
      Object.assign(h, { inCar: true, x: q.x, z: q.z });
      Object.assign(g.cam, { yaw: q.yaw, pitch: 0.08, zoom: 1 });
    };
  });
  return page;
}
async function shoot(page, name, put) {
  const t = Date.now();
  if (put) await page.evaluate(put);
  await page.waitForTimeout(2500);
  await page.waitForFunction(() => window.game.firstSight.waiting === 0, null, { timeout: 120000 }).catch(() => {});
  await page.waitForTimeout(WAIT * 1000);
  const file = `${OUT}/grapelz-${name}.jpg`;
  await page.screenshot({ path: file, type: 'jpeg', quality: 88, timeout: 300000 });
  // (one whole frame's draw calls and triangles, its shadows' and its glow's passes too: counted from one frame's end to the next's)
  const st = await page.evaluate(() => new Promise(done => {
    const g = window.game, h = g.sim.hero, i = g.renderer.info;
    requestAnimationFrame(() => {
      i.autoReset = false;
      i.reset();
      requestAnimationFrame(() => {
        const out = { hero: [h.x, h.y, h.z].map(v => +v.toFixed(1)), cam: [g.cam.yaw, g.cam.pitch, g.cam.dist].map(v => +v.toFixed(2)), fog: Math.round(g.scene.fog.far), calls: i.render.calls, tris: i.render.triangles };
        i.autoReset = true;
        done(out);
      });
    });
  }));
  console.log(name, Math.round((Date.now() - t) / 1000) + ' s', JSON.stringify(st));
}
const want = name => !ONLY || ONLY.split(',').some(o => name.includes(o));

if (MAP !== 'grapelz') {
  const page = await open(MAP);
  await shoot(page, `start-${MAP}`, null); // (the game's own camera where that map begins: nothing moved)
  await page.close();
} else {
  if (['start', 'coast', 'tract', 'diner', 'gate', 'above', 'wall'].some(want)) {
    const page = await open('grapelz'), len = await page.evaluate(() => window.game.sim.world.grapelz.tract.len), B = await page.evaluate(() => window.game.sim.world.grapelz.beats);
    if (want('start')) await shoot(page, 'start', null); // (the game's own camera as the game begins: nothing moved)
    // (what client/grapelz-view.js itself draws: its meshes are named)
    console.log('the map\'s own things:', JSON.stringify(await page.evaluate(() => { let calls = 0, tris = 0; window.game.scene.traverse(o => { if (o.name !== 'grapelz') return; calls++; tris += o.isPoints ? 0 : o.geometry.attributes.position.count / 3; }); return { calls, tris }; })));
    const shots = [
      ['coast', `window.__drive(${B.exit + 120})`],
      ['tract', `window.__drive(${B.over - 62})`],
      ['diner', `window.__drive(${B.diner - 62})`],
      ['gate', `window.__drive(${len - 150})`],
      ['wall', `(q => window.__at(q.x, q.z, q.yaw, 0.02, 7))(window.__spot(${len - 420}, -30))`],
      ['above', `((q => window.__at(q.x, q.z, q.yaw, 0.62))(window.__spot(40)), window.game.cam.zoom = 9)`],
    ].filter(s => want(s[0]));
    for (const [name, put] of shots) await shoot(page, name, put);
    await page.close();
  }
  if (want('portals')) {
    // the island's line of portals by Город Надежды: she before the ring to Grapelz, looking at the line
    const page = await open('island');
    await shoot(page, 'portals', `(() => {
      const g = window.game, W = g.sim.world, list = W.portals.filter(p => p.map && !p.door), p = W.portals.find(q => q.map === 'grapelz');
      const mx = list.reduce((s, q) => s + q.x, 0) / list.length, mz = list.reduce((s, q) => s + q.z, 0) / list.length, back = p.yaw;
      const x = mx + Math.sin(back) * 19, z = mz + Math.cos(back) * 19, h = g.sim.hero;
      Object.assign(h, { x, z, y: W.floorAt(x, z, 1e9), vx: 0, vz: 0, vy: 0, air: false, inCar: false, yaw: back + Math.PI });
      Object.assign(g.cam, { yaw: back + Math.PI, pitch: 0.12, zoom: 1 });
    })()`);
    await page.close();
  }
}
console.log('errors:', errs.length, errs.slice(0, 8));
await browser.close();
