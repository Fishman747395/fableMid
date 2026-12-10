// The game played with fingers (client/touch.js), in a headless Chrome that plays a phone held sideways: real touches
// (CDP's touch events, turned by Chrome into the pointer events a phone sends), checked by what the game did with them,
// and pictures for an agent with no phone. Each check prints ok/FAIL; the exit code is the number of FAILs.
//   1. PORT=8152 node serve.js
//   2. PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs URL=http://127.0.0.1:8152/ node tools/headless/touch-shots.mjs [folder]
// A new heroine begins on the trainee island Росток (client/which-game.js): the alone part plays there; the small
// phone's part asks for the big island, where the opening film plays (?map=island&intro).
// Four parts: a phone's screen before the game is built (it holds still under two fingers, full screen asked at a tap
// and again once lost: client/phone.js keepScreen); a phone of 844×390 alone (the game's buttons, a fight, the car, a
// talk, a fall, the pause, the bag, the map, the journal, a notch, held upright, full screen lost and back); a small
// phone of 667×375 from the menu (the class cards, the settings, the opening film, the buttons); a phone online
// (?online: the menu's guest, the room takes her stick's keys).
// PART=screen|alone|small|online runs one of them.
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = process.env.URL || 'http://127.0.0.1:8092/';
const OUT = process.argv[2] || '.', PART = process.env.PART || '';
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
let fails = 0;
const check = (ok, what) => (console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}`), ok || fails++);

/**
 * A phone of `size` with the page at `query`; `chosen`: the menu already answered (the game alone); `made`: a made clock
 * (each frame 1/60 s of the game: a headless Chrome draws a frame in a third of a second); online the real one, as the
 * room's is (made, the page would be ever later with her keys than the room waits for them: NET.hold).
 */
async function phone(size, query = '', chosen = true, made = true) {
  const context = await browser.newContext({ viewport: size, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const errs = [];
  page.on('console', m => { if (m.type() === 'error' && !m.text().includes('ReadPixels') && !m.text().startsWith('Failed to load resource')) errs.push(m.text().slice(0, 200)); });
  page.on('pageerror', e => errs.push(`PAGEERROR ${String(e).slice(0, 300)}`));
  await page.addInitScript(([chosen, made]) => {
    try { localStorage.setItem('gtamid.lang', 'ru'); if (chosen) sessionStorage.setItem('gtamidfable.chosen', '1'); } catch {}
    if (!made) return;
    const raf = window.requestAnimationFrame.bind(window);
    let fake = 0, lastReal = -1;
    window.requestAnimationFrame = cb => raf(real => { if (real !== lastReal) (fake += 1000 / 60 + 0.01), (lastReal = real); cb(fake); });
  }, [chosen, made]);
  await page.goto(URL + query, { waitUntil: 'load' });
  await page.waitForFunction(() => window.game, null, { timeout: 300000, polling: 500 });
  const cdp = await context.newCDPSession(page);
  const P = {
    page, cdp, errs, size,
    frames: n => page.evaluate(n => new Promise(done => { let k = 0; const f = () => (++k >= n ? done() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n),
    /** Till the game is whole (client/loading.js: every detail come and read): before it the start screen lets nobody in. */
    whole: () => page.waitForFunction(() => window.game.loading.done, null, { timeout: 600000, polling: 500 }),
    said: () => page.evaluate(() => document.getElementById('startText').textContent),
    shot: async name => (await page.screenshot({ path: `${OUT}/${name}.jpg`, type: 'jpeg', quality: 80 }), console.log(`  ${name}.jpg`)),
    touch: (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y, id]) => ({ x, y, id })) }),
    /** The middle of the first element `sel` finds (with `text` in it, if given); null: none shown. */
    centre: (sel, text = '') => page.evaluate(([sel, text]) => {
      const el = [...document.querySelectorAll(sel)].find(e => e.textContent.includes(text) && e.getClientRects().length);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return [r.x + r.width / 2, r.y + r.height / 2];
    }, [sel, text]),
    /** A finger put down on it and lifted. */
    async tap(sel, text = '', id = 40) {
      const at = await P.centre(sel, text);
      if (!at) return false;
      await P.touch('touchStart', [[at[0], at[1], id]]);
      await P.touch('touchEnd', []);
      return true;
    },
    state: () => page.evaluate(() => {
      const g = window.game, h = g.sim.hero, car = g.sim.cars.find(c => c.hers);
      return { x: h.x, y: h.y, z: h.z, yaw: g.cam.yaw, locked: g.input.locked, paused: g.input.paused, inCar: !!h.inCar, swing: h.swing, dead: h.dead,
        car: car ? Math.hypot(car.x - h.x, car.z - h.z) : -1, ready: g.sim.garage.ready, shown: !document.getElementById('touch')?.hidden, phone: document.body.classList.contains('phone') };
    }),
    /** Does any of these elements, as shown, overlap another or leave the screen? @returns {Promise<string[]>} what is wrong */
    clash: sels => page.evaluate(sels => {
      const name = e => (e.id ? '#' + e.id : '.' + [...e.classList].join('.')) + (e.textContent.trim() ? `«${e.textContent.trim().slice(0, 12)}»` : '');
      const boxes = sels.flatMap(sel => [...document.querySelectorAll(sel)].filter(e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden').map(e => [name(e), e.getBoundingClientRect(), getComputedStyle(e).borderRadius === '50%']));
      const out = [];
      for (const [s, r] of boxes) if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) out.push(`${s} off the screen`);
      // (a round button is a circle: two of them side by side on a slant overlap as boxes, not as buttons)
      const gap = (R, x, y) => Math.hypot(Math.max(R.left - x, 0, x - R.right), Math.max(R.top - y, 0, y - R.bottom));
      const meet = (A, a, B, b) => {
        const ra = A.width / 2, rb = B.width / 2, ax = A.left + ra, ay = A.top + A.height / 2, bx = B.left + rb, by = B.top + B.height / 2;
        if (a && b) return Math.hypot(ax - bx, ay - by) < ra + rb - 1;
        if (a) return gap(B, ax, ay) < ra - 1;
        if (b) return gap(A, bx, by) < rb - 1;
        return A.left < B.right - 1 && B.left < A.right - 1 && A.top < B.bottom - 1 && B.top < A.bottom - 1;
      };
      for (let i = 0; i < boxes.length; i++)
        for (let j = i + 1; j < boxes.length; j++) {
          const [a, A, ra] = boxes[i], [b, B, rb] = boxes[j];
          if (meet(A, ra, B, rb)) out.push(`${a} × ${b}`);
        }
      return out;
    }, sels),
  };
  return P;
}
const KEYS = ['#touch .key', '#hp', '#mp', '#lvl', '#quest', '#fps', '#kills', '#pet', '#speed', '#auto'];
const clean = (list, what) => check(!list.length, `${what}: nothing overlaps or leaves the screen${list.length ? ': ' + list.join(', ') : ''}`);

// ---------------------------------------------------------------- a phone's screen, before the game is built
if (!PART || PART === 'screen') {
  console.log('a phone\'s screen, from the start screen on');
  const context = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const page = await context.newPage(), cdp = await context.newCDPSession(page);
  const whole = () => page.evaluate(() => !!document.fullscreenElement);
  const tap = async () => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 620, y: 120, id: 1 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(400);
  };
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForFunction(() => document.body.classList.contains('phone'), null, { timeout: 120000, polling: 100 });
  const s = await page.evaluate(() => {
    const pinch = new Event('gesturestart', { cancelable: true });
    document.dispatchEvent(pinch);
    return { built: !!(/** @type {any} */ (window).game), action: getComputedStyle(document.documentElement).touchAction, stopped: pinch.defaultPrevented };
  });
  check(!s.built && s.action === 'none' && s.stopped, `before the game is built (${s.built ? 'built already: proves nothing' : 'it is not'}) the page holds still: touch-action ${s.action}, an iPhone's pinch stopped: ${s.stopped}`);
  await cdp.send('Input.synthesizePinchGesture', { x: 300, y: 200, scaleFactor: 2.5, gestureSourceType: 'touch' });
  const zoom = await page.evaluate(() => visualViewport?.scale);
  check(zoom === 1, `two fingers spread on the start screen zoom nothing (×${zoom})`);
  await tap();
  const first = await whole();
  await page.evaluate(() => document.exitFullscreen?.().catch(() => {}));
  await page.waitForTimeout(400);
  const lost = !(await whole());
  await tap();
  check(first && lost && (await whole()), `full screen at the first tap (${first}), lost (${lost}) and back at the next one (${await whole()})`);
  await context.close();
}

