// Shaders built before they are needed. A material three.js has never drawn gets its shader built the first time it comes into view
// — on Windows that can stop a frame for a good part of a second: turning round at the airfield, the camera jerked (F8 replays of
// 9 Nov: 0.5–1.2 rad in a frame, the FPS down to 60). Once a second this looks over what is in the scene (visible, near or not) for
// materials not built yet, and has the things that wear them built in the background (compileAsync: the driver builds them in
// parallel, the frame goes on), so by the time they are turned to they are ready.
// Only those things, not the scene: three.js prepares every material of what it is given, on the frame's own thread, and the
// scene is thousands of objects — a frame of 50 ms every second for as long as new streets and fields kept coming in (the
// «lag once a second» of the F8 replays of 10 Nov).
// The waiting for the driver is done here, not by three.js's compileAsync: that one looks at every material's program until all
// are built, and a material freed meanwhile (a bullet, a passer-by gone before its shader was ready: client/drop.js) has none —
// it threw, never finished, and no shader was built ahead again until the page was loaded anew.
const EVERY = 1000; // ms between looks
const POLL = 10; // ms between looks at whether the driver has built what it was given

export function prewarm(renderer, scene, camera) {
  let next = 0, busy = false;
  const program = m => renderer.properties.get(m).currentProgram;
  const fresh = m => !program(m);
  return now => {
    if (busy || now < next || !renderer.compileAsync) return;
    next = now + EVERY;
    const news = [];
    scene.traverseVisible(o => {
      // (a skinned model is built when it loads: client/hero-model.js, views.js)
      if (!o.material || o.isSkinnedMesh) return;
      if (Array.isArray(o.material) ? o.material.some(fresh) : fresh(o.material)) news.push(o);
    });
    if (!news.length) return;
    busy = true;
    // (three.js walks what it compiles with traverse() and looks for lights in it with traverseVisible(), no more: the new things
    // stand in for a scene of their own, lit by the real one)
    const part = /** @type {any} */ ({ traverse: f => news.forEach(f), traverseVisible() {} });
    const mats = renderer.compile(part, camera, scene); // (starts them; the driver builds in parallel, the frame goes on)
    const wait = () => {
      for (const m of mats) {
        const p = program(m);
        if (!p || p.isReady()) mats.delete(m); // (no program: freed with its thing meanwhile)
      }
      if (mats.size) setTimeout(wait, POLL);
      else busy = false;
    };
    wait();
  };
}
