// The developer, as in GTA MID: her wallet (Phantom) signs a text on the start screen, the server (dev-gate.js) checks
// the signature and keeps a session; whether the wallet of that session is the developer's is the server's to say, and
// it says only yes or no. The developer may be the classes of config/classes.js DEV_CLASSES (the players: OPEN) and has
// the F8 replay (client/rec.js asks the same question with the same session).
// On the developer's own computer (node serve.js) she is the developer with no wallet: the session is a word, `local`.
// A signature moves nothing and costs nothing: no transaction is made. The wallet's address is not kept by the page.
// Every player may sign in so (her progress online is then kept by her wallet: server/players.js); the server says
// yes to the developer's wallet only. Without a wallet she is this browser's own random key (playerKey).
export const SID = 'gtamidfable.sid'; // where this browser keeps its session (index.html gives it to rec.js too)
const KEY = 'gtamidfable.key'; // this browser's own key: who she is online with no wallet

const store = {
  get: () => {
    try {
      return localStorage.getItem(SID) || '';
    } catch {
      return '';
    }
  },
  set: v => {
    try {
      localStorage.setItem(SID, v);
    } catch {} // (a browser that keeps nothing: she signs again next time)
  },
};
/** This browser's session (of her wallet, or the word `local`), for the server's questions. */
export const session = () => store.get();

/**
 * This browser's own key: a random word made once and kept, by which the server knows her online when she has not
 * signed in with a wallet (a secret of hers, as a session is: whoever has it plays as her). '' if nothing is kept.
 */
export function playerKey() {
  try {
    let k = localStorage.getItem(KEY) || '';
    if (!/^[A-Za-z0-9_-]{20,64}$/.test(k)) {
      k = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(24)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      localStorage.setItem(KEY, k);
    }
    return k;
  } catch {
    return '';
  }
}

// Who she plays as online, chosen in the menu (client/menu.js): her wallet's hero ('wallet'), or a guest, who is this
// browser's own key ('guest'). Kept in this browser; '' until she first chooses.
const AS = 'gtamidfable.as';
const keep = (k, v) => {
  try {
    localStorage.setItem(k, v);
  } catch {}
};
const read = k => {
  try {
    return localStorage.getItem(k) || '';
  } catch {
    return '';
  }
};
/** Who she plays as online: 'wallet', 'guest', or '' (not chosen yet). */
export const playsAs = () => {
  const a = read(AS);
  return a === 'wallet' || a === 'guest' ? a : '';
};
/** @param {'wallet' | 'guest'} a */
export const setPlaysAs = a => keep(AS, a);
/** Has she signed in with a wallet in this browser (a session that is not the developer's own computer's word)? */
export const signedIn = () => !!store.get() && store.get() !== 'local';
/** Has this browser played as a guest before (it has a key)? */
export const hadGuest = () => /^[A-Za-z0-9_-]{20,64}$/.test(read(KEY));
/**
 * A new guest: this browser gets a new key, so online she is a new player. The old key is not thrown away but kept
 * aside (KEY.prev: one, the last), for the guest's record on the server is reachable only by it (players' data).
 */
export function newGuest() {
  const old = read(KEY);
  if (old) keep(KEY + '.prev', old);
  try {
    localStorage.removeItem(KEY);
  } catch {}
  playerKey();
  setPlaysAs('guest');
}
/** The session the server is told online: her wallet's only when she plays as her wallet's hero. */
export const sessionToPlay = () => (playsAs() === 'guest' ? '' : session());

const post = (path, body) =>
  fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), cache: 'no-store' }).then(r => r.json());

/** Is she the developer? Asked once, at the start. No server to ask (the page's test): no. */
export async function isDeveloper() {
  try {
    return !!(await post('auth/adm', { sid: store.get() || 'local' })).adm;
  } catch {
    return false;
  }
}

// Phantom: its own key first (it puts window.solana there as well)
const phantom = () => {
  const w = /** @type {any} */ (globalThis);
  const p = (w.phantom && w.phantom.solana) || w.solana;
  return p && typeof p.signMessage === 'function' ? p : null;
};

/** Her wallet signs the server's text; the session it gives is kept. Throws with words for the screen. */
export async function signIn() {
  const p = phantom();
  if (!p) throw new Error('Кошелёк Phantom не найден: поставь его (phantom.app) и обнови страницу');
  const r = await p.connect();
  const addr = String((r && r.publicKey) || p.publicKey);
  const n = await post('auth/nonce', { addr });
  if (!n.nonce) throw new Error('Сервер не дал код для подписи');
  const signed = await p.signMessage(new TextEncoder().encode(n.text), 'utf8'), bytes = signed.signature || signed;
  const sig = btoa(String.fromCharCode(...new Uint8Array(bytes)));
  const v = await post('auth/verify', { addr, nonce: n.nonce, sig });
  if (!v.sid) throw new Error('Подпись не принята');
  store.set(v.sid);
}

/**
 * The start screen's line of the wallet: a button to sign in (a player: her progress online is kept by her wallet; the
 * developer: her mode); signed in, the page is loaded again (the game, the game online and the F8 replay ask anew).
 * @param {HTMLElement} el  the line @param {boolean} dev  she is the developer already
 */
export function devLine(el, dev) {
  if (dev) return void (el.textContent = 'Режим разработчика: открыты все герои и F8; PageUp/PageDown — уровень (Shift — по 10)');
  const b = document.createElement('button');
  b.textContent = 'Войти кошельком (Phantom)';
  b.onclick = e => {
    e.stopPropagation(); // (a click on the start screen takes the mouse and plays)
    b.disabled = true;
    b.textContent = 'Подпиши текст в кошельке…';
    signIn()
      .then(() => location.reload())
      .catch(err => {
        b.disabled = false;
        b.textContent = String((err && err.message) || err).slice(0, 120);
      });
  };
  el.replaceChildren(b);
}
