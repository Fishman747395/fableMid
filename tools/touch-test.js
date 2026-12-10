// A phone's fingers as keys (client/touch.js → client/input.js): the stick and the buttons give the Sim the very
// input the keyboard would, and it goes on the wire unchanged (shared/protocol.js). The page itself, with real
// touches in a headless Chrome: tools/headless/touch-shots.mjs.
import { packInput, readInput } from '../shared/protocol.js';

// (the page's globals Input and the menu use, made quiet: this test gives them keys and taps by hand; an element
// keeps what is put into it, and this tab has chosen whom she plays, as after a load the game did itself)
const quiet = { addEventListener() {} };
const element = () => ({ ...quiet, hidden: true, kids: [], textContent: '', append(...k) { this.kids.push(...k); }, replaceChildren(...k) { this.kids = k; }, querySelector: () => element() });
const tab = new Map([['gtamidfable.chosen', '1'], ['gtamid.lang', 'ru']]), storage = { getItem: k => tab.get(k) ?? null, setItem: (k, v) => void tab.set(k, v), removeItem: k => void tab.delete(k) };
Object.assign(globalThis, { addEventListener() {}, location: { search: '' }, sessionStorage: storage, localStorage: storage, document: { ...quiet, pointerLockElement: null, hasFocus: () => true, createElement: element, body: { classList: { add() {}, remove() {}, toggle() {} } } } });
const { Input } = await import('../client/input.js');
const { assist } = await import('../client/touch-aim.js');
const { followTurn, TOUCH } = await import('../client/touch.js');
const { NO_INPUT } = await import('../shared/sim.js');
const { setClass } = await import('../shared/classes.js');
const { alone, stand, beast, X0, Z0 } = await import('./lib/isle.js'); // (the island, built once)

let fails = 0;
const test = async (name, fn) => {
  try {
    await fn();
    console.log(`  ok  ${name}`);
  } catch (e) {
    fails++;
    console.log(`  FAIL ${name}\n       ${e.message}`);
  }
};
const eq = (a, b, what) => {
  if (Math.abs(a - b) > 1e-9) throw new Error(`${what}: ${a}, wanted ${b}`);
};
const fresh = () => Object.assign(new Input(/** @type {any} */ (quiet)), { touch: true });

await test('the stick pushed straight up walks her away from the camera, whichever way it looks', () => {
  for (const yaw of [0, 1, -2.5]) {
    const input = fresh();
    input.stick = { ahead: 0.6, left: 0, run: false, gas: 1, turn: 0 };
    const inp = input.take(yaw);
    eq(Math.atan2(inp.mx, inp.mz), yaw, `her way at the camera's yaw ${yaw}`);
    if (inp.run) throw new Error('a stick pushed half way runs');
  }
});

await test('a stick pushed any way round walks her that way (no eight ways only, as the keys give)', () => {
  const input = fresh(), a = 0.4; // (a little to the left of ahead)
  input.stick = { ahead: Math.cos(a), left: Math.sin(a), run: true, gas: 1, turn: 1 };
  const inp = input.take(0);
  eq(Math.atan2(inp.mx, inp.mz), a, 'her way');
  if (!inp.run) throw new Error('a stick pushed all the way does not run');
});

await test('in a car the stick presses pedals as keys, -1/0/1, the same at both ends of the wire', () => {
  const input = fresh();
  input.stick = { ahead: 0.9, left: -0.5, run: true, gas: 1, turn: -1 };
  const inp = input.take(0.3), back = readInput(packInput(1, inp));
  if (!back) throw new Error('the server refuses the keys');
  eq(back.inp.throttle, 1, 'the gas');
  eq(back.inp.steer, -1, 'the wheel');
  // (the wire keeps 4 places: the page steps by what it sent, client/link.js, so both ends walk the same)
  if (Math.hypot(back.inp.mx - inp.mx, back.inp.mz - inp.mz) > 1e-3) throw new Error('her way changed on the wire');
});

