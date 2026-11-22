// F6's clip (client/clip.js): which part of the game's picture goes into the vertical video, and how the prompt's words
// are laid into lines. The recording itself needs a browser: it is looked at in the game.
import assert from 'node:assert/strict';
import { cropOf, wrap, CLIP } from '../client/clip.js';

let passed = 0;
const test = (name, fn) => (fn(), passed++, console.log('  ok ', name));

test('a wide screen gives the middle of it, its whole height, in the picture\'s shape', () => {
  const ph = CLIP.h - CLIP.top - CLIP.bottom, c = cropOf(2560, 1440, CLIP.w, ph);
  assert.equal(c.sh, 1440);
  assert.equal(c.sy, 0);
  assert.ok(Math.abs(c.sw / c.sh - CLIP.w / ph) < 0.002, 'not the picture\'s shape');
  assert.equal(c.sx, Math.round((2560 - c.sw) / 2), 'not the middle');
});

test('a narrow screen gives its whole width, the middle of its height', () => {
  const c = cropOf(400, 1600, 720, 860);
  assert.equal(c.sw, 400);
  assert.equal(c.sx, 0);
  assert.equal(c.sy, Math.round((1600 - c.sh) / 2));
});

test('the prompt\'s words go into lines no wider than the band; too many are cut with «…»', () => {
  const width = s => s.length * 10; // (a letter 10 px)
  assert.deepEqual(wrap('сундуки на крышах города', width, 120, 3), ['сундуки на', 'крышах', 'города']);
  const many = wrap('раз два три четыре пять шесть семь восемь девять десять', width, 100, 2);
  assert.equal(many.length, 2);
  assert.ok(many[1].endsWith('…') && width(many[1]) <= 100, many[1]);
  assert.deepEqual(wrap('одноооооооооооооооочень', width, 50, 2), ['одноооооооооооооооочень'], 'a word longer than the band stays whole on its own line');
  assert.deepEqual(wrap('', width, 100, 2), []);
});

console.log(`\nall ${passed} passed`);
