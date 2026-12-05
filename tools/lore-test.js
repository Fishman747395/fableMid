// The checks of her journal (shared/journal.js, config/lore.js), run in Node with no browser:  node tools/lore-test.js
// Every note has its words and causes the island has; a new heroine's journal opens by its causes — the start, the
// village reached, the elder's talk, a creature seen, her level, a car, a card, a pet — each note once, in the same
// steps in two games of the same keys; a game with no tasks opens none; the journal and the film seen are kept between
// visits, an older record (no journal) loads, a spoiled journal spoils the record. The opening film's shots
// (client/intro.js) are worked out on the island: 6..10 lines, each shot over the ground, its last on her.
import assert from 'node:assert/strict';
import { Sim, NO_INPUT } from '../shared/sim.js';
import { NOTES, LORE } from '../shared/config/lore.js';
import { SIDES } from '../shared/config/quests.js';
import { SPECIES } from '../shared/config/bestiary.js';
import { setLevel } from '../shared/progress.js';
import { saveOf, loadSave } from '../shared/save.js';
import { NOTES_TEXT, INTRO } from '../client/lore-words.js';
import { Intro } from '../client/intro.js';
import { ISLE } from '../shared/config/island.js';
import { W, test, run, beast } from './lib/isle.js';

const copy = x => JSON.parse(JSON.stringify(x)); // (as the browser keeps it)
/** The page's game alone: her level counts and the tasks are begun. */
function begun() {
  const sim = new Sim(W);
  sim.levels = true;
  sim.quests.begin();
  return sim;
}
const steps = (sim, n) => {
  for (let i = 0; i < n; i++) sim.step(NO_INPUT);
};
const open = sim => sim.quests.journal.open;
const told = sim => sim.events.filter(e => e.kind === 'lore').map(e => e.note);

test('every note has its words, and every cause is one the journal knows, of what the island has', () => {
  const ids = NOTES.map(n => n.id);
  assert.equal(new Set(ids).size, ids.length, 'two notes of one id');
  assert.ok(ids.length >= 10 && ids.length <= 16, `${ids.length} notes`);
  assert.deepEqual(Object.keys(NOTES_TEXT).sort(), [...ids].sort(), 'a note with no words, or words of no note');
  for (const id of ids) assert.ok(NOTES_TEXT[id].title && NOTES_TEXT[id].text.length > 30, `the note «${id}» says too little`);
  for (const n of NOTES)
    for (const [kind, what] of n.by) {
      assert.ok(['start', 'quest', 'side', 'place', 'sees', 'lvl', 'car', 'card', 'pet'].includes(kind), `the note «${n.id}»: no such cause «${kind}»`);
      if (kind === 'place') assert.ok(W.sites.some(s => s.key === what), `the note «${n.id}»: no place «${what}» on the island`);
      if (kind === 'sees') assert.ok(SPECIES[what], `the note «${n.id}»: no creature «${what}»`);
      if (kind === 'side') assert.ok(SIDES.some(q => q.id === what), `the note «${n.id}»: no side task «${what}»`);
    }
});

test('a new heroine: the start opens her first note, the village reached its own, the elder\'s talk the world\'s', () => {
  const sim = begun(), h = sim.hero, hope = W.sites.find(s => s.key === 'hope');
  steps(sim, 1);
  assert.deepEqual(open(sim), ['arrival'], 'the start opened something else');
  assert.deepEqual(told(sim), ['arrival'], 'the note opened was not told');
  steps(sim, LORE.every * 3);
  assert.deepEqual(open(sim), ['arrival'], 'standing out of the town opened more');
  Object.assign(h, { x: hope.x + 5, z: hope.z, y: W.surfaceAt(hope.x + 5, hope.z), vx: 0, vz: 0 });
  steps(sim, LORE.every);
  assert.ok(open(sim).includes('hope') && !open(sim).includes('elder'), `in the village: ${open(sim)}`);
  sim.quests.done(); // (she has spoken with the elder)
  steps(sim, LORE.every);
  for (const id of ['elder', 'cities', 'mid', 'bane', 'heroes', 'wolves']) assert.ok(open(sim).includes(id), `the elder's talk did not open «${id}»`);
  assert.ok(!open(sim).includes('orcs') && !open(sim).includes('riders'), 'the elder\'s talk opened what it does not tell');
  const was = open(sim).length;
  steps(sim, LORE.every * 4);
  assert.equal(open(sim).length, was, 'a note opened twice, or more with nothing done');
  assert.deepEqual(told(sim), open(sim), 'each note is told once, as it opens');
});

test('a creature seen, her level, a car, a card and a pet open their notes', () => {
  const sim = begun(), h = sim.hero, J = sim.quests.journal;
  setLevel(sim, 2);
  steps(sim, 1);
  beast(sim, 'orc', h.x + LORE.sight + 20, h.z);
  steps(sim, LORE.every * 2);
  assert.ok(!open(sim).includes('orcs'), 'an orc out of her sight opened the note');
  beast(sim, 'orc', h.x + 8, h.z);
  steps(sim, LORE.every);
  assert.ok(open(sim).includes('orcs'), 'an orc by her did not open the note');
  setLevel(sim, 10);
  steps(sim, LORE.every);
  for (const id of ['heroes', 'riders', 'agents', 'cards']) assert.ok(open(sim).includes(id), `level 10 did not open «${id}»`);
  for (const [id, put, back] of [
    ['cars', () => (h.inCar = true), () => (h.inCar = false)],
    ['pets', () => (sim.pet.it = /** @type {any} */ ({ kind: 'wolf' })), () => (sim.pet.it = null)],
  ]) {
    assert.ok(!open(sim).includes(id));
    put();
    J.look();
    back();
    assert.ok(open(sim).includes(id), `«${id}» did not open`);
  }
  const other = begun();
  other.loot.cards = { wolf: 1 };
  other.quests.journal.look();
  assert.ok(other.quests.journal.open.includes('cards'), 'a card did not open the note of cards');
});

