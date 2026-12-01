// The bot that plays the trainee island's lessons from the landing to the ship (tools/noob-bot.js runs it and
// reports; tools/noob-test.js holds its run to the plan). It plays the page's game alone only by the Sim's inputs, as
// the keys would: how it plays the lessons is shared/noob-player.js (the auto-battle plays them by the same code);
// here it is only run, step by step, until the ship sails.
// No luck and no clock: the same island gives the same run, step for step.
import { TICK } from '../../shared/config/core.js';
import { LESSONS } from '../../shared/config/noob.js';
import { NoobPlayer } from '../../shared/noob-player.js';

export class NoobBot extends NoobPlayer {
  /** Plays until the ship sails or `secs` of game have gone. */
  play(secs) {
    const sim = this.sim, steps = Math.round(secs / TICK);
    while (this.n < steps && !this.sailed) sim.step(this.take());
    return this;
  }
}

/** A lesson's minutes in a bot's run: {id, min: it took, at: the minute it was done at}. @param {NoobBot} bot */
export function minutesOf(bot) {
  let was = 0;
  return LESSONS.filter(l => bot.done[l.id] !== undefined).map(l => {
    const at = bot.done[l.id], row = { id: l.id, min: (at - was) / 60, at: at / 60 };
    was = at;
    return row;
  });
}
