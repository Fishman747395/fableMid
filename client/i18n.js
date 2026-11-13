// GTAMID in two languages. The game's code stays Russian; with English on, this module turns what the player sees into English as it appears:
//   - the page: every text node and the placeholder / title / alt of the elements (a MutationObserver: the HUD, the phone, the menu, the
//     notes of the server — whatever the code writes, whenever it writes it);
//   - the canvases: fillText / strokeText (the minimap and the big map, the signs and billboards drawn into textures, the names over heads).
// The words are client/i18n-en.js (made by tools/i18n from the code's own strings): a piece is found as it is, or as a template with its
// holes ({0}: a number, a name — translated in turn), or, failing both, its known phrases are replaced inside it. A player's own chat line
// is never touched. The language: ?lang=en|ru, then this browser's choice (the menu's «Язык / Language»), then the browser's language
// (Russian, Ukrainian, Belarusian, Kazakh — Russian; anything else — English). A switch reloads the page (the textures are made once).
import EN from './i18n-en.js';

const KEY = 'gtamid.lang';
const CY = /[А-Яа-яЁё]/;
const pick = () => {
  try {
    const q = new URLSearchParams(location.search).get('lang');
    if (q === 'en' || q === 'ru') return q;
    const s = localStorage.getItem(KEY);
    if (s === 'en' || s === 'ru') return s;
  } catch {}
  return /^(ru|uk|be|kk)\b/i.test((navigator.languages && navigator.languages[0]) || navigator.language || '') ? 'ru' : 'en';
};
export const lang = typeof document === 'undefined' ? ((globalThis.process && process.env && process.env.I18N_LANG) || 'ru') : pick(); // (node: the tests, I18N_LANG=en)
export function setLang(l) {
  try {
    localStorage.setItem(KEY, l === 'en' ? 'en' : 'ru');
  } catch {}
  const u = new URL(location.href);
  u.searchParams.delete('lang');
  location.href = u.toString();
}

// ---------- the dictionary, ready to look things up ----------
const exact = new Map(Object.entries(EN.exact));
// a piece the code wrote with its separator («АЗС ·», «, в гонках»): known without it too («АЗС», «в гонках»)
const EDGE = /^[\s·:,—]+|[\s·:,—]+$/g;
for (const [k, v] of [...exact]) {
  const k2 = k.replace(EDGE, '');
  if (k2 && k2 !== k && CY.test(k2) && !exact.has(k2)) exact.set(k2, v.replace(EDGE, ''));
}
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const HOLE = /\{(\d+|[a-z]+)\}/g;
// templates: the most literal text first (a pattern with more fixed words is the surer one)
// (two holes side by side, «{0}{1}», cannot be told apart in the text: they become one, if the English keeps them side by side too)
const glue = ([ru, en]) => {
  for (let m; (m = /\{(\w+)\}\{(\w+)\}/.exec(ru)); ) {
    const pair = m[0];
    if (!en.includes(pair)) break;
    ru = ru.replace(pair, '{' + m[1] + '}');
    en = en.replace(pair, '{' + m[1] + '}');
  }
  return [ru, en];
};
const tpls = EN.tpl
  .map(glue)
  .map(([ru, en]) => {
    const names = [];
    const parts = ru.split(HOLE);
    let re = '^';
    parts.forEach((p, i) => {
      if (i % 2) {
        names.push(p);
        re += '(.*?)';
      } else re += esc(p);
    });
    return { re: new RegExp(re + '$'), names, en, w: ru.replace(HOLE, '').length };
  })
  .sort((a, b) => b.w - a.w);
// phrases inside a longer text: the known pieces of 4+ letters, the longest first, as whole words
const phraseKeys = [...exact.keys()].filter(k => k.length >= 4 && CY.test(k)).sort((a, b) => b.length - a.length);
// (a word-bound only where the piece starts or ends with a letter: «военная база «» is followed by the base's name)
const bound = k => (CY.test(k[0]) ? '(?<![А-Яа-яЁё])' : '') + esc(k) + (CY.test(k[k.length - 1]) ? '(?![А-Яа-яЁё])' : '');
const phraseRe = phraseKeys.length ? new RegExp(phraseKeys.map(bound).join('|'), 'gi') : null;

