// The start, and the details as they come in play:  what the page waits for before she can play, and what it asks of
// the video card frame by frame while the rest arrives (client/stream-loader.js).  details-<name>.json in the folder given.
// She «clicks» in the first frame (the worst case: every detail comes while she plays). Printed: the start's parts,
// the bytes fetched before she can play and after, when the last detail came, and for the frames in play: shaders
// built, MB of shapes and of pictures sent up in the heaviest frames.
// A headless Chrome draws by software on a shared machine: what it COUNTS is true, what it TIMES is only good next
// to another run of the same machine.
//   1. the game's server:   PORT=<a free one> node serve.js
//   2. this script:         PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs URL=http://127.0.0.1:<port>/ \
//                           node tools/headless/details-probe.mjs <folder> [name]
// NET=9,20: a line of 9 Mbit/s with 20 ms of delay (fast 4G; 1.6,150: slow 4G); GFX: the graphics (low);
// VISITS=2: a second visit with the first one's cache; SECS: s in play after the last detail (3).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = process.env.URL || 'http://127.0.0.1:8092/';
const OUT = process.argv[2] || '.', NAME = process.argv[3] || 'page', VISITS = Number(process.env.VISITS) || 1, GFX = process.env.GFX || 'low', SECS = Number(process.env.SECS) || 3;
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'details-probe-'));
const results = [];

