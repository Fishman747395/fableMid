// What the page fetches before it plays, and how long each part of its start takes:  load-<name>.json in the folder given.
// For an agent with no browser of the owner's at hand. A headless Chrome draws by software and the agents' machine is
// shared: what it COUNTS is true (requests, bytes, which files, the memory the page holds), what it TIMES is only
// good next to another run of the same machine (before/after a change, side by side).
//   1. the game's server:   PORT=<a free one> node serve.js        (MAP=world: the old world)
//   2. this script:         PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs URL=http://127.0.0.1:<port>/ \
//                           node tools/headless/load-probe.mjs <folder> [name]
// GFX: the graphics it is played on (low: the least memory; the agents' machine is shared). VISITS=2 opens the page a
// second time with the first visit's cache (the browser closed between, as a player comes back another day); OFFLINE=1
// makes the second visit's network gone once its page has come (what of the start still needs the server?); NET=25,40
// plays it over a line of 25 Mbit/s with 40 ms of delay (as a player's: localhost has none).
// The start's parts are the start screen's words as they change (client/game.js TEXT): «Строю мир…» shows once every
// module the page imports at its start has come and run; the first frame is the first frame after window.game.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = process.env.URL || 'http://127.0.0.1:8092/';
const OUT = process.argv[2] || '.', NAME = process.argv[3] || 'page', VISITS = Number(process.env.VISITS) || 1, GFX = process.env.GFX || 'low';
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'load-probe-'));
const results = [];

