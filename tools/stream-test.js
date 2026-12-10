// The details, and the start screen that waits for them (client/stream-loader.js, loading.js):  node tools/stream-test.js
// The queue on its own, with files that come when the test says: what the game waits for goes first and alone on
// the line; the details a few at a time, the most wanted first; a model that has come is read only after the first
// frame, one a frame, in play one every STREAM.read ms; the line top right counts the bytes. No browser, no network.
import assert from 'node:assert/strict';
import './lib/page.js';

const { Stream, PRIO, STREAM } = await import('../client/stream-loader.js');
const tick = () => new Promise(done => setTimeout(done, 0));

// a queue, and files of the test's own: each comes (its bytes are there) and is read when the test says
function queue(list = {}) {
  const s = new Stream(list), files = new Map(), log = [];
  const ask = (path, prio) => {
    const f = { land: null, read: false };
    files.set(path, f);
    return s.ask('test', path, prio, async job => {
      log.push('start ' + path);
      await new Promise(done => (f.land = done));
      s.landed(job);
      await s.turn(job);
      f.read = true;
      log.push('read ' + path);
      return path;
    });
  };
  const land = async path => (files.get(path).land(), await tick());
  const going = () => [...s.jobs.values()].filter(j => j.state === 'net').map(j => j.path);
  return { s, ask, land, going, log, files };
}

{
  const { s, ask, land, going } = queue();
  s.stage(null);
  ask('kit', PRIO.land);
  ask('hers', PRIO.first);
  ask('cars', PRIO.first);
  ask('fine', PRIO.hers);
  assert.deepEqual(going(), ['kit', 'hers', 'cars'], 'what the game waits for is not fetched at once'); // (the kit was asked for alone, before them: it went)
  for (const d of ['a', 'b', 'c', 'd', 'e', 'f']) ask(d, PRIO.fx);
  assert.deepEqual(going(), ['kit', 'hers', 'cars'], 'a detail started while a file the game waits for is on its way');
  await land('hers');
  assert.deepEqual(going(), ['kit', 'cars']);
  await land('cars');
  assert.deepEqual(going(), ['kit', 'fine', 'a', 'b'], `the line free, the details do not go ${STREAM.lanes} at a time, the most wanted first: ${going()}`);
  ask('f', PRIO.near); // (a creature of it has come in sight)
  await land('kit');
  assert.deepEqual(going(), ['fine', 'a', 'b', 'f'], 'a detail asked for again, sooner, did not move up the queue');
  ask('late', PRIO.first);
  assert.ok(going().includes('late'), 'a file the game waits for, asked for later, waits for the details');
  console.log(`  ok  what the game waits for goes at once and alone; the details ${STREAM.lanes} at a time, the most wanted first; asked for sooner, one moves up`);
}

{
  const { s, ask, land, files } = queue();
  s.stage(null);
  const first = ask('hers', PRIO.first), fine = ask('fine', PRIO.hers), far = ask('far', PRIO.far), near = ask('near', PRIO.near);
  await land('hers');
  assert.equal(await first, 'hers', 'a file the game waits for is not read as soon as it has come');
  for (const f of ['fine', 'far', 'near']) await land(f);
  assert.ok(!files.get('fine').read && s.live === 3, 'a detail was read before the first frame');
  // the start screen: one a frame, the most wanted first
  s.frame(0, false);
  await tick();
  assert.ok(files.get('fine').read && !files.get('near').read && !files.get('far').read, 'the first frame did not read her detailed model first, or read more than one');
  assert.equal(await fine, 'fine');
  // she plays: one every STREAM.read ms
  s.frame(16, true);
  await tick();
  assert.ok(!files.get('near').read, `in play a model was read ${STREAM.read} ms sooner than the one before it`);
  s.frame(STREAM.read, true);
  await tick();
  assert.ok(files.get('near').read && !files.get('far').read);
  s.frame(STREAM.read + 16, true);
  await tick();
  assert.ok(!files.get('far').read, `in play two models were read within ${STREAM.read} ms`);
  s.frame(2 * STREAM.read, true);
  await tick();
  assert.ok(files.get('far').read);
  await Promise.all([near, far, s.idle()]);
  assert.equal(s.live, 0);
  // (a queue with no stage, a test of one view: read as it comes)
  const lone = queue();
  const p = lone.ask('x', PRIO.far);
  await lone.land('x');
  assert.equal(await p, 'x', 'with no frames to wait for, a detail is not read as it comes');
  console.log(`  ok  a detail that has come is read after the first frame: one a frame on the start screen, one every ${STREAM.read} ms in play; with no stage, as it comes`);
}

{
  const el = document.createElement('div');
  el.hidden = true;
  const { s, ask, land } = queue({ big: [3000, 'm1'], small: [1000, 'm2'] });
  s.stage(null, el);
  assert.ok(s.url('big') === 'big?v=m1' && s.url('none') === 'none', 'a file of the page\'s list is not asked for by its mark, or one that is not on it is');
  const big = ask('big', PRIO.land), small = ask('small', PRIO.land);
  s.frame(0, true);
  assert.ok(!el.hidden && el.textContent === 'Догружаю детали… 0%', `the line: «${el.textContent}»`);
  await land('small');
  s.frame(STREAM.every, true);
  await small;
  s.frame(2 * STREAM.every, true);
  assert.equal(el.textContent, 'Догружаю детали… 25%', 'the line does not count the bytes that have come');
  await land('big');
  s.frame(3 * STREAM.every, true);
  await big;
  s.frame(4 * STREAM.every, true);
  assert.ok(el.hidden, 'everything has come and the line still stands');
  // (what is asked for after that is counted anew, not as a share of all that ever came)
  ask('none', PRIO.land);
  assert.deepEqual(s.progress(), { got: 0, total: STREAM.guess, left: 1 });
  // (a file that does not come: its promise is refused, the queue goes on)
  const lost = s.ask('test', 'lost', PRIO.land, () => Promise.reject(new Error('404')));
  await assert.rejects(lost);
  assert.equal(s.live, 1);
  console.log('  ok  the line top right: the share of the bytes that have come, hidden when all have; a file asked for by its mark; one that does not come is refused');
}

