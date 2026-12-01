// The stream's autopilot in the real page (client/autopilot.js, ?bot), pictures for an agent with no browser of the
// owner's (see shots.mjs for how a headless Chrome draws the game). Two parts:
//   1. alone (?bot): the page plays by itself; the game is run on in jumps (its own steps, its own keys, nothing drawn:
//      a headless Chrome draws a frame a second) to the moments worth a picture, then drawn on a made clock for a
//      couple of seconds so the camera director settles: a fight, her loot, at the wheel on the road, a town's street.
//      ap-*.jpg, and the autopilot's report.
//   2. online (?bot&online on a server that lists the bot's key in BOT_IDS): the bot comes in as the stream's bot; a
//      player of the room played from Node (the developer's computer: she may set her level) chases it and fells it
//      until the room shields it (BOT_GUARD.deaths falls); then another page sees it, «бот» and its shield over its
//      head. ap-online-*.jpg. Online the game runs in real time, a few frames a second here: some minutes.
//   1. the game's server, the bot's key listed (the key is this script's own, for the test: never a real one):
//        BOT_IDS=$(node tools/headless/autopilot-shots.mjs --id) DATA=/tmp/ap-data PORT=8151 node serve.js
//   2. this script:  PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs URL=http://127.0.0.1:8151/ node tools/headless/autopilot-shots.mjs [folder] [alone|online]
import crypto from 'node:crypto';

