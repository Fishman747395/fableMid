// The camera's way back from a wall, and the mouse's false moves:  node tools/camera-test.js
// Both are felt as «the camera glitches when I turn it»: the first as hops of its distance beside a wall, the second
// as a jerk aside. Plain functions of the page's code, run here without a browser.
import assert from 'node:assert/strict';
import { CAM, freeBehind } from '../client/camera.js';
import { MOUSE, MouseFilter, captureMouse } from '../client/input.js';

// a wall along z, its face 3 m behind her (everything with x < -3 is the house), 10 m high
const W = { col: { blocked: (x, z, big, y) => x < -3 && y < 10 } };
const from = { x: 0, y: 2, z: 0 };
const back = (yaw, pitch = 0) => ({ x: -Math.cos(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: Math.sin(yaw) * Math.cos(pitch) });

{
  for (const yaw of [0, 0.3, 0.7, 1.0]) {
    const free = freeBehind(W, from, back(yaw), 7), wall = 3 / Math.cos(yaw);
    assert.ok(free <= wall && wall - free < 0.02, `looking ${yaw} rad off the wall's face the way back is ${free.toFixed(3)} m, the wall is ${wall.toFixed(3)} m away`);
  }
  assert.equal(freeBehind(W, from, back(Math.PI), 7), 7, 'away from the wall the way back is not the whole of it');
  assert.equal(freeBehind(W, from, back(0), 2.7), 2.7, 'a wall further than it wants to stand shortens its way');
  assert.ok(Math.abs(freeBehind(W, from, back(0), 3.2) - 3) < 0.02, 'a wall between two tries of the way is not found');
  assert.equal(freeBehind(W, { ...from, y: 9 }, back(0, 0.5), 7), 7, 'the way back passes over the house and is stopped by it');
  console.log('  ok  the way back ends at the wall\'s face, to 2 cm');
}
{
  // under the land a wall is thin (the underground's: 0.3 m, a passage's side, with the next passage behind it): the way
  // back is tried often enough not to step over it
  const thin = { underAt: () => ({}), col: { blocked: (x, z, big, y, under) => under && x < -1.2 && x > -1.5 } };
  for (const yaw of [0, 0.4, 0.8]) {
    const free = freeBehind(thin, from, back(yaw), 7), wall = 1.2 / Math.cos(yaw);
    assert.ok(free <= wall + 0.01, `under the land, ${yaw} rad off a thin wall 1.2 m away, the way back went ${free.toFixed(2)} m: through it`);
  }
  console.log('  ok  under the land the way back stops at a thin wall, not past it');
}
{
  // turning beside the wall: the distance follows the wall, it does not hop by the half metre the way is tried at
  let worst = 0, last = freeBehind(W, from, back(-1.2), 7);
  for (let yaw = -1.2; yaw <= 1.2; yaw += 0.002) {
    const free = freeBehind(W, from, back(yaw), 7);
    worst = Math.max(worst, Math.abs(free - last));
    last = free;
  }
  assert.ok(worst < 0.05 && CAM.step > 10 * worst, `turning by 0.002 rad the way back changed by ${worst.toFixed(3)} m at once`);
  console.log(`  ok  turning beside a wall the distance changes smoothly (${(worst * 100).toFixed(1)} cm a step of the turn at most)`);
}
{
  const turn = (moves, lockedAt = -1e9) => {
    const f = new MouseFilter();
    f.lockedAt = lockedAt;
    return moves.map(([dx, t]) => f.real(dx, 0, t));
  };
  assert.deepEqual(turn([[5, 0], [7, 8], [6, 16], [9, 24]]), [true, true, true, true], 'a slow turn is cut');
  assert.deepEqual(turn([[90, 0], [110, 8], [100, 16], [95, 24]]), [true, true, true, true], 'a fast turn is cut');
  assert.deepEqual(turn([[200, 0]]), [true], 'the first move of a flick from rest is cut');
  assert.deepEqual(turn([[6, 0], [7, 8], [300, 16], [6, 24]]), [true, true, false, true], 'one move many times the ones round it is taken for a turn');
  assert.deepEqual(turn([[MOUSE.huge + 1, 0]]), [false], 'a move longer than any hand makes is taken');
  assert.deepEqual(turn([[40, 1000], [5, 1100], [5, 1200]], 1000 - 10), [false, false, true], 'the jump right after the mouse is captured is taken');
  // with the mouse's raw moves nothing is false and nothing is held back: a flick is hundreds of counts a frame
  const raw = new MouseFilter();
  raw.raw = true;
  assert.deepEqual([[6, 0], [7, 5], [-327, 10], [-318, 15], [-358, 20], [4, 25]].map(([dx, t]) => raw.real(dx, 307, t)), [true, true, true, true, true, true], 'a raw move is dropped');
  console.log('  ok  a hand\'s turns pass, the browser\'s false moves do not; raw moves all pass');
}
{
  // the mouse is asked for with its raw moves; where there are none, the usual way; a refusal throws nothing
  const asks = [], unsupported = Object.assign(new Error('no raw moves here'), { name: 'NotSupportedError' });
  const el = answer => ({ requestPointerLock: opts => (asks.push(opts), answer(opts)) });
  assert.equal(await captureMouse(el(() => Promise.resolve())), 'raw');
  assert.deepEqual(asks.splice(0), [{ unadjustedMovement: true }], 'the raw moves of the mouse are not asked for');
  assert.equal(await captureMouse(el(opts => (opts ? Promise.reject(unsupported) : Promise.resolve()))), 'usual');
  assert.deepEqual(asks.splice(0), [{ unadjustedMovement: true }, undefined], 'with no raw moves the mouse is not taken the usual way');
  assert.equal(await captureMouse(el(() => undefined)), 'usual'); // (an old browser: no promise, the mouse is taken)
  assert.equal(asks.splice(0).length, 1, 'an old browser is asked twice');
  assert.equal(await captureMouse(el(() => Promise.reject(Object.assign(new Error('too soon after Esc'), { name: 'SecurityError' })))), null);
  assert.equal(asks.splice(0).length, 1, 'a refusal is asked again by itself');
  console.log('  ok  the mouse is taken with its raw moves, or the usual way where there are none');
}

// The mouse frame by frame for the F8 log (client/mouse-trace.js): each frame's moves, how far, how old the oldest was;
// a frame with none says so; only the frames asked for come back, oldest first, and no more than it keeps
{
  const { MouseTrace } = await import('../client/mouse-trace.js');
  const t = new MouseTrace();
  t.frame(100, 0, 0);
  t.move(101), t.move(103);
  t.frame(106, 12, -3);
  t.frame(112, 0, 0);
  t.move(90);
  t.frame(118, 40, 1);
  const f = t.since(105);
  assert.deepEqual(f, [[106, 6, 12, -3, 2, 5], [112, 6, 0, 0, 0, -1], [118, 6, 40, 1, 1, 28]]);
  for (let k = 0; k < 5000; k++) t.frame(200 + k, 1, 0);
  const all = t.since(0);
  assert.ok(all.length === 1200 && all[0][0] === 200 + 5000 - 1200 && all[1199][0] === 200 + 4999, 'the trace keeps another number of frames, or not the last ones');
  console.log('  ok  the mouse frame by frame for the F8 log: moves, how far, how old; the last 1200 frames');
}

// «Кадры» (client/frame-pace.js): on a 360 Hz screen, drawn in every second refresh the picture is drawn at an even
// 180 (every second call, never two in a row nor two missed); a slow frame now and then does not change the measured
// refresh; before the refresh is known and at «все» nothing is left undrawn
{
  const { FramePace } = await import('../client/frame-pace.js');
  const refresh = 1000 / 360, run = (p, n, from = 0) => Array.from({ length: n }, (_, k) => !p.skip(from + k * refresh));
  const half = new FramePace(2);
  assert.ok(run(half, 29).every(d => d), 'a frame is left undrawn before the screen is measured');
  for (let k = 0; k < 60; k++) half.skip(29 * refresh + k * refresh + (k % 10 === 0 ? 2 * refresh : 0)); // (some slow frames)
  assert.ok(Math.abs(half.refresh - refresh) < 0.01, `the refresh measured as ${half.refresh} ms`);
  assert.ok(Math.abs(half.rate() - 180) < 1 && Math.abs(half.rate(1) - 360) < 1, 'the frames a second said wrong');
  const drawn = run(half, 40, 1000);
  assert.ok(drawn.every((d, k) => k === 0 || d !== drawn[k - 1]), `not every second refresh: ${drawn.map(Number).join('')}`);
  const all = new FramePace(1);
  assert.ok(run(all, 100).every(d => d), '«все» leaves a frame undrawn');
  assert.equal(new FramePace(7).every, 1, 'a broken setting is not taken as «все»');
  console.log('  ok  «Кадры»: every second refresh at 360 Hz is an even 180; «все» draws each; a slow frame does not fool the measure');
}
