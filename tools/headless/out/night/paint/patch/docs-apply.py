# The docs of the painted look, put in on the device: exact inserts, each anchor there once (else nothing of that file is written).
import sys
ROOT = sys.argv[1]
def edit(p, pairs):
    raw = open(f'{ROOT}/{p}', 'rb').read(); crlf = b'\r\n' in raw
    s = raw.decode('utf-8').replace('\r\n', '\n')
    for a, b in pairs:
        if s.count(a) != 1:
            print(f'NOT EDITED {p}: {s.count(a)} times: {a[:70]!r}'); return
    for a, b in pairs:
        s = s.replace(a, b)
    if crlf: s = s.replace('\n', '\r\n')
    open(f'{ROOT}/{p}', 'wb').write(s.encode('utf-8'))
    print('edited', p)
plan = open(f'{ROOT}/tools/headless/out/night/paint/patch/plan-section.md', encoding='utf-8').read()
edit('PLAN.md', [('\n## The day goes round (15 Nov, night)', '\n' + plan + '## The day goes round (15 Nov, night)')])
edit('README.md', [
("""  day-clock.js       какой сейчас час для картинки""",
"""  paint.js           «рисованный» вид (Средняя, Высокая, Ультра): мягкий свет (солнце заходит за край предмета, в тени —
                     свет неба: тень цветная, а не серая), тёплый отражённый свет в золотой час, контур и ночная
                     подсветка героини, вода отражает небо (рябь, блик солнца)
  clouds.js          большие кучевые облака у горизонта: карточки, повёрнутые к камере; облако рисует шейдер из клубов-шаров
                     (белый верх, светло-голубая тень и плоское дно, золото на закате, кайма против солнца); один вызов отрисовки
  grass.js           трава на ветру: пучки травинок вокруг камеры (густо вблизи, реже дальше), только на газонах, в парках
                     и на лугах, не на дорогах, тротуарах, путях и воде; ветер — бегущая волна в шейдере; у корня цвет земли
  day-clock.js       какой сейчас час для картинки"""),
("""  node tools/look-test.js         7 тестов «Картинки»: «Как было» не трогает ни шейдеры, ни свет, ни час дня и ничего не добавляет;""",
"""  node tools/look-test.js         8 тестов «Картинки» (восьмой — рисованный вид: облака, где растёт трава и где её нет — ни на
                                  дороге, ни на тротуаре, — вода, контур героини; у «Как было» ничего этого нет);
                                  «Как было» не трогает ни шейдеры, ни свет, ни час дня и ничего не добавляет;"""),
("""## Решения и почему
""",
"""## Решения и почему

- **Рисованный вид («аниме-город», как в фильмах Ghibli) без единого нового шейдера посреди игры.** Облака —
  нарисованные карточки (два треугольника на облако, все — один вызов отрисовки): плоский шум неба у горизонта даёт
  полосы, а не башни облаков, а настоящий объём лучами стоил бы в разы дороже всей картинки. Трава — пучки в буферах,
  которые едут вместе с камерой: уходящая клетка переписывается на новом месте, в игре ничего не создаётся и не
  освобождается, а густота и ветер считаются в шейдере. Мягкий свет и цветные тени вписаны в текст шейдеров three.js
  один раз при загрузке. Смена часа меняет только числа. Картинки «до | после»: `tools/headless/out/night/paint/`
  (`sheet-12.jpg`, `sheet-18_5.jpg`; делаются `paint-shots.mjs` и `paint-sheet.py`). «Как было» не изменилось ни на пиксель.
"""),
])
edit('CLAUDE.md', [
("""→ `node tools/look-test.js` → pictures: `tools/headless/look-shots.mjs` with `LOOK=`, and `pixel-diff.py` against a run without the change: `low` must stay identical.""",
"""→ `node tools/look-test.js` → pictures: `tools/headless/look-shots.mjs` with `LOOK=`, and `pixel-diff.py` against a run without the change: `low` must stay identical. The painted look (`paint`: soft light, clouds, grass in the wind, water) is `client/paint.js`, `clouds.js`, `grass.js`: made with the game, the hour moves only their uniforms; before/after: `paint-shots.mjs` + `paint-sheet.py`."""),
])
