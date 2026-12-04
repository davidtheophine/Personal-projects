// An envelope's flap, as paper. Lifted by its tip it arcs: its crease holds back and its free end
// leads, the bend gathered toward the crease and the free end running straight (a strip held at
// one end and lifted at the other bends most at the held end). Laid fully open it keeps a little
// of its crease rather than lying dead flat, as a re-opened flap does. Moved quickly, its free end
// trails the motion, and swings past and settles as the motion stops (`flex`: a spring on the
// flap's speed, run by MailShelf's frame callback).
//
// Pure maths, worklets: the flap's angle along it, and the strips it's drawn in (scene.js). Angles
// are the flap's turn about its crease: 0 shut flat on the envelope's back, π laid open flat.

export const FLAP = {
  strips: 14, // pieces it's drawn in, finer toward the crease
  lift: 0.62, // rad: how much more open the free end is than the crease, half way open
  memory: 0.26, // rad the crease keeps, laid fully open
  lag: 0.11, // s: how far the free end trails, per rad/s of the flap's speed
  maxLag: 0.7, // rad
}

function clamp01(x) {
  'worklet'
  return Math.min(1, Math.max(0, x))
}

/** The flap's turn at `x` along it (0 the crease … 1 its tip), opened `theta`, trailing `flex` (rad),
 *  bent `bend` times as much as FLAP.lift (the tuning panel's Flap bend; 1 if not given). */
export function flapAngle(theta, x, flex, bend) {
  'worklet'
  // the bend gathers toward the crease; the free end runs straight
  const g = 2 * x - x * x
  const k = FLAP.lift * (bend === undefined || bend === null ? 1 : bend) * Math.sin(theta) - flex
  // laid open, the crease stays a little closed, easing out toward the tip
  const o = clamp01((theta / Math.PI - 0.6) / 0.4)
  const memory = FLAP.memory * o * o * (3 - 2 * o) * (1 - g)
  return Math.min(Math.PI, Math.max(0, theta + k * (g - 2 / 3) - memory))
}

// strips are finer toward the crease: strip i runs from (i/n)^STRIP_POW to ((i+1)/n)^STRIP_POW
const STRIP_POW = 1.35

/** The flap in strips, crease to tip, `len` pt long: [{ s0, s1, phi }] (s in pt from the crease). */
export function flapStrips(theta, flex, len, bend) {
  'worklet'
  const n = FLAP.strips
  const out = new Array(n)
  for (let i = 0; i < n; i++) {
    const x0 = Math.pow(i / n, STRIP_POW)
    const x1 = Math.pow((i + 1) / n, STRIP_POW)
    out[i] = { s0: x0 * len, s1: x1 * len, phi: flapAngle(theta, (x0 + x1) / 2, flex, bend) }
  }
  return out
}

/** Which of flapStrips' strips holds the point `s` pt from the crease, of a flap `len` long. */
export function stripAt(s, len) {
  'worklet'
  const n = FLAP.strips
  const x = Math.min(1, Math.max(0, s / len))
  return Math.min(n - 1, Math.floor(n * Math.pow(x, 1 / STRIP_POW)))
}

/** The trailing a flap moving at `w` rad/s settles toward (the spring's target). */
export function flapLagTarget(w) {
  'worklet'
  return Math.max(-FLAP.maxLag, Math.min(FLAP.maxLag, FLAP.lag * w))
}
