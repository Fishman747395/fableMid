// F6: a clip for TikTok, X and Telegram — the last 15–30 s of the game as a vertical video (9:16), with the viewer's prompt
// being built on top (from the stream studio, tools/stream/: its /overlay.json on this computer) and the game's address
// at the foot. The developer's only (her own computer, or her wallet): it records all the time she plays, so it must be
// light: a small copy (CLIP.w × CLIP.h), drawn CLIP.fps times a second right after the game's frame (later the WebGL canvas
// is cleared), two recorders taking turns as F8 does (client/rec.js), so that one always holds CLIP.keep/2 .. CLIP.keep s.
// MP4 (H.264) when the browser can write it (Chrome 126+: TikTok, X and Telegram take it as it is), WebM otherwise.
// It decides nothing in the game: it only reads the canvas.

export const CLIP = {
  w: 720, h: 1280, // px of the video: 9:16, half of 1080p (light to encode; TikTok shows it full screen)
  fps: 30, // frames a second of the video
  keep: 30, // s: each recorder's turn; F6 gives the older one: between keep/2 and keep s of the game
  bitrate: 6e6, // bits a second
  studio: 'http://127.0.0.1:8093/overlay.json', // the stream studio (tools/stream/studio.js), asked every `ask` s
  ask: 5, // s
  top: 250, bottom: 170, // px of the bands over and under the picture
  site: 'fable.mid.now',
  pitch: 'Игру строят зрители Twitch — напиши свой промт',
};

/**
 * Which part of the game's canvas (cw × ch) goes into the clip's picture (pw × ph): the middle, as wide as the
 * picture's shape allows, its whole height (the player is in the middle of the screen).
 * @returns {{sx:number, sy:number, sw:number, sh:number}}
 */
export function cropOf(cw, ch, pw, ph) {
  const want = pw / ph;
  if (cw / ch > want) {
    const sw = Math.round(ch * want);
    return { sx: Math.round((cw - sw) / 2), sy: 0, sw, sh: ch };
  }
  const sh = Math.round(cw / want);
  return { sx: 0, sy: Math.round((ch - sh) / 2), sw: cw, sh };
}

/**
 * Words into lines no wider than `max` (measured by `width`), at most `lines` of them; the last one cut with «…».
 * @param {string} text @param {(s:string) => number} width @param {number} max @param {number} lines @returns {string[]}
 */
export function wrap(text, width, max, lines) {
  const out = [];
  let line = '';
  for (const word of String(text).split(/\s+/).filter(Boolean)) {
    const next = line ? line + ' ' + word : word;
    if (width(next) <= max || !line) line = next;
    else {
      out.push(line);
      line = word;
    }
  }
  if (line) out.push(line);
  if (out.length <= lines) return out;
  const kept = out.slice(0, lines);
  let last = kept[lines - 1] + '…';
  while (width(last) > max && last.length > 1) last = last.slice(0, -2) + '…';
  kept[lines - 1] = last;
  return kept;
}

const mime = () =>
  ['video/mp4;codecs=avc1.42E01F', 'video/mp4', 'video/webm;codecs=vp8', 'video/webm'].find(t => globalThis.MediaRecorder && MediaRecorder.isTypeSupported(t)) || '';

export class Clips {
  /** @param {HTMLCanvasElement} canvas  the game's @param {{note(text:string):void}} hud  where a line is said */
  constructor(canvas, hud) {
    this.canvas = canvas;
    this.hud = hud;
    this.on = false;
    this.task = null; // {n, nick, task} from the studio, or null
    this.recs = [];
    this.drawnAt = 0;
    this.saving = false;
    addEventListener('keydown', e => {
      if (e.code !== 'F6' || e.repeat || !this.on) return;
      e.preventDefault();
      this.save();
    }, true);
  }

  /** Begin recording (the developer's only: game.js calls it once the server says she is). */
  start() {
    if (this.on || !globalThis.MediaRecorder || !mime()) return;
    const c = (this.copy = document.createElement('canvas'));
    c.width = CLIP.w;
    c.height = CLIP.h;
    this.ctx = c.getContext('2d', { alpha: false });
    if (!this.ctx || !c.captureStream) return;
    this.stream = c.captureStream(CLIP.fps);
    this.recs = [{}, {}];
    this.begin(this.recs[0]);
    this.recs[1].at = performance.now() + (CLIP.keep * 1000) / 2;
    this.on = true;
    this.askStudio();
    this.asking = setInterval(() => this.askStudio(), CLIP.ask * 1000);
  }

