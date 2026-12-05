// The first half hour of a brand-new player, as pictures and a log, for a review of how it FEELS (FRICTION.md).
// A browser with nothing kept opens the page as a player would: the splash, the start screen, «Создать героя», the
// class cards, Росток's lessons, the ship, Тихая Гавань's quay, the film, the Old Fisherman, the way to Город Надежды,
// the elder, the town's people, the first hunts. Her keys are a program's (Росток: shared/noob-player.js, every lesson;
// the big island: shared/autobattle.js, put in the place the page asks for a bot's keys, client/input.js `bot`), so
// the HUD is a hand player's (no «Автобой» line). The game is run on in jumps of its own steps with nothing drawn (a
// headless Chrome draws a frame a second) to each moment that matters, then drawn for some frames on a made clock (a
// step a frame) and photographed. A talk or the film is never jumped: its frames are drawn, each line photographed,
// then Enter, as a reader presses it (4 s a line are added to her clock for the reading).
//   every picture: <n>-<what>.jpg in the folder, a line of shots.jsonl (her clock, where she is, why, what the HUD said)
//   every event of the Sim: events.log
// The run is in parts, each from the browser's storage as the part before left it (state-<part>.json):
//   start   the splash, the menu, the class cards, the first look at Росток
//   noob    Росток's lessons to the ship and the sailing
//   isle    the big island: the quay, the film, the fisherman, the walk, the elder, tasks and hunts, to minute 30
//   1. PORT=8471 node serve.js
//   2. URL=http://127.0.0.1:8471/ node tools/headless/first30.mjs <folder> <start|noob|isle> [minutes of the part]
// What it COUNTS is true, what it TIMES is not; motion is looked at in strips (STRIP=1: six frames a tenth of a second
// apart at the moments marked `strip`).
import fs from 'node:fs';
const { chromium } = await import(process.env.PLAYWRIGHT || '/opt/npm-tools/node_modules/playwright/index.mjs');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = process.env.URL || 'http://127.0.0.1:8092/';
const OUT = process.argv[2] || '.', PART = process.argv[3] || 'start', MINUTES = Number(process.argv[4]) || 30;
const GFX = process.env.GFX || 'mid', LOOK = process.env.LOOK || ''; // (LOOK empty: the look a new browser gets)
const EVERY = Number(process.env.EVERY) || 20; // s of the game between two pictures when nothing happens
const stateOf = part => `${OUT}/state-${part}.json`;
const FROM = { start: null, noob: 'start', isle: 'noob', ui: 'isle', looks: 'start' }[PART];

const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const context = await browser.newContext({ viewport: { width: Number(process.env.W || 1280), height: Number(process.env.H || 720) }, locale: 'ru-RU', ...(process.env.STATE || FROM ? { storageState: process.env.STATE || stateOf(FROM) } : {}) });
const page = await context.newPage();
const errs = [];
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('ReadPixels') && !m.text().startsWith('Failed to load resource')) errs.push(m.text().slice(0, 200)); });
page.on('pageerror', e => (errs.push('PAGEERROR ' + String(e).slice(0, 300)), console.log('PAGEERROR', String(e).slice(0, 300))));
await page.addInitScript(([gfx, look]) => {
  try {
    if (!localStorage.getItem('gtamid.gfx')) localStorage.setItem('gtamid.gfx', gfx); // (a real video card's guess: a software one would get «Низкие»)
    if (look) localStorage.setItem('gtamidfable.look', look);
    Object.defineProperty(navigator, 'webdriver', { get: () => false }); // (a driven browser is not shown the film otherwise: client/intro.js)
  } catch {}
  // the made clock: a step of the Sim a frame, whatever the real time
  const raf = window.requestAnimationFrame.bind(window);
  let fake = 0, lastReal = -1;
  window.requestAnimationFrame = cb => raf(real => { if (real !== lastReal) (fake += 1000 / 60 + 0.01), (lastReal = real); cb(fake); });
}, [GFX, LOOK]);