// ---------------------------------------------------------------- a phone of 844×390, the game alone
if (!PART || PART === 'alone') {
  console.log('a phone of 844×390, alone');
  const P = await phone({ width: 844, height: 390 }), { page, frames, shot, touch, state, tap } = P;
  await page.evaluate(() => (document.head.appendChild(document.createElement('style')).textContent = '#classes, #classNote { visibility: hidden }'));
  await frames(20);
  let s = await state();
  check(s.phone && !s.shown, 'a phone is known (body.phone); the buttons hidden on the start screen');
  await shot('touch-start');
  // the start screen holds her until the game is whole: its line says how much has come, a tap takes nothing
  const early = await P.said();
  if (await page.evaluate(() => window.game.loading.done)) console.log('  (the game was whole at once: the start screen\'s hold proves nothing here)');
  else {
    await touch('touchStart', [[700, 200, 1]]);
    await touch('touchEnd', []);
    await frames(10);
    s = await state();
    check(/^Загружаю детали… \d+%$/.test(early) && !s.locked && !s.shown, `while the details come the start screen says so («${early}») and a tap does not play`);
  }
  await P.whole();
  await frames(2);
  const ready = await P.said();
  check(!ready.startsWith('Загружаю'), `the game whole, the start screen asks for a tap («${ready}»)`);
  await shot('touch-start-whole');

  // the start screen tapped: the game is played, her car called to her side
  await touch('touchStart', [[700, 200, 1]]);
  await touch('touchEnd', []);
  await frames(30);
  s = await state();
  check(s.locked && s.shown, 'a tap on the start screen plays the game: the buttons shown');
  // full screen lost while she plays (a swipe from the edge, a call): her next touch of the world brings it back
  {
    const whole = () => page.evaluate(() => !!document.fullscreenElement), was = await whole();
    await page.evaluate(() => document.exitFullscreen?.().catch(() => {}));
    await frames(5);
    const lost = !(await whole());
    await touch('touchStart', [[620, 120, 2]]);
    await touch('touchEnd', []);
    await frames(5);
    check(was && lost && (await whole()), `full screen as she plays (${was}), lost (${lost}) and back at her next touch of the world (${await whole()})`);
  }
  check(s.ready > 0 && s.car >= 0 && s.car < 8, `her car called to her side as she begins (${s.car.toFixed(1)} m, called: ${s.ready > 0})`);
  clean(await P.clash(KEYS), 'the buttons and the HUD');
  await shot('touch-play');

  // the stick: the left thumb pushed up is «ahead»; held, she walks away from the camera
  const before = s;
  await touch('touchStart', [[150, 260, 2]]);
  for (let k = 1; k <= 6; k++) await touch('touchMove', [[150, 260 - k * 12, 2]]);
  await frames(5);
  await shot('touch-stick');
  await frames(55);
  await touch('touchEnd', []);
  s = await state();
  const went = Math.hypot(s.x - before.x, s.z - before.z), ahead = (s.x - before.x) * Math.sin(before.yaw) + (s.z - before.z) * Math.cos(before.yaw);
  check(went > 2 && ahead > 0.8 * went, `the stick walks her ahead (${went.toFixed(1)} m in a second, ${ahead.toFixed(1)} m of it away from the camera)`);

  // the camera: a finger dragged on the right turns it
  let yaw0 = s.yaw;
  await touch('touchStart', [[560, 120, 3]]);
  for (let k = 1; k <= 5; k++) await touch('touchMove', [[560 - k * 20, 120, 3]]);
  await touch('touchEnd', []);
  await frames(10);
  s = await state();
  check(Math.abs(s.yaw - yaw0) > 0.3, `a finger dragged across the right turns the camera (${(s.yaw - yaw0).toFixed(2)} rad)`);

  // the camera comes round to her way: the stick held up-left, no finger on the camera
  yaw0 = s.yaw;
  await touch('touchStart', [[150, 260, 11]]);
  for (let k = 1; k <= 5; k++) await touch('touchMove', [[150 - k * 7, 260 - k * 7, 11]]);
  await frames(90);
  await touch('touchEnd', []);
  s = await state();
  check(s.yaw - yaw0 > 0.15, `the stick held up-left: the camera comes round to her way (${(s.yaw - yaw0).toFixed(2)} rad to the left in 1.5 s)`);

  // «Удар»: a blow
  const [hx, hy] = await P.centre('#touch .hit');
  await touch('touchStart', [[hx, hy, 4]]);
  await frames(3);
  s = await state();
  await touch('touchEnd', []);
  check(s.swing >= 0, `«Удар» strikes (swing ${s.swing.toFixed(2)} s in)`);
  await frames(40);

  // her aim: a wolf (that neither moves nor hurts) front-left, the stick let go: «Удар» is aimed at it, and strikes it
  const wolf = await page.evaluate(() => {
    const g = window.game, h = g.sim.hero, a = g.cam.yaw + 0.6, x = h.x + 8 * Math.sin(a), z = h.z + 8 * Math.cos(a);
    const m = g.sim.monsters.add('wolf', x, z, { home: { x, z }, hp: 400 });
    m.dmg = 0;
    g.sim.monsters.afflict(m, 'stun', 600);
    window.testWolf = m;
    return { yaw: g.cam.yaw, cls: h.cls };
  });
  await frames(3);
  await touch('touchStart', [[hx, hy, 12]]);
  await frames(2);
  await touch('touchEnd', []);
  await frames(70);
  const hurt = await page.evaluate(() => ({ lost: window.testWolf.max - window.testWolf.hp, yaw: window.game.sim.hero.yaw }));
  check(hurt.lost > 0, `the ${wolf.cls}'s «Удар», the stick let go, is aimed at a wolf front-left and strikes it (lost ${Math.round(hurt.lost)} hp; she turned ${Math.atan2(Math.sin(hurt.yaw - wolf.yaw), Math.cos(hurt.yaw - wolf.yaw)).toFixed(2)} rad from the camera's way)`);
  await shot('touch-aim');
  await page.evaluate(() => (window.testWolf.hp = 0, window.testWolf.gone = true));

  // two fingers at once: the stick held while «Прыжок» is tapped
  const [jx, jy] = await P.centre('#touch .jump');
  const y0 = await page.evaluate(() => window.game.sim.hero.y);
  await touch('touchStart', [[150, 260, 5]]);
  await touch('touchMove', [[150, 200, 5]]);
  await touch('touchStart', [[150, 200, 5], [jx, jy, 6]]);
  await frames(12);
  const yUp = await page.evaluate(() => window.game.sim.hero.y);
  await touch('touchEnd', [[150, 200, 5]]);
  await touch('touchEnd', []);
  check(yUp > y0 + 0.3, `the stick and «Прыжок» together: she jumps (${(yUp - y0).toFixed(2)} m up)`);
  await frames(40);

  // «Ещё»: what is pressed seldom, in a panel; a touch elsewhere shuts it
  await tap('#touch .moreBtn');
  await frames(3);
  const opened = await page.evaluate(() => document.getElementById('touch').classList.contains('open'));
  clean(await P.clash(['#touch > .key', '#touch .extra', '#quest']), '«Ещё» open');
  check(await page.evaluate(() => !!document.querySelector('#touch .extra .key.auto:not([hidden])')), '«Ещё» has «Автобой» (a page\'s button: the auto-battle, client/autobattle.js)');
  await shot('touch-more');
  await touch('touchStart', [[560, 200, 13]]);
  await touch('touchEnd', []);
  await frames(3);
  const shut = await page.evaluate(() => !document.getElementById('touch').classList.contains('open'));
  check(opened && shut, '«Ещё» opens its panel, a touch elsewhere shuts it');

  // into her car: walk to it by the game's own hand, then «Действие»
  await page.evaluate(() => { const g = window.game, c = g.sim.cars.find(k => k.hers), h = g.sim.hero; h.x = c.x + 2.2 * Math.cos(c.yaw); h.z = c.z - 2.2 * Math.sin(c.yaw); });
  await tap('#touch .use', '', 7);
  await frames(60);
  s = await state();
  check(s.inCar, 'by her car «Действие» seats her');
  await shot('touch-car');
  if (s.inCar) {
    const car0 = await page.evaluate(() => { const c = window.game.sim.car; return { x: c.x, z: c.z }; });
    await touch('touchStart', [[150, 260, 8]]);
    for (let k = 1; k <= 5; k++) await touch('touchMove', [[150, 260 - k * 14, 8]]);
    await frames(90);
    clean(await P.clash(KEYS), 'at the wheel');
    await shot('touch-drive');
    await touch('touchEnd', []);
    const car1 = await page.evaluate(() => { const c = window.game.sim.car; return { x: c.x, z: c.z, speed: Math.hypot(c.vx, c.vz) }; });
    check(Math.hypot(car1.x - car0.x, car1.z - car0.z) > 3, `the stick drives her car (${Math.hypot(car1.x - car0.x, car1.z - car0.z).toFixed(1)} m, ${(car1.speed * 3.6).toFixed(0)} km/h)`);
    const [bx, by] = await P.centre('#touch .jump'); // («Тормоз» held until the car stands: she gets out of a car that is slow enough)
    await touch('touchStart', [[bx, by, 14]]);
    await frames(150);
    await touch('touchEnd', []);
    await tap('#touch .use', '', 27);
    await frames(40);
    s = await state();
    check(!s.inCar, '«Тормоз» held, then «Действие»: she is out of her car');
  }

  // a talk with a question: a tap passes a line, a button answers
  await page.evaluate(() => {
    const g = window.game, h = g.sim.hero;
    window.answered = -1;
    g.talk.play([{ who: 'elder', name: 'Староста', text: 'Первая строка разговора.' }, { who: 'elder', name: 'Староста', text: 'Какой путь выберешь?' }],
      { key: 'elder', x: h.x + 2 * Math.sin(h.yaw), y: h.y, z: h.z + 2 * Math.cos(h.yaw) },
      { hint: '1 — Следопыт · 2 — Снайпер · ☰ — подумать', keys: ['Digit1', 'Digit2'], pick: i => (window.answered = i) });
  });
  await frames(70);
  await touch('touchStart', [[420, 150, 15]]);
  await touch('touchEnd', []);
  await frames(20);
  const asking = await page.evaluate(() => window.game.talk.asking);
  await shot('touch-talk');
  clean(await P.clash(['#touch .answer', '#touch .pauseBtn']), 'the talk\'s answers');
  await tap('#touch .answer', '2', 16);
  await frames(60);
  const answer = await page.evaluate(() => ({ i: window.answered, on: window.game.talk.on }));
  check(asking && answer.i === 1 && !answer.on, `in a talk a tap passes the line, «2» answers the question (answer ${answer.i})`);

  // she falls: the screen of it; she rises, and her car is called to her side
  await page.evaluate(async () => {
    const life = await import(new URL('../shared/life.js', document.querySelector('script[type=module]').src).href);
    life.hurtHero(window.game.sim, 1e6);
  });
  await frames(10);
  await shot('touch-dead');
  s = await state();
  const readyDead = s.ready;
  await page.evaluate(() => (window.game.sim.hero.dead = 0.2)); // (the wait to rise, shortened)
  await frames(60);
  s = await state();
  check(s.dead === 0 && s.ready > readyDead && s.car < 8, `she rises and her car is called to her side (${s.car.toFixed(1)} m)`);

  // ☰: the pause (its deed comes with the click: the start screen under the finger must not take the tap and play)
  await tap('#touch .pauseBtn', '', 9);
  await frames(20);
  s = await state();
  check(!s.locked && s.paused && !s.shown, '☰ pauses the game: the menu, the buttons gone');
  await shot('touch-pause');

  // from the pause: the bag, shut with ✕ (back to the game)
  await tap('#menu button', 'Сумка', 17);
  await frames(10);
  const bag = await page.evaluate(() => ({ bag: window.game.input.bag, x: !document.getElementById('touchShut').hidden }));
  clean(await P.clash(['#inv', '#touchShut']), 'the bag and its ✕');
  await shot('touch-bag');
  await tap('#touchShut', '', 18);
  await frames(10);
  s = await state();
  check(bag.bag && bag.x && s.locked && s.shown, 'the pause\'s «Сумка» opens the bag with a ✕; the ✕ gives the game back');

  // the map: two fingers zoom it; ✕
  await tap('#touch .pauseBtn', '', 19);
  await frames(10);
  await tap('#menu button', 'Карта', 20);
  await frames(10);
  const zoom0 = await page.evaluate(() => window.game.worldMap.lsTo);
  await touch('touchStart', [[380, 200, 21]]);
  await touch('touchStart', [[380, 200, 21], [460, 200, 22]]);
  for (let k = 1; k <= 5; k++) await touch('touchMove', [[380 - k * 20, 200, 21], [460 + k * 20, 200, 22]]);
  await touch('touchEnd', [[480, 200, 22]]);
  await touch('touchEnd', []);
  await frames(30);
  const zoom1 = await page.evaluate(() => ({ ls: window.game.worldMap.lsTo, open: window.game.input.map }));
  check(zoom1.open && zoom1.ls < zoom0 - 0.3, `the map: two fingers spread zoom it in (${Math.exp(zoom0).toFixed(0)} → ${Math.exp(zoom1.ls).toFixed(0)} m across)`);
  await shot('touch-map');
  await tap('#touchShut', '', 23);
  await frames(10);
  s = await state();
  check(s.locked && !(await page.evaluate(() => window.game.input.map)), 'the map\'s ✕ gives the game back');

  // the journal: read with the buttons away; ✕ shuts it
  await tap('#touch .pauseBtn', '', 24);
  await frames(10);
  await tap('#menu button', 'Журнал', 25);
  await frames(10);
  const reading = await page.evaluate(() => ({ open: window.game.journal.open, reading: document.getElementById('touch').classList.contains('reading'), x: !document.getElementById('touchShut').hidden }));
  await shot('touch-journal');
  await tap('#touchShut', '', 26);
  await frames(10);
  const read = await page.evaluate(() => window.game.journal.open);
  check(reading.open && reading.reading && reading.x && !read, 'the pause\'s «Журнал»: read with the buttons away, shut with ✕');

  // a notch (an iPhone held sideways: the safe area's insets)
  const notch = await P.cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { left: 47, right: 47, bottom: 21 } }).then(() => true, () => false);
  if (notch) {
    await frames(10);
    const inside = await page.evaluate(() => [...document.querySelectorAll('#touch .key, #hp, #lvl, #quest')].filter(e => e.getClientRects().length).every(e => { const r = e.getBoundingClientRect(); return r.left >= 47 - 1 && r.right <= innerWidth - 47 + 1; }));
    check(inside, 'with a notch on either side (47 px) every button and the HUD\'s bars stand clear of it');
    await shot('touch-notch');
    await P.cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: {} }).catch(() => {});
  } else console.log('  (this Chrome cannot play a notch: Emulation.setSafeAreaInsetsOverride)');

  // held upright: asked to turn the phone
  await page.setViewportSize({ width: 390, height: 844 });
  await frames(5);
  check(await page.evaluate(() => getComputedStyle(document.getElementById('turnPhone')).display !== 'none'), 'held upright: «Поверни телефон боком»');
  await shot('touch-upright');
  check(!P.errs.length, `no errors on the page${P.errs.length ? ': ' + P.errs.join(' | ') : ''}`);
  await page.context().close();
}

