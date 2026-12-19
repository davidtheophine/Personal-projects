// World-frame poses for the heading and pointing tests: an independent check on src/sensors (it
// shares no code with what it tests). Not a test file itself (the runner picks up *.test.mjs).

export const D2R = Math.PI / 180
export const R2D = 180 / Math.PI
export const G = 9.81
export const wrap360 = (a) => ((a % 360) + 360) % 360
export const wrap180 = (a) => {
  const w = wrap360(a)
  return w > 180 ? w - 360 : w
}
// --- a little 3x3 algebra, independent of the code under test --------------------------------
export const Rx = (a) => [[1, 0, 0], [0, Math.cos(a), -Math.sin(a)], [0, Math.sin(a), Math.cos(a)]]
export const Ry = (a) => [[Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]]
export const Rz = (a) => [[Math.cos(a), -Math.sin(a), 0], [Math.sin(a), Math.cos(a), 0], [0, 0, 1]]
export const mul = (A, B) => A.map((r) => [0, 1, 2].map((j) => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]))
export const apply = (A, v) => A.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2])
export const T = (A) => [0, 1, 2].map((i) => [A[0][i], A[1][i], A[2][i]])

export function quatFromMatrix(m) {
  const tr = m[0][0] + m[1][1] + m[2][2]
  if (tr > 0) {
    const s = Math.sqrt(tr + 1) * 2
    return { w: s / 4, x: (m[2][1] - m[1][2]) / s, y: (m[0][2] - m[2][0]) / s, z: (m[1][0] - m[0][1]) / s }
  }
  if (m[0][0] > m[1][1] && m[0][0] > m[2][2]) {
    const s = Math.sqrt(1 + m[0][0] - m[1][1] - m[2][2]) * 2
    return { w: (m[2][1] - m[1][2]) / s, x: s / 4, y: (m[0][1] + m[1][0]) / s, z: (m[0][2] + m[2][0]) / s }
  }
  if (m[1][1] > m[2][2]) {
    const s = Math.sqrt(1 + m[1][1] - m[0][0] - m[2][2]) * 2
    return { w: (m[0][2] - m[2][0]) / s, x: (m[0][1] + m[1][0]) / s, y: s / 4, z: (m[1][2] + m[2][1]) / s }
  }
  const s = Math.sqrt(1 + m[2][2] - m[0][0] - m[1][1]) * 2
  return { w: (m[1][0] - m[0][1]) / s, x: (m[0][2] + m[2][0]) / s, y: (m[1][2] + m[2][1]) / s, z: s / 4 }
}

// World is ENU (x east, y north, z up). R maps device vectors to world vectors; at R = I the
// phone lies flat, face up, top pointing north.
//
// pose(ψ, θ, ρ): you face azimuth ψ; the phone is tilted up toward you by θ (0 flat, 90 upright,
// >90 past vertical) and rotated in your hand by ρ, counter-clockwise as you see the screen.
export const pose = (psi, theta, rho) => mul(Rz(-psi * D2R), mul(Rx(theta * D2R), Rz(rho * D2R)))
export const gravityOf = (R) => apply(T(R), [0, 0, -G])
export const azimuthOf = (w) => wrap360(Math.atan2(w[0], w[1]) * R2D)

// What iOS reports (the model in README.md): the top edge after the smallest rotation that lays
// the screen flat, i.e. the swing–twist twist about vertical, via the quaternion.
export function iosHeading(R) {
  const q = quatFromMatrix(R)
  return wrap360(-2 * Math.atan2(q.z, q.w) * R2D)
}
// Android's expo-location: the top edge projected onto the horizontal.
export const androidHeading = (R) => azimuthOf(apply(R, [0, 1, 0]))

export const backAzimuth = (R) => azimuthOf(apply(R, [0, 0, -1]))

// Laying the screen flat, in the world frame: the smallest rotation that turns the screen to face
// the sky, applied to a direction drawn on the screen. Where something drawn on the screen points
// "in the world" is its azimuth after this (for a flat phone, simply its azimuth).
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export function rotAbout(v, k, a) {
  const c = Math.cos(a)
  const s = Math.sin(a)
  const kv = cross(k, v)
  const kd = dot(k, v) * (1 - c)
  return [0, 1, 2].map((i) => v[i] * c + kv[i] * s + k[i] * kd)
}
export function layFlat(R, v) {
  const n = apply(R, [0, 0, 1])
  const w = apply(R, v)
  const axis = cross(n, [0, 0, 1])
  const s = Math.hypot(...axis)
  if (s < 1e-12) return w
  return rotAbout(w, axis.map((x) => x / s), Math.atan2(s, n[2]))
}
// where the bottle points in the world when it's drawn at `theta` (radians clockwise from the
// screen's top edge)
export const needleWorld = (R, theta) => azimuthOf(layFlat(R, [Math.sin(theta), Math.cos(theta), 0]))

// the device-frame angular velocity (what CoreMotion's rotationRate reports) that carries R0 to
// R1 in dt: R1 = R0·exp([ω]× dt)
export function omegaBetween(R0, R1, dt) {
  const q = quatFromMatrix(mul(T(R0), R1))
  const s = Math.hypot(q.x, q.y, q.z)
  if (s < 1e-15) return [0, 0, 0]
  const a = (2 * Math.atan2(s, q.w)) / dt
  return [(q.x / s) * a, (q.y / s) * a, (q.z / s) * a]
}
