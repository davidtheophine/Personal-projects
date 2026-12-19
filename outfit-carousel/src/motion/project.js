// Momentum projection: where a flick comes to rest.
//
// This is the exponential-decay form Apple ships in the Designing Fluid
// Interfaces sample code -- NOT the physics-textbook v^2/(2a). Using the wrong
// one is why so many carousels feel like they stop short of where you threw them.
export const project = (velocity, decel = 0.99) =>
  (velocity / 1000) * decel / (1 - decel)

// Progressive resistance past a boundary. A hard stop reads as frozen; this
// reads as "responsive, but there's nothing more here".
export const rubberband = (overshoot, dimension, c = 0.55) =>
  (overshoot * dimension * c) / (dimension + c * Math.abs(overshoot))

// Clamp to [min,max], but let the value travel past with resistance.
export function withRubberband(x, min, max, dimension, c = 0.55) {
  if (x < min) return min - rubberband(min - x, dimension, c)
  if (x > max) return max + rubberband(x - max, dimension, c)
  return x
}

// Tracks a short position history so release velocity reflects the last few
// events rather than one noisy frame.
export function createVelocityTracker(window = 5) {
  const samples = []
  return {
    add(value, time) {
      samples.push({ value, time })
      if (samples.length > window) samples.shift()
    },
    reset() {
      samples.length = 0
    },
    // px (or world units) per second
    get() {
      if (samples.length < 2) return 0
      const a = samples[0]
      const b = samples[samples.length - 1]
      const dt = (b.time - a.time) / 1000
      if (dt <= 0) return 0
      return (b.value - a.value) / dt
    },
  }
}
