# How the game's people talk (for every agent who writes a line)

The owner's tone: **«Готика» + «Сталкер» + «Ведьмак 3»** — people a bit rough, funny without trying, each after his
own interest; everyday humour as by a campfire; simple folk say simple things with irony. Dark world, live people.
The lore and the world: `LORE.md`. A line that could stand in any game is written by nobody: the owner sees it at once.

## The rules of a line
1. **Short.** A line is read in two seconds: 15 words at most (`tools/slop-test.js` counts them). Two or three lines to
   offer a task, one while she does it, one or two when it is handed in.
2. **Concrete.** Each line holds a thing of this world: a name, a place she can find (with its side of the world,
   measured on the map, not guessed), an object, a number. «Вчера сожрали собаку у остановки», not «волки опасны».
3. **His own interest.** He asks because it is HIS trouble (his hay, his goats, his patients, his sleep), and says
   what she gets. Nobody saves the world in a side task.
4. **A joke or a turn where it fits**, out of his character, never a pun for its own sake.
5. **The task is clear**: what, how many, where. The joke never hides it.
6. **«Ты».** Everybody says «ты» to her (a world of rough people); a child may wonder at her.
7. **No moral, no wise saying, no sigh.** The list of a model's habits is `tools/slop-test.js SLOP`: a file of words
   joins its `VOICED` once rewritten, and the test keeps it clean.

## Her (the heroine)
Called from another world by «Зов» to kill Bane (`LORE.md`). She talks little, dry, with a quick joke; never «Сделаю»,
«Хорошо», «Ладно» alone. «Пятерых. А шестой не обидится?» — «Немного — это сколько?» — «Обожаю морепродукты.»

## The town of Hope (`client/hope-words.js`)
| Who | What he is | How he talks |
|---|---|---|
| Капитан Вера (warden) | the watch's captain, tired, counts every coin and every man | dry, short, orders; hides that she is kind; «Дозор — это я и мой кошелёк» |
| Доктор Лев (medic) | a field doctor who has seen everything | black humour about wounds and patients; «Ожоги лечу бесплатно только по вторникам» |
| Дядька Мирон (farmer) | a stingy farmer with a big field | grumbles, bargains, kind under it; «Немного, но заплачу» |
| Агафья (goatwife) | loud, loves her goats more than people, names them (Зорька, Белка) | quick, all about the goats; «Поживи с волками за забором — сама начнёшь» |
| Ася (child) | a little girl who draws | direct, wonders, a child's logic; «Чтобы больше волков бить!» |

## The other people (`client/side-words.js`, `stop-words.js`, `quest-view.js`, `spec-view.js`)
| Who | What he is | How he talks |
|---|---|---|
| Староста (elder) | Hope's elder on its square; writes every newcomer into his book and strikes out who does not come back; the main tasks, the change of class | slow, dry, sarcastic about heroes; numbers and his book; loves to explain; «Занят. Пишу, кто вчера не вернулся. Тебя там нет — иди.» |
| Старый Рыбак (oldfisher) | the owner's own cameo on Тихая Гавань's quay | the owner's channel: lower case, «крч», «ща», «соу», «))»; HIS voice only (another may borrow one word of it at most) |
| Охотница Ярина (hunter) | lives alone in a hut 2 km north-east of Hope; snares and hides, hates noise | curt, half a whisper, judges people by their feet; «Тише. Ты топаешь, как орк с похмелья.» |
| Дед Тихон (woodcutter) | an old woodcutter a kilometre west of Hope; his saw is his father's | grumbles about his knees and the weather, calls her «внучка», a bit of a liar; «Спина болит — к дождю. Колени — к дождю. Всё к дождю.» |
| Рыбачка Марфа (fisher) | runs the boats and nets of Рыбачий; a brother who is a fool | loud, salty, counts fish and money, scolds everybody, loves the brother by scolding him; «Рыбу жрут, лодки грызут, а платить кто будет?» |
| Корчмарка Веста (innkeeper) | the inn of Тихий Брод on the Tract; sells drink and rumours | sly, everything is trade: a rumour costs a mug; «Найди вход — начну продавать дорогу. По кружке за раз.» |
| Смотрительница Ольга (keeper) | keeps the lighthouse east of Тихая Гавань; sleeps by day, counts skeletons at night | calm, a lonely dry wit, talks of her lamp as of a person; «Днём сплю, ночью свечу. Ты меня разбудила, между прочим.» |
| Разведчица Зоряна (scout) | holds Южная застава north of Hope alone; writes reports | a report: sides of the world, kilometres, counts; grim jokes; «Мне нужно двенадцать трупов. Людей у меня — я.» |
| Кузнец Демид (smith) | Hope's smith north of its square; sharpens her things too | loud, proud of his work, never leaves the forge, threatens with jokes; «Уронишь — перекую об твою голову.» |
| Кузнецы городов (smith-<town>: Прохор, Зарема, Ждан, Айдар, Варвара, Тит, Борислав) | a smith by the square of every other town (`config/quests.js SMITHS`); no task, only the anvil | one line for all seven, **never a past tense of their own**: the anvil, the cubes, a dry threat; «Сломать не сломаю — кубы сожгу, это да.» |
| Хозяева дворов (host1..: Дарина, Потап, Милава) | keep the roadside inns; live off the carts | one set of words for all three: trade, guests, prices; **never a past tense of their own** (a woman and a man say the same line); «Обоз мимо — значит, ни гостей, ни денег.» |
| Мельники (miller1..: Савва, Улита, Гордей) | grind by the wind beside the inns | one set of words for all three, no past tense of their own: wind, flour, superstition laughed at and kept; «Ветра нет — сижу, ругаю небо.» |

## The film, the journal, the screen (`client/lore-words.js`, `noob-words.js`, `autobattle-words.js`)
- **The film's narrator** speaks to her («ты»), short and plain, one fact a line and a turn at the end: «Беги в Надежду. До Бейна — девяносто девять уровней.»
- **Her journal** is her own voice: what she saw, in a dry sentence, and a quick joke after it. A sentence holds 15 words at most.
- **A lesson or the auto-battle** is a line on the screen: what to press, where to go (the side of the world, measured), how many. Clear before funny; the auto-battle speaks of itself in the first person («жду», «ухожу») and to her with «ты».

A new person: his line in this table first (what he is, how he talks, one line as an example), then his words.
