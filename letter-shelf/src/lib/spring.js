// The shelf's motion, as the playground has it (portfolio ShelfView.tsx): one continuous
// position, a flick that coasts for a moment and lands no more than a couple of cards from
// where the gesture began, and a critically damped spring that carries it home.

/**
 * Where a released drag lands, in cards. `s` is the position at release, `start` where the
 * gesture began, `v` the release speed in cards per second (already 0 if the finger paused).
 * David, on the About carousel: "only moves by 1 or 2 at max, with the maximum force …
 * more tactile and more intentional".
 */
export function throwTarget(s, start, v, throwSec, throwMax) {
  'worklet'
  const projected = s + v * throwSec
  return Math.round(Math.max(start - throwMax, Math.min(start + throwMax, projected)))
}

/**
 * The playground's settle as a Reanimated physics spring: critically damped, landing in about
 * `settleSec`. Physics on purpose — giving Reanimated 4.7 a `dampingRatio` switches it to
 * duration mode, whose duration is perceptual (×1.5) and which re-solves stiffness for every
 * throw's velocity.
 */
export function settleSpring(settleSec, velocity = 0) {
  'worklet'
  const w = (2 * Math.PI) / settleSec
  return { mass: 1, stiffness: w * w, damping: 2 * w, velocity }
}

/** Rubber-banding past an end, for a shelf that doesn't loop. */
export function rubber(s, min, max) {
  'worklet'
  const k = 0.32
  if (s < min) return min - (1 - 1 / ((min - s) * k + 1)) / k
  if (s > max) return max + (1 - 1 / ((s - max) * k + 1)) / k
  return s
}

/** One step of a critically damped spring toward `target` (for tests and frame callbacks). */
export function stepCritical(x, v, target, w, dt) {
  'worklet'
  // exact solution over dt
  const e = Math.exp(-w * dt)
  const d = x - target
  const c = v + w * d
  return { x: target + (d + c * dt) * e, v: (v - c * w * dt) * e }
}
