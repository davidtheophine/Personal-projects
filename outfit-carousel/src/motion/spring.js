// Apple's two-parameter spring model: damping ratio + response, not mass/
// stiffness/damping. Stepped by hand from useFrame so it can be interrupted,
// re-targeted, and handed a velocity at any instant.
//
//   zeta     1.0 = critically damped (no overshoot). < 1.0 overshoots.
//   response seconds to reach the target. NOT a duration -- a spring has no
//            fixed duration; settle time emerges from the parameters.

// ?slow scales every spring at once, so motion can be reviewed frame-by-frame.
// Global rather than threaded: a partially-scaled scene tells you nothing.
let timeScale = 1
export const setTimeScale = (v) => { timeScale = v }

export function createSpring({ value = 0, zeta = 1, response = 0.35 } = {}) {
  return { value, velocity: 0, target: value, zeta, response }
}

// Sub-stepped at a fixed 1/120s. A single large step at low `response` makes
// semi-implicit Euler blow up, and dt spikes whenever the tab is backgrounded.
export function stepSpring(s, dt) {
  const omega = (2 * Math.PI) / s.response
  const k = omega * omega
  const c = 2 * s.zeta * omega
  let remaining = Math.min(dt, 0.1) * timeScale
  while (remaining > 0) {
    const h = Math.min(1 / 120, remaining)
    const a = -k * (s.value - s.target) - c * s.velocity
    s.velocity += a * h
    s.value += s.velocity * h
    remaining -= h
  }
  return s.value
}

// Re-target without discontinuity. Omitting `velocity` keeps the spring's
// current velocity, which is what makes a mid-flight reversal smooth instead
// of hitting a brick wall.
export function setTarget(s, target, velocity) {
  s.target = target
  if (velocity !== undefined) s.velocity = velocity
}

// Pin the spring to a value the user is dragging: no velocity, no target gap.
export function holdSpring(s, value) {
  s.value = value
  s.target = value
  s.velocity = 0
}