await test('a button is a key: pressed once a step, held while the finger is down', () => {
  const input = fresh();
  input.press('Mouse0');
  input.press('Space');
  let inp = input.take(0);
  if (!inp.attack || !inp.jump || !inp.handbrake) throw new Error('the blow, the jump or the handbrake is lost');
  inp = input.take(0);
  if (inp.attack || inp.jump) throw new Error('one press is used twice');
  if (!inp.handbrake) throw new Error('a held button is let go before the finger');
  input.release('Space');
  if (input.take(0).handbrake) throw new Error('a button let go is still held');
});

await test('with fingers a tap plays the game and ☰ pauses it; the map is let go without a pause', () => {
  const input = fresh();
  let asked = 0;
  input.onTouch = () => asked++;
  input.capture();
  if (!input.locked || !input.playing || asked !== 1) throw new Error('a tap does not play the game');
  input.stick = { ahead: 1, left: 0, run: false, gas: 1, turn: 0 };
  input.press('KeyW');
  input.letGo(true);
  if (input.locked || !input.paused) throw new Error('☰ does not pause');
  if (input.stick || input.held.size || input.pressed.size) throw new Error('a key or the stick stays held over the pause');
  input.capture();
  input.toggleMap();
  if (!input.map || input.paused || !input.playing) throw new Error('the map does not open over the game');
  input.shutMap(true);
  if (!input.locked || input.map) throw new Error('the map shut does not give the game back');
});

await test('a tab that chose before this load (a new hero, the language) has the pause\'s lines shown: on a phone they are the only way to the map, the bag, the journal', async () => {
  const { Menu } = await import('../client/menu.js');
  const el = element(), menu = new Menu(/** @type {any} */ (el), /** @type {any} */ (element()), [], { online: false });
  menu.give({ resume() {}, map() {}, bag() {}, journal() {}, keep() {} });
  if (!menu.done || el.hidden || el.kids.length !== 7) throw new Error(`the pause's menu: chosen ${menu.done}, hidden ${el.hidden}, ${el.kids.length} lines`);
});

// her aim on a phone (client/touch-aim.js): only the aim her keys carry is turned, the Sim does the rest
const FRONT_LEFT = 0.6; // rad left of where the camera looks: past an arrow's line, inside the assist's arc
/** An archer looking along +z (the camera's way), a wolf that neither moves nor hurts 9 m off front-left. */
function range() {
  const sim = alone();
  stand(sim, X0, Z0, 0);
  setClass(sim, 'archer');
  const m = beast(sim, 'wolf', X0 + 9 * Math.sin(FRONT_LEFT), Z0 + 9 * Math.cos(FRONT_LEFT), { hp: 100 });
  m.dmg = 0;
  sim.monsters.afflict(m, 'stun', 600);
  sim.step(NO_INPUT); // (the creatures about her are counted once a step)
  return { sim, m };
}

await test('«Удар» with the stick let go is aimed at the creature before her: the arrow strikes the wolf front-left, which the camera\'s aim misses', () => {
  for (const helped of [true, false]) {
    const { sim, m } = range(), input = fresh();
    if (helped) input.assist = inp => assist(sim, inp, input.stick);
    input.press('Mouse0');
    const inp = input.take(0);
    if (helped) eq(inp.aim, FRONT_LEFT, 'her aim');
    sim.step(inp);
    for (let i = 0; i < 90; i++) sim.step({ ...NO_INPUT, aim: inp.aim });
    if ((m.hp < m.max) !== helped) throw new Error(helped ? 'the aimed arrow missed the wolf' : 'an arrow along the camera hit the wolf: the test proves nothing');
  }
});

await test('with the stick held she strikes where the camera looks; a spell is aimed as a blow; nothing behind her is aimed at', () => {
  const { sim } = range(), input = fresh();
  input.assist = inp => assist(sim, inp, input.stick);
  input.stick = { ahead: 1, left: 0, run: true, gas: 1, turn: 0 };
  input.press('Mouse0');
  eq(input.take(0).aim, 0, 'her aim, running');
  input.stick = null;
  input.press('KeyE');
  eq(input.take(0, undefined, ['aimed', 'rain', 'pierce']).aim, FRONT_LEFT, 'her spell\'s aim');
  input.press('Mouse0');
  eq(input.take(Math.PI).aim, Math.PI, 'her aim with the wolf behind her');
});

