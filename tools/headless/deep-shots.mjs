// Pictures of the deep dungeons, «Подземелья» (shared/deep-map.js; the page: client/deep-view.js, deep-props.js,
// deep-look.js, deep-door.js), for an agent with no browser of the owner's at hand: their six doors on the big island,
// then each dungeon: where she comes in, one of its halls with its pack, a warden, the boss in its hall (the wardens
// felled: the seals open), and the Casemates' chest in its cage.  deep-<name>.jpg in the folder, each with the draw
// calls and triangles of its frame. The island's page is opened first: her level raised to 100 there and kept (the
// page's own record, client/save.js), so that every dungeon lets her in.
// A headless Chrome draws the game by software (SwiftShader), a frame a second or so: what it COUNTS is true (the
// page's errors, the calls), what it TIMES is not.
//   PORT=8241 node serve.js   (in the same command, stopped by its own pid), then
//   URL='http://127.0.0.1:8241/' PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/deep-shots.mjs [folder] [low|mid|high|ultra] [a part of a shot's name]
import fs from 'node:fs';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = (process.env.URL || 'http://127.0.0.1:8092/').replace(/\/?$/, '/');
const OUT = process.argv[2] || '.', GFX = process.argv[3] || 'high', ONLY = process.argv[4] || '';
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: Number(process.env.W || 960), height: Number(process.env.H || 540) } });
const errs = [];
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('ReadPixels') && !m.text().includes('ERR_CONNECTION_REFUSED')) errs.push(m.text().slice(0, 300)); });
page.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 400)));
await page.addInitScript(gfx => {
  try { localStorage.setItem('gtamid.gfx', gfx); localStorage.setItem('gtamid.lang', 'ru'); sessionStorage.setItem('gtamidfable.chosen', '1'); } catch {}
}, GFX);
const want = name => !ONLY || ONLY.split(',').some(o => name.includes(o));
fs.mkdirSync(OUT, { recursive: true });

// the page built and ready: the game's own camera, the start screen away; she stands at a place looking at another
async function open(address) {
  const t0 = Date.now();
  await page.goto(URL + address, { waitUntil: 'load' });
  await page.waitForFunction(() => window.game, null, { timeout: 400000 });
  console.log(`the game on ${address} is built in ${Date.now() - t0} ms`);
  await page.evaluate(() => {
    const g = window.game, s = g.sim, W = s.world;
    g.input.locked = true;
    for (const id of ['start', 'keys']) { const el = document.getElementById(id); if (el) el.style.display = 'none'; }
    window.__at = (x, z, look, pitch = 0.14) => {
      const h = s.hero;
      if (h.inCar) h.inCar = false;
      Object.assign(h, { x, z, y: W.floorAt(x, z, 1e9), vx: 0, vz: 0, vy: 0, air: false, yaw: look, hp: s.loot.hpMax, safe: 30 });
      g.cam.yaw = look;
      g.cam.pitch = pitch;
    };
    // (she stands `m` m from a place, on free floor with a clear look at it, the first of sixteen ways that has it)
    window.__by = (p, m, pitch = 0.14) => {
      const d = W.dunAt(p.x, p.z);
      for (let k = 0; k < 16; k++) {
        const a = (k * Math.PI) / 8, x = p.x + Math.sin(a) * m, z = p.z + Math.cos(a) * m;
        if (!d || !d.isFloor(x, z) || W.col.blocked(x, z) || W.col.ray(x, z, -Math.sin(a), -Math.cos(a), m, true, d.y + 1.5) < m - 2) continue;
        return window.__at(x, z, a + Math.PI, pitch);
      }
      return window.__at(p.x + m, p.z, -Math.PI / 2, pitch);
    };
    const D = () => W.dunAt(s.hero.x, s.hero.z), den = () => (s.monsters.dens[D().i].packs || []);
    window.__fell = test => { for (const p of den()) for (const m of p.members) for (let k = 0; k < 80 && !m.dead && test(p, D()); k++) s.monsters.damage(m, m.max, 'hero', false, 'heavy'); };
    window.__spot = test => D().spots.find(test);
  });
  await page.waitForFunction(() => { const el = document.getElementById('details'); return !el || el.hidden || !el.textContent; }, null, { timeout: 240000 }).catch(() => console.log('the details did not all come'));
}
const snap = async name => {
  const st = await page.evaluate(() => { const g = window.game, i = g.renderer.info.render, s = g.sim, h = s.hero; return { at: [Math.round(h.x), Math.round(h.y * 10) / 10, Math.round(h.z)], lvl: h.lvl, calls: i.calls, tris: i.triangles, near: s.monsters.near.length, fog: Math.round(g.scene.fog.far), line: (document.getElementById('quest')?.textContent || '').slice(0, 90) }; });
  await page.screenshot({ path: `${OUT}/deep-${name}.jpg`, type: 'jpeg', quality: 85 });
  console.log(name, JSON.stringify(st));
};

