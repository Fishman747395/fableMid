// The far towns' people and tasks (shared/config/town-quests.js; their words: client/town-words.js):
//   node tools/town-quests-test.js ["a part of a test's name"]
// Each town's commandant and tracker stand in it, clear of its smith and its waystone; every task is offered at its
// levels, its places on the map; her main thread leads her from town to town, each chapter waiting for her level and
// counting only the creatures felled round its town; every person and task has its words.
import assert from 'node:assert/strict';
import { W, test, run } from './lib/isle.js';
import { Sim } from '../shared/sim.js';
import { setLevel } from '../shared/progress.js';
import { QUESTS, SIDES, NPCS } from '../shared/config/quests.js';
import { TOWNS, TOWN_SIDES, TOWN_QUESTS } from '../shared/config/town-quests.js';
import { npcAt, placeOf, thingAt } from '../shared/quest-places.js';
import { stonesOf } from '../shared/waystones.js';
import { PEOPLE, TO, CHAT, SIDE_TEXT } from '../client/side-words.js';
import { TEXT, TALKS } from '../client/quest-view.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const ROOM = 4.5; // m: a person stands this far at least from the smith, the waystone and the other person (config/quests.js SMITHS: measured so)
// a heroine of this level, her main task this one (QUESTS' place), past the elder (side tasks open)
function heroine(lvl, i = 1) {
  const sim = new Sim(W);
  sim.levels = true;
  sim.quests.begin();
  setLevel(sim, lvl);
  sim.quests.i = i;
  return sim;
}

test('each town\'s commandant and tracker stand in it, clear of its smith, its waystone and each other', () => {
  const stones = stonesOf(W);
  for (const T of TOWNS) {
    const site = placeOf(W, T.site), c = npcAt(W, `chief-${T.site}`), t = npcAt(W, `tracker-${T.site}`), s = npcAt(W, `smith-${T.site}`);
    assert.ok(site && c && t, `${T.site}: the commandant (${!!c}) or the tracker (${!!t}) has nowhere to stand`);
    assert.ok(flat(c, site) < 40 && flat(t, site) < 40, `${T.site}: they stand out of the town (${flat(c, site).toFixed(0)}, ${flat(t, site).toFixed(0)} m from its middle)`);
    const stone = stones.find(o => o.key === T.site);
    for (const [who, p] of [['commandant', c], ['tracker', t]]) {
      if (s) assert.ok(flat(p, s) >= ROOM, `${T.site}: the ${who} stands ${flat(p, s).toFixed(1)} m from the smith`);
      if (stone) assert.ok(flat(p, stone) >= ROOM, `${T.site}: the ${who} stands ${flat(p, stone).toFixed(1)} m from the waystone`);
    }
    assert.ok(flat(c, t) >= ROOM, `${T.site}: the two stand ${flat(c, t).toFixed(1)} m apart`);
  }
});

test('every town task is offered at its levels: its people stand, its places and things are on the map, a bounty\'s creatures live round its town', () => {
  for (const q of TOWN_SIDES) {
    const sim = heroine(q.lv[0]), S = sim.quests.side;
    S.done.push(...(q.after || []));
    assert.ok(S.can(q), `${q.id}: not to be offered (place ${q.near || q.bring || q.find}: ${!!placeOf(W, q.near || q.bring || q.find || '')})`);
    assert.ok(S.offers(q.by).some(o => o.id === q.id), `${q.id}: ${q.by} does not offer it at level ${q.lv[0]}`);
    if (q.bring) assert.ok(thingAt(W, q.bring), `${q.id}: no thing lies at ${q.bring}`);
    if (q.kill) assert.ok(W.packs.some(p => q.kill.includes(p.kind) && !p.dummy && flat(p, placeOf(W, q.near)) < q.r), `${q.id}: none of ${q.kill} within ${q.r} m of ${q.near}`);
  }
  assert.equal(SIDES.slice(-TOWN_SIDES.length).map(q => q.id).join(), TOWN_SIDES.map(q => q.id).join(), 'the town tasks are not the last of SIDES (a task\'s place on the wire would move)');
});

test('her main thread past the orcs leads her from town to town: each chapter waits for her level, its commandant met in his town, its creatures counted only round it', () => {
  const at = QUESTS.findIndex(q => q.id === 'orcs') + 1;
  assert.equal(QUESTS.slice(at).map(q => q.id).join(), TOWN_QUESTS.map(q => q.id).join(), 'the towns\' chapters do not follow the orcs');
  for (let i = at; i < QUESTS.length; i++) {
    const q = QUESTS[i], low = heroine(q.lv - 1, i), ok = heroine(q.lv, i);
    assert.ok(!low.quests.now && low.quests.waits === q, `${q.id}: at level ${q.lv - 1} it does not wait`);
    assert.equal(ok.quests.now, q, `${q.id}: at level ${q.lv} it is not hers`);
    const goal = ok.quests.target();
    if (q.go) assert.ok(goal && flat(goal, npcAt(W, q.who)) < 0.01, `${q.id}: it does not lead to ${q.who}`);
    else assert.ok(goal && flat(goal, placeOf(W, q.near)) < q.r, `${q.id}: no pack of ${q.kill} within ${q.r} m of ${q.near}`);
  }
  // (a kill far from the chapter's town is not counted, one round it is)
  const i = QUESTS.findIndex(q => q.id === 'land-sands'), q = QUESTS[i], sim = heroine(q.lv, i), town = placeOf(W, q.near);
  sim.quests.felled({ kind: q.kill[0], x: town.x + q.r + 50, z: town.z });
  assert.equal(sim.quests.got, 0, 'a creature felled out of the chapter\'s round was counted');
  sim.quests.felled({ kind: q.kill[0], x: town.x + 100, z: town.z });
  assert.equal(sim.quests.got, 1, 'a creature felled round the chapter\'s town was not counted');
});

test('every person and every task of the towns has its words (name, to whom, chat; title, line, talks; a chapter\'s title and its commandant\'s talk)', () => {
  for (const T of TOWNS)
    for (const key of [`chief-${T.site}`, `tracker-${T.site}`]) assert.ok(NPCS[key] && PEOPLE[key] && TO[key] && CHAT[key], `${key}: no name, «to whom» or chat`);
  for (const q of TOWN_SIDES) {
    const st = SIDE_TEXT[q.id];
    assert.ok(st && st.title && st.offer.length && st.wait.length && st.done.length, `${q.id}: no words`);
    const line = st.line({ got: 0, of: q.n || 1, ready: false }) + st.line({ got: 1, of: q.n || 1, ready: true });
    assert.ok(!/undefined|NaN/.test(line), `${q.id}: its line says «${line}»`);
    for (const [who] of [...st.offer, ...st.wait, ...st.done]) assert.ok(who === 'her' || PEOPLE[who], `${q.id}: a line of «${who}», who has no name`);
  }
  for (const q of TOWN_QUESTS) {
    const t = TEXT[q.id], line = t && t.line({ got: 0, of: q.n || 0, far: 120, way: '' });
    assert.ok(t && t.title && line && !/undefined|NaN/.test(line), `${q.id}: no title or line («${line}»)`);
    if (q.go) assert.ok(TALKS[q.id] && TALKS[q.id].length >= 2 && TALKS[q.id].every(([who]) => who === 'her' || PEOPLE[who]), `${q.id}: no talk as she comes, or a line of nobody`);
  }
});

run();