// the same pieces in another case («огненный шар» in a sentence, «Огненный шар» as a name): found, the first letter as in the original
const lower = new Map();
for (const [k, v] of exact) if (!lower.has(k.toLowerCase())) lower.set(k.toLowerCase(), v);
const small = c => c === c.toLowerCase() && c !== c.toUpperCase();
const caps = s => s.length > 1 && s === s.toUpperCase() && s !== s.toLowerCase();
const likeCase = (src, en) => (caps(src) ? en.toUpperCase() : small(src[0]) && !small(en[0]) && !/^[A-Z]{2}/.test(en) ? en[0].toLowerCase() + en.slice(1) : en);
// the units after a number («429 м», «12 с», «90 км/ч»)
const UNITS = { 'км/ч': 'km/h', км: 'km', м: 'm', с: 's', сек: 's', мин: 'min', ч: 'h', 'дн.': 'd.', дн: 'd', 'ур.': 'lv.', шт: 'pcs' };
const unitRe = /(\d)(\s?)(км\/ч|км|мин|сек|дн\.|дн|ур\.|шт|м|с|ч)(?![А-Яа-яЁё])/g;
const word = k => {
  const e = exact.get(k);
  if (e != null) return e;
  const l = lower.get(k.toLowerCase());
  return l != null ? likeCase(k, l) : k;
};
const cache = new Map();
function core(s, depth) {
  const hit = exact.get(s);
  if (hit != null) return hit;
  const low = lower.get(s.toLowerCase());
  if (low != null) return likeCase(s, low);
  if (depth < 4) {
    for (const T of tpls) {
      const m = T.re.exec(s);
      if (!m) continue;
      const val = {};
      T.names.forEach((n, i) => (val[n] = CY.test(m[i + 1]) ? core(m[i + 1].trim(), depth + 1) : m[i + 1]));
      return T.en.replace(HOLE, (_, n) => (val[n] != null ? val[n] : ''));
    }
    // a piece glued to its neighbours by the page: « · » / «, » / «: » round it, or several pieces joined by « · »
    const ends = /^([\s·:,—]*)(.*?)([\s·:,—]*)$/.exec(s);
    if (ends && (ends[1] || ends[3]) && ends[2] && ends[2] !== s) return ends[1] + core(ends[2], depth + 1) + ends[3];
    if (s.includes(' · ')) return s.split(' · ').map(p => (CY.test(p) ? core(p, depth + 1) : p)).join(' · ');
  }
  let r = phraseRe ? s.replace(phraseRe, word) : s;
  if (CY.test(r)) r = r.replace(unitRe, (_, d, sp, u) => d + sp + UNITS[u]);
  return r;
}
// what is still Russian after all that (the console: __i18nMiss) — the dictionary's gaps
const miss = new Set();
if (typeof window !== 'undefined') window.__i18nMiss = miss;
// one piece of text in English (its spaces round it kept)
export function t(s) {
  if (lang !== 'en' || typeof s !== 'string' || !CY.test(s)) return s;
  let r = cache.get(s);
  if (r != null) return r;
  const lead = s.match(/^\s*/)[0], trail = s.length > lead.length ? s.match(/\s*$/)[0] : '';
  const body = s.trim();
  // a text of several lines (the page's own paragraphs): line by line, its line breaks kept
  r = lead + (body.includes('\n') ? body.split(/(\n\s*)/).map(p => (CY.test(p) ? core(p.replace(/\s+/g, ' ').trim(), 0) : p)).join('') : core(body.replace(/\s+/g, ' '), 0)) + trail;
  if (CY.test(r) && miss.size < 2000) miss.add(s.trim());
  if (cache.size > 20000) cache.clear();
  cache.set(s, r);
  return r;
}

if (lang === 'en' && typeof document !== 'undefined') {
  document.documentElement.lang = 'en';
  document.title = t(document.title);
  // a player's chat line stays as she wrote it (its «[группа]» / «[клан]» and the system lines are the game's)
  const mine = n => {
    const el = n.nodeType === 1 ? n : n.parentElement;
    const cl = el && el.closest && el.closest('#chatlog .cl:not(.sys)');
    return cl && !(n.nodeType === 3 && n.parentElement === cl && /^\s*\[(группа|клан)\]\s*$/.test(n.data));
  };
  const ATTR = ['placeholder', 'title', 'alt', 'aria-label'];
  const text = n => {
    const v = n.data;
    if (!CY.test(v) || mine(n)) return;
    const r = t(v);
    if (r !== v) n.data = r;
  };
  const attrs = el => {
    for (const a of ATTR) {
      const v = el.getAttribute && el.getAttribute(a);
      if (v && CY.test(v)) {
        const r = t(v);
        if (r !== v) el.setAttribute(a, r);
      }
    }
  };
  const all = root => {
    if (root.nodeType === 3) return text(root);
    if (root.nodeType !== 1 || root.tagName === 'SCRIPT' || root.tagName === 'STYLE') return;
    attrs(root);
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      if (n.nodeType === 3) text(n);
      else if (n.tagName === 'SCRIPT' || n.tagName === 'STYLE') continue;
      else attrs(n);
    }
  };
  all(document.body || document.documentElement);
  for (const m of document.querySelectorAll('meta[name="description"],meta[property="og:title"],meta[property="og:description"]')) m.content = t(m.content);
  new MutationObserver(list => {
    for (const m of list) {
      if (m.type === 'characterData') text(m.target);
      else if (m.type === 'attributes') attrs(m.target);
      else for (const n of m.addedNodes) all(n);
    }
  }).observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTR });
  // the canvases: the map's names, the signs, the billboards, the labels drawn into textures
  const C = CanvasRenderingContext2D.prototype;
  for (const k of ['fillText', 'strokeText', 'measureText']) {
    const f = C[k];
    C[k] = function (s, ...a) {
      return f.call(this, typeof s === 'string' ? t(s) : s, ...a);
    };
  }
  // the browser's own little windows
  const P = window.prompt;
  window.prompt = (m, d) => P.call(window, t(m), d);
}