test('two games of the same keys open the same notes at the same steps; a game with no tasks opens none', () => {
  const play = () => {
    const sim = begun(), hope = W.sites.find(s => s.key === 'hope');
    steps(sim, 50);
    Object.assign(sim.hero, { x: hope.x, z: hope.z, y: W.surfaceAt(hope.x, hope.z) });
    steps(sim, 70);
    sim.quests.done();
    steps(sim, 40);
    return sim.events.filter(e => e.kind === 'lore').map(e => `${e.note}@${e.tick}`).join(' ');
  };
  const a = play();
  assert.equal(play(), a);
  const bare = new Sim(W);
  bare.levels = true;
  steps(bare, LORE.every * 2);
  assert.deepEqual(open(bare), [], 'a game that gives no tasks opened notes');
  console.log(`      ${a}`);
});

test('her journal is kept between visits; an older record loads; a spoiled journal is refused', () => {
  const sim = begun();
  sim.quests.done();
  steps(sim, 1);
  sim.quests.journal.intro = true;
  const rec = copy(saveOf(sim));
  assert.deepEqual(rec.lore, { open: open(sim), intro: true });
  const back = new Sim(W);
  back.levels = true;
  assert.ok(loadSave(back, rec), 'her record with a journal is refused');
  assert.deepEqual(back.quests.journal.save(), rec.lore);
  steps(back, 1);
  assert.equal(told(back).length, 0, 'notes kept were opened again');
  const old = copy(rec);
  delete old.lore;
  const before = new Sim(W);
  assert.ok(loadSave(before, old), 'a record kept before there was a journal is refused');
  assert.deepEqual(before.quests.journal.save(), { open: [], intro: false });
  for (const bad of [null, 'x', { open: ['arrival'] }, { open: ['nothing'], intro: false }, { open: ['hope', 'hope'], intro: false }, { open: 'hope', intro: true }, { open: [], intro: 1 }])
    assert.equal(loadSave(new Sim(W), { ...rec, lore: bad }), false, `a spoiled journal ${JSON.stringify(bad)} was taken`);
});

test('the opening film: 6..10 lines, each shot over the ground and looking somewhere, the spire first, her last', () => {
  const sim = begun(), h = sim.hero;
  const film = new Intro(sim, /** @type {any} */ ({ on: false }), false).lines();
  assert.ok(film && film.length === INTRO.length && film.length >= 6 && film.length <= 10, `${film && film.length} lines`);
  for (const [i, L] of film.entries()) {
    const S = L.shot;
    for (const p of [S.from, S.to, S.at]) assert.ok([p.x, p.y, p.z].every(Number.isFinite), `the line ${i}: a point is not a number`);
    for (const p of [S.from, S.to]) assert.ok(p.y > W.surfaceAt(p.x, p.z) + 0.5, `the line ${i}: the camera under the ground`);
    assert.ok(Math.hypot(S.at.x - S.from.x, S.at.y - S.from.y, S.at.z - S.from.z) > 1 && S.fov > 5 && S.fov < 70, `the line ${i}: a shot of nothing`);
    assert.ok(L.text.length > 10 && L.name === '', `the line ${i}: no text, or a speaker's name for the narrator`);
  }
  assert.ok(Math.hypot(film[0].shot.at.x - film[0].shot.from.x, film[0].shot.at.z - film[0].shot.from.z) > 5000, 'the film does not begin on МИД\'s spire far off');
  // the spire's shots show the spire: what they aim at is on it (not the sky over its top), and no land stands between
  // the camera and it, at either end of the camera's way (a hill by the village hid it; the aim stood over its top)
  const P = ISLE.spire, foot = W.surfaceAt(P.x, P.z);
  const spire = film.filter(L => Math.hypot(L.shot.at.x - P.x, L.shot.at.z - P.z) < 1);
  assert.ok(spire.length >= 2, 'no shot of the spire');
  for (const { shot } of spire) {
    assert.ok(shot.at.y > foot + P.top * 0.3 && shot.at.y < foot + P.top, `a spire's shot aims at ${Math.round(shot.at.y - foot)} m of its ${P.top}`);
    for (const c of [shot.from, shot.to])
      for (let k = 0.002; k < 0.98; k += 0.002) {
        const x = c.x + (shot.at.x - c.x) * k, z = c.z + (shot.at.z - c.z) * k, y = c.y + (shot.at.y - c.y) * k;
        assert.ok(y > W.surfaceAt(x, z) + 5, `the land hides the spire ${Math.round(k * Math.hypot(shot.at.x - c.x, shot.at.z - c.z))} m from the camera`);
      }
  }
  const last = film.at(-1).shot;
  assert.ok(Math.hypot(last.at.x - h.x, last.at.z - h.z) < 0.01 && Math.hypot(last.to.x - h.x, last.to.z - h.z) < 4, 'the film does not end on her');
});

await run();
