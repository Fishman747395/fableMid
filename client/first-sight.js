// Everything is drawn once when it is made, wherever it stands.
//
// three.js gives a thing to the video card the first time the camera SEES it: its shape's buffers go up, its pictures
// too, and a shader is built if no thing like it was drawn before. The map is built round the camera in every
// direction, so most of what is made stands out of the picture, and all of that waits. Then she turns the camera:
// hundreds of things are seen for the first time in one frame, megabytes go up at once, the video card chokes for a
// tenth of a second, and the picture hangs and jumps. (Measured, headless Chrome counting the calls: 17 s of driving
// straight sent 0.9 MB up and built one shader; the first turn of the camera sent 5 MB and 571 buffers in ONE frame,
// and built nine shaders. The copied prewarm.js builds shaders ahead by their material, and misses a material worn by a
// thing of another kind: instanced or not, with or without colours of its own.)
//
// So: the things nobody has drawn yet are found a few times a second, and a few of them a frame are drawn in that
// frame whatever the camera looks at (their culling by the camera's cone is switched off for that one frame). The cost
// is paid a little every frame as the map is built, and never in a heap when she turns.

export const FIRST = {
  every: 200, // ms between two looks over the scene for things not drawn yet
  // KB of shapes sent up in one frame at most (one thing at least: a big one is not cut), while she plays; before she
  // has clicked, on the start screen, more: nobody feels a frame there
  play: 256, start: 4096,
  count: 1, // KB a thing counts for when its shape has gone up already with another thing (the drawing itself)
};

const drawable = o => (o.isMesh || o.isLine || o.isPoints || o.isSprite) && o.frustumCulled;

export class FirstSight {
  /** @param scene  the three.js scene @param camera  what is on the camera's layers is what is drawn */
  constructor(scene, camera) {
    this.scene = scene;
    this.camera = camera;
    this.known = new WeakSet(); // the things found: waiting in the queue, or drawn
    this.sent = new WeakSet(); // the shapes that have gone up
    this.queue = [];
    this.forced = []; // the things drawn in this frame wherever they stand
    this.next = 0; // ms: when the scene is looked over again
  }

  /** How many things found are still to be drawn. */
  get waiting() {
    return this.queue.length;
  }

  // is it drawn now: in the scene, it and everything over it visible, on the camera's layer (what stands past the
  // haze is off it: far-cull.js)
  shown(o) {
    if (!o.layers.test(this.camera.layers)) return false;
    for (let p = o; p; p = p.parent) {
      if (!p.visible) return false;
      if (p === this.scene) return true;
    }
    return false;
  }

  // KB of a thing's shape, if it has not gone up yet
  size(o) {
    const g = o.geometry;
    if (!g || this.sent.has(g)) return FIRST.count;
    this.sent.add(g);
    let bytes = g.index ? g.index.array.byteLength : 0;
    for (const k in g.attributes) bytes += g.attributes[k].array ? g.attributes[k].array.byteLength : 0;
    return bytes / 1024 + FIRST.count;
  }

  /**
   * Right before the frame is drawn: the next things not drawn yet, `kb` KB of them, will be drawn in it.
   * @param {number} now  ms @param {number} kb
   */
  before(now, kb) {
    if (now >= this.next) {
      this.next = now + FIRST.every;
      this.scene.traverseVisible(o => {
        if (!drawable(o) || this.known.has(o) || !o.layers.test(this.camera.layers)) return;
        this.known.add(o);
        this.queue.push(o);
      });
    }
    for (let up = 0; this.queue.length && up < kb; ) {
      const o = this.queue.pop();
      // (gone or hidden since it was found: it is found again when it is back)
      if (!this.shown(o) || !o.frustumCulled) {
        this.known.delete(o);
        continue;
      }
      o.frustumCulled = false;
      this.forced.push(o);
      up += this.size(o);
    }
  }

  /** Right after the frame is drawn: those things are culled by the camera's cone again, as everything is. */
  after() {
    for (const o of this.forced) o.frustumCulled = true;
    this.forced.length = 0;
  }
}
