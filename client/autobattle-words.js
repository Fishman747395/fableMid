// The words of the auto-battle (client/autobattle.js shows them): the line of what it is at, a task's title, why it
// leaves a task, what it tells among the news. Fetched with its play, the first time it is turned on (the island's
// start carries only what it says before that). The Sim says only what and which (shared/autobattle.js status, notes).
import { TEXT as MAIN } from './quest-view.js';
import { SIDE_TEXT } from './side-words.js';
import { LESSON_TEXT } from './noob-words.js';

const mmss = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s) % 60).padStart(2, '0')}`; // (as online.js clockOf: that module brings three.js)
// what it tells (shared/autobattle.js say: its notes' kinds)
export const SAY = {
  fell: 'Автобой: ты пала — ищу место потише',
  away: 'Автобой: рядом босс — ухожу, его только сама',
  focusOff: 'Автобой: задание отпущено, дальше обычный автобой',
  dungeon: 'В подземелье автобой не ходит: только сама',
  // (the farm zone painted on the map: shared/autobattle-zone.js)
  zone: 'Автобой: фарм только в зоне с карты — без заданий и переездов',
  zoneOff: 'Автобой: зона стёрта, дальше обычный автобой',
  zoneNone: 'Автобой: в зоне нет существ тебе по силам — жду здесь',
  zoneSmall: 'Автобой: зона мала — существа возвращаются, только когда ты далеко от их места; закрась пошире',
  zoneWay: 'Автобой: не нашла дороги в зону — пробую ещё; подойди ближе сама',
};
// why a task is left (shared/autobattle-tasks.js giveUp; the lessons by hand: shared/autobattle.js BY_HAND)
export const WHY = {
  way: 'не нашла туда дороги', land: 'эта земля ещё закрыта', ring: 'это у портала', window: 'это делается в окне — сама',
  zone: 'сейчас только фарм в зоне: сотри её на карте', boss: 'это босс — только сама', map: 'это путь на другую карту — сама', none: 'нужных тварей рядом нет', sort: 'такое автобой не умеет', gone: 'этого задания уже нет',
};

/** A task's title, by its key ('main:wolves', 'side:goat', 'lesson:wear', 'spec:way'). */
export function titleOf(key) {
  const [kind, id] = key.split(':');
  const t = kind === 'main' ? MAIN[id] : kind === 'side' ? SIDE_TEXT[id] : kind === 'lesson' ? LESSON_TEXT[id] : null;
  return t ? t.title : kind === 'spec' ? 'Смена класса' : id;
}

/**
 * The line of what it is at, from its state (shared/autobattle.js status).
 * @param {ReturnType<import('../shared/autobattle.js').AutoBattle['status']>} s
 */
export function lineOf(s) {
  if (s.mode === 'dead') return 'Автобой: жду, пока ты встанешь';
  if (s.act === 'lesson') return `Автобой: урок «${titleOf('lesson:' + s.lesson)}»`;
  if (s.step) return s.step.offer ? `Автобой: беру задание «${titleOf(s.step.key)}»` : s.step.hand ? `Автобой: сдаю задание «${titleOf(s.step.key)}»` : `Автобой: задание «${titleOf(s.step.key)}»`;
  if (s.zone) return s.act === 'drive' ? 'Автобой: еду в зону фарма' : s.act === 'walk' ? 'Автобой: иду на место в зоне фарма' : s.act === 'idle' ? 'Автобой: в зоне пусто, жду' : s.mode === 'flee' ? 'Автобой: отступаю' : 'Автобой: фарм в зоне';
  if (s.act === 'drive') return s.to ? `Автобой: еду к месту «${s.to}»` : 'Автобой: выбираю, куда ехать';
  if (s.act === 'walk') return `Автобой: иду к месту «${s.to}»`;
  if (s.act === 'forge') return 'Автобой: кубы есть — иду к кузнецу точить надетое';
  if (s.act === 'idle') return 'Автобой: тут пусто, жду';
  if (s.mode === 'flee') return 'Автобой: отступаю';
  return `Автобой: охота · ${mmss(s.left)} до переезда`;
}

/** A note of its (shared/autobattle.js notes) in words for the news; '': none. @param {{kind:string, task?:string, why?:string}} o */
export function noteOf(o) {
  const t = o.task ? titleOf(o.task) : '';
  if (o.kind === 'cant') return `Автобой: «${t}» — ${WHY[o.why] || o.why}`;
  if (o.kind === 'focus') return `Автобой: делаю задание «${t}»`;
  if (o.kind === 'focusDone') return `Автобой: задание «${t}» выполнено, дальше обычный автобой`;
  if (o.kind === 'focusDied') return `Автобой: ты пала на задании «${t}» — снимаю его, дальше обычный автобой`;
  if (o.kind === 'focusGone') return `Автобой: задания «${t}» больше нет`;
  return SAY[o.kind] || '';
}
