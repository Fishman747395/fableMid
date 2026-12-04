// The clips of one model of hers and how much of each is shown: one clip gives way to the next without a jump.
// three.js's own fades (fadeIn, fadeOut) begin at none and at all: a clip half come in and sent away again would
// jump to its whole weight first (she taps a key: stands, walks, stands). Here every clip plays all the time and has
// a share; a change of what is shown takes every share from where it is now to where it should be, all by the same
// part of the way in a frame: the shares of her body always sum to one, so her pose at rest never shows through.
// Which clips, and at which of their seconds, is the view's word (views.js); this keeps the shares and the mixer.
import * as THREE from 'three';

export class HeroAnim {
  /**
   * @param root  her model @param {any[]} clips  its clips (three.js AnimationClip) @param {string[]} once  the
   * clips played through once and held on their last frame (a blow, a jump); the others go round
   */
  constructor(root, clips, once) {
    this.mixer = new THREE.AnimationMixer(root);
    /** @type {Record<string, any>} a clip's name → its action; every one plays, by its share */
    this.acts = {};
    /** @type {Record<string, number>} the share each clip is going to */
    this.want = {};
    this.key = ''; // the clips shown now, as one word
    this.left = 0; // s left of the change from what was shown to what is
    for (const c of clips) this.add(c, once.includes(c.name));
  }

  /** One more clip of her model (a part of another: hero-split.js). @param clip @param {boolean} once */
  add(clip, once) {
    const a = (this.acts[clip.name] = this.mixer.clipAction(clip));
    if (once) (a.setLoop(THREE.LoopOnce, 1), (a.clampWhenFinished = true));
    a.play();
    a.weight = 0;
    return a;
  }

  /**
   * What is shown from now on. The same clips as before with other shares (her walk giving way to her run) are
   * taken at once: their shares are eased by who gives them.
   * @param {Record<string, number>} shares  a clip's name → its share (those of her whole body sum to one)
   * @param {number} fade  s the change takes, if other clips are shown than before
   */
  show(shares, fade) {
    const key = Object.keys(shares).join('+');
    if (key !== this.key) {
      // (a clip that was not shown begins at its start: a blow, a jump; the first clips of a model are there at once)
      for (const name in shares) if (!(name in this.want)) this.acts[name].reset();
      this.left = this.key ? fade : 0;
      // (the first clips of a model have their shares from the start: a change begun before the first frame begins from them)
      if (!this.key) for (const name in shares) this.acts[name].weight = shares[name];
      this.key = key;
    }
    this.want = shares;
  }

  /** Every clip forgotten (she wears this model anew): the next ones shown are there at once. */
  clear() {
    for (const name in this.acts) this.acts[name].weight = 0;
    (this.key = ''), (this.left = 0), (this.want = {});
  }

  /** The share shown now of the clips whose names end so (a blow's upper halves: '.up'). @param {string} end */
  shareOf(end) {
    let sum = 0;
    for (const name in this.acts) if (name.endsWith(end)) sum += this.acts[name].weight;
    return sum;
  }

  /** One frame: the shares go on their way, her bones are set. @param {number} dt  s */
  step(dt) {
    const k = this.left > dt ? dt / this.left : 1;
    this.left = Math.max(0, this.left - dt);
    for (const name in this.acts) {
      const a = this.acts[name];
      a.weight += ((this.want[name] || 0) - a.weight) * k;
    }
    this.mixer.update(dt);
  }
}
