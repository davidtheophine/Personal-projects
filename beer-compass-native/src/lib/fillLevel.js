// Where the liquid surface actually sits.
//
// The naive version — put the plane a `fill` fraction up the cavity's bounding box along
// gravity — is badly wrong once the bottle tilts: a long thin bottle holds most of its
// volume low down, so 70% of the bounding height is nearly 100% of the beer, and a tilted
// bottle looks brim-full.
//
// The cavity is a solid of revolution, which makes this exactly solvable. At each height
// the cross-section is a disc, a plane cuts a disc in a circular segment, and the area of
// a circular segment is closed-form. So the volume under any plane is a single integral
// down the bottle, and the plane offset for a target fill is a bisection on that.
import { CAVITY, cavityRadius } from '../scene/bottleGeometry.js'

const SLICES = 240

/** Area of the part of a disc of radius R lying on the x <= d side. */
function discBelow(R, d) {
  if (R <= 0) return 0
  if (d <= -R) return 0
  if (d >= R) return Math.PI * R * R
  return R * R * Math.acos(-d / R) + d * Math.sqrt(Math.max(0, R * R - d * d))
}

/** Volume of the solid of revolution between two heights: integral of pi*R(y)^2 dy. */
function slabVolume(ya, yb) {
  if (yb <= ya) return 0
  const n = SLICES
  const dy = (yb - ya) / n
  let v = 0
  for (let i = 0; i < n; i++) {
    const R = cavityRadius(ya + (i + 0.5) * dy)
    v += Math.PI * R * R * dy
  }
  return v
}

/**
 * Volume of cavity below the plane `s*x + c*y = h`.
 *
 * Rotational symmetry lets us assume the plane's normal has no z component: any normal can
 * be spun about the bottle's axis onto (s, c, 0) without changing the answer.
 */
export function volumeBelow(h, s, c) {
  const { y0, y1 } = CAVITY

  // Plane perpendicular to the bottle's axis. Slicing this case would step a whole slice
  // at a time, which is a discontinuity the bisection can't see past — so integrate to the
  // exact boundary height instead.
  if (Math.abs(s) < 1e-6) {
    if (Math.abs(c) < 1e-9) return 0
    const boundary = h / c
    return c > 0
      ? slabVolume(y0, Math.min(y1, boundary))
      : slabVolume(Math.max(y0, boundary), y1)
  }

  const dy = (y1 - y0) / SLICES
  let v = 0
  for (let i = 0; i < SLICES; i++) {
    const y = y0 + (i + 0.5) * dy
    v += discBelow(cavityRadius(y), (h - c * y) / s) * dy
  }
  return v
}

let totalVolume = null

/** Total interior volume, in scene units cubed. */
export function cavityVolume() {
  if (totalVolume === null) totalVolume = slabVolume(CAVITY.y0, CAVITY.y1)
  return totalVolume
}

/** Range of `dot(p, n)` over the whole cavity, which bounds the bisection. */
function offsetRange(s, c) {
  const { y0, y1 } = CAVITY
  let lo = Infinity
  let hi = -Infinity
  const dy = (y1 - y0) / 32
  for (let i = 0; i <= 32; i++) {
    const y = y0 + i * dy
    const R = cavityRadius(y)
    lo = Math.min(lo, c * y - Math.abs(s) * R)
    hi = Math.max(hi, c * y + Math.abs(s) * R)
  }
  return [lo, hi]
}

// Solving takes a few thousand flops, and the tilt barely changes between frames, so cache
// on a quantised (angle, fill) pair. A degree of tilt is far below what's visible.
const cache = new Map()

/**
 * Plane offset `h` such that the volume below `dot(p, n) = h` is `fill` of the cavity.
 *
 * @param fill  0..1
 * @param ny    the component of the (unit) surface normal along the bottle's own axis
 */
export function planeOffsetForFill(fill, ny) {
  const f = Math.min(1, Math.max(0, fill))
  const c = Math.min(1, Math.max(-1, ny))
  const key = `${Math.round(Math.acos(c) * 57.29578)}:${Math.round(f * 200)}`
  const hit = cache.get(key)
  if (hit !== undefined) return hit

  const s = Math.sqrt(Math.max(0, 1 - c * c))
  const target = f * cavityVolume()
  let [lo, hi] = offsetRange(s, c)

  // 26 halvings takes the bracket to well under a micron at this scale
  for (let i = 0; i < 26; i++) {
    const mid = 0.5 * (lo + hi)
    if (volumeBelow(mid, s, c) < target) lo = mid
    else hi = mid
  }

  const h = 0.5 * (lo + hi)
  cache.set(key, h)
  return h
}
