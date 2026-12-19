// Motion helpers, from Pointillist's src/components/motion.js. They are worklets, so gesture
// callbacks can call them on the UI thread.
//
// Two traps decide how this file is written. A worklet captures the functions it calls at the
// moment it is defined, so a helper declared *below* its caller is undefined on the UI thread
// (it works in Node, which hoists). And default parameters are not captured — `f(x, rate = RATE)`
// throws on device — so defaults are applied in the body instead.

export function clamp(value, lo, hi) {
  'worklet'
  return Math.min(hi, Math.max(lo, value))
}

export function mix(a, b, t) {
  'worklet'
  return a + (b - a) * t
}

/**
 * Where a flick would come to rest if it kept decelerating — Apple's
 * exponential-decay projection, not v²/2a. Velocity in points per second.
 */
export function project(velocity, decelerationRate) {
  'worklet'
  const rate = decelerationRate ?? 0.998
  return ((velocity / 1000) * rate) / (1 - rate)
}

/** The further past an edge, the less it follows the finger. */
export function rubberband(overshoot, dimension) {
  'worklet'
  const c = 0.55
  return (overshoot * dimension * c) / (dimension + c * Math.abs(overshoot))
}
