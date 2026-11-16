// The mouse frame by frame, for the developer's F8 log (client/rec.js): how many moves came before each frame, how far
// they went, and how old the oldest of them was when the frame took it. A move carries the time the browser made it
// (its timeStamp); a frame takes it later. Old moves taken in a heap after frames with none mean the browser held them
// (a turn stalls, then jumps); fresh moves of a huge size mean the hand (or the mouse's counts) did it.
const KEEP = 1200; // frames kept: about six seconds at 200 frames a second
const COLS = 6; // a frame's numbers: when (ms), how long since the frame before (ms), dx, dy (px), moves, the oldest move's age (ms; -1: none)

export class MouseTrace {
  constructor() {
    this.rows = new Float64Array(KEEP * COLS);
    this.n = 0;
    this.moves = 0;
    this.oldest = Infinity;
    this.last = NaN;
  }
  /** A move came: its event's timeStamp (ms, the clock of performance.now()). */
  move(stamp) {
    this.moves++;
    if (stamp < this.oldest) this.oldest = stamp;
  }
  /** A frame took the moves that came: now (ms), and how far they went (px). */
  frame(now, dx, dy) {
    const o = (this.n % KEEP) * COLS, r = this.rows;
    r[o] = now;
    r[o + 1] = now - this.last;
    r[o + 2] = dx;
    r[o + 3] = dy;
    r[o + 4] = this.moves;
    r[o + 5] = this.moves ? now - this.oldest : -1;
    this.n++;
    this.last = now;
    this.moves = 0;
    this.oldest = Infinity;
  }
  /** The frames since `from` (ms), oldest first: [when, dt, dx, dy, moves, age] each. */
  since(from) {
    const out = [];
    for (let k = Math.max(0, this.n - KEEP); k < this.n; k++) {
      const o = (k % KEEP) * COLS;
      if (this.rows[o] >= from) out.push(Array.from(this.rows.subarray(o, o + COLS)));
    }
    return out;
  }
}
