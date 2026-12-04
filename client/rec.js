'use strict';
/* ================= THE DEVELOPER'S REPLAY, F8 =================
   The same as MID's client/js/client/73-rec.js, for a game with no developer's panel: a classic script in <head>, before the game's modules.
   <script src="client/rec.js" data-game="GTAMID" data-canvas="g" data-sid="gtamid.sid"></script>
   Only for the developer: the page asks the server (POST auth/adm {sid}) whether the wallet of its session is ADMIN_WALLET; the answer is a
   yes/no. Asked at load and every 30 s until yes (the player signs in later).
   While on, the page keeps the last 10–20 s of the game's canvas (two MediaRecorders taking turns, each restarted every 20 s, 10 s apart) and a
   log of the same seconds: every WebSocket message both ways (JSON decoded; binary as its size), keys and clicks, errors and console warnings,
   frames a second, every frame longer than LONG_MS (a freeze one sees: the frames a second hide it), and window.REC.state() once a
   second if the game sets it. The recording must not be felt in the game: the video is taken out of a recorder in one piece when it
   stops (a piece a second was a task a second on the game's thread), in VP8 (the lightest to encode). F9 turns the video off and on
   (kept in this browser): the log alone costs nothing — to tell a freeze of the game from a freeze of the recording. F8 writes <game>-rec-<time>.webm and .txt into
   videos10secforcloud\<game>-rec-<time>\ (the folder is picked once, see «where F8 writes» below); Shift+F8 picks it again.
   Nothing secret goes into the log: tokens, sessions, signatures, passwords, keys, wallets, IPs are «[скрыто]»; typed text is never logged. */
