// The game's lines are not a language model's average:  node tools/slop-test.js [file of words ...]
// A line that could stand in any game (a wise saying, a moral at its end, «героиня» as a name, a sigh of dots, a
// thank-you «от всей семьи») reads as written by nobody; the owner reads it so at once. Each mark below is one such
// habit, in Russian, caught by its shape; a line is also short (a talk's line is read in two seconds on the screen).
// The files written to the voices' rules (VOICES.md) are listed in VOICED; a file joins the list once rewritten.
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const VOICED = [
  'client/hope-words.js',
  'client/side-words.js',
  'client/stop-words.js',
  'client/quest-view.js',
  'client/spec-view.js',
  'client/lore-words.js',
  'client/noob-words.js',
  'client/autobattle-words.js',
];
const MOST_WORDS = 15; // a line's words at most (a dash is no word); of a text of several sentences, a sentence's

// [the habit, its shape]
const SLOP = [
  ['a wise saying «X без Y — просто Z»', /\S+ без \S+\s*—\s*(просто|всего лишь|лишь)\b/i],
  ['a turn «это не X, а Y»', /\bэто не [^.!?]{1,40}, (а|это)\b/i],
  ['«героиня» as her name in a line', /(^|[,—]\s*)героин[яе]\s*[,.!]|,\s*героин[яе]\b/i],
  ['a reward that she «заслужила»', /заслужил/i],
  ['a sigh of dots', /\.\.\.|…/],
  ['a stock phrase', /не только словами|в долгу не останусь|береги себя|будь осторожн|будь начеку|смотри в оба|от всей семьи|спасибо, милая|пусть знают|работа не кончается|добро пожаловать/i],
  ['a moral at the end', /(вот что (главное|важно)|в этом и (есть )?смысл|ради (этого|таких) .{1,30} (мы|и) |ради чего)/i],
  ['a stock compliment', /больше, чем (ты )?думаешь|сильнее, чем выглядишь/i],
  ['a bare consent of one word («Сделаю.», «Отнесу.»)', /^\s*(сделаю|хорошо|ладно|поняла|понятно|будет( сделано)?|договорились|отнесу|принесу|найду|донесу|занесу|схожу|сбегаю|гляну|съезжу)[.!]?\s*$/i],
  ['a bare thank-you at the end', /(^|[.!?]\s+)спасибо( тебе)?[.!]?\s*$/i],
];

// sample numbers a task's line on the screen is made with (got, of: its count; far: m to its place; ready: the
// thing is found)
const SAMPLES = [{ got: 2, of: 5, far: 120, ready: false }, { got: 5, of: 5, far: 0, ready: true }];
/**
 * Every line a file of words says: [where, the line, a whole line (a talk's) or a text read by sentences (a journal's
 * note, a line on the screen)]. Read by the names each file exports: its people's lines with nothing to give, each
 * task's talks and lines, the elder's talks, the film, the journal, the lessons, the auto-battle's words.
 */
function linesOf(m) {
  /** @type {[string, string, boolean][]} */
  const out = [];
  const talk = (where, list) => list.forEach(([who, s]) => out.push([`${where} ${who}`, s, true]));
  const text = (where, s) => out.push([where, s, false]);
  for (const chats of [m.HOPE_CHAT, m.STOP_CHAT, m.CHAT])
    for (const [who, c] of Object.entries(chats || {})) Array.isArray(c) ? talk(`chat ${who}:`, c) : out.push([`chat ${who}`, c, true]);
  for (const k of ['EARLY', 'FULL']) if (typeof m[k] === 'string') out.push([k, m[k], true]);
  for (const tasks of [m.HOPE_TEXT, m.STOP_TEXT, m.SIDE_TEXT, m.TEXT])
    for (const [id, t] of Object.entries(tasks || {})) {
      text(`${id} title`, t.title);
      if (t.thing) text(`${id} thing`, t.thing);
      if (typeof t.line === 'function') for (const o of SAMPLES) text(`${id} line`, t.line(o));
      for (const k of ['offer', 'wait', 'done']) talk(`${id} ${k}`, t[k] || []);
    }
  for (const talks of [m.TALKS, m.OFFER]) for (const [id, list] of Object.entries(talks || {})) talk(id, list);
  for (const [shot, s] of m.INTRO || []) out.push([`film ${shot}`, s, true]);
  for (const [id, n] of Object.entries(m.NOTES_TEXT || {})) text(`note ${id}`, n.title), text(`note ${id}`, n.text);
  for (const [id, s] of Object.entries(m.QUEST_STORY || {})) text(`story ${id}`, s);
  for (const [id, l] of Object.entries(m.LESSON_TEXT || {})) for (const o of SAMPLES) text(`lesson ${id}`, l.title), text(`lesson ${id}`, l.line(o));
  if (m.noteOf && m.WHY && m.SAY) {
    for (const why of Object.keys(m.WHY)) text(`auto cant ${why}`, m.noteOf({ kind: 'cant', task: 'main:wolves', why }));
    for (const kind of ['focus', 'focusDone', 'focusDied', 'focusGone', ...Object.keys(m.SAY)]) text(`auto ${kind}`, m.noteOf({ kind, task: 'side:goat' }));
    for (const s of [{ mode: 'dead' }, { act: 'lesson', lesson: 'walk' }, { step: { key: 'side:goat', offer: true } }, { step: { key: 'side:goat', hand: true } }, { act: 'drive', to: 'Рыбачий' }, { act: 'walk', to: 'Рыбачий' }, { act: 'idle' }, { mode: 'flee' }, { left: 70 }])
      text('auto line', m.lineOf(/** @type {any} */ (s)));
  }
  return out;
}
const wordsOf = s => s.split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w)).length;

const files = process.argv.slice(2).length ? process.argv.slice(2) : VOICED;
let failed = 0;
for (const f of files) {
  const m = await import(pathToFileURL(path.resolve(f)).href), lines = linesOf(m), bad = [];
  for (const [where, s, whole] of lines) {
    for (const [habit, shape] of SLOP) if (shape.test(s)) bad.push(`${where}: ${habit}: «${s}»`);
    for (const part of whole ? [s] : s.split(/(?<=[.!?])\s+/)) {
      const words = wordsOf(part);
      if (words > MOST_WORDS) bad.push(`${where}: ${words} words (at most ${MOST_WORDS}): «${part}»`);
    }
  }
  try {
    assert.ok(lines.length > 0, `${f}: no lines found`);
    assert.equal(bad.length, 0, `${f}: ${bad.length} lines a model's average:\n       ${bad.join('\n       ')}`);
    console.log(`  ok  ${f}: ${lines.length} lines, none of a model's habits`);
  } catch (e) {
    failed++;
    console.log(`  FAIL  ${e.message}`);
  }
}
console.log(failed ? `${failed} failed` : 'all passed');
process.exitCode = failed ? 1 : 0;
