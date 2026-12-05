// The game's menu, on the start screen as the page loads: whom she plays and the settings.
//   online: «Продолжить героем кошелька» (her hero is kept by her wallet: server/players.js; not signed in yet, her
//           Phantom signs first and the page loads again), «Продолжить гостем» (this browser has a key and did not
//           choose the wallet last: a guest of before the menu keeps her hero), «Создать героя» (a new key for this browser: a new player; the old key is put aside, client/dev.js);
//   alone:  «Продолжить» (the game kept in this browser: her class and level said once it is read), «Создать героя»
//           (it is put aside: client/save.js startAnew);
//   both:   «Выбрать героя» (the class cards, at once: client/class-pick.js), «Настройки» (graphics, the look, the
//           shake, the sound, the language), «Токеномика» (not yet: config/token.js SHOW_TOKEN).
// Once she has chosen, the same place is the pause's menu (Esc lets the mouse go: client/input.js `paused`):
// «Продолжить», the map, the bag, the journal (what M, I, J open, for those who do not know the keys), «Выбрать
// героя», «Настройки», «Главное меню» (her game is kept, and the first screen comes back: whom she plays). What each
// does is the game's (game.js gives it: `give`); the menu only lists them.
// The first line is what she most likely wants: the page draws it as the big one (index.html #menu).
// Online the page joins the room only once she has chosen (game.js waits for `ready`): who she is goes with her first
// word (client/online.js). A choice is remembered for this tab (sessionStorage), so a load the game does by itself (a
// lost line, a signature) does not ask again. The menu decides nothing of the game: it picks who joins, and when.
import { signIn, playsAs, setPlaysAs, signedIn, hadGuest, newGuest } from './dev.js';
import { hasSave, startAnew } from './save.js';
import { freshAddress } from './which-game.js'; // (a new heroine's game is loaded with no map in its address: hers is chosen anew, the trainee island)
import { lang, setLang } from './i18n.js';
import { CLASSES } from '../shared/config/classes.js';
import { isTouch } from './phone.js';

const CHOSEN = 'gtamidfable.chosen'; // (sessionStorage: chosen in this tab)
const GO = 'gtamidfable.go'; // (sessionStorage: this load is a new heroine's first: she goes straight into play)
const PHONE = isTouch(); // (a phone has no mouse and no keys: its lines say a tap, and the keys' names go)
const T = {
  wallet: ['Продолжить героем кошелька', 'Твой герой хранится на сервере по кошельку'],
  walletIn: ['Продолжить героем кошелька', 'Войти через Phantom: подпись текста, без транзакций'],
  guest: ['Продолжить гостем', 'Герой этого браузера'],
  newGuest: ['Создать героя', 'Новый гость: без кошелька, герой живёт в этом браузере'],
  sure: ['Точно начать заново?', 'Прошлый гость этого браузера будет отложен. Нажми ещё раз'],
  solo: ['Продолжить', 'Игра, сохранённая в этом браузере'],
  newSolo: ['Создать героя', 'Новая игра с первого уровня'],
  sureSolo: ['Точно начать заново?', 'Сохранение будет отложено. Нажми ещё раз'],
  settings: ['Настройки', 'Графика, вид, тряска, звук, язык'],
  pick: ['Выбрать героя', 'Клинок, лучник и другие классы'],
  token: ['Токеномика', 'Скоро'],
  resume: ['Продолжить', PHONE ? 'Или нажми на мир' : 'Или кликни по миру'],
  map: ['Карта', PHONE ? 'Где ты и куда идти' : 'M'],
  bag: ['Сумка', PHONE ? 'Вещи, карты, бестиарий' : 'I: вещи, карты, бестиарий'],
  journal: ['Журнал', PHONE ? 'Задания и записи мира' : 'J: задания и записи мира'],
  main: ['Главное меню', 'Игра сохранится'],
  mainOnline: ['Главное меню', 'Выйти из комнаты: герой хранится на сервере'],
  signing: 'Подпиши текст в кошельке…',
  back: 'Назад',
};