// ---- the big island: the six doors in their row; her level raised and kept, for the dungeons (kept in a file for the
// next run: KEEP=<file>, so that a run of the dungeons alone needs no island)
const KEEP = process.env.KEEP || '';
if (KEEP && fs.existsSync(KEEP) && !want('doors')) await page.addInitScript(raw => localStorage.setItem('gtamidfable.save', raw), fs.readFileSync(KEEP, 'utf8'));
else await open('?map=island');
if (want('doors')) {
  await page.evaluate(() => {
    const ds = window.game.sim.world.portals.filter(q => q.map === 'deep'), a = ds[2], b = ds[3], mx = (a.to.x + b.to.x) / 2, mz = (a.to.z + b.to.z) / 2, yaw = a.to.yaw + Math.PI;
    window.__at(mx - Math.sin(yaw) * 16, mz - Math.cos(yaw) * 16, yaw, 0.1);
  });
  await page.waitForTimeout(9000);
  await snap('00-doors');
  await page.evaluate(() => { const p = window.game.sim.world.portals.find(q => q.map === 'deep'); window.__at(p.to.x + Math.cos(p.yaw) * 2, p.to.z - Math.sin(p.yaw) * 2, p.to.yaw + Math.PI - 0.25, 0.1); });
  await page.waitForTimeout(5000);
  await snap('01-door');
}
if (!(KEEP && fs.existsSync(KEEP) && !want('doors'))) {
  await page.evaluate(() => { const s = window.game.sim; s.hero.lvl = 100; s.hero.xp = 0; window.game.saver && window.game.saver.flush(); });
  if (KEEP) fs.writeFileSync(KEEP, await page.evaluate(() => localStorage.getItem('gtamidfable.save')));
}

// ---- each dungeon: its entrance, a hall with its pack, a warden, the boss in its hall; the Casemates' chest
const KEYS = ['bobr', 'wars', 'minsk', 'msk', 'kiev', 'throne'];
for (const [n, key] of KEYS.entries()) {
  const shots = [
    [`${n + 1}${key}-1-entry`, () => { const d = window.game.sim.world.dunAt(window.game.sim.hero.x, window.game.sim.hero.z); window.__at(d.arrive.x, d.arrive.z, d.arrive.yaw, 0.12); }, 5],
    [`${n + 1}${key}-2-hall`, () => window.__by(window.__spot(s => !s.warden && !s.boss && !s.way && s.n === 4 && s.lv > window.__spot(q => q.boss).lv - 6) || window.__spot(s => !s.warden), 13, 0.16), 6],
    [`${n + 1}${key}-3-warden`, () => window.__by(window.__spot(s => s.warden && !s.boss), 14, 0.12), 6],
    [`${n + 1}${key}-4-boss`, () => { window.__fell((p, d) => p.ward !== undefined && p.ward < d.gmb[d.vault][0]); window.__by(window.__spot(s => s.boss), 18, 0.1); }, 7],
    ...(key === 'bobr' ? [[`${n + 1}${key}-5-chest`, () => { window.__fell((p, d) => p.ward === d.gmb[d.vault][0]); window.__by(window.game.sim.world.dunAt(window.game.sim.hero.x, window.game.sim.hero.z).chest, 6, 0.3); }, 6]] : []),
  ].filter(s => want(s[0]));
  if (!shots.length) continue;
  await open(`?map=deep&at=deep-${key}`);
  for (const [name, put, secs] of shots) {
    await page.evaluate(put);
    await page.waitForTimeout(secs * 1000);
    await snap(name);
  }
}
console.log('errors:', errs.length, errs.slice(0, 8));
await browser.close();