for (let visit = 1; visit <= VISITS; visit++) {
  const ctx = await chromium.launchPersistentContext(profile, {
    executablePath: CHROME, headless: true, viewport: { width: 640, height: 360 },
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--enable-precise-memory-info'],
  });
  const page = ctx.pages()[0] || (await ctx.newPage());
  const errs = [];
  page.on('console', m => m.type() === 'error' && !m.text().includes('ReadPixels') && errs.push(m.text().slice(0, 200)));
  page.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 300)));
  // every request of the page: its address, its answer, its bytes on the wire, and whether the cache gave it
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Network.enable');
  // NET=<Mbit/s>,<ms>: the page over a line of that speed and that delay, as a player's over the internet (localhost has none)
  if (process.env.NET) {
    const [mbit, ms] = process.env.NET.split(',').map(Number), rate = (mbit * 1e6) / 8;
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: ms || 0, downloadThroughput: rate, uploadThroughput: rate });
  }
  const req = new Map();
  cdp.on('Network.requestWillBeSent', e => req.set(e.requestId, { url: e.request.url, at: e.timestamp }));
  cdp.on('Network.responseReceived', e => {
    const r = req.get(e.requestId);
    if (r) Object.assign(r, { status: e.response.status, disk: !!e.response.fromDiskCache, mem: false, type: e.type });
  });
  cdp.on('Network.requestServedFromCache', e => req.has(e.requestId) && (req.get(e.requestId).mem = true));
  // (what the wire itself answered: a file the browser had and asked about comes back as its own 200, but was a 304)
  cdp.on('Network.responseReceivedExtraInfo', e => req.has(e.requestId) && (req.get(e.requestId).wireStatus = e.statusCode));
  cdp.on('Network.loadingFinished', e => req.has(e.requestId) && Object.assign(req.get(e.requestId), { wire: e.encodedDataLength, end: e.timestamp }));
  cdp.on('Network.loadingFailed', e => req.has(e.requestId) && Object.assign(req.get(e.requestId), { failed: e.errorText }));
  // the start screen's words as they change, with the time each came (ms from the navigation's start)
  await page.addInitScript(gfx => {
    try {
      localStorage.setItem('gtamid.gfx', gfx);
      localStorage.setItem('gtamid.lang', 'ru');
    } catch {}
    const marks = (window.__marks = []);
    const watch = () => {
      const el = document.getElementById('startText');
      if (!el) return void requestAnimationFrame(watch);
      // (and the memory the page holds then: at «Строю мир…» every module of the start has run, its data parsed)
      const heap = () => (performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : null);
      const note = () => marks.at(-1)?.[1] !== el.textContent && marks.push([performance.now(), el.textContent, heap()]);
      note();
      new MutationObserver(note).observe(el, { childList: true, characterData: true, subtree: true });
    };
    watch();
  }, GFX);
  const t0 = Date.now();
  await page.goto(URL, { waitUntil: 'load', timeout: 600000 });
  if (process.env.OFFLINE && visit > 1) await ctx.setOffline(true);
  // (the page's state, asked again and again: the agents' machine is shared, and a page the system kills for memory
  // while it loads its models still tells what it fetched and how long its first parts took)
  const look = () => ({
    marks: window.__marks,
    heap: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : null,
    nav: (({ domContentLoadedEventEnd, loadEventEnd }) => ({ domContentLoadedEventEnd, loadEventEnd }))(performance.getEntriesByType('navigation')[0] || {}),
    map: document.body.dataset.map,
  });
  let state = await page.evaluate(look), first = null, crashed = false;
  const watch = setInterval(() => page.evaluate(look).then(s => (state = s), () => {}), 1000);
  try {
    await page.waitForFunction(() => window.game, null, { timeout: 900000, polling: 250 });
    first = await page.evaluate(() => new Promise(done => requestAnimationFrame(() => done(performance.now()))));
    await page.waitForTimeout(3000); // (what the first frames ask for after the start)
    state = await page.evaluate(look);
  } catch (e) {
    crashed = String(e.message).split('\n')[0];
  }
  clearInterval(watch);
  const wall = Date.now() - t0;
  const all = [...req.values()].filter(r => !/^(data|blob):/.test(r.url)); // (a model's own pictures, unpacked in the page: not fetched)
  const kindOf = r => {
    const p = new globalThis.URL(r.url).pathname;
    return p.endsWith('.js') ? 'js' : /\.(glb|png|jpg|webp|json|mp3)$/.test(p) ? p.split('.').pop() : p === '/' ? 'page' : p;
  };
  const sum = list => list.reduce((s, r) => s + (r.wire || 0), 0);
  const by = {};
  for (const r of all) {
    const k = kindOf(r), b = (by[k] ||= { n: 0, wire: 0, cached: 0, n304: 0 });
    b.n++;
    b.wire += r.wire || 0;
    if (r.disk || r.mem) b.cached++;
    if (r.wireStatus === 304) b.n304++;
  }
  const js = all.filter(r => kindOf(r) === 'js');
  const out = {
    name: NAME, visit, url: URL, map: state.map, crashed, errors: errs, failed: all.filter(r => r.failed).map(r => [new globalThis.URL(r.url).pathname, r.failed]),
    requests: all.length, wire: sum(all), byKind: by, heapMB: state.heap, wallMs: wall,
    ms: { modules: state.marks.find(m => m[1] === 'Строю мир…')?.[0], firstFrame: first, ...Object.fromEntries(state.marks.map(([t, w]) => [w, Math.round(t)])) },
    heapAt: Object.fromEntries(state.marks.map(([, w, mb]) => [w, mb])),
    nav: state.nav,
    biggestJs: js.sort((a, b) => (b.wire || 0) - (a.wire || 0)).slice(0, 12).map(r => [new globalThis.URL(r.url).pathname.replace(/^\/v\/[\w-]+\//, ''), r.wire || 0, r.status, r.disk || r.mem ? 'cache' : 'net']),
    // (every file, for the json: its address, bytes on the wire, the wire's answer, ms from the first request to its end)
    files: all.map(r => [new globalThis.URL(r.url).pathname.replace(/^\/v\/[\w-]+\//, ''), r.wire || 0, r.wireStatus || r.status, r.disk || r.mem ? 'cache' : 'net', Math.round(((r.end || r.at) - all[0].at) * 1000)]),
  };
  results.push(out);
  console.log(JSON.stringify({ ...out, biggestJs: undefined, files: undefined }, null, 1));
  console.log('biggest js:', out.biggestJs.map(([p, n, s, c]) => `${p} ${(n / 1e3).toFixed(0)}kB ${s} ${c}`).join(' | '));
  await ctx.close().catch(() => {});
}
fs.writeFileSync(path.join(OUT, `load-${NAME}.json`), JSON.stringify(results, null, 1));
fs.rmSync(profile, { recursive: true, force: true });