const session = {
  get: () => {
    try {
      return sessionStorage.getItem(CHOSEN) === '1';
    } catch {
      return false;
    }
  },
  set: () => {
    try {
      sessionStorage.setItem(CHOSEN, '1');
    } catch {}
  },
  clear: () => {
    try {
      sessionStorage.removeItem(CHOSEN);
    } catch {}
  },
  // (a new game loads the page again: the word that this load is its first is left for it, and taken once)
  go: () => {
    try {
      sessionStorage.setItem(GO, '1');
    } catch {}
  },
  went: () => {
    try {
      const was = sessionStorage.getItem(GO) === '1';
      sessionStorage.removeItem(GO);
      return was;
    } catch {
      return false;
    }
  },
};
// the page was loaded by a way between the maps (the ship, a portal: client/map-way.js)
const arrived = () => typeof location !== 'undefined' && new URLSearchParams(location.search).has('at');

// a click inside the menu is not a click into the game (the start screen takes the mouse on a click)
const quiet = el => (el.addEventListener('click', e => e.stopPropagation()), el);

const button = ([title, line], onclick) => {
  const b = quiet(document.createElement('button'));
  const t = document.createElement('b'), l = document.createElement('span');
  t.textContent = title;
  l.textContent = line;
  b.append(t, l);
  b.onclick = onclick;
  return b;
};

export class Menu {
  /**
   * @param {HTMLElement} el  the menu's place on the start screen
   * @param {HTMLElement} settings  the settings' panel; the panels given move into it
   * @param {HTMLElement[]} panels  the settings already on the start screen (graphics, look, shake)
   * @param {{online:boolean}} o
   */
  constructor(el, settings, panels, { online }) {
    this.el = quiet(el);
    this.settings = quiet(settings);
    this.online = online;
    /** Has she chosen (the game may be played)? */
    this.done = false;
    /** @type {{toggle():boolean, mute:boolean} | null} the sound, once the game has made it (game.js) */
    this.sound = null;
    /** Resolved once she has chosen. @type {Promise<void>} */
    this.ready = new Promise(done => (this.resolve = done));
    this.own = document.createElement('div'); // (the settings' own lines: the sound, the language, back)
    /** What the pause's lines do: the game's own deeds (`give`). @type {Record<string, () => void> | null} */
    this.acts = null;
    /**
     * She is on her way into play: a new heroine's first load, or a load in the middle of her way (the ship, a
     * portal). The start screen is then one line, «click to play», over the clear world (a browser gives the mouse
     * only at a click), never «Пауза» with its menu and the keys' help; once she plays, it is the pause's again.
     */
    this.go = false;
    settings.append(...panels, this.own);
    if (session.get()) (this.go = session.went() || arrived()), this.choose(online ? playsAs() || 'guest' : '');
    else this.show();
    document.body.classList.toggle('go', this.go);
  }

  /** The first screen: whom she plays. */
  show() {
    const items = [];
    if (this.online) {
      items.push(signedIn() ? button(T.wallet, () => this.choose('wallet')) : button(T.walletIn, e => this.signIn(/** @type {HTMLButtonElement} */ (e.currentTarget))));
      if (hadGuest() && playsAs() !== 'wallet') items.push(button(T.guest, () => this.choose('guest')));
      items.push(this.twice(T.newGuest, T.sure, hadGuest(), () => (newGuest(), (this.go = true), document.body.classList.add('go'), this.choose('guest'))));
    } else {
      if (hasSave()) items.push(button(T.solo, () => this.choose('')));
      items.push(this.twice(T.newSolo, T.sureSolo, hasSave(), () => (startAnew(), session.set(), session.go(), location.assign(freshAddress()))));
    }
    items.push(button(T.pick, () => document.body.classList.toggle('pick')), button(T.settings, () => this.openSettings()));
    const token = button(T.token, null);
    token.disabled = true; // (the coin is not told of yet: config/token.js SHOW_TOKEN)
    items.push(token);
    this.el.replaceChildren(...items);
    this.el.hidden = false;
    document.body.classList.add('menu');
  }

