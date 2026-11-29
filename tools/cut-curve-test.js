// How the katana's cut is shown over the Sim's swing (client/cut-curve.js):  node tools/cut-curve-test.js
// The curve is the page's only: the Sim's blow lands where it always did (SLASH.at); here, that the clip's own blow is
// shown at that very moment, that nothing jumps or runs back, and that with her real clip (blade.glb) her hand is
// fastest in the last part of the wind-up, just before the blow: a whip, not an even wave.
import assert from 'node:assert/strict';
import { test, run } from './lib/run.js';
import { readGlb, floats, poseAt } from './lib/glb-pose.js';
import { CUT, cutTime } from '../client/cut-curve.js';
import { SLASH } from '../shared/config/core.js';

const AT = SLASH.at, N = 600;
const shown = Array.from({ length: N + 1 }, (_, i) => cutTime(i / N, AT));

test('the cut begins at the clip\'s start, ends at its end, and shows its blow where the Sim\'s lands', () => {
  assert.equal(cutTime(0, AT), 0);
  assert.ok(Math.abs(cutTime(1, AT) - 1) < 1e-9, `the end of the swing shows ${cutTime(1, AT)} of the clip`);
  assert.ok(Math.abs(cutTime(AT, AT) - AT) < 1e-9, `the blow's moment shows ${cutTime(AT, AT)} of the clip, not ${AT}`);
  assert.ok(Math.abs(cutTime(AT * CUT.hold, AT) - CUT.top) < 1e-9, 'the wind-up ends where the cut begins');
});

test('the clip never runs back and never jumps', () => {
  for (let i = 1; i <= N; i++) {
    assert.ok(shown[i] >= shown[i - 1] - 1e-12, `the clip runs back at ${i / N} of the swing`);
    assert.ok(shown[i] - shown[i - 1] < 4 / N, `the clip jumps at ${i / N} of the swing`); // (no step over 4× even)
  }
});

test('the cut itself is let go: two to four times faster than an even swing, the wind-up lingers', () => {
  const lead = AT * CUT.hold, cut = (AT - CUT.top) / (AT - lead), wound = CUT.top / lead;
  assert.ok(cut >= 2 && cut <= 4, `the cut runs ${cut.toFixed(2)}× an even swing`);
  assert.ok(wound < 1, `the wind-up runs ${wound.toFixed(2)}× an even swing`);
  const tail = cutTime(lead, AT) - cutTime(lead * 0.8, AT); // (its last fifth: nearly still, held back)
  assert.ok(tail / (lead * 0.2) < 0.2, `the end of the wind-up still runs ${(tail / (lead * 0.2)).toFixed(2)}× even`);
});

test('with her real clip, most of her hand\'s way is in the moment just before the blow', () => {
  // (the clip's keys are a frame apart, read as the nearest one: so not her fastest frame but how much of her hand's
  // whole way falls in the last 0.15 of the swing before the blow; shown evenly, it is 0.29 of it)
  const g = readGlb(new URL('../assets/models/hero/blade.glb', import.meta.url).pathname);
  const anim = g.json.animations.find(a => a.name === 'attack');
  const len = Math.max(...anim.samplers.map(s => Math.max(...floats(g, s.input))));
  const share = f => {
    const hand = p => poseAt(g, 'attack', f(p) * len).RightHand.clone();
    const way = (a, b) => {
      let s = 0;
      for (let i = 1; i <= 200; i++) s += hand(a + ((b - a) * i) / 200).distanceTo(hand(a + ((b - a) * (i - 1)) / 200));
      return s;
    };
    return way(AT - 0.15, AT) / way(0, 1);
  };
  const even = share(p => p), whip = share(p => cutTime(p, AT));
  assert.ok(whip >= 0.4 && whip >= even * 1.4, `the last 0.15 before the blow holds ${whip.toFixed(2)} of her hand's way (evenly ${even.toFixed(2)})`);
});

test('her chain has three cuts of its own, each telling where its cut begins, before its blow; the first two sweep opposite ways', () => {
  // (tools/hf/hero-cuts.py adds them; client/views.js plays cut1..cut3 by the cut's place in the chain)
  const g = readGlb(new URL('../assets/models/hero/blade.glb', import.meta.url).pathname);
  const cuts = JSON.parse(g.json.scenes[0].extras.cuts), across = {};
  for (const name of ['cut1', 'cut2', 'cut3']) {
    const anim = g.json.animations.find(a => a.name === name), c = cuts[name];
    assert.ok(anim && c, `her model has no ${name}, or no word of where it begins`);
    assert.ok(Math.abs(c.hit - AT) < 1e-6 && c.top > 0.1 && c.top < AT, `${name}: its cut begins at ${c.top}, its blow lands at ${c.hit}`);
    const len = Math.max(...anim.samplers.map(s => Math.max(...floats(g, s.input))));
    const hand = p => poseAt(g, name, cutTime(p, AT, { ...CUT, top: c.top }) * len).RightHand;
    across[name] = hand(AT + 0.05).x - hand(AT - 0.05).x; // (+: to her left)
  }
  assert.ok(across.cut1 * across.cut2 < 0, `the first two cuts sweep the same way (${across.cut1.toFixed(2)}, ${across.cut2.toFixed(2)} m)`);
});

await run();