// ---------------------------------------------------------------- a small phone of 667×375, from the menu, with the opening film
if (!PART || PART === 'small') {
  console.log('a small phone of 667×375, from the menu');
  const P = await phone({ width: 667, height: 375 }, '?map=island&intro', false), { page, frames, shot, touch, state, tap } = P;
  await frames(20);
  const fits = sel => page.evaluate(sel => { const r = document.querySelector(sel).getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.right <= innerWidth; }, sel);
  check(await fits('#menu button'), 'the menu\'s first line is on the screen');
  clean(await P.clash(['#panel', '#whatsNew']), 'the menu and «Что нового»');
  await shot('small-menu');
  await tap('#menu button', 'Выбрать героя', 30);
  await frames(5);
  // (a finger's swipe: the page holds still under fingers, index.html's html touch-action none, yet what scrolls scrolls)
  const swipe = async (sel, dx, dy) => {
    const [x, y] = await P.centre(sel);
    await touch('touchStart', [[x, y, 50]]);
    for (let i = 1; i <= 12; i++) {
      await touch('touchMove', [[x + (dx * i) / 12, y + (dy * i) / 12, 50]]);
      await page.waitForTimeout(30);
    }
    await touch('touchEnd', []);
    await page.waitForTimeout(800); // (the scroll's glide after the finger is lifted)
  };
  const cards = await page.evaluate(() => { const el = document.getElementById('classes'), r = el.getBoundingClientRect(); return { n: el.children.length, scroll: el.scrollWidth > el.clientWidth, top: r.top, bottom: r.bottom }; });
  if (cards.scroll) await swipe('#classes', -250, 0);
  const slid = await page.evaluate(() => document.getElementById('classes').scrollLeft);
  check(cards.n > 0 && cards.bottom <= 375 && cards.top > 0 && (!cards.scroll || slid > 0), `«Выбрать героя»: the class cards in a row on the screen (${cards.n}${cards.scroll ? `, a finger slides them ${slid.toFixed(0)} px` : ''})`);
  clean(await P.clash(['#panel', '#classes']), 'the cards beside the menu');
  await shot('small-pick');
  await tap('#menu button', 'Выбрать героя', 31);
  await tap('#menu button', 'Настройки', 32);
  await frames(5);
  const set = await page.evaluate(() => { const p = document.getElementById('panel'); return { scroll: p.scrollHeight > p.clientHeight, buttons: [...document.querySelectorAll('#settings button')].length }; });
  await shot('small-settings');
  if (set.scroll) await swipe('#panel', 0, -200);
  const down = await page.evaluate(() => document.getElementById('panel').scrollTop);
  const back = await P.centre('#settings button', 'Назад');
  check(set.buttons > 3 && !!back && back[1] < 375 && (!set.scroll || down > 0), `the settings: ${set.buttons} buttons, the panel ${set.scroll ? `scrolled ${down.toFixed(0)} px by a finger` : 'whole'}, «Назад» reached`);
  await shot('small-settings-end');
  await tap('#settings button', 'Назад', 33);
  // (the game alone, as «Продолжить» would choose it: «Создать героя» loads the page anew)
  await page.evaluate(() => window.game.menu.choose(''));
  await P.whole(); // (the start screen lets her in once the game is whole)
  await frames(5);
  await touch('touchStart', [[560, 200, 34]]);
  await touch('touchEnd', []);
  await frames(90);
  const film = await page.evaluate(() => ({ on: window.game.talk.on, hint: document.querySelector('#talk i')?.textContent || '' }));
  check(film.on && film.hint.startsWith('Нажми на экран'), `the opening film: its hint says the phone's way («${film.hint}»)`);
  await shot('small-intro');
  let s = await state();
  check(s.ready === 0, 'her car is not called while the film plays (the key would be lost in it)');
  await tap('#touch .pauseBtn', '', 35); // (☰: the film ends, as Esc ends it)
  await frames(10);
  await touch('touchStart', [[560, 200, 36]]);
  await touch('touchEnd', []);
  await frames(40);
  s = await state();
  check(s.locked && s.ready > 0 && s.car < 8, `after the film her car is called to her side (${s.car.toFixed(1)} m)`);
  clean(await P.clash(KEYS), 'the buttons and the HUD on a small phone');
  await shot('small-play');
  await tap('#touch .pauseBtn', '', 37);
  await frames(10);
  check(await fits('#menu button:last-child'), 'the pause\'s menu: its last line on the screen');
  await shot('small-pause');
  check(!P.errs.length, `no errors on the page${P.errs.length ? ': ' + P.errs.join(' | ') : ''}`);
  await page.context().close();
}

