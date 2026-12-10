// The start screen holds her until the game is whole: every file the page asked for as it began (the models, the
// pictures, the sounds of client/stream-loader.js) has come and been read, what was made of them is in the scene with
// its shaders built (stream.hold), and client/first-sight.js has drawn everything once. Till then a click or a tap on
// it takes nothing (client/game.js lock), the pause's lines that would run the game under them (the map, the bag, the
// journal) are not there yet, the stream's autopilot does not play (client/autopilot.js), and its line says how much
// has come: «Загружаю детали… 63%». Once whole, she is let in for good: what is asked for later in play (a city's
// landmark, a creature first met) comes as a detail, the line top right counting it.
// Why: a model read, a picture sent to the video card or a shader built is a long frame, and while they came in after
// the start she felt every one of them in play. A load as long as it needs is felt once, on the start screen.
import { FIRST } from './first-sight.js';

export const LOADING = {
  // ms everything must stand done before she is let in: first-sight.js finds what was put into the scene a look
  // later (every FIRST.every ms), and a view that has its file asks for the next a moment after it
  quiet: 2 * FIRST.every,
};

export class Loading {
  /**
   * @param {import('./stream-loader.js').Stream} stream  the page's queue of files
   * @param {{waiting:number}} firstSight  what is still to be drawn once (client/first-sight.js)
   * @param {HTMLElement | null} [line]  the stream's line top right: given to it once she is in (on the start screen
   *   this one's own line counts)
   */
  constructor(stream, firstSight, line = null) {
    this.stream = stream;
    this.firstSight = firstSight;
    this.line = line;
    /** Is the game whole: may she be let in? Never shut again once it is. */
    this.done = false;
    this.since = -1; // ms: since when everything has stood done (-1: something is on its way)
    /** Kept when she may be let in. @type {Promise<void>} */
    this.ready = new Promise(done => (this.open = done));
  }

  /**
   * Once a frame, after the stream's own (the frames read the details). @param {number} now  ms @returns {boolean}  done
   */
  update(now) {
    if (this.done) return true;
    const S = this.stream, busy = S.live || S.building || S.reads.length || S.ups.length || this.firstSight.waiting;
    if (busy) this.since = -1;
    else if (this.since < 0) this.since = now;
    else if (now - this.since >= LOADING.quiet) {
      this.done = true;
      if (this.line) S.el = this.line;
      this.open();
    }
    return this.done;
  }

  /** The share of the bytes asked for that have come (every file since the page began: it never counts anew). */
  part() {
    let got = 0, total = 0;
    for (const j of this.stream.jobs.values()) {
      total += j.size;
      got += j.state === 'done' ? j.size : Math.min(j.got, j.size);
    }
    return total ? got / total : 1;
  }

  /** The start screen's line while she waits. */
  text() {
    return `Загружаю детали… ${Math.min(99, Math.floor(this.part() * 100))}%`;
  }
}
