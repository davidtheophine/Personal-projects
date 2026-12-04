// A flat piece of paper turned about the screen's x axis, seen through a pinhole camera.
//
// Screen space is x right, y down, z toward the viewer, in points. The eye sits at
// (ex, ey, P): P points in front of the screen, looking straight at (ex, ey). A point
// (X, Y, Z) lands on screen at
//
//     x = ex + (X − ex)·P/(P − Z),   y = ey + (Y − ey)·P/(P − Z)
//
// which, in homogeneous form, is (X − ex·Z/P,  Y − ey·Z/P,  1 − Z/P).
//
// A piece is described in paper coordinates (u, v): u across the sheet, v along it. The
// piece that starts at sheet position v0 sits at
//
//     (x0 + u,  y0 + (v − v0)·cos θ,  z0 + (v − v0)·sin θ)
//
// so θ is its heading: 0 lies flat facing the viewer, positive tips its far end toward the
// viewer. The whole projection is then one 3×3, which is exactly what Skia draws with: React
// Native Skia reduces any 4×4 to 3×3 (indices 0, 1, 3, 4, 5, 7, 12, 13, 15 —
// cpp/api/JsiSkMatrix.h), so a 4×4 chain would only be a slower way to the same numbers.
//
// The matrix is row-major in Skia's order: [scaleX, skewX, transX, skewY, scaleY, transY,
// pers0, pers1, pers2], taking (u, v, 1) to the screen. Lying flat at z = 0 it is a pure
// translate, which keeps text sampled 1:1 and crisp at rest.

// `k` stretches the piece along v (1 = paper length): a bowed sheet's strips are chords of the
// bow, a hair longer or shorter than the paper they carry.
export function pieceMatrix(x0, y0, z0, theta, v0, ex, ey, P, k = 1) {
  'worklet'
  const c = Math.cos(theta) * k
  const s = Math.sin(theta) * k
  const invP = 1 / P
  // Rows in (u, t, 1), with t = v − v0 ...
  const b = -ex * s * invP
  const e = c - ey * s * invP
  const h = -s * invP
  const tx = x0 - ex * z0 * invP
  const ty = y0 - ey * z0 * invP
  const tw = 1 - z0 * invP
  // ... then t = v − v0 folded into the last column.
  return [1, b, tx - b * v0, 0, e, ty - e * v0, 0, h, tw - h * v0]
}

// The homogeneous w of a piece at sheet position v (1 at the screen plane, 0 at the eye).
// A piece is drawable only while w stays well above 0 along its whole length.
export function pieceW(z0, theta, v0, v, P, k = 1) {
  'worklet'
  return 1 - (z0 + (v - v0) * k * Math.sin(theta)) / P
}

// Where a 3D point lands on screen; null when it's at or behind the eye.
export function project(X, Y, Z, ex, ey, P) {
  'worklet'
  const w = 1 - Z / P
  if (w <= 1e-6) return null
  return { x: ex + (X - ex) / w, y: ey + (Y - ey) / w, w }
}

// Apply a row-major 3×3 to (u, v).
export function mapPoint(m, u, v) {
  'worklet'
  const w = m[6] * u + m[7] * v + m[8]
  return { x: (m[0] * u + m[1] * v + m[2]) / w, y: (m[3] * u + m[4] * v + m[5]) / w, w }
}

// a · b, both row-major 3×3.
export function mul3(a, b) {
  'worklet'
  return [
    a[0] * b[0] + a[1] * b[3] + a[2] * b[6],
    a[0] * b[1] + a[1] * b[4] + a[2] * b[7],
    a[0] * b[2] + a[1] * b[5] + a[2] * b[8],
    a[3] * b[0] + a[4] * b[3] + a[5] * b[6],
    a[3] * b[1] + a[4] * b[4] + a[5] * b[7],
    a[3] * b[2] + a[4] * b[5] + a[5] * b[8],
    a[6] * b[0] + a[7] * b[3] + a[8] * b[6],
    a[6] * b[1] + a[7] * b[4] + a[8] * b[7],
    a[6] * b[2] + a[7] * b[5] + a[8] * b[8],
  ]
}