(function () {
  const me = document.currentScript,
    GAME = (me && me.dataset.game) || 'game',
    CANVAS = (me && me.dataset.canvas) || '',
    SID = (me && me.dataset.sid) || '';
  const KEEP_MS = 22000,
    CYCLE_MS = 20000,
    FPS = 30,
    PER_TYPE_SEC = 3,
    MAX_STR = 400,
    LONG_MS = 35; // a frame longer than this goes into the log
  const R = { adm: false, log: [], fps: 0, frames: 0, types: {}, recs: [], stream: null, on: false, state: null };
  window.REC = R;
  R.note = (kind, text) => add(kind, text); // the game's own lines in the log (a skipped mouse jump, a camera jerk)
  const can = () => R.adm;

  /* ---------- is this the developer ---------- */
  const LS = k => {
    try {
      return localStorage.getItem(k) || '';
    } catch (e) {
      return '';
    }
  };
  const base = location.pathname.replace(/[^/]*$/, '');
  function ask() {
    if (R.adm) return;
    const sid = SID ? LS(SID) : ''; // (none: still asked; on the developer's own computer the server says yes with no wallet, serve.js isDeveloper)
    fetch(base + 'auth/adm', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sid }), cache: 'no-store' })
      .then(r => (r.ok ? r.json() : null))
      .then(j => {
        if (j && j.adm) R.adm = true;
        if (j && j.rec) R.local = true; // (the developer's own computer: its server writes F8's files itself, toServer below)
      })
      .catch(() => {});
  }
  setTimeout(ask, 1500);
  setInterval(ask, 30000);

  /* ---------- hiding secrets ---------- */
  const SECRET_K = /^(token|sid|sig|sign|signature|pass|password|secret|nonce|addr|address|wallet|owner|key|priv|privateKey|seed|ip|auth|invite|code)$/i;
  const B58 = /\b[1-9A-HJ-NP-Za-km-z]{32,88}\b/g,
    HEX = /\b(0x)?[0-9a-fA-F]{32,}\b/g,
    IP4 = /\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/g;
  const scrubS = s => String(s).replace(B58, '[скрыто]').replace(HEX, '[скрыто]').replace(IP4, '[скрыто]');
  function clean(v, d) {
    if (v == null || typeof v === 'number' || typeof v === 'boolean') return typeof v === 'number' ? Math.round(v * 1000) / 1000 : v;
    if (typeof v === 'string') return scrubS(v.length > 200 ? v.slice(0, 200) + '…' : v);
    if (typeof v === 'function') return undefined;
    if (v instanceof ArrayBuffer || ArrayBuffer.isView(v)) return '[bin ' + v.byteLength + 'b]';
    if (d > 4) return '…';
    if (Array.isArray(v)) {
      const a = v.slice(0, 30).map(x => clean(x, d + 1));
      if (v.length > 30) a.push('…+' + (v.length - 30));
      return a;
    }
    const o = {};
    let n = 0;
    for (const k in v) {
      if (n++ >= 40) {
        o['…'] = 'more';
        break;
      }
      if (SECRET_K.test(k)) o[k] = '[скрыто]';
      else {
        const c = clean(v[k], d + 1);
        if (c !== undefined) o[k] = c;
      }
    }
    return o;
  }
  const str = v => {
    let s;
    try {
      s = JSON.stringify(clean(v, 0));
    } catch (e) {
      s = '[?]';
    }
    return s && s.length > MAX_STR ? s.slice(0, MAX_STR) + '…' : s;
  };

  /* ---------- the log ---------- */
  function add(kind, text) {
    if (!can()) return;
    const now = performance.now();
    R.log.push([now, kind, text]);
    const cut = now - KEEP_MS;
    let i = 0;
    while (i < R.log.length && R.log[i][0] < cut) i++;
    if (i > 0) R.log.splice(0, i);
  }
  // the type of a JSON message that begins with it ({"t":"s",...), as every message of the game does
  const TYPE_HEAD = /^\{"(?:t|type|op)":"([^"]{1,24})"/;
  const parse = s => {
    try {
      return JSON.parse(s);
    } catch (e) {
      return s;
    }
  };
  function msgLine(dir, data) {
    let m = data,
      t = '?';
    // Read off its head, the type costs nothing: a message is parsed only if it goes into the log (PER_TYPE_SEC a second), not
    // all 15 snapshots a second — the game parses each of them already
    const head = typeof data === 'string' && TYPE_HEAD.exec(data);
    if (head) t = head[1];
    else {
      if (typeof data === 'string') m = parse(data);
      if (m && typeof m === 'object' && !(m instanceof ArrayBuffer) && !ArrayBuffer.isView(m) && !(m instanceof Blob)) t = m.t || m.type || m.op || '?';
      else if (m instanceof Blob) (t = 'bin'), (m = '[blob ' + m.size + 'b]');
      else if (typeof m !== 'string') t = 'bin';
    }
    const sec = Math.floor(performance.now() / 1000),
      key = dir + t;
    const c = R.types[key] || (R.types[key] = { sec, n: 0, skip: 0 });
    if (c.sec !== sec) {
      if (c.skip) add(dir, `(${t}: ещё ${c.skip} за секунду, не записаны целиком)`);
      c.sec = sec;
      c.n = 0;
      c.skip = 0;
    }
    if (++c.n > PER_TYPE_SEC) return void c.skip++;
    if (head) m = parse(data);
    add(dir, typeof m === 'string' ? scrubS(m.slice(0, MAX_STR)) : str(m));
  }

  // every WebSocket of the page, both ways (patched before the game's modules make theirs)
  if (window.WebSocket) {
    const WS = window.WebSocket,
      send0 = WS.prototype.send;
    WS.prototype.send = function (d) {
      try {
        if (can()) msgLine('страница→', d);
        if (!this.__rec) {
          this.__rec = 1;
          this.addEventListener('message', e => can() && msgLine('сервер→', e.data));
          this.addEventListener('close', e => add('сеть', 'сокет закрыт, код ' + e.code));
        }
      } catch (e) {}
      return send0.apply(this, arguments);
    };
  }

  const inField = () => {
    const a = document.activeElement;
    return a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.isContentEditable);
  };
  addEventListener(
    'keydown',
    e => {
      if (!can() || e.repeat) return;
      if (inField()) return add('клав', 'нажатие в текстовом поле');
      add('клав', (e.ctrlKey ? 'Ctrl+' : '') + (e.shiftKey ? 'Shift+' : '') + (e.altKey ? 'Alt+' : '') + e.code);
    },
    true
  );
  addEventListener('keyup', e => can() && !inField() && /^(Key[WASD]|Space|Shift|Arrow)/.test(e.code) && add('клав', 'отпущена ' + e.code), true);
  addEventListener(
    'mousedown',
    e => {
      if (!can()) return;
      const el = e.target,
        what = el ? el.id || (typeof el.className === 'string' && el.className ? '.' + el.className.split(' ')[0] : el.tagName) : '?';
      add('мышь', ['ЛКМ', 'СКМ', 'ПКМ'][e.button] + ` x=${e.clientX} y=${e.clientY} по ${what}` + (document.pointerLockElement ? ' (захват мыши)' : ''));
    },
    true
  );
  addEventListener('error', e => add('ОШИБКА', scrubS((e.message || '') + ' @ ' + String(e.filename || '').split('/').pop() + ':' + e.lineno)));
  addEventListener('unhandledrejection', e => add('ОШИБКА', 'promise: ' + scrubS(String(e.reason && (e.reason.stack || e.reason)).slice(0, 300))));
  for (const lv of ['error', 'warn']) {
    const c0 = console[lv];
    console[lv] = function () {
      try {
        add('console.' + lv, scrubS([...arguments].map(a => (typeof a === 'string' ? a : str(a))).join(' ')).slice(0, 500));
      } catch (e) {}
      return c0.apply(this, arguments);
    };
  }

  let lastFrame = 0;
  (function raf(now) {
    R.frames++;
    if (lastFrame && now - lastFrame > LONG_MS) add('долгий кадр', Math.round(now - lastFrame) + ' мс');
    lastFrame = now;
    requestAnimationFrame(raf);
  })();
  setInterval(() => {
    R.fps = R.frames;
    R.frames = 0;
    if (!can()) return;
    let st = '';
    try {
      if (typeof R.state === 'function') st = ' | ' + str(R.state());
    } catch (e) {}
    add('кадр/с', R.fps + st);
    tickVideo();
  }, 1000);

  /* ---------- the video ---------- */
  // The video is of a small copy of the game's canvas (SMALL px wide at most), drawn FPS times a second, not of the canvas
  // itself: the encoders of the whole canvas (2717×1578 on the owner's screen, two recorders taking turns) cost the game a
  // frame of 10-15 ms thirty times a second, a quarter of all its time (the F8 log of 16 Nov, at 300 frames a second); a
  // copy of 960 px is a ninth of the pixels to encode. It is copied right after the game has drawn its frame (the game calls
  // R.drawn()): later in the frame the canvas is cleared already (preserveDrawingBuffer off) and the copy is black.
  const SMALL = 960;
  R.drawn = () => R.on && copyFrame(performance.now());
  let copy = null, copyCtx = null, copiedAt = 0;
  function copyFrame(now) {
    if (!copy || now - copiedAt < 1000 / FPS - 2) return;
    copiedAt = now;
    try {
      copyCtx.drawImage(R.cv, 0, 0, copy.width, copy.height);
    } catch (e) {}
  }
  const mime = () =>
    ['video/webm;codecs=vp8', 'video/webm;codecs=vp9', 'video/webm'].find(t => window.MediaRecorder && MediaRecorder.isTypeSupported(t)) || '';
  function startRec(r) {
    r.chunks = [];
    r.at = performance.now();
    try {
      r.mr = new MediaRecorder(R.stream, { mimeType: mime(), videoBitsPerSecond: 2e6 }); // (the small copy: SMALL)
    } catch (e) {
      r.mr = null;
      return;
    }
    r.mr.ondataavailable = e => e.data && e.data.size && r.chunks.push(e.data);
    r.mr.start(); // no timeslice: the whole video comes at stop()
  }
  function stopRec(r) {
    return new Promise(res => {
      if (!r.mr || r.mr.state === 'inactive') return res(null);
      const chunks = r.chunks,
        at = r.at;
      r.mr.onstop = () => res({ blob: new Blob(chunks, { type: 'video/webm' }), at });
      r.mr.stop();
    });
  }
  // F9: the video off / on (the log goes on). Off: the recorders and the canvas's stream are let go
  const VIDEO = 'rec.video';
  const videoOn = () => LS(VIDEO) !== '0';
  function setVideo(on) {
    try {
      localStorage.setItem(VIDEO, on ? '1' : '0');
    } catch (e) {}
    if (on || !R.on) return;
    for (const r of R.recs) if (r.mr && r.mr.state !== 'inactive') r.mr.stop();
    for (const t of R.stream.getTracks()) t.stop();
    R.recs = [];
    R.stream = null;
    R.on = false;
    copy = copyCtx = null;
  }
  addEventListener(
    'keydown',
    e => {
      if (e.code !== 'F9' || e.repeat || !can() || inField()) return;
      e.preventDefault();
      setVideo(!videoOn());
      add('запись', videoOn() ? 'видео включено (F9)' : 'видео выключено (F9)');
      toast(videoOn() ? '● Видео записи включено (F9 — выключить)' : '○ Видео записи выключено: F8 сохранит только лог (F9 — включить)');
    },
    true
  );
  function tickVideo() {
    if (!window.MediaRecorder || !videoOn()) return;
    const cv = (CANVAS && document.getElementById(CANVAS)) || document.querySelector('canvas');
    if (!R.on) {
      if (!cv || !cv.width) return;
      copy = document.createElement('canvas');
      copy.width = Math.min(SMALL, cv.width) & ~1; // (an encoder wants even sizes)
      copy.height = Math.round((cv.height * copy.width) / cv.width) & ~1;
      copyCtx = copy.getContext('2d', { alpha: false });
      if (!copyCtx || !copy.captureStream) return void (copy = copyCtx = null);
      R.cv = cv;
      R.stream = copy.captureStream(FPS);
      R.recs = [{}, {}];
      startRec(R.recs[0]);
      R.recs[1].at = performance.now() + CYCLE_MS / 2;
      R.on = true;
      add('запись', 'видео канваса #' + (cv.id || '?') + ' ' + cv.width + '×' + cv.height + ', уменьшенное до ' + copy.width + '×' + copy.height);
      return;
    }
    const now = performance.now();
    for (const r of R.recs) {
      if (!r.mr && now >= r.at) startRec(r);
      else if (r.mr && now - r.at >= CYCLE_MS && !r.busy) stopRec(r).then(() => startRec(r));
    }
  }

  /* ---------- F8: save ---------- */
  const stamp = () => {
    const d = new Date(),
      p = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
  };
  function save(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
  function toast(s) {
    const t = document.createElement('div');
    t.textContent = s;
    t.style.cssText =
      'position:fixed;left:50%;top:70px;transform:translateX(-50%);z-index:2147483647;font:700 13px system-ui,sans-serif;color:#ffe9b0;background:#1a1408ee;border:1px solid #d9a441;padding:7px 12px;pointer-events:none';
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 2500);
  }
  function logText(from) {
    const now = performance.now();
    const head = [
      GAME + ' — запись геймплея (F8)',
      'Сохранено: ' + new Date().toLocaleString('ru-RU'),
      'Страница: ' + location.pathname + ' | экран ' + innerWidth + '×' + innerHeight + ' | ' + navigator.userAgent,
      'Время в строках — секунды до нажатия F8 (−3.20 = за 3,2 с до нажатия); видео кончается в момент 0.',
      'сервер→ — что прислал сервер, страница→ — что отправила игра, клав/мышь — ввод, кадр/с — кадры в секунду (и состояние, если игра его даёт), долгий кадр — кадр дольше ' + LONG_MS + ' мс (строка стоит в его конце).',
      '',
    ];
    const rows = R.log.filter(r => r[0] >= from).map(r => `${((r[0] - now) / 1000).toFixed(2).padStart(7)}  ${r[1].padEnd(13)} ${r[2]}`);
    return head.concat(rows, mouseText(from, now)).join('\n') + '\n';
  }
  // The mouse frame by frame (the game's client/mouse-trace.js), the last seconds before F8: did the moves come with every
  // frame, or held back and then in a heap? Age: how long the oldest move of the frame waited between the browser making it
  // and the frame taking it. A stall: frames with no move between frames with moves, while the mouse was being moved.
  function mouseText(from, now) {
    if (typeof R.mouse !== 'function') return [];
    let f;
    try {
      f = R.mouse(Math.max(from, now - 6000)) || [];
    } catch (e) {
      return [];
    }
    if (!f.length) return [];
    const moved = f.filter(r => r[4] > 0), ages = moved.map(r => r[5]).sort((a, b) => a - b), med = a => (a.length ? a[a.length >> 1] : 0);
    let stall = 0, longest = 0, run = 0;
    for (let i = 0; i < f.length; i++) {
      if (f[i][4] > 0) {
        if (run && i - run - 1 >= 0 && f[i - run - 1][4] > 0) (stall += run), (longest = Math.max(longest, f[i][0] - f[i - run - 1][0]));
        run = 0;
      } else run++;
    }
    const dts = f.map(r => r[1]).filter(v => v > 0).sort((a, b) => a - b);
    const out = ['', '--- мышь по кадрам (последние ' + ((f[f.length - 1][0] - f[0][0]) / 1000).toFixed(1) + ' с) ---',
      `кадров ${f.length}, кадр: медиана ${med(dts).toFixed(1)} мс, худший ${dts[dts.length - 1].toFixed(1)} мс; с движением мыши ${moved.length}; ` +
      `движений за кадр до ${Math.max(...f.map(r => r[4]))}; возраст движения: медиана ${med(ages).toFixed(1)} мс, худший ${(ages[ages.length - 1] || 0).toFixed(1)} мс; ` +
      `кадров без движения посреди поворота ${stall}, самая долгая такая пауза ${longest.toFixed(0)} мс`,
      '   время   кадр,мс  движ   dx    dy   возраст,мс'];
    for (const r of f) out.push(`${((r[0] - now) / 1000).toFixed(3).padStart(8)} ${r[1].toFixed(1).padStart(7)} ${String(r[4]).padStart(5)} ${String(r[2]).padStart(5)} ${String(r[3]).padStart(5)} ${r[5] < 0 ? '      -' : r[5].toFixed(1).padStart(7)}`);
    return out;
  }
  /* ---------- where F8 writes: one folder, videos10secforcloud ----------
     A page cannot choose a folder for <a download>: the browser drops any path from the file's name (a page must not decide where on
     the disk it writes). So with the File System Access API (Chrome/Edge) the developer picks a folder once, at the first F8; the
     browser gives a handle (not a path) that is kept in IndexedDB and lives through reloads. If the picked folder is not
     videos10secforcloud itself, that folder is made inside it. Every F8 makes its own subfolder: videos10secforcloud\<game>-rec-<time>\
     with the .webm and the .txt. Shift+F8 picks the folder again.
     After a reload Chrome asks once more «allow editing?» (or not at all if «allow on every visit» was chosen).
     No API (Firefox), the picker cancelled, permission refused or the folder gone → the old way: two downloads into «Загрузки». */
  const DIR_NAME = 'videos10secforcloud';
  const idb = (mode, fn) =>
    new Promise((res, rej) => {
      const o = indexedDB.open('rec-f8', 1);
      o.onupgradeneeded = () => o.result.createObjectStore('kv');
      o.onerror = () => rej(o.error);
      o.onsuccess = () => {
        const db = o.result;
        try {
          const tx = db.transaction('kv', mode),
            q = fn(tx.objectStore('kv')); // put() throws right here if the value cannot be stored: the promise must still settle
          tx.oncomplete = () => (db.close(), res(q && q.result));
          tx.onerror = tx.onabort = () => (db.close(), rej(tx.error));
        } catch (e) {
          db.close();
          rej(e);
        }
      };
    });
  const dirGet = () => idb('readonly', st => st.get('dir')).catch(() => null);
  const dirPut = h => idb('readwrite', st => (h ? st.put(h, 'dir') : st.delete('dir'))).catch(() => {});
  // Called right at the key press: the permission prompt and the picker need the press's «user activation» (it lasts a few seconds)
  async function folder(again) {
    if (!window.showDirectoryPicker) return null;
    let h = again ? null : await dirGet();
    if (h) {
      const p = { mode: 'readwrite' };
      if ((await h.queryPermission(p)) !== 'granted' && (await h.requestPermission(p)) !== 'granted') h = null;
    }
    if (!h) {
      try {
        h = await showDirectoryPicker({ id: 'rec-f8', mode: 'readwrite', startIn: 'downloads' });
      } catch (e) {
        return null; // cancelled
      }
      if (h.name !== DIR_NAME) h = await h.getDirectoryHandle(DIR_NAME, { create: true });
      await dirPut(h);
    }
    return h;
  }
  // On the developer's own computer the page's server writes the files (serve.js keepRec): into videos10secforcloud\ of
  // the game's own folder, with no folder to pick and no permission to lose. True if every file was written.
  async function toServer(sub, files) {
    for (const [fn, blob] of files) {
      const r = await fetch(base + 'rec/' + sub + '/' + fn, { method: 'POST', body: blob, cache: 'no-store' });
      if (!r.ok) return false;
    }
    return true;
  }
  async function writeTo(dir, sub, files) {
    const d = await dir.getDirectoryHandle(sub, { create: true });
    for (const [fn, blob] of files) {
      const w = await (await d.getFileHandle(fn, { create: true })).createWritable();
      await w.write(blob);
      await w.close();
    }
  }

  let busy = false;
  addEventListener(
    'keydown',
    async e => {
      if (e.code !== 'F8' || e.repeat || !can() || inField()) return;
      e.preventDefault();
      e.stopPropagation();
      if (busy) return;
      busy = true;
      add('клав', 'F8 — сохранение записи' + (e.shiftKey ? ' (папка выбирается заново)' : ''));
      const name = GAME.toLowerCase() + '-rec-' + stamp();
      // the folder is asked for at once (the activation), while the video is cut at the press, not after the picker closes
      // (on her own computer the server keeps the files: no folder is asked for, but with Shift, the browser's own way)
      const local = R.local && !e.shiftKey;
      const dirP = local ? Promise.resolve(null) : folder(e.shiftKey).catch(() => null);
      try {
        const files = [];
        const live = R.recs.filter(r => r.mr && r.mr.state === 'recording').sort((a, b) => a.at - b.at)[0];
        let from = performance.now() - 10000,
          vid = false;
        if (live) {
          live.busy = true;
          const v = await stopRec(live);
          if (v && v.blob.size) {
            files.push([name + '.webm', v.blob]);
            from = v.at;
            vid = true;
          }
          startRec(live);
          live.busy = false;
        }
        const secs = Math.round((performance.now() - from) / 1000);
        files.push([name + '.txt', new Blob([logText(from)], { type: 'text/plain;charset=utf-8' })]);
        let dir = await dirP,
          where = '';
        if (local && (await toServer(name, files).catch(() => false))) where = ' → ' + DIR_NAME + '\\' + name;
        if (!where && dir) {
          try {
            await writeTo(dir, name, files);
            where = ' → ' + dir.name + '\\' + name;
          } catch (err) {
            if (err && err.name === 'NotFoundError') dirPut(null); // the folder was deleted or moved: pick it again next time
            dir = null;
          }
        }
        if (!where) {
          for (const [fn, b] of files) save(b, fn);
          where = ' → «Загрузки»';
        }
        toast((vid ? '● Запись сохранена: видео + лог (' + secs + ' с)' : videoOn() ? '● Лог сохранён (видео ещё не готово)' : '● Лог сохранён (видео выключено, F9)') + where);
      } catch (err) {
        toast('Запись не сохранилась: ' + err.message);
      }
      busy = false;
    },
    true
  );
})();
