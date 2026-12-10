// The auto-battle in the real page (client/autobattle.js; its play shared/autobattle.js), pictures for an agent with no
// browser of the owner's (see shots.mjs for how a headless Chrome draws the game). Two parts:
//   1. a computer, alone on the big island (?map=island): turned on as B does; the game is run on in jumps (its own
//      steps, its keys, nothing drawn: a headless Chrome draws a frame a second) to the moments worth a picture, then
//      drawn for a second and a half on a made clock: the line at the top while she hunts, takes and hands in a task,
//      drives to another place; the journal with its «▶ Автобой» buttons, and a task pressed there. ab-*.jpg. (The
//      people's talks are not played here: the jumps' tasks would each begin one, and the pictures are of the line.)
//   2. a phone held sideways (844×390, real touches): «Ещё» opened, «Автобой» in it, tapped: the line, nothing
//      overlapping; a touch of the stick takes the hero back. ab-phone-*.jpg.
//   1. PORT=8187 node serve.js
//   2. PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs URL=http://127.0.0.1:8187/ node tools/headless/autobattle-shots.mjs [folder] [desk|phone]
// Each check prints ok/FAIL; the exit code is the number of FAILs.
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = process.env.URL || 'http://127.0.0.1:8092/';
const OUT = process.argv[2] || '.', PART = process.argv[3] || 'desk,phone';
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
let fails = 0;
const errs = [];
const check = (ok, what) => (console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}`), ok || fails++);
const open = async (name, address, ctx) => {
  const context = await browser.newContext(ctx);
  const page = await context.newPage();
  page.on('console', m => { if (m.type() === 'error' && !m.text().includes('ReadPixels') && !m.text().startsWith('Failed to load resource')) errs.push(`${name}: ${m.text().slice(0, 200)}`); });
  page.on('pageerror', e => errs.push(`${name} PAGEERROR ${String(e).slice(0, 300)}`));
  await page.addInitScript(() => {
    try { localStorage.setItem('gtamid.gfx', 'medium'); localStorage.setItem('gtamid.lang', 'ru'); sessionStorage.setItem('gtamidfable.chosen', '1'); } catch {}
    // (the made clock: a step of the Sim a frame, whatever the real time)
    const raf = window.requestAnimationFrame.bind(window);
    let fake = 0, lastReal = -1;
    window.requestAnimationFrame = cb => raf(real => { if (real !== lastReal) (fake += 1000 / 60 + 0.01), (lastReal = real); cb(fake); });
  });
  await page.goto(URL + address, { waitUntil: 'load' });
  await page.waitForFunction(() => window.game, null, { timeout: 300000, polling: 500 });
  return { page, context };
};
const frames = (page, n) => page.evaluate(n => new Promise(done => { let k = 0; const f = () => (++k >= n ? done() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
const shot = async (page, name) => (await page.screenshot({ path: `${OUT}/${name}.jpg`, type: 'jpeg', quality: 80 }), console.log(`  ${name}.jpg`));
const line = page => page.evaluate(() => { const el = document.getElementById('auto'); return el && !el.hidden ? el.textContent : ''; });
/** Does any of these elements, as shown, overlap another or leave the screen? (touch-shots.mjs clash, boxes only) */
const clash = (page, sels) => page.evaluate(sels => {
  const name = e => (e.id ? '#' + e.id : '.' + [...e.classList].join('.')) + (e.textContent.trim() ? `«${e.textContent.trim().slice(0, 14)}»` : '');
  const boxes = sels.flatMap(sel => [...document.querySelectorAll(sel)].filter(e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden').map(e => [name(e), e.getBoundingClientRect(), getComputedStyle(e).borderRadius === '50%']));
  const out = [];
  for (const [s, r] of boxes) if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) out.push(`${s} off the screen`);
  const gap = (R, x, y) => Math.hypot(Math.max(R.left - x, 0, x - R.right), Math.max(R.top - y, 0, y - R.bottom));
  const meet = (A, a, B, b) => {
    const ra = A.width / 2, rb = B.width / 2, ax = A.left + ra, ay = A.top + A.height / 2, bx = B.left + rb, by = B.top + B.height / 2;
    if (a && b) return Math.hypot(ax - bx, ay - by) < ra + rb - 1;
    if (a) return gap(B, ax, ay) < ra - 1;
    if (b) return gap(A, bx, by) < rb - 1;
    return A.left < B.right - 1 && B.left < A.right - 1 && A.top < B.bottom - 1 && B.top < A.bottom - 1;
  };
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) if (meet(boxes[i][1], boxes[i][2], boxes[j][1], boxes[j][2])) out.push(`${boxes[i][0]} × ${boxes[j][0]}`);
  return out;
}, sels);

// ---------------------------------------------------------------- a computer
if (PART.includes('desk')) {
  console.log('a computer, 960×540, alone on the big island');
  const { page, context } = await open('desk', '?map=island', { viewport: { width: 960, height: 540 } });
  await page.evaluate(() => (document.head.appendChild(document.createElement('style')).textContent = '#classes, #classNote, #keys { visibility: hidden }'));
  await page.evaluate(() => (window.game.talk.play = () => {})); // (no talks: see the head)
  await frames(page, 20);
  // (as B does while she plays: the mouse is a headless page's to capture only by a click, so the switch itself)
  await page.evaluate(() => window.game.auto.start());
  await page.waitForFunction(() => window.game.auto.bot, null, { timeout: 60000, polling: 200 });
  await frames(page, 30);
  check(await page.evaluate(() => window.game.auto.on && window.game.input.playing), 'turned on: the game is played by it, the mouse not captured');
  // her game run on by its own keys (as the page's step loop takes them: client/input.js take), until a moment
  const until = (cond, most) => page.evaluate(([cond, most]) => {
    const g = window.game, s = g.sim, ok = new Function('A', 's', 'h', `return ${cond}`);
    for (let n = 0; n < most * 60; n++) {
      if (g.talk.on) g.talk.end(), g.talk.stop();
      s.step(g.input.take(g.cam.yaw));
      if (n % 6 === 0 && g.auto.bot && ok(g.auto.bot, s, s.hero)) return n / 60;
    }
    return -1;
  }, [cond, most]);
  const say = () => page.evaluate(() => { const b = window.game.auto.bot, h = window.game.sim.hero; return b ? `${b.clock} ${b.act && b.act.kind}/${b.mode} lvl ${h.lvl} kills ${b.kills} stays ${b.stays.length}` : 'off'; });
  const moments = [
    ['ab-task', "A.act && A.act.kind === 'task' && A.act.step.kind === 'talk'", 300],
    ['ab-hunt', "A.act && A.act.kind === 'hunt' && A.mode === 'fight'", 900],
    ['ab-loot', "A.act && A.act.kind === 'loot' && s.drops.list.length > 0", 900],
    ['ab-drive', "h.inCar && Math.hypot(s.car.vx, s.car.vz) > 12 && A.act.kind === 'drive'", 2400],
    ['ab-arrived', "A.stays.length >= 2 && A.act && A.act.kind === 'hunt' && A.mode === 'fight'", 1200],
  ];
  for (const [name, cond, most] of moments) {
    const at = await until(cond, most);
    await frames(page, 90); // (a second and a half on the made clock: its own steps, the camera behind her)
    const text = await line(page);
    console.log(`${name}: ${at < 0 ? 'NOT REACHED in ' + most + ' s' : 'after ' + at.toFixed(0) + ' s'} · ${await say()} · «${text}»`);
    check(at >= 0 && text.startsWith('Автобой'), `${name}: reached, its line on the screen`);
    check(!(await clash(page, ['#auto', '#quest', '#fps', '#hp', '#lvl', '#news', '#players', '#boss', '#foe'])).length, `${name}: its line overlaps nothing`);
    await shot(page, name);
  }
  // the journal: its tasks with «▶ Автобой» (↓ chooses one), one pressed (as a click does)
  await page.evaluate(() => (window.game.journal.open || window.game.journal.toggle(), window.game.journal.key('ArrowDown', false, false)));
  await frames(page, 10);
  const pressed = await page.evaluate(() => {
    const g = window.game, b = document.querySelector('#journal .entry.pick [data-do]') || document.querySelector('#journal [data-do^="side:"]');
    return g.journal.open && b ? b.dataset.do : '';
  });
  check(!!pressed, `the journal shows «▶ Автобой» on her tasks, ↓ chooses one (${pressed})`);
  await shot(page, 'ab-journal');
  await page.evaluate(t => (window.game.journal.open || window.game.journal.toggle(), window.game.journal.draw(), document.querySelector(`#journal [data-do="${t}"]`).click()), pressed);
  await frames(page, 60);
  const focus = await page.evaluate(() => window.game.auto.bot && window.game.auto.bot.focus);
  check(!!focus && `${focus.kind}:${focus.id}` === pressed && (await line(page)).includes('задание'), `the task pressed is her focus: ${JSON.stringify(focus)} «${await line(page)}»`);
  await shot(page, 'ab-focus');
  // any key takes the hero back
  await page.keyboard.down('KeyW');
  await frames(page, 4);
  await page.keyboard.up('KeyW');
  check(!(await page.evaluate(() => window.game.auto.on)) && !(await line(page)), 'a key took the hero back: off, its line gone');
  console.log('report:', JSON.stringify(await page.evaluate(() => { const r = window.game.auto.bot; return r ? null : 'off'; })));
  await context.close();
}