const meta = fs.existsSync(`${OUT}/meta.json`) ? JSON.parse(fs.readFileSync(`${OUT}/meta.json`, 'utf8')) : { n: 0, clock: 0 };
let n = meta.n, clock = meta.clock; // the pictures' count; her clock, s: the game's seconds played plus the reading of talks
const save = () => fs.writeFileSync(`${OUT}/meta.json`, JSON.stringify({ n, clock }));
const mmss = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const elog = line => (fs.appendFileSync(`${OUT}/events.log`, line + '\n'), console.log(line));
const frames = k => page.evaluate(k => new Promise(done => { let i = 0; const f = () => (++i >= k ? done() : requestAnimationFrame(f)); requestAnimationFrame(f); }), k);
/** What the screen says now: the HUD's words that are shown. */
const hud = () => page.evaluate(() => {
  const out = {}, g = window.game;
  for (const id of ['quest', 'news', 'talk', 'hint', 'foe', 'boss', 'lvl', 'xpText', 'hpText', 'kills', 'feed', 'loot', 'pet', 'dead', 'startText', 'thing']) {
    const el = document.getElementById(id);
    if (el && !el.hidden && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden' && el.innerText.trim()) out[id] = el.innerText.trim().replace(/\s+/g, ' ').slice(0, 260);
  }
  if (g) {
    const h = g.sim.hero, s = g.sim;
    out.at = { x: Math.round(h.x), z: Math.round(h.z), lvl: h.lvl, hp: Math.round(h.hp), inCar: !!h.inCar, tick: s.tick, lesson: s.noob && s.noob.now ? s.noob.now.id : '', q: s.quests && s.quests.on() ? `${s.quests.i}/${s.quests.got}` : '', near: s.monsters.near.length, drops: s.drops && s.drops.list ? s.drops.list.length : 0, bag: s.loot.bag.length };
  }
  return out;
});
const shot = async (what, why = '', settle = 6) => {
  if (settle) (await frames(settle)), (clock += settle / 60);
  const file = `${String(n++).padStart(3, '0')}-${what}.jpg`, said = await hud().catch(() => ({}));
  await page.screenshot({ path: `${OUT}/${file}`, type: 'jpeg', quality: 78, timeout: 240000 });
  fs.appendFileSync(`${OUT}/shots.jsonl`, JSON.stringify({ file, t: mmss(clock), part: PART, why, ...said }) + '\n');
  console.log(`  [${mmss(clock)}] ${file} ${why}`);
  save();
  return file;
};
/** Six pictures a tenth of a second apart (a strip of motion). */
const strip = async what => { for (let i = 0; i < 6; i++) await shot(`${what}-s${i}`, 'strip', i ? 6 : 2); };
const ready = async () => {
  await page.waitForFunction(() => window.game, null, { timeout: 300000, polling: 500 });
  await page.waitForFunction(() => { const el = document.getElementById('details'); return !el || el.hidden || !el.textContent; }, null, { timeout: 240000, polling: 500 }).catch(() => console.log('the details did not all come'));
};

// ---------------------------------------------------------------- the driver, in the page
const install = () => page.evaluate(async () => {
  const g = window.game, s = g.sim;
  const noob = !!s.world.noob;
  const mod = await import(noob ? './shared/noob-player.js' : './shared/autobattle.js').catch(() => null) || await import(new URL(noob ? '../shared/noob-player.js' : '../shared/autobattle.js', [...document.scripts].find(x => x.type === 'module').src).href);
  const bot = noob ? new mod.NoobPlayer(s, { keyed: true, read: 8 }) : new mod.AutoBattle(s);
  const turnTo = (a, b) => { let d = (b - a) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d; };
  // (the page asks this for her keys before the hand, and for the camera's turn: client/input.js; the camera comes
  // round behind her as she goes, as the auto-battle's does, a share a frame)
  g.input.bot = {
    // (a copy: the player's keys may be the Sim's own frozen «nothing»; what it asks of her bag goes the hand's way,
    // input.js take writes `bag` from `ask`)
    keys: () => { if (window.__hand) return null; const inp = { ...bot.take() }; if (inp.bag) g.input.ask = inp.bag; return inp; },
    turn: d => { const h = s.hero, v = h.inCar ? 0 : Math.hypot(h.vx, h.vz); if (v > 1.5 && !window.__hand) g.cam.yaw += turnTo(g.cam.yaw, Math.atan2(h.vx, h.vz)) * 0.12; },
  };
  window.__bot = bot;
  window.__seen = s.told;
  window.__last = s.tick;
  const BIG = new Set(['noobNew', 'noobDone', 'noobChest', 'noobCards', 'lvlUp', 'mapWay', 'questNew', 'questDone', 'sideNew', 'sideDone', 'sideReady', 'sideChat', 'tamed', 'tameFail', 'tameCast', 'died', 'chest', 'card', 'cube', 'item', 'wore', 'lore', 'road', 'stands', 'rose', 'petLvl', 'petGrew', 'specOffer', 'bagFull', 'lies', 'slew', 'ride', 'slainBy']);
  /**
   * The game run on by its own steps, nothing drawn, until something to look at: a talk, an event, `every` s gone.
   * Returns {why, events: the Sim's new events, secs: the game's seconds run}.
   */
  window.__run = (every, most) => {
    const from = s.tick, events = [];
    let why = '', small = '';
    for (let k = 0; k < most * 60 && !why; k++) {
      if (g.talk.on) { why = 'talk'; break; }
      if (g.intro && g.intro.state === '' && s.quests.on()) { why = 'film'; break; } // (the film begins in a frame)
      if (s.noob && s.noob.gone) { why = 'sail'; break; }
      s.step(g.input.take(g.cam.yaw));
      for (const e of s.events) {
        if (e.n <= window.__seen) continue;
        window.__seen = e.n;
        events.push(e);
        if (BIG.has(e.kind) && (s.tick - window.__last >= 60 || !['lies', 'slew', 'item', 'card', 'cube'].includes(e.kind))) why = why || e.kind; // (a kill, a drop: a second after the last picture at the soonest)
        else small = small || e.kind;
      }
      // (a small thing, an arrow loosed, a count: a picture six seconds after the last one at the soonest)
      if (!why && small && s.tick - window.__last >= 360) why = small;
      if (!why && s.tick - window.__last >= every * 60) why = 'time';
    }
    if (why) window.__last = s.tick;
    const h = s.hero; // (the camera behind her after a jump, as a hand would have kept it)
    if (!h.inCar && Math.hypot(h.vx, h.vz) > 1.5) g.cam.yaw = Math.atan2(h.vx, h.vz);
    return { why: why || 'most', events: events.map(e => ({ ...e })), secs: (s.tick - from) / 60 };
  };
  return noob ? 'NoobPlayer' : 'AutoBattle';
});
const tell = evs => { for (const e of evs) { const { n: _n, kind, ...rest } = e; elog(`[${mmss(clock)}] ${kind} ${JSON.stringify(rest).slice(0, 180)}`); } };
/** A talk or the film on the screen: each line photographed, then Enter. */
const talkOut = async name => {
  await page.waitForFunction(() => window.game.talk.phase !== 'in', null, { timeout: 600000, polling: 300 });
  for (let guard = 0; guard < 40; guard++) {
    const T = await page.evaluate(() => { const t = window.game.talk; return { on: t.on, i: t.i, of: t.lines.length, who: t.lines[t.i] && t.lines[t.i].who, text: t.lines[t.i] && t.lines[t.i].text, asking: t.asking, ask: t.ask && t.ask.hint }; });
    if (!T.on) break;
    await frames(24); // (0.4 s into the line: its shot has been cut to)
    clock += 0.4;
    elog(`[${mmss(clock)}] ${name} line ${T.i + 1}/${T.of} ${T.who}: «${T.text}»${T.asking ? ' ASKS: ' + T.ask : ''}`);
    await shot(`${name}-${T.i + 1}`, `${name} ${T.i + 1}/${T.of}`, 0);
    clock += 4;
    if (T.asking) await page.keyboard.press('Digit1'); // (a question: its first answer)
    else await page.evaluate(() => window.game.talk.next());
    await frames(2);
  }
  await frames(40); // (the bars go, the camera comes back behind her)
  clock += 0.7;
};
/** The part's loop: run, look, photograph, until `until` says so or the minutes are up. */
const seenStrip = {};
const play = async (label, until, most) => {
  const end = clock + most * 60;
  let i = 0;
  while (clock < end) {
    const r = await page.evaluate(([every]) => window.__run(every, 60), [EVERY]);
    clock += r.secs;
    tell(r.events);
    if (r.why === 'talk' || r.why === 'film') {
      if (r.why === 'film') await page.waitForFunction(() => window.game.talk.on || window.game.intro.state === 'done', null, { timeout: 300000, polling: 300 });
      await talkOut(r.why === 'film' ? 'film' : `talk${i++}`);
      continue;
    }
    if (r.why === 'sail') return 'sail';
    const big = r.why !== 'time' && r.why !== 'most';
    // (motion, the first time or two of each: six pictures a tenth of a second apart)
    const kind = ['slew', 'lvlUp', 'lies', 'item', 'loose', 'card', 'ride', 'tameCast', 'died'].find(k => r.events.some(e => e.kind === k) && (seenStrip[k] = (seenStrip[k] || 0) + 1) <= (k === 'slew' || k === 'loose' ? 2 : 1));
    if (kind && process.env.STRIP !== '0') { await strip(`${label}-${kind}`); continue; }
    await shot(`${label}-${r.why}`, r.why + (r.events.length ? ': ' + r.events.map(e => e.kind).join(',').slice(0, 80) : ''), big ? 5 : 3);
    if (await page.evaluate(until)) return 'until';
  }
  return 'time';
};

// ---------------------------------------------------------------- the parts
const t0 = Date.now();
if (PART === 'start') {
  fs.writeFileSync(`${OUT}/events.log`, '');
  fs.writeFileSync(`${OUT}/shots.jsonl`, '');
  n = 0; clock = 0;
  await page.goto(URL, { waitUntil: 'commit' });
  await page.waitForTimeout(700);
  await shot('splash-early', 'the page 0.7 s after it was asked for (real time)', 0);
  await page.waitForTimeout(2500);
  await shot('splash', 'the splash 3 s in (real time)', 0);
  await ready();
  elog(`[real] the game was built in ${((Date.now() - t0) / 1000).toFixed(1)} s (a local server, a software video card)`);
  await shot('menu', 'the start screen: how will you play', 4);
  elog('[menu] ' + (await page.evaluate(() => document.getElementById('menu').innerText.replace(/\n/g, ' | '))));
  // «Создать героя»: the first, big line
  await page.click('#menu > :first-child');
  await frames(6);
  await shot('create', 'after «Создать героя»', 4);
  elog('[after create] ' + JSON.stringify(await hud()));
  elog('[classes] ' + (await page.evaluate(() => { const c = document.getElementById('classes'); return c && c.getClientRects().length ? c.innerText.replace(/\n/g, ' | ').slice(0, 900) : 'no class cards shown'; })));
  fs.writeFileSync(`${OUT}/dom-after-create.txt`, await page.evaluate(() => ['menu', 'classes', 'classNote', 'startText', 'keys', 'settings'].map(id => { const el = document.getElementById(id); return `#${id} shown=${!!(el && el.getClientRects().length)}\n${el ? el.innerText : ''}`; }).join('\n\n')));
  // the pause's lines are the page's after «Создать героя» (the page was loaded again): the class cards, the settings
  await page.evaluate(() => [...document.querySelectorAll('#menu button')].find(b => b.innerText.includes('Выбрать героя')).click());
  await shot('classes', '«Выбрать героя»: the class cards', 6);
  await page.evaluate(() => document.body.classList.remove('pick'));
  await page.evaluate(() => [...document.querySelectorAll('#menu button')].find(b => b.innerText.includes('Настройки')).click());
  await shot('settings', '«Настройки»', 6);
  elog('[settings] look kept: ' + (await page.evaluate(() => `${localStorage.getItem('gtamidfable.look')} gfx ${localStorage.getItem('gtamid.gfx')}`)));
  await page.keyboard.press('Escape');
  await frames(3);
  await shot('pause', 'back on the pause: «Продолжить»', 3);
  // «Продолжить», as a click does; a headless page's mouse may not be captured: then the switch itself
  await page.evaluate(() => [...document.querySelectorAll('#menu button')].find(b => b.innerText.includes('Продолжить'))?.click());
  await frames(4);
  elog('[continue] the mouse captured by the click: ' + (await page.evaluate(() => window.game.input.locked)));
  await page.evaluate(() => { const g = window.game; g.input.locked = true; g.input.paused = false; });
  await frames(3);
  elog('[playing] ' + (await page.evaluate(() => `${window.game.input.playing} start shown: ${!!document.getElementById('start').getClientRects().length}`)));
  await strip('first-look');
  // she looks round: the camera a quarter turn at a time
  for (let q = 1; q <= 3; q++) { await page.evaluate(() => (window.game.cam.yaw += Math.PI / 2)); await shot(`look-round-${q}`, 'the camera turned a quarter', 8); }
  await page.evaluate(() => (window.game.cam.yaw += Math.PI / 2));
  await context.storageState({ path: stateOf('start') });
}

const lockIn = async () => {
  // (a page opened anew shows «Как будешь играть?» again: «Продолжить», as a player back in her game clicks)
  if (await page.evaluate(() => document.body.classList.contains('menu'))) await page.evaluate(() => document.querySelector('#menu button').click()), await frames(3);
  await page.evaluate(() => { const g = window.game; g.input.locked = true; g.input.paused = false; });
  await frames(3);
};

if (PART === 'noob' || PART === 'isle') {
  await page.goto(PART === 'noob' ? URL : URL + '?map=island&at=ship', { waitUntil: 'commit' });
  await ready();
  if (PART === 'isle') {
    await page.waitForTimeout(1500);
    await shot('arrive-raw', 'the big island as the page shows it after the ship, before any click', 4);
    elog('[arrive] ' + JSON.stringify(await hud()));
  }
  await lockIn();
  elog(`[${PART}] driver: ${await install()} · ${JSON.stringify((await hud()).at)}`);
}

if (PART === 'noob') {
  const end = await play('rostok', () => false, MINUTES);
  elog(`[${mmss(clock)}] Росток ended by: ${end}`);
  if (end === 'sail') {
    // the sailing: the page's own frames (6 s), then it loads the big island
    for (const k of [12, 100, 120, 100]) { await frames(k).catch(() => {}); clock += k / 60; await shot('sail', 'the sailing', 0).catch(() => {}); }
    await page.waitForFunction(() => /map=island/.test(location.search), null, { timeout: 900000, polling: 300 }).catch(() => console.log('the page did not go on to the island'));
    await page.waitForTimeout(1200);
    await shot('ship-load', 'the page loading the big island after the ship (real time, 1.2 s in)', 0).catch(e => console.log(e.message.slice(0, 80)));
    await page.waitForTimeout(4000);
    await shot('ship-load2', 'the same, 5 s in', 0).catch(e => console.log(e.message.slice(0, 80)));
    await ready();
    elog(`[real] the island after the ship: ${await page.evaluate(() => location.search)}`);
  }
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide'))); // (her game written down, as when the page is left)
  await context.storageState({ path: stateOf('noob') });
}

if (PART === 'isle') {
  // the film begins as she first plays (client/intro.js)
  const filmed = await page.waitForFunction(() => window.game.talk.on || window.game.intro.state === 'done', null, { timeout: 300000, polling: 300 }).then(() => page.evaluate(() => window.game.talk.on));
  elog(`[${mmss(clock)}] the film: ${filmed ? 'begins' : 'not shown'}`);
  if (filmed) await talkOut('film');
  await strip('quay');
  for (let q = 1; q <= 3; q++) { await page.evaluate(() => (window.game.cam.yaw += Math.PI / 2)); await shot(`quay-round-${q}`, 'the camera turned a quarter', 8); }
  await page.evaluate(() => (window.game.cam.yaw += Math.PI / 2));
  // the Old Fisherman, by hand: she walks up to him and presses F
  const far = await page.evaluate(() => {
    const g = window.game, s = g.sim, p = g.npcs.people.oldfisher && g.npcs.people.oldfisher.at;
    if (!p) return -1;
    const N = { mx: 0, mz: 0, run: false, jump: false, attack: false, aim: 0, tilt: 0, use: false, throttle: 0, steer: 0, handbrake: false, dash: false, roll: 0, spell: null, swap: false, tame: false, order: null };
    let pressed = 0;
    window.__fisher = () => {
      const h = s.hero, d = Math.hypot(p.x - h.x, p.z - h.z), yaw = Math.atan2(p.x - h.x, p.z - h.z);
      if (d > 2.2) return { ...N, mx: p.x - h.x, mz: p.z - h.z, run: d > 8, aim: yaw };
      return { ...N, aim: yaw, use: pressed++ === 20 };
    };
    const auto = g.input.bot.keys;
    g.input.bot.keys = () => (window.__toFisher ? window.__fisher() : auto());
    window.__toFisher = true;
    return Math.hypot(p.x - s.hero.x, p.z - s.hero.z);
  });
  elog(`[${mmss(clock)}] the Old Fisherman is ${far.toFixed(0)} m from where she lands`);
  if (far >= 0) {
    for (let k = 0; k < 12; k++) {
      const r = await page.evaluate(() => window.__run(4, 4));
      clock += r.secs; tell(r.events);
      if (r.why === 'talk') { await talkOut('fisher'); break; }
      await shot('to-fisher', 'walking to the Old Fisherman: ' + r.why, 8);
    }
  }
  await page.evaluate(() => (window.__toFisher = false));
  const end = await play('isle', () => false, MINUTES - clock / 60);
  elog(`[${mmss(clock)}] the big island ended by: ${end}`);
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  await context.storageState({ path: stateOf('isle') });
}
// her windows as a hand opens them, the auto-battle by B, and the same place in the «Высокая» look
if (PART === 'ui') {
  await page.goto(URL, { waitUntil: 'commit' });
  await ready();
  await lockIn();
  await shot('ui-world', 'back in her game (level 8): the world, the look a new browser gets', 6);
  for (const [key, what] of [['KeyI', 'bag'], ['KeyJ', 'journal'], ['KeyM', 'map']]) {
    await page.keyboard.press(key);
    await shot(`ui-${what}`, `${key.slice(3)}: the ${what}`, 6);
    elog(`[ui ${what}] ` + (await page.evaluate(what => { const el = document.getElementById(what === 'bag' ? 'inv' : what === 'journal' ? 'journal' : 'map'); return el ? el.innerText.replace(/\s+/g, ' ').slice(0, 700) : ''; }, what)));
    await page.keyboard.press(key);
    await frames(4);
    await lockIn();
  }
  await page.keyboard.press('KeyB');
  await page.waitForFunction(() => window.game.auto.bot, null, { timeout: 60000, polling: 300 }).catch(() => console.log('the auto-battle did not come'));
  await shot('ui-auto', 'B: the auto-battle, its line at the top', 30);
  await page.keyboard.press('KeyB');
  await page.goto(URL + '?look=high', { waitUntil: 'commit' });
  await ready();
  await lockIn();
  await shot('ui-world-high', 'the same place in the look «Высокая» (?look=high)', 6);
}
if (PART === 'looks') {
  for (const look of ['medium', 'high']) {
    await page.goto(URL + '?look=' + look, { waitUntil: 'commit' });
    await ready();
    await lockIn();
    await shot(`rostok-look-${look}`, `Росток's first look in the look «${look}»`, 6);
  }
}
console.log(`done in ${((Date.now() - t0) / 60000).toFixed(1)} min; errors of the page: ${errs.length}`, errs.slice(0, 5));
save();
await browser.close();
