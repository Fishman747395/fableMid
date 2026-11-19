// Pictures of the opening film (client/intro.js) and of her journal (client/journal.js), for an agent with no browser
// of the owner's at hand: a new heroine (a browser that keeps nothing yet) first plays, the film begins; a picture of
// each of its lines (waited for by the film's own state: a headless Chrome draws a frame a second or so), Esc; then
// her journal on J, its two tabs, after the elder's talk (her first task done by hand: its notes open).
// intro-<n>-<what>.jpg in the folder given (or the current one). What it COUNTS is true (the page's errors, the
// shaders built in the film's frames), what it TIMES is not.
//   1. the game's server (the island):   PORT=8226 node serve.js
//   2. this script (the address asks for the film: a driven browser is not shown it otherwise):   URL='http://127.0.0.1:8226/?intro' PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/intro-shots.mjs [folder] [low|mid|high|ultra] [lines: 0,3,7]
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = process.env.URL || 'http://127.0.0.1:8092/?intro';
const OUT = process.argv[2] || '.', GFX = process.argv[3] || 'mid', ONLY = process.argv[4] ? process.argv[4].split(',').map(Number) : null;
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errs = [];
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('ReadPixels')) errs.push(m.text().slice(0, 200)); });
page.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 300)));
await page.addInitScript(gfx => {
  try { localStorage.setItem('gtamid.gfx', gfx); localStorage.setItem('gtamid.lang', 'ru'); } catch {}
  const P = WebGL2RenderingContext.prototype, link = P.linkProgram;
  window.__linked = 0;
  P.linkProgram = function (...a) { window.__linked++; return link.apply(this, a); };
}, GFX);
await page.goto(URL, { waitUntil: 'load' });
await page.waitForFunction(() => window.game, null, { timeout: 240000 });
await page.waitForTimeout(3000);
await page.waitForFunction(() => window.game.firstSight.waiting === 0, null, { timeout: 120000 }).catch(() => {});
let n = 0;
const shot = async what => {
  const file = `${OUT}/intro-${n++}-${what}.jpg`;
  await page.screenshot({ path: file, type: 'jpeg', quality: 85, timeout: 240000 });
  console.log(file, JSON.stringify(await page.evaluate(() => { const T = window.game.talk; return { phase: T.phase, line: T.i, shot: T.shot, linked: window.__linked }; })));
};
// she plays: the film begins
await page.evaluate(() => {
  for (const id of ['start', 'keys']) document.getElementById(id).style.display = 'none'; // (the start screen's words would lie over the picture)
  window.game.input.locked = true;
});
await page.waitForFunction(() => window.game.intro.state === 'on' && window.game.talk.phase === 'talk', null, { timeout: 120000 });
const before = await page.evaluate(() => window.__linked);
const lines = await page.evaluate(() => window.game.talk.lines.length);
for (let i = 0; i < lines; i++) {
  if (ONLY && !ONLY.includes(i)) continue;
  // (Enter to the line wanted: a line may have gone on by itself while a picture was taken)
  await page.evaluate(k => { const T = window.game.talk; while (T.phase === 'talk' && T.i < k) T.next(); }, i);
  await page.waitForFunction(k => window.game.talk.i === k && window.game.talk.shotT > 2, i, { timeout: 120000 });
  await page.waitForTimeout(4000); // (the land round the shot's camera comes in)
  await shot(`line${i}`);
}
const during = await page.evaluate(() => window.__linked);
await page.evaluate(() => window.game.talk.key('Escape', false));
await page.waitForFunction(() => window.game.talk.phase === '' && window.game.intro.state === 'done', null, { timeout: 240000 });
// the elder's talk done by hand (her first task), its notes opened; the journal on J
await page.evaluate(() => {
  const g = window.game;
  Object.assign(g.sim.quests, { i: 1, got: 3 }); // (as if she had spoken with him: no talk is played)
  g.sim.quests.journal.look();
});
await page.waitForTimeout(3000);
await page.evaluate(() => window.game.journal.key('KeyJ', false, false));
await page.waitForTimeout(2000);
await shot('journal-tasks');
await page.evaluate(() => window.game.journal.key('ArrowRight', false, false));
await page.waitForTimeout(2000);
await shot('journal-world');
console.log(`shaders built in the film's frames: ${during - before}`);
console.log('errors:', errs.length, errs.slice(0, 6));
await browser.close();
