// A small seeded PRNG (mulberry32) so stills, tests and the lab's thumbnails are repeatable.
export function makeRng(seed = 1) {
  let a = seed >>> 0 || 0x9e3779b9
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  next.range = (lo, hi) => lo + (hi - lo) * next()
  next.pick = (arr) => arr[Math.floor(next() * arr.length) % arr.length]
  return next
}

export const TAU = Math.PI * 2
export const wrapPi = (a) => a - TAU * Math.floor((a + Math.PI) / TAU)
export const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x)

// Vectors as plain arrays: tiny helpers, no allocation-heavy classes in the hot loop.
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const len = (a) => Math.hypot(a[0], a[1], a[2])
export function norm(a, out = [0, 0, 0]) {
  const l = len(a) || 1
  out[0] = a[0] / l
  out[1] = a[1] / l
  out[2] = a[2] / l
  return out
}
export function cross(a, b, out = [0, 0, 0]) {
  const x = a[1] * b[2] - a[2] * b[1]
  const y = a[2] * b[0] - a[0] * b[2]
  const z = a[0] * b[1] - a[1] * b[0]
  out[0] = x
  out[1] = y
  out[2] = z
  return out
}

// One exact step of a damped oscillator  x'' + 2ζω x' + ω² (x − u) = 0  with u held constant over
// the step. Exact for any ω·dt, so stiff modes never blow up (they reach ~40 rad/s).
export function oscStep(x, v, u, omega, zeta, dt) {
  if (omega <= 0) return [x + v * dt, v]
  const y0 = x - u
  const z = Math.min(zeta, 0.999)
  const wd = omega * Math.sqrt(1 - z * z)
  const e = Math.exp(-z * omega * dt)
  const c = Math.cos(wd * dt)
  const s = Math.sin(wd * dt)
  const k = (v + z * omega * y0) / wd
  // y(t) = e^(−zωt)·(y0·cos + k·sin);  y'(t) = e^(−zωt)·(−zω(y0·cos + k·sin) + wd(−y0·sin + k·cos))
  const y = e * (y0 * c + k * s)
  const dv = e * (-z * omega * (y0 * c + k * s) + wd * (-y0 * s + k * c))
  return [u + y, dv]
}
