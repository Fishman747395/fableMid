// The words of the trainee island's lessons (shared/noob.js; config/noob.js LESSONS): each lesson's title and line,
// and the line of the F key by its chest and on its pier. Words only: client/noob-view.js shows them, the HUD's hint too.
import { NOOB } from '../shared/config/noob.js';
import { isTouch } from './phone.js';

// (a phone has no keys to name: its buttons' names instead, client/touch.js — «Удар», «Рывок», «Действие» is F;
// «Машина» (C) and taming under «Ещё», the bag in ☰'s menu; the spell's button wears the mark ПКМ)
const ph = isTouch();

// what each lesson says: its title and its line (got, of: its count, of 0: not counted on this page (online the
// server counts: shared/noob.js mirror); far: m to its place). A side of the world: from the lesson before's place
export const LESSON_TEXT = {
  walk: { title: 'Первые шаги', line: ({ far }) => `${ph ? 'Добеги до площадки с манекенами, она к северо-западу. Левый палец — идти, правый — осмотреться' : 'Добеги до площадки с манекенами, она к северо-западу. WASD — идти, Shift — бег, мышь — осмотреться'}${far ? ` · ${far} м` : ''}` },
  strike: { title: 'Удар', line: ({ got, of }) => `${ph ? 'Врежь манекену кнопкой «Удар»' : 'Врежь манекену левой кнопкой мыши'}${of ? `: ${got} из ${of}` : ''}` },
  spell: { title: 'Заклинание', line: () => (ph ? 'Примени заклинание: кнопка с меткой ПКМ. Манекен потерпит' : 'Примени заклинание: правая кнопка мыши. Манекен потерпит') },
  dash: { title: 'Рывок', line: () => (ph ? 'Сделай рывок: кнопка «Рывок». В рывке тебя не ранят' : 'Сделай рывок: Q. В рывке тебя не ранят') },
  hunt: { title: 'Первая охота', line: ({ got, of, far }) => `Убей скелетов на лугу, к юго-западу от площадки${of ? `: ${got} из ${of}` : ''}${far ? ` · ${far} м` : ''}` },
  chest: { title: 'Сундук', line: ({ far }) => `${ph ? 'Сундук у старой стены, к юго-западу от луга. Открой его: «Действие»' : 'Сундук у старой стены, к юго-западу от луга. Открой его: F'}${far ? ` · ${far} м` : ''}` },
  wear: { title: 'Сумка', line: () => (ph ? 'Открой сумку (☰ → Сумка) и надень клинок из сундука' : 'Открой сумку (I) и надень клинок из сундука') },
  pet: { title: 'Питомец', line: ({ far }) => `${ph ? 'Волки на поляне к западу от сундука. Приручи одного: «Ещё» → «Приручить» рядом с ним, стоя на месте, потом убей. Не вышло — ещё раз' : 'Волки на поляне к западу от сундука. Приручи одного: T рядом с ним, стоя на месте, потом убей. Не вышло — ещё раз'}${far ? ` · ${far} м` : ''}` },
  drive: { title: 'Машина', line: ({ far }) => `${ph ? 'Вызови машину: «Ещё» → «Машина». Сядь за руль («Действие») и доедь по кольцу до лагеря орков' : 'Вызови машину: C. Сядь за руль (F) и доедь по кольцу до лагеря орков'}${far ? ` · ${far} м` : ''}` },
  camp: { title: 'Лагерь орков', line: ({ got, of }) => `Убей орков в лагере${of ? `: ${got} из ${of}` : ''}` },
  boss: { title: NOOB.boss, line: ({ far }) => `Холм к западу от лагеря орков: поднимись и свали хозяина острова${far ? ` · ${far} м` : ''}` },
  ship: { title: 'В путь', line: ({ far }) => `${ph ? 'Причал на севере острова, под холмом. Поднимись на корабль: «Действие»' : 'Причал на севере острова, под холмом. Поднимись на корабль: F'}${far ? ` · ${far} м` : ''}` },
};
const HINT = ph ? { chest: '«Действие» — открыть сундук', ship: '«Действие» — подняться на корабль' } : { chest: 'F — открыть сундук', ship: 'F — подняться на корабль' };
/** The line of the F key by the lessons' chest or on the pier, or ''. @param {import('../shared/sim.js').Sim} sim */
export const noobHint = sim => HINT[sim.noob.canUse()] || '';
