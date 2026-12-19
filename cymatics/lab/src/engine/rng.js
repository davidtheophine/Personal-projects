// Seeded randomness. Every random draw in the engine comes from here (and the shaders use the same
// PCG hash), so a recording, a pattern and a seed always give the same image.

/** PCG hash of a 32-bit unsigned integer (O'Neill's RXS-M-XS), as in the shaders. */
export function pcg(v) {
  const state = (Math.imul(v >>> 0, 747796405) + 2891336453) >>> 0
  const word = Math.imul(((state >>> ((state >>> 28) + 4)) ^ state) >>> 0, 277803737) >>> 0
  return ((word >>> 22) ^ word) >>> 0
}

/** A small seeded generator: next() in [0, 1), normal() ~ N(0, 1), int(n) in [0, n). */
export function rng(seed = 1) {
  let s = pcg(seed >>> 0)
  const next = () => {
    s = pcg(s + 0x9e3779b9)
    return s / 4294967296
  }
  return {
    next,
    normal() {
      let u = 0
      while (u === 0) u = next()
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * next())
    },
    int: (n) => Math.floor(next() * n),
  }
}