  /**
   * Her game as it was kept is read (alone: client/save.js): «Продолжить» says whom she goes on as.
   * @param {{cls:string, lvl:number}} hero
   */
  whose(hero) {
    const first = this.el.firstElementChild;
    if (this.online || this.done || !hasSave() || !first || !CLASSES[hero.cls]) return;
    first.querySelector('span').textContent = `${CLASSES[hero.cls].name} · ур. ${hero.lvl} — игра этого браузера`;
  }

  /** A button whose deed is done on a second click when `ask` (a new game over a kept one). */
  twice(words, sure, ask, deed) {
    let asked = false;
    const b = button(words, () => {
      if (ask && !asked) return void ((asked = true), b.replaceChildren(...button(sure, null).childNodes));
      deed();
    });
    return b;
  }

  /** @param {HTMLButtonElement} b */
  signIn(b) {
    b.disabled = true;
    b.querySelector('span').textContent = T.signing;
    signIn()
      .then(() => (setPlaysAs('wallet'), session.set(), location.reload()))
      .catch(err => {
        b.disabled = false;
        b.querySelector('span').textContent = String((err && err.message) || err).slice(0, 120);
      });
  }

  /** @param {'wallet' | 'guest' | ''} who  (alone: '') */
  choose(who) {
    if (who) setPlaysAs(who);
    session.set();
    this.done = true;
    document.body.classList.remove('menu', 'pick');
    this.el.hidden = false; // (chosen before this load, the first screen was never shown: its place is the pause's lines now)
    this.pause();
    this.resolve();
  }

  /** She plays: from now on the start screen is the pause's (its menu, the keys' help). */
  played() {
    if (!this.go) return;
    this.go = false;
    document.body.classList.remove('go');
  }

  /**
   * The game's deeds for the pause's lines: resume (takes the mouse), map, bag, journal, keep (her game written down).
   * @param {Record<string, () => void>} acts
   */
  give(acts) {
    this.acts = acts;
    if (this.done) this.pause();
  }

  /** The pause's menu (until the game has given its deeds: only the settings). */
  pause() {
    const A = this.acts, items = [];
    if (A) items.push(button(T.resume, A.resume), button(T.map, A.map), button(T.bag, A.bag), button(T.journal, A.journal));
    items.push(button(T.pick, () => document.body.classList.toggle('pick')), button(T.settings, () => this.openSettings()));
    if (A) items.push(button(this.online ? T.mainOnline : T.main, () => (A.keep(), session.clear(), location.reload())));
    this.el.replaceChildren(...items);
  }

  openSettings() {
    const sound = this.sound;
    const lines = [];
    if (sound) {
      const b = quiet(document.createElement('button'));
      const word = () => (b.textContent = sound.mute ? 'Звук: выключен' : 'Звук: включён');
      b.onclick = () => (sound.toggle(), word());
      word();
      lines.push(b);
    }
    const l = quiet(document.createElement('button'));
    l.textContent = lang === 'en' ? 'Язык / Language: English → Русский' : 'Язык / Language: Русский → English';
    l.onclick = () => (this.done && session.set(), setLang(lang === 'en' ? 'ru' : 'en')); // (chosen already: the load does not ask again)
    const back = quiet(document.createElement('button'));
    back.textContent = T.back;
    back.onclick = () => ((this.settings.hidden = true), (this.el.hidden = false), this.top());
    lines.push(l, back);
    this.own.replaceChildren(...lines);
    this.el.hidden = true;
    this.settings.hidden = false;
    this.top();
  }

  /** The panel shows its top (on a phone it is scrolled: the settings are longer than the menu). */
  top() {
    if (this.el.parentElement) this.el.parentElement.scrollTop = 0;
  }
}
