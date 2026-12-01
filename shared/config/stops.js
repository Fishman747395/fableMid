// The stops of the first zone (the generator sets them and their lanes: config/worldgen.js STOPS, worldgen/stops.js;
// the island lays what stands at each: shared/island-stops.js). Units: metres.
//   d        m from the lane's end on to the middle of what stands there, by the stop's kind (the lane ends at its yard)
//   camp     a camp's pack: its kind by its land (the land's own creatures of its levels: orcs where the orcs live, in
//            Берег Надежды a wolves' den; `kind`: any other land's), how many of them a host's task asks for, m from the
//            lane's end to its home. (Orcs of level 3 by the start made the main task «50 orcs» a farm of the first camp:
//            tools/pace-bot.js measured level 10 at 45 min instead of 29.)
//   link     m: a host's tasks send her to the nearest stop of each other kind within this far
//   hosts    how many inns have a host with tasks (config/quests.js: the first so many along the roads, from the start)
//   words    what a kind is called on the map (M)
//   names    the stops' names by kind, in turn along the roads
export const STOP = {
  d: { inn: 21, keep: 22, tower: 15, shrine: 18, mill: 19 },
  camp: { kinds: { hope: 'wolf', meadows: 'orc', desert: 'predator', woods: 'nightmare' }, kind: 'orc', kill: 3, off: 28 },
  link: 9000, hosts: 3,
  kit: { inn: 'stop-inn', ruin: 'stop-keep', tower: 'stop-tower', shrine: 'stop-shrine', mill: 'stop-mill' },
  as: { inn: 'inn', camp: 'camp', ruin: 'keep', tower: 'tower', shrine: 'shrine', mill: 'mill' }, // a generator's kind → the word in a stop's key ('inn-1', 'keep-2')
  words: { inn: 'Постоялый двор', camp: 'Разбойничий стан', den: 'Волчье логово', keep: 'Руины на холме', tower: 'Дозорная вышка', shrine: 'Каменный круг', mill: 'Мельница' },
  names: {
    inn: ['Двор «Тёплый очаг»', 'Двор «Хромой гусь»', 'Двор «Три подковы»', 'Двор «Медовый ковш»', 'Двор «Усталый конь»', 'Двор «Золотой колос»', 'Двор «Сытый странник»', 'Двор «Белый филин»', 'Двор «Дальняя верста»', 'Двор «Старый дуб»'],
    camp: ['Стан Кривого Клыка', 'Стан Рваного Уха', 'Стан Чёрной Лапы', 'Стан Гнилого Зуба', 'Стан Ржавого Топора', 'Стан Битой Морды', 'Стан Серой Шкуры', 'Стан Косого Глаза', 'Стан Жжёной Бороды', 'Стан Тупого Ножа', 'Стан Кислой Рожи', 'Стан Драной Спины', 'Стан Мокрого Носа', 'Стан Колотого Щита'],
    den: ['Волчий яр', 'Серая балка', 'Логово Одноухого', 'Костяной овраг', 'Волчья падь', 'Логово Седой', 'Воющий лог', 'Тёмная балка', 'Логово Хромого', 'Волчий камень'],
    keep: ['Руины Сторожевой', 'Руины Вороньей башни', 'Руины Старого острога', 'Руины Ветреной', 'Руины Забытой заставы', 'Руины Лисьей горки', 'Руины Княжьего двора', 'Руины Седой башни'],
    tower: ['Вышка «Орлиный глаз»', 'Вышка «Дальний дозор»', 'Вышка «Ветряная»', 'Вышка «Журавль»', 'Вышка «Тихая стража»', 'Вышка «Сокол»'],
    shrine: ['Круг Семи камней', 'Круг Тихого ветра', 'Круг Первой росы', 'Круг Старых богов', 'Круг Долгой тени', 'Круг Белого мха', 'Круг Полуденный', 'Круг Журавлиный', 'Круг Закатный', 'Круг Медвежий'],
    mill: ['Мельница Прохора', 'Мельница у оврага', 'Мельница Вдовья', 'Мельница на ветру', 'Мельница Кривая', 'Мельница Новая', 'Мельница Дальняя', 'Мельница Савельева', 'Мельница Белая', 'Мельница Старая'],
  },
};