{
  // what the start waits for: every `first` file, whenever it was asked for; a big texture goes to the video card in a
  // frame of its own once the game runs (before it: at once, the start's frames send it)
  const { s, ask, land } = queue();
  const sent = [];
  s.stage(/** @type {any} */ ({ initTexture: t => sent.push(t) }));
  ask('hers', PRIO.first);
  ask('kit', PRIO.land);
  ask('pic', PRIO.first);
  let started = false;
  const begun = s.first().then(() => (started = true));
  await land('hers');
  assert.ok(!started, 'the start did not wait for a file it begins with');
  await land('pic');
  await begun;
  assert.ok(started && s.live === 1, 'the start waited for a detail');
  const early = [s.send('a'), s.send('b')];
  assert.equal(sent.length, 0, 'a texture was sent before a frame');
  s.frame(0, false);
  await Promise.all(early);
  assert.deepEqual(sent, ['a', 'b'], 'the textures that wait are not all sent on the start screen');
  const late = [s.send('c'), s.send('d')];
  s.frame(16, true);
  await late[0];
  assert.deepEqual(sent, ['a', 'b', 'c'], 'two textures went up in one frame of play');
  s.frame(32, true);
  await late[1];
  console.log('  ok  the start waits for every file it begins with and for no detail; big textures go up in frames of their own in play, all at once on the start screen');
}

// the start screen holds her until the game is whole (client/loading.js): every file come and read, every hold
// settled, everything drawn once (first-sight), and that for LOADING.quiet ms; its line counts the bytes of all of it;
// once whole, for good, and the line top right is the stream's from then on. A page that asked for nothing is whole.
{
  const { Loading, LOADING } = await import('../client/loading.js');
  const { s, ask, land } = queue({ hers: [1000, 'm1'], kit: [3000, 'm2'] }), sight = { waiting: 0 }, el = document.createElement('div');
  s.stage(null);
  const L = new Loading(s, sight, el);
  let open = false;
  L.ready.then(() => (open = true));
  const frame = async now => (s.frame(now, false), await tick(), L.update(now));
  ask('hers', PRIO.first);
  const kit = ask('kit', PRIO.land);
  assert.ok(!(await frame(0)) && L.text() === 'Загружаю детали… 0%', `nothing has come and «${L.text()}»`);
  await land('hers');
  assert.equal(L.text(), 'Загружаю детали… 25%', 'the start screen\'s line does not count the bytes that have come');
  await land('kit');
  await frame(16); // (the kit read: one a frame)
  await kit;
  let held;
  s.hold(new Promise(done => (held = done))); // (a view's code fetched, its shaders built: client/hope-village.js)
  sight.waiting = 3;
  assert.ok(!(await frame(32)) && !(await frame(32 + LOADING.quiet * 2)), 'let in while a view was still making its things');
  held();
  await tick();
  assert.ok(!(await frame(40 + LOADING.quiet * 2)), 'let in while things were still to be drawn once');
  sight.waiting = 0;
  assert.ok(!(await frame(50 + LOADING.quiet * 2)) && !(await frame(49 + LOADING.quiet * 3)) && !open && s.el === null, `let in before everything stood done for ${LOADING.quiet} ms`);
  assert.ok((await frame(50 + LOADING.quiet * 3)) && open && s.el === el && L.text() === 'Загружаю детали… 99%', 'not let in when the game was whole, or the line top right not handed to the stream');
  ask('late', PRIO.far);
  assert.ok(await frame(60 + LOADING.quiet * 3), 'a file asked for in play shut her out again');
  const none = new Stream();
  none.stage(null);
  const bare = new Loading(none, { waiting: 0 });
  assert.ok(!bare.update(0) && bare.update(LOADING.quiet) && bare.text() === 'Загружаю детали… 99%', 'a page that asked for no file is never let in');
  console.log(`  ok  the start screen holds her until every file has come and been read, every view has made its things and all is drawn once, for ${LOADING.quiet} ms; its line counts the bytes; once in, for good; with no files, at once`);
}

// the page's own loaders ask through the queue: a real model of the folder, read by three.js's loader
{
  const { stream } = await import('../client/stream-loader.js');
  const a = stream.glb('assets/models/car-sedan.glb'), b = stream.glb('assets/models/car-sedan.glb', PRIO.far);
  assert.equal(a, b, 'a model asked for twice is fetched twice');
  const g = await a;
  let meshes = 0;
  g.scene.traverse(o => o.isMesh && meshes++);
  assert.ok(meshes > 0 && (await stream.json('assets/models/mon/index.json')).low.length > 0 && (await stream.json('assets/models/mon/no-such.json')) === null);
  await assert.rejects(stream.glb('assets/models/no-such-model.glb'));
  console.log(`  ok  a model of the folder comes through the queue (${meshes} meshes), asked for twice it is one; a list that is not there is null, a model that is not there is refused`);
}
console.log('\nall passed');