// ---------------------------------------------------------------- a phone online
if (!PART || PART === 'online') {
  console.log('a phone online (?online)');
  const P = await phone({ width: 844, height: 390 }, '?online', false, false), { page, frames, shot, touch, tap } = P;
  await frames(20);
  await shot('online-menu');
  check(await tap('#menu button', 'Создать героя', 50), 'the online menu: «Создать героя» (a guest) is tapped');
  const joined = await page.waitForFunction(() => window.game.net && window.game.net.link.id > 0, null, { timeout: 60000, polling: 250 }).then(() => true, () => false);
  check(joined, 'she is let into the room');
  await P.whole(); // (the start screen lets her in once the game is whole)
  await frames(20);
  await touch('touchStart', [[700, 200, 51]]);
  await touch('touchEnd', []);
  await frames(30);
  const at = await page.evaluate(() => { const g = window.game, L = g.net.link; return { x: L.base.hero.x, z: L.base.hero.z, yaw: g.cam.yaw, locked: g.input.locked }; });
  await touch('touchStart', [[150, 260, 52]]);
  for (let k = 1; k <= 6; k++) await touch('touchMove', [[150, 260 - k * 12, 52]]);
  await page.waitForTimeout(4000);
  await touch('touchEnd', []);
  await page.waitForTimeout(2000);
  const room = await page.evaluate(() => { const L = window.game.net.link, h = window.game.sim.hero; return { x: L.base.hero.x, z: L.base.hero.z, hx: h.x, hz: h.z, snaps: L.stats.snaps, fixes: L.stats.fixes }; });
  const moved = Math.hypot(room.x - at.x, room.z - at.z), ahead = (room.x - at.x) * Math.sin(at.yaw) + (room.z - at.z) * Math.cos(at.yaw);
  // (the room steps her only by keys she pressed: where it has her is where her stick's keys took her; a headless page
  // draws a few frames a second and is put right all along, so how far is the page's speed, not the room's: duel.mjs)
  check(at.locked && moved > 1 && ahead > 0.7 * moved, `the room took her stick's keys: the server has her ${moved.toFixed(1)} m on, away from the camera; her page ${Math.hypot(room.hx - room.x, room.hz - room.z).toFixed(1)} m from it (${room.snaps} snapshots, ${room.fixes} corrections)`);
  await shot('online-play');
  await tap('#touch .pauseBtn', '', 53);
  await frames(20);
  const feed = await page.evaluate(() => document.getElementById('feed').textContent);
  check(feed.includes('Нажми на экран, чтобы снова управлять'), 'paused online: «Нажми на экран, чтобы снова управлять»');
  await shot('online-pause');
  check(!P.errs.length, `no errors on the page${P.errs.length ? ': ' + P.errs.join(' | ') : ''}`);
  await page.context().close();
}

await browser.close();
process.exit(fails);
