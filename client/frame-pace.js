// The setting «Кадры»: the picture drawn in every n-th refresh of the screen only, at an even pace.
// Why: at 360 Hz a refresh is 2.8 ms and a frame of the game takes about as long, so a frame lands now in one refresh
// and now in two: the picture runs at 360 and 180 by turns and the eye sees it stutter. In every second refresh (180)
// it is even. A share of the screen's own rate, not a number of frames: 144 on a 360 Hz screen would be two refreshes
// and three by turns, the very stutter this takes away.
export const PACES = [1, 2, 3, 4];

export class FramePace {
  /** @param {number} every draw in every this many refreshes (1: each) */
  constructor(every = 1) {
    this.every = PACES.includes(every) ? every : 1;
    this.prev = -1; // ms: the last call's time
    this.drawn = -Infinity; // ms: the last drawn frame's time
    this.gaps = []; // ms between two calls, the last GAPS of them
    this.n = 0;
    this.refresh = 0; // ms a refresh of the screen, as measured (0: not yet)
  }
  /** Whether the frame of requestAnimationFrame's `time` (ms) is left undrawn. @param {number} time */
  skip(time) {
    if (this.prev >= 0) this.measure(time - this.prev);
    this.prev = time;
    if (this.every === 1 || !this.refresh) return false;
    if (time - this.drawn < (this.every - 0.5) * this.refresh) return true;
    this.drawn = time;
    return false;
  }
  // A refresh is the usual short gap between two calls: the lower quarter of the last ones (a slow frame makes a
  // gap longer, never shorter). Counted again every MEASURE calls, not every frame.
  measure(gap) {
    if (!(gap > 0.5 && gap < 100)) return; // (a hidden tab, a stop in the debugger)
    this.gaps.push(gap);
    if (this.gaps.length > GAPS) this.gaps.shift();
    if (++this.n % MEASURE === 0 && this.gaps.length >= MEASURE) this.refresh = [...this.gaps].sort((a, b) => a - b)[this.gaps.length >> 2];
  }
  /** Frames a second when drawn in every `every` refreshes (0: not measured yet). @param {number} [every] */
  rate(every = this.every) {
    return this.refresh ? 1000 / this.refresh / every : 0;
  }
}
const GAPS = 120, MEASURE = 30;