for (let visit = 1; visit <= VISITS; visit++) {
  const ctx = await chromium.launchPersistentContext(profile, {
    executablePath: CHROME, headless: true, viewport: { width: 480, height: 270 },
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'],
  });
  const page = ctx.pages()[0] || (await ctx.newPage()), errs = [];
  page.on('console', m => m.type() === 'error' && !m.text().includes('ReadPixels') && errs.push(m.text().slice(0, 200)));
  page.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 300)));
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Network.enable');
  if (process.env.NET) {
    const [mbit, ms] = process.env.NET.split(',').map(Number), rate = (mbit * 1e6) / 8;
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: ms || 0, downloadThroughput: rate, uploadThroughput: rate });
  }
  const req = new Map();
  let t0 = 0;
  cdp.on('Network.requestWillBeSent', e => (t0 ||= e.timestamp, req.set(e.requestId, { url: e.request.url, at: e.timestamp })));
  cdp.on('Network.responseReceived', e => req.has(e.requestId) && Object.assign(req.get(e.requestId), { status: e.response.status, cached: !!e.response.fromDiskCache }));
  cdp.on('Network.requestServedFromCache', e => req.has(e.requestId) && (req.get(e.requestId).cached = true));
  cdp.on('Network.loadingFinished', e => req.has(e.requestId) && Object.assign(req.get(e.requestId), { wire: e.encodedDataLength, end: e.timestamp }));
  await page.addInitScript(gfx => {
    try {
      localStorage.setItem('gtamid.gfx', gfx);
      localStorage.setItem('gtamid.lang', 'ru');
    } catch {}
    // the start screen's words as they change
    const marks = (window.__marks = []);
    const watch = () => {
      const el = document.getElementById('startText');
      if (!el) return void requestAnimationFrame(watch);
      const note = () => marks.at(-1)?.[1] !== el.textContent && marks.push([performance.now(), el.textContent]);
      note();
      new MutationObserver(note).observe(el, { childList: true, characterData: true, subtree: true });
    };
    watch();
    // what is asked of the video card, by frame: calls, and bytes of shapes and of pictures
    const P = WebGL2RenderingContext.prototype, S = (window.__gl = { frame: {} });
    for (const name of ['compileShader', 'linkProgram', 'bufferData', 'bufferSubData', 'texImage2D', 'texSubImage2D', 'texStorage2D', 'texImage3D', 'texSubImage3D']) {
      const f = P[name];
      if (!f) continue;
      P[name] = function (...a) {
        const c = (S.frame[name] ||= [0, 0]);
        c[0]++;
        if (name === 'bufferData' && a[1] && a[1].byteLength) c[1] += a[1].byteLength;
        if (name.startsWith('tex')) {
          const src = a[a.length - 1], w = src && src.width ? src.width : typeof a[3] === 'number' && name !== 'texSubImage2D' ? a[3] : typeof a[4] === 'number' ? a[4] : 0, h = src && src.height ? src.height : typeof a[4] === 'number' && name !== 'texSubImage2D' ? a[4] : typeof a[5] === 'number' ? a[5] : 0;
          if (name !== 'texStorage2D') c[1] += w * h * 4;
        }
        return f.apply(this, a);
      };
    }
  }, GFX);
  await page.goto(URL, { waitUntil: 'load', timeout: 900000 });
  let out = null, crashed = false;
  try {
    await page.waitForFunction(() => window.game, null, { timeout: 900000, polling: 100 });
    out = await page.evaluate(async SECS => {
      const g = window.game, S = window.__gl, rows = [], D = g.details;
      const first = await new Promise(done => requestAnimationFrame(() => done(performance.now())));
      const start = { programs: g.renderer.info.programs.length, left: D ? D.progress().left : 0 };
      g.input.locked = true; // (she clicks at once)
      S.frame = {};
      let quiet = 0, last = performance.now();
      await new Promise(done => {
        const tick = now => {
          const f = S.frame, n = k => (f[k] ? f[k][0] : 0), b = k => (f[k] ? f[k][1] : 0), p = D ? D.progress() : { left: 0, got: 0, total: 0 };
          S.frame = {};
          rows.push({ t: Math.round(now), dt: Math.round(now - last), compile: n('compileShader'), link: n('linkProgram'), bufKB: Math.round(b('bufferData') / 1024), bufs: n('bufferData'),
            tex: n('texImage2D') + n('texSubImage2D') + n('texImage3D') + n('texSubImage3D'), texKB: Math.round((b('texImage2D') + b('texSubImage2D') + b('texImage3D') + b('texSubImage3D')) / 1024),
            programs: g.renderer.info.programs.length, left: p.left, line: (document.getElementById('details') || {}).hidden === false ? document.getElementById('details').textContent : '', wait: g.firstSight.waiting });
          last = now;
          quiet = p.left || g.firstSight.waiting ? 0 : quiet + (rows.at(-1).dt || 16);
          if (quiet > SECS * 1000 || now - first > 600000) done();
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
      return { first, start, rows, marks: window.__marks, fine: !!(g.heroView.fine[g.sim.hero.cls] && g.heroView.rig === g.heroView.fine[g.sim.hero.cls]), rigs: Object.keys(g.heroView.rigs), people: g.npcs.waiting ? g.npcs.waiting().length : 0, jobs: D ? [...D.jobs.values()].map(j => [j.path, j.prio, j.size, j.state]) : [] };
    }, SECS);
  } catch (e) {
    crashed = String(e.message).split('\n')[0];
  }
  const all = [...req.values()].filter(r => !/^(data|blob):/.test(r.url)).map(r => ({ p: new globalThis.URL(r.url).pathname.replace(/^\/v\/[\w-]+\//, ''), wire: r.wire || 0, cached: !!r.cached, status: r.status, end: Math.round(((r.end || r.at) - t0) * 1000) }));
  const res = { name: NAME, visit, net: process.env.NET || 'cable', gfx: GFX, crashed, errors: errs };
  if (out) {
    const ms = Object.fromEntries(out.marks.map(([t, w]) => [w, Math.round(t)])), play = ms['Выбери героя и кликни, чтобы играть'] ?? Math.round(out.first), rows = out.rows;
    const before = all.filter(r => r.end <= play), sum = l => l.reduce((s, r) => s + r.wire, 0), lastLeft = rows.findLast(r => r.left > 0);
    const built = rows.filter(r => r.compile || r.link);
    Object.assign(res, {
      ms: { modules: ms['Строю мир…'], world: ms['Рисую карту…'] - ms['Строю мир…'], scene: ms['Строю город…'] - ms['Рисую карту…'], models: play - ms['Загружаю модели…'], canPlay: play, firstFrame: Math.round(out.first), detailsDone: lastLeft ? lastLeft.t : play },
      requests: { beforePlay: before.length, all: all.length }, MB: { beforePlay: +(sum(before) / 1e6).toFixed(2), all: +(sum(all) / 1e6).toFixed(2) },
      first: before.filter(r => !r.p.endsWith('.js') && r.wire > 2000).map(r => `${r.p} ${Math.round(r.wire / 1e3)}k`),
      inPlay: {
        frames: rows.length, detailsAtStart: out.start.left, programs: `${out.start.programs}→${rows.at(-1).programs}`, shadersBuilt: rows.reduce((s, r) => s + r.link, 0),
        framesThatBuilt: built.map(r => `${r.t}ms link${r.link} left${r.left}`).slice(0, 40),
        shapesMB: +(rows.reduce((s, r) => s + r.bufKB, 0) / 1024).toFixed(1), heaviestShapes: [...rows].sort((a, b) => b.bufKB - a.bufKB).slice(0, 8).map(r => `${r.bufKB}KB/${r.bufs}`),
        picturesMB: +(rows.reduce((s, r) => s + r.texKB, 0) / 1024).toFixed(1), heaviestPictures: [...rows].sort((a, b) => b.texKB - a.texKB).slice(0, 8).map(r => `${r.texKB}KB/${r.tex}`),
        lines: [...new Set(rows.map(r => r.line).filter(Boolean))].filter((_, i, a) => i % Math.ceil(a.length / 8) === 0),
      },
      wearsFine: out.fine, rigs: out.rigs, peopleWaiting: out.people,
    });
    res.files = all;
    res.rows = rows;
    res.jobs = out.jobs;
  }
  results.push(res);
  console.log(JSON.stringify({ ...res, files: undefined, rows: undefined, jobs: undefined }, null, 1));
  await ctx.close().catch(() => {});
}
fs.writeFileSync(path.join(OUT, `details-${NAME}.json`), JSON.stringify(results));
fs.rmSync(profile, { recursive: true, force: true });