// ---------------------------------------------------------------- a phone
if (PART.includes('phone')) {
  console.log('a phone of 844×390, alone on the big island');
  const { page, context } = await open('phone', '?map=island', { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  await page.evaluate(() => (document.head.appendChild(document.createElement('style')).textContent = '#classes, #classNote { visibility: hidden }'));
  const cdp = await context.newCDPSession(page);
  const touch = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y, id]) => ({ x, y, id })) });
  const centre = sel => page.evaluate(sel => { const el = [...document.querySelectorAll(sel)].find(e => e.getClientRects().length); if (!el) return null; const r = el.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, sel);
  const tap = async (sel, id) => { const at = await centre(sel); if (!at) return false; await touch('touchStart', [[at[0], at[1], id]]); await touch('touchEnd', []); return true; };
  await frames(page, 20);
  await page.waitForFunction(() => window.game.loading.done, null, { timeout: 600000, polling: 500 }); // (the start screen lets her in once the game is whole: client/loading.js)
  await touch('touchStart', [[700, 200, 1]]);
  await touch('touchEnd', []);
  await frames(page, 30);
  await tap('#touch .moreBtn', 2);
  await frames(page, 5);
  check(await page.evaluate(() => !!document.querySelector('#touch.open .extra .key.auto')), '«Ещё» opened: «Автобой» in it');
  check(!(await clash(page, ['#touch > .key', '#touch .extra', '#quest', '#hp', '#lvl'])).length, '«Ещё» with «Автобой»: nothing overlaps or leaves the screen');
  await shot(page, 'ab-phone-more');
  await page.evaluate(() => (window.game.talk.play = () => {})); // (no talks: see the head)
  await tap('#touch .extra .key.auto', 3);
  await page.waitForFunction(() => window.game.auto.bot, null, { timeout: 60000, polling: 200 });
  await page.evaluate(() => { const g = window.game; for (let n = 0; n < 60 * 90; n++) (g.talk.on && (g.talk.end(), g.talk.stop()), g.sim.step(g.input.take(g.cam.yaw))); });
  await frames(page, 60);
  const text = await line(page), errsNow = await clash(page, ['#touch .key', '#auto', '#hp', '#mp', '#lvl', '#quest', '#fps', '#kills', '#pet', '#speed']);
  check(await page.evaluate(() => window.game.auto.on && !document.getElementById('touch').classList.contains('open')), `«Автобой» tapped: on, «Ещё» shut («${text}»)`);
  check(!errsNow.length, `its line and the buttons: nothing overlaps or leaves the screen${errsNow.length ? ': ' + errsNow.join(', ') : ''}`);
  await shot(page, 'ab-phone-on');
  // the stick: the hero hers again
  await touch('touchStart', [[150, 260, 4]]);
  for (let k = 1; k <= 4; k++) await touch('touchMove', [[150, 260 - k * 12, 4]]);
  await frames(page, 6);
  await touch('touchEnd', []);
  check(!(await page.evaluate(() => window.game.auto.on)), 'a touch of the stick took the hero back');
  await shot(page, 'ab-phone-off');
  await context.close();
}

await browser.close();
if (errs.length) console.log('page errors:\n  ' + errs.join('\n  '));
check(!errs.length, 'no error on the pages');
process.exit(fails);