const KEY = 'autopilot-shots-test-key-0001'; // (the bot page's own browser key: localStorage, as client/dev.js keeps one)
if (process.argv.includes('--id')) (console.log(crypto.createHash('sha256').update('k:' + KEY, 'utf8').digest('hex')), process.exit(0));
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome', URL = process.env.URL || 'http://127.0.0.1:8092/';
const OUT = process.argv[2] || '.', PART = process.argv[3] || 'alone,online';
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const errs = [];
const open = async (name, address, key, size, made) => {
  const page = await (await browser.newContext({ viewport: size })).newPage();
  page.on('console', m => { if (m.type() === 'error' && !m.text().includes('ReadPixels') && !m.text().startsWith('Failed to load resource')) errs.push(`${name}: ${m.text().slice(0, 200)}`); });
  page.on('pageerror', e => errs.push(`${name} PAGEERROR ${String(e).slice(0, 300)}`));
  await page.addInitScript(([key, made]) => {
    try { localStorage.setItem('gtamid.gfx', 'medium'); localStorage.setItem('gtamid.lang', 'ru'); localStorage.setItem('gtamidfable.key', key); localStorage.setItem('gtamidfable.as', 'guest'); sessionStorage.setItem('gtamidfable.chosen', '1'); } catch {} // (the menu answered: a guest of this browser, client/menu.js)
    if (!made) return;
    // (the made clock: SLOW steps of the Sim a frame, whatever the real time; blow-shots.mjs)
    const raf = window.requestAnimationFrame.bind(window);
    let fake = 0, lastReal = -1;
    window.SLOW = 1;
    window.requestAnimationFrame = cb => raf(real => { if (real !== lastReal) (fake += (window.SLOW * 1000) / 60 + 0.01), (lastReal = real); cb(fake); });
  }, [key, made]);
  await page.goto(URL + address, { waitUntil: 'load' });
  await page.waitForFunction(() => window.game, null, { timeout: 240000, polling: 500 });
  return page;
};
const frames = (page, n) => page.evaluate(n => new Promise(done => { let k = 0; const f = () => (++k >= n ? done() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
const shot = async (page, name) => (await page.screenshot({ path: `${OUT}/${name}.jpg`, type: 'jpeg', quality: 78 }), console.log(`  ${name}.jpg`));

if (PART.includes('alone')) {
  const page = await open('alone', '?bot', 'autopilot-shots-alone-key-0002', { width: 960, height: 540 }, true);
  await page.evaluate(() => (document.head.appendChild(document.createElement('style')).textContent = '#classes, #classNote, #keys { visibility: hidden }'));
  await frames(page, 30);
  // her game run on, with her own keys, until a moment (a function of the autopilot's state), at most `most` s of the game
  const until = (cond, most) => page.evaluate(([cond, most]) => {
    const g = window.game, P = g.pilot, s = g.sim, ok = new Function('P', 's', 'h', `return ${cond}`);
    for (let n = 0; n < most * 60; n++) {
      s.step(P.take());
      if (n % 6 === 0 && ok(P.bot, s, s.hero)) return n / 60;
    }
    return -1;
  }, [cond, most]);
  const say = () => page.evaluate(() => { const b = window.game.pilot.bot, h = window.game.sim.hero; return `${b.clock} ${b.act && b.act.kind}/${b.mode} lvl ${h.lvl} kills ${b.kills} drove ${(b.drove / 1000).toFixed(1)} km${b.act && b.act.to ? ' → ' + b.act.to.name : ''}`; });
  const moments = [
    ['ap-start', 'true', 1],
    ['ap-fight-1', "P.mode === 'fight' && P.foes().length >= 2", 600],
    ['ap-fight-2', "P.mode === 'fight' && P.foes().some(m => Math.hypot(m.x - h.x, m.z - h.z) < 4)", 600],
    ['ap-loot', "P.act.kind === 'loot' && (s.drops.list.length > 0 || s.chests.list.length > 0) && P.mode === 'go'", 900],
    ['ap-call-car', "P.act.kind === 'drive' && s.car && Math.hypot(s.car.x - h.x, s.car.z - h.z) < 8 && !h.inCar", 1200],
    ['ap-drive-1', "h.inCar && Math.hypot(s.car.vx, s.car.vz) > 14", 600],
    ['ap-drive-2', "h.inCar && Math.hypot(s.car.vx, s.car.vz) > 14 && P.drive && P.drive.turns.length === 0", 900],
    ['ap-arrived', "P.act.kind === 'stroll' || (P.act.kind === 'hunt' && P.last === 'drive')", 900],
    ['ap-town', "P.act.kind === 'stroll' && P.act.pts && P.act.k >= 1", 2400],
    ['ap-fight-3', "P.mode === 'fight' && h.lvl >= 8", 1800],
  ];
  for (const [name, cond, most] of moments) {
    const at = await until(cond, most);
    if (name !== 'ap-start') await page.evaluate(() => window.game.talk.end()); // (a talk begun in the jump is not this picture's)
    await frames(page, 90); // (a second and a half on the made clock: her own steps and keys, the camera director settles)
    console.log(`${name}: ${at < 0 ? 'NOT REACHED in ' + most + ' s' : 'after ' + at.toFixed(0) + ' s'} · ${await say()}`);
    await shot(page, name);
  }
  console.log('report:', JSON.stringify(await page.evaluate(() => window.game.pilot.bot.report())));
  await page.context().close();
}

if (PART.includes('online')) {
  const bot = await open('bot', '?bot&online&id', KEY, { width: 480, height: 270 }, false);
  const wait = (page, fn, secs = 240) => page.waitForFunction(fn, null, { timeout: secs * 1000, polling: 500 });
  await wait(bot, () => window.game.net.link.id > 0);
  const who = await bot.evaluate(() => ({ name: window.game.net.link.name, bot: window.game.net.link.bot, pv: window.game.sim.monsters.pvp }));
  console.log('the bot is in:', JSON.stringify(who), who.bot ? 'ok: the room knows it as the bot' : 'NOT KNOWN AS THE BOT (BOT_IDS?)');
  // (?bot&id: the panel with its id, for BOT_IDS; then taken off the picture)
  await bot.waitForTimeout(2500);
  console.log('its id panel:', JSON.stringify(await bot.evaluate(() => { const el = [...document.querySelectorAll('#hud > div')].find(e => e.innerText.includes('BOT_IDS')); const t = el ? el.innerText.replace(/[0-9a-f]{64}/, '<the id: 64 hex>') : null; if (el) el.remove(); return t; })));
  const big = async (page, name) => (await page.setViewportSize({ width: 960, height: 540 }), await frames(page, 4), await shot(page, name), await page.setViewportSize({ width: 480, height: 270 }));
  await big(bot, 'ap-online-bot');
  // The attacker: a player of the room played from Node (client/link.js over the same WebSocket a page uses; a second
  // browser here would halve the bot page's frames): the developer's computer, so she sets her level (PageUp's word),
  // turns her PvP on, runs at the bot and shoots it, until the room shields it
  const { Link } = await import('../../client/link.js'), { Sim, NO_INPUT } = await import('../../shared/sim.js'), { loadMap } = await import('../../shared/island.js');
  const { PROTOCOL } = await import('../../shared/protocol.js'), { TICK } = await import('../../shared/config/core.js'), { WebSocket } = await import('ws');
  const ws = new WebSocket(URL.replace(/^http/, 'ws') + 'ws'), link = new Link(new Sim(await loadMap('island')), m => ws.readyState === 1 && ws.send(m), () => performance.now());
  ws.on('message', d => link.take(String(d)));
  await new Promise(done => ws.on('open', done));
  link.say({ t: 'in', v: PROTOCOL, key: 'autopilot-shots-attacker-key-03', sid: '', map: 'island' });
  let n = 0, owed = 0, last = performance.now(), pvp = false;
  const keys = () => {
    const h = link.sim.hero, o = [...link.others.values()].find(q => q.bot);
    if (!o || h.dead) return NO_INPUT;
    const aim = Math.atan2(o.at.x - h.x, o.at.z - h.z), d = Math.hypot(o.at.x - h.x, o.at.z - h.z);
    if (!pvp) return (pvp = true), { ...NO_INPUT, aim, pvp: true };
    if (d > 20) return { ...NO_INPUT, mx: Math.sin(aim), mz: Math.cos(aim), run: true, aim };
    return { ...NO_INPUT, aim, attack: n % 20 === 0 && !(o.view.hero.dead > 0) };
  };
  const play = setInterval(() => {
    const now = performance.now();
    owed += Math.min(0.25, (now - last) / 1000) * link.pace;
    last = now;
    for (; owed >= TICK; owed -= TICK, n++) link.step(keys());
    link.flush();
    link.draw(TICK);
  }, 16);
  await new Promise(done => setTimeout(done, 3000));
  link.say({ t: 'lv', by: 70, sid: 'local' });
  console.log(`the attacker is in: ${link.name}, level up to ${71}`);
  const t0 = Date.now(), seen = new Set();
  let falls = 0, was = false, shield = 0;
  while (Date.now() - t0 < 30 * 60e3) {
    await bot.waitForTimeout(2000);
    const s = await bot.evaluate(() => ({ dead: window.game.sim.hero.dead > 0, aegis: window.game.sim.hero.aegis, hp: Math.round(window.game.sim.hero.hp), act: window.game.pilot.bot.act && window.game.pilot.bot.act.kind }));
    if (s.dead && !was) falls++, console.log(`  the bot fell (${falls}) after ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    was = s.dead;
    if (s.dead && !seen.has(falls)) (seen.add(falls), await big(bot, `ap-online-fell-${falls}`));
    if (s.aegis > 0) {
      shield = s.aegis;
      break;
    }
  }
  const o = [...link.others.values()].find(q => q.bot);
  console.log(shield ? `ok: shielded after ${falls} falls, for ${shield} s (the attacker has it: aegis ${o && o.view.hero.aegis}, «бот» ${o && o.bot})` : `NO SHIELD after ${falls} falls`);
  // (a lethal blow now deals nothing: the attacker shoots a while more; the bot's health stays)
  await bot.waitForTimeout(8000);
  const hp0 = await bot.evaluate(() => window.game.sim.hero.hp);
  await bot.waitForTimeout(30000);
  const after = await bot.evaluate(() => ({ hp: window.game.sim.hero.hp, dead: window.game.sim.hero.dead, aegis: window.game.sim.hero.aegis }));
  console.log(`shielded, 30 s more of the attacker's arrows (her blows that landed: ${link.sim.monsters.hits.length}): health ${Math.round(hp0)} → ${Math.round(after.hp)}, fallen ${after.dead > 0}, shield ${after.aegis} s`);
  await big(bot, 'ap-online-shield-bot');
  // (and another page sees it: its «бот» mark and its shield over its head)
  clearInterval(play);
  ws.close();
  const obs = await open('observer', '?online', 'autopilot-shots-observer-key-04', { width: 480, height: 270 }, false);
  await wait(obs, () => window.game.net.link.id > 0 && [...window.game.net.link.others.values()].some(q => q.bot));
  await obs.evaluate(() => { window.game.input.locked = true; window.look = setInterval(() => { const g = window.game, o = [...g.net.link.others.values()].find(q => q.bot), h = g.sim.hero; if (!o) return; const d = Math.hypot(o.at.x - h.x, o.at.z - h.z); g.cam.yaw = Math.atan2(o.at.x - h.x, o.at.z - h.z); if (d > 14) g.input.held.add('KeyW'), g.input.held.add('ShiftLeft'); else g.input.held.delete('KeyW'); }, 250); });
  await wait(obs, () => { const d = [...window.game.net.drawn.values()].find(v => v.tag.classList.contains('bot')); return d && !d.tag.hidden && d.tag.classList.contains('aegis'); }, 600).catch(() => {});
  console.log('the other page sees:', JSON.stringify(await obs.evaluate(() => { const d = [...window.game.net.drawn.values()].find(v => v.tag.classList.contains('bot')); return d && { line: d.name.textContent, shown: !d.tag.hidden, aegis: d.tag.classList.contains('aegis') }; })));
  await big(obs, 'ap-online-shield-other');
}
console.log(errs.length ? `ERRORS:\n${errs.slice(0, 20).join('\n')}` : 'no errors on the pages');
await browser.close();
