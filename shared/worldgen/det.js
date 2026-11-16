// Sines and angles made of + - * / and square roots only.
// Math.sin, Math.atan2, Math.exp, Math.pow and Math.hypot may differ in their last bit between two engines; a world
// built on them could differ between a player's page and the server (at a tie a river turns the other way, and all
// below it is another world). IEEE gives + - * / and the square root the same bits everywhere, so the generator uses
// only these (tools/worldgen-test.js reads the sources for it). Precise to about 1e-10: far finer than a cell.

export const PI = 3.141592653589793, TAU = 2 * PI, RAD = PI / 180;

/** The sine of an angle in radians. */
export function sin(a) {
  a -= TAU * Math.floor(a / TAU + 0.5); // into -PI..PI
  if (a > PI / 2) a = PI - a; // and into -PI/2..PI/2, where the series is short
  else if (a < -PI / 2) a = -PI - a;
  const q = a * a;
  return a * (1 + q * (-1 / 6 + q * (1 / 120 + q * (-1 / 5040 + q * (1 / 362880 + q * (-1 / 39916800 + q * (1 / 6227020800 - q / 1307674368000)))))));
}
export const cos = a => sin(a + PI / 2);

// (the arc tangent of a number up to 1: halved twice by atan z = 2 atan(z / (1 + sqrt(1 + z²))), then a short series)
function atan(z) {
  z /= 1 + Math.sqrt(1 + z * z);
  z /= 1 + Math.sqrt(1 + z * z);
  const q = z * z;
  return 4 * z * (1 + q * (-1 / 3 + q * (1 / 5 + q * (-1 / 7 + q * (1 / 9 + q * (-1 / 11 + q / 13))))));
}
/** The angle of the point (x, y), radians -PI..PI, as Math.atan2 gives it. */
export function atan2(y, x) {
  if (x === 0 && y === 0) return 0;
  if (Math.abs(y) <= Math.abs(x)) return atan(y / x) + (x > 0 ? 0 : y >= 0 ? PI : -PI);
  return (y > 0 ? PI / 2 : -PI / 2) - atan(x / y);
}

export const hypot = (x, z) => Math.sqrt(x * x + z * z);
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;

/** Where a point lies round МИД, degrees 0..360: 0 east, growing anticlockwise with north up (as the plan counts). */
export function bearing(x, z) {
  const d = atan2(-z, x) / RAD;
  return d < 0 ? d + 360 : d;
}
/** How far apart two bearings are, degrees 0..180. */
export function apart(a, b) {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
}
/** Whether a bearing lies in the arc from a round to b (anticlockwise; it may pass 0). */
export const inArc = (t, a, b) => (a < b ? t >= a && t < b : t >= a || t < b);
