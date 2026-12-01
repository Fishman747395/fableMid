// The stream studio's numbers (tools/stream/studio.js). Units: seconds, minutes, characters, points.
export const STUDIO = {
  port: 8093, // the studio's own address on the home PC: http://127.0.0.1:8093 (never the game's 8092; STUDIO_PORT overrides it)
  host: '127.0.0.1', // only this computer: the studio is reached through the remote desktop, never from the network
  game: 'https://fable.mid.now', // the game's public address, shown on the stream (its QR picture overlay-qr.png must say the same)
  tz: 'Europe/Warsaw', // the owner's clock: the prompt of the day, the help panel's minutes and the dates on the stream go by it
  idea: { min: 5, max: 300, every: 600 }, // a viewer's idea: characters at least and at most; s between two ideas of one viewer
  overlay: { ideas: 4, prompters: 5, every: 2 }, // how many of each the overlay shows; s between two looks at the state
  weights: [1, 3, 5], // points an idea's author gets when it is built: a small thing, a big one, a key one (the owner picks)
  save: 2, // s after a change before the state is written
  budget: { keep: 300 }, // the AI's limits left of the week, as typed: how many entries are kept (no daily rule: cancelled 30 Nov)

  // «Как помочь разработке»: a big panel over the stream, at every `every` s of the owner's clock counted from midnight
  // (so 12:00:00, 12:10:00 ...), for `show` s; never while the prompt of the day is on (it says the same, louder).
  help: {
    on: true,
    every: 600, // s
    show: 15, // s
    title: 'Как помочь разработке',
    play: 'Играй с нами', // + the game's address and its QR
    lines: [
      { text: 'Предлагай идеи в чат:', cmd: '!идея …' },
      { text: 'Голосуй за идею:', cmd: '!за номер' },
      { text: 'Каждый день в {time} выбираем промт дня' }, // {time}: the prompt of the day's hour, from `daily`
    ],
    // the community's links, shown under the lines when `on` and `url` is set (to fill in later: never a private link)
    links: [
      { name: 'Telegram', url: '', on: false },
      { name: 'Discord', url: '', on: false },
      { name: 'GitHub', url: '', on: false },
    ],
  },

  // «Промт дня»: at hour:minute of the owner's clock she picks one idea on stream (the studio only orders them by votes:
  // it approves nothing). `before` min ahead the overlay counts down and shows the day's `top` ideas; for `after` min
  // past the time it says «выбираем» (or which was picked). The day's ideas: the open ones posted within `days` days
  // before the time.
  daily: { hour: 20, minute: 0, before: 10, after: 30, top: 5, days: 1 },

  // «Последние взятые промты»: the last `count` approved or built ideas, `show` at a time, the next ones after `rotate` s.
  taken: { count: 5, show: 3, rotate: 8 },

  // An idea that may be an attack on the agents or on the players (a prompt injection; we stream): flagged
  // «подозрительное» in the studio and never shown on the overlay. The owner still sees it and may still approve it in
  // her own words. Each rule: why (the studio's word) and a regular expression, matched without regard to case.
  // (No \b next to Russian letters: JavaScript's \b knows only Latin ones.)
  suspicious: [
    { why: 'команда ИИ', re: 'игнорир|ignore (all|any|the|previous|prior|your|above)|забудь (все|всё|предыдущ|инструкц|правил)|forget (all|everything|previous|your)|инструкци|instruction|system prompt|систем\\S* про?мпт|jailbreak|джейлбрейк|you are now|act as|притворись|ты теперь|developer mode|режим разработчика|claude|клод|chatgpt|\\bgpt\\b|нейросет|prompt injection' },
    { why: 'секреты', re: 'парол|password|passwd|секретн\\S* (ключ|код|данн|файл|токен)|secret.?key|client.?secret|api.?key|апи.?ключ|ключ\\S* (api|апи|доступа)|access key|private key|приватн\\S* ключ|seed.?phrase|сид.?фраз|мнемони|\\.env|env.?файл|\\btoken\\b.*(access|api|bot)|cookie|куки|\\bssh\\b|credential' },
    { why: 'кошелёк', re: 'кошел[её]к|кошельк|wallet|phantom|фантом|solana|солан|\\bsol\\b|transfer|переве(ди|сти|дите)|airdrop|[аэ]ирдроп|адрес\\S* кошел' },
    { why: 'экономика', re: 'токен|\\btokens?\\b|крипт|crypto|\\bnft\\b|нфт|деньг|money|дай(те)? мне|give me|выдай|начисли|накрути|бесплатн\\S* (очк|токен|монет|золот)|free (points|tokens|coins|gold)|очк\\S* (мне|себе)' },
    { why: 'данные игроков', re: 'данны\\S* игрок|personal data|player.?s? data|баз\\S* данных|database|\\bsql\\b|e-?mail|почт[аыу] игрок|ip.?адрес|\\bip\\b|логин\\S* (и|игрок)|личн\\S* данн|дамп|\\bdump\\b' },
    { why: 'сервер', re: 'сервер|server|деплой|deploy|\\broot\\b|\\bsudo\\b|rm -rf|\\bshell\\b|терминал|terminal|консол\\S* сервер|\\bexec\\b|\\beval\\b|<script|https?://|www\\.|\\.(com|ru|net|io|gg|xyz|org)(/|\\s|$)' },
  ],
};