await test('the camera comes round to her way as she goes: none straight on, the most at 45°, none across or back at it', () => {
  const T = TOUCH.follow.turn;
  eq(followTurn(1, 1, 1), 0, 'straight on');
  eq(followTurn(1, 1 + Math.PI / 4, 1), T, 'up-left');
  eq(followTurn(1, 1 - Math.PI / 4, 1), -T, 'up-right');
  if (Math.abs(followTurn(1, 1 + Math.PI / 2, 1)) > 1e-9) throw new Error('across: it turns');
  eq(followTurn(1, 1 + 2.6, 1), 0, 'back at the camera');
});

// (a phone's page made by hand for client/phone.js keepScreen: what it was told to hear, whether it is in full screen,
// what it asked; `can`: it may ask for full screen (not an iPhone); `home`: opened from the home screen)
const phonePage = ({ can = true, home = false } = {}) => {
  /** @type {Map<string, {fn: Function, down: boolean}>} */
  const heard = new Map(), asked = [];
  const doc = {
    fullscreenElement: /** @type {object | null} */ (null),
    documentElement: can ? { requestFullscreen: o => (asked.push(o), Promise.resolve()) } : {},
    defaultView: { navigator: {}, screen: {}, matchMedia: q => ({ matches: home && q.includes('standalone') }) },
    addEventListener: (kind, fn, down = false) => heard.set(kind, { fn, down }),
  };
  const fire = (kind, more = {}) => {
    const e = { stopped: false, ...more, preventDefault: () => void (e.stopped = true) };
    heard.get(kind)?.fn(e);
    return e;
  };
  return { doc: /** @type {any} */ (doc), heard, asked, fire };
};
const { keepScreen } = await import('../client/phone.js');

await test('on a phone every tap that finds the game out of full screen asks for it again, as the finger is lifted (lost by a swipe, it comes back); in it, or by a mouse, nothing is asked', () => {
  const { doc, heard, asked, fire } = phonePage();
  keepScreen(doc, null);
  if (!heard.get('pointerup')?.down) throw new Error('the tap is not heard on its way down: a button that keeps it to itself would lose full screen');
  fire('pointerup', { pointerType: 'touch' });
  eq(asked.length, 1, 'asked at the first tap');
  if (asked[0]?.navigationUI !== 'hide') throw new Error('full screen asked with the browser\'s bars');
  doc.fullscreenElement = doc.documentElement;
  fire('pointerup', { pointerType: 'touch' });
  eq(asked.length, 1, 'asked again in full screen');
  doc.fullscreenElement = null; // (a swipe from the edge, a call, another app)
  fire('pointerup', { pointerType: 'mouse' });
  eq(asked.length, 1, 'asked by a mouse');
  fire('pointerup', { pointerType: 'touch' });
  eq(asked.length, 2, 'asked again after it was lost');
});

await test('two fingers never zoom a phone\'s page, from its start screen on: an iPhone\'s own gesture events are stopped', () => {
  const { doc, fire } = phonePage();
  keepScreen(doc, null);
  for (const kind of ['gesturestart', 'gesturechange']) if (!fire(kind).stopped) throw new Error(`${kind} zooms the page`);
});

await test('the line that says how to have full screen shows only where a page cannot ask for it (an iPhone) and was not opened from the home screen', () => {
  for (const [can, home, shown] of [[true, false, false], [false, false, true], [false, true, false]]) {
    const hint = { hidden: shown }; // (as it should not be: keepScreen must set it)
    keepScreen(phonePage({ can, home }).doc, /** @type {any} */ (hint));
    if (hint.hidden === shown) throw new Error(`can ask: ${can}, from the home screen: ${home}: the line ${shown ? 'hidden' : 'shown'}`);
  }
});

console.log(fails ? `${fails} failed` : 'all passed');
process.exit(fails ? 1 : 0);