  askStudio() {
    fetch(CLIP.studio, { cache: 'no-store' })
      .then(r => r.json())
      .then(o => (this.task = o && o.current ? o.current : null))
      .catch(() => (this.task = null)); // (no studio running: the clip says the pitch)
  }

  begin(r) {
    r.chunks = [];
    r.at = performance.now();
    try {
      r.mr = new MediaRecorder(this.stream, { mimeType: mime(), videoBitsPerSecond: CLIP.bitrate });
    } catch {
      r.mr = null;
      return;
    }
    r.mr.ondataavailable = e => e.data && e.data.size && r.chunks.push(e.data);
    r.mr.start();
  }

  end(r) {
    return new Promise(done => {
      if (!r.mr || r.mr.state === 'inactive') return done(null);
      const chunks = r.chunks, at = r.at;
      r.mr.onstop = () => done({ blob: new Blob(chunks, { type: r.mr.mimeType || mime() }), at });
      r.mr.stop();
    });
  }

  /** Right after the game has drawn its frame (game.js): the frame into the clip, and the recorders' turns. */
  drawn() {
    if (!this.on) return;
    const now = performance.now();
    for (const r of this.recs) {
      if (!r.mr && now >= r.at) this.begin(r);
      else if (r.mr && now - r.at >= CLIP.keep * 1000 && !r.busy) (r.busy = true), this.end(r).then(() => ((r.busy = false), this.begin(r)));
    }
    if (now - this.drawnAt < 1000 / CLIP.fps - 2) return;
    this.drawnAt = now;
    this.paint();
  }

  paint() {
    const g = this.ctx, W = CLIP.w, H = CLIP.h, cv = this.canvas, ph = H - CLIP.top - CLIP.bottom;
    g.fillStyle = '#15153A';
    g.fillRect(0, 0, W, H);
    try {
      const c = cropOf(cv.width, cv.height, W, ph);
      g.drawImage(cv, c.sx, c.sy, c.sw, c.sh, 0, CLIP.top, W, ph);
    } catch {} // (a canvas not drawn yet)
    // the band over the picture: what the viewers are building now, and whose idea it is
    g.textBaseline = 'top';
    g.fillStyle = '#E9B949';
    g.font = '700 26px Inter, Segoe UI, Arial, sans-serif';
    g.fillText(this.task ? `СЕЙЧАС СТРОИМ · идея №${this.task.n} от ${this.task.nick}` : 'FABLE', 36, 34);
    g.fillStyle = '#FFFFFF';
    g.font = '700 38px Inter, Segoe UI, Arial, sans-serif';
    const lines = wrap(this.task ? this.task.task : CLIP.pitch, s => g.measureText(s).width, W - 72, 3);
    lines.forEach((l, i) => g.fillText(l, 36, 80 + i * 48));
    // the foot: where to play, how to take part
    g.fillStyle = '#E9B949';
    g.font = '800 44px Inter, Segoe UI, Arial, sans-serif';
    g.fillText(CLIP.site, 36, H - CLIP.bottom + 34);
    g.fillStyle = '#C9C7E8';
    g.font = '500 26px Inter, Segoe UI, Arial, sans-serif';
    g.fillText('пиши идею в чат стрима: !идея …', 36, H - CLIP.bottom + 96);
  }

  /** F6: the older recorder's video (15–30 s) is saved as a file in «Загрузки». */
  async save() {
    if (this.saving) return;
    this.saving = true;
    const now = performance.now(), live = this.recs.filter(r => r.mr && !r.busy).sort((a, b) => a.at - b.at);
    const r = live.find(x => now - x.at >= 5000) || live[0]; // (the older, unless it has just begun)
    if (!r) return void ((this.saving = false), this.hud.note('Клип ещё не готов: подожди пару секунд'));
    r.busy = true;
    const got = await this.end(r);
    r.busy = false;
    this.begin(r);
    this.saving = false;
    if (!got || !got.blob.size) return void this.hud.note('Клип не записался');
    const ext = got.blob.type.includes('mp4') ? 'mp4' : 'webm', secs = Math.round((now - got.at) / 1000);
    const name = `fable-clip-${new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-')}.${ext}`;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(got.blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    this.hud.note(`Клип для TikTok сохранён: ${secs} с, ${name} (в «Загрузках»)`);
  }
}
