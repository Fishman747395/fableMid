// The developer, as in GTA MID: her wallet (Phantom) signs a text on the start screen, the server (dev-gate.js) checks
// the signature and keeps a session; whether the wallet of that session is the developer's is the server's to say, and
// it says only yes or no. The developer may be every class (the rest of the players: config/classes.js OPEN) and has
// the F8 replay (client/rec.js asks the same question with the same session).
// On the developer's own computer (node serve.js) she is the developer with no wallet: the session is a word, `local`.
// A signature moves nothing and costs nothing: no transaction is made. The wallet's address is not kept by the page.
export const SID = 'gtamidfable.sid'; // where this browser keeps its session (index.html gives it to rec.js too)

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
 * The start screen's line of the developer: a button to sign in; signed in, the page is loaded again (the game and the
 * F8 replay ask anew). @param {HTMLElement} el  the line @param {boolean} dev  she is the developer already
 */
export function devLine(el, dev) {
  if (dev) return void (el.textContent = 'Режим разработчика: открыты все герои и F8');
  const b = document.createElement('button');
  b.textContent = 'Я разработчик (Phantom)';
  b.onclick = e => {
    e.stopPropagation(); // (a click on the start screen takes the mouse and plays)
    b.disabled = true;
    b.textContent = 'Подпиши текст в кошельке…';
    signIn()
      .then(() => isDeveloper())
      .then(yes => {
        if (yes) return location.reload();
        b.textContent = 'Этот кошелёк не разработчика';
      })
      .catch(err => {
        b.disabled = false;
        b.textContent = String((err && err.message) || err).slice(0, 120);
      });
  };
  el.replaceChildren(b);
}