// A screen-space turn by `angle` (radians) about (cx, cy), then a shift by (dx, dy): the
// sideways throw of a card, applied after its projection.
export function screenTurn(angle, cx, cy, dx, dy) {
  'worklet'
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  return [c, -s, cx - c * cx + s * cy + dx, s, c, cy - s * cx - c * cy + dy, 0, 0, 1]
}

// Is the piece's front facing the eye? The sign of its projected (u, v) frame's area, taken
// at its own start v0. The map keeps one orientation everywhere it's drawable (w > 0), so
// one point is enough — but it has to be a point on the piece, where w > 0.
export function facesViewer(m, v0) {
  'worklet'
  const a = mapPoint(m, 0, v0)
  const bu = mapPoint(m, 1, v0)
  const bv = mapPoint(m, 0, v0 + 1)
  const cross = (bu.x - a.x) * (bv.y - a.y) - (bu.y - a.y) * (bv.x - a.x)
  return cross > 0
}

// A flat piece w wide, turned by ψ about the vertical line through its middle — an envelope
// turned over in your hand — its top-left corner at (x0, y0, z0) when ψ = 0. Positive ψ brings
// its right edge toward the viewer. Past ψ = π/2 its back faces you, mirrored left to right:
// compose this with mirrorU to draw the back the right way round.
//
//     X = cx + (u − w/2)·cos ψ,   Y = y0 + v,   Z = z0 + (u − w/2)·sin ψ
export function pieceMatrixY(x0, y0, z0, psi, w, ex, ey, P) {
  'worklet'
  const c = Math.cos(psi)
  const s = Math.sin(psi)
  const invP = 1 / P
  const hw = w / 2
  const cx = x0 + hw
  const zc = z0 - hw * s // Z at u = 0
  return [c - ex * s * invP, 0, cx - hw * c - ex * zc * invP, -ey * s * invP, 1, y0 - ey * zc * invP, -s * invP, 0, 1 - zc * invP]
}

// (u, v) → (w − u, v): a piece's back, seen from behind, reads the right way round.
export function mirrorU(w) {
  'worklet'
  return [-1, 0, w, 0, 1, 0, 0, 0, 1]
}

// A projection with no real perspective in it (a flat piece parallel to the screen) has a
// constant w; dividing it out gives Skia a plain scale + translate.
export function affine(m) {
  'worklet'
  if (m[6] !== 0 || m[7] !== 0 || m[8] === 1) return m
  const k = 1 / m[8]
  return [m[0] * k, m[1] * k, m[2] * k, m[3] * k, m[4] * k, m[5] * k, 0, 0, 1]
}

// The inverse of a row-major 3×3 (null if it's singular): undoes a piece's matrix, so a clip
// set in a piece's own points can be followed by drawing in screen points again.
export function invert3(m) {
  'worklet'
  const a = m[4] * m[8] - m[5] * m[7]
  const b = m[5] * m[6] - m[3] * m[8]
  const d = m[3] * m[7] - m[4] * m[6]
  const det = m[0] * a + m[1] * b + m[2] * d
  if (Math.abs(det) < 1e-12) return null
  const k = 1 / det
  return [
    a * k,
    (m[2] * m[7] - m[1] * m[8]) * k,
    (m[1] * m[5] - m[2] * m[4]) * k,
    b * k,
    (m[0] * m[8] - m[2] * m[6]) * k,
    (m[2] * m[3] - m[0] * m[5]) * k,
    d * k,
    (m[1] * m[6] - m[0] * m[7]) * k,
    (m[0] * m[4] - m[1] * m[3]) * k,
  ]
}

// Any flat piece in 3D, seen through the pinhole: its (u, v) = (0, 0) corner at o, and one point
// of u and of v along the vectors a and b (so X = o + u·a + v·b). Covers what pieceMatrix and
// pieceMatrixY do singly — a flap swinging on its fold while its envelope turns over, too.
export function planeMatrix(o, a, b, ex, ey, P) {
  'worklet'
  const invP = 1 / P
  return [
    a[0] - ex * a[2] * invP,
    b[0] - ex * b[2] * invP,
    o[0] - ex * o[2] * invP,
    a[1] - ey * a[2] * invP,
    b[1] - ey * b[2] * invP,
    o[1] - ey * o[2] * invP,
    -a[2] * invP,
    -b[2] * invP,
    1 - o[2] * invP,
  ]
}
