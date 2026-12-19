import { COLS, ROWS, ROW_STEP } from './board.js'
import { fishInverse, spacingMin } from './fisheye.js'
import { ZOOM } from '../config.js'

// Zooming out curves the flat honeycomb onto a sphere centred on the album in focus, until it
// is a globe. The globe's radius (in tiles) puts the board's wrap seam just behind its
// horizon, so it can spin forever in any direction without ever showing the seam.
const HALF = Math.min(COLS / 2, (ROWS * ROW_STEP) / 2)
export const RHO = (HALF - ZOOM.seamMargin) / (Math.PI / 2)

// On the way there, covers fade out between these flat distances from the centre (tiles),
// before they get near the seam.
export const FADE_FROM = ZOOM.fadeFrom * HALF
export const FADE_TO = ZOOM.fadeTo * HALF

// Everything the cover styles need about a zoom level Z, for the live tuning `t`:
//   k        points-per-tile scale (1 = the tuned look)
//   g        how far the plane has curved into the globe: 0 flat … 1 sphere (even in log zoom)
//   min      the fisheye's size floor, relaxing to 1 (even sizes) as it curves
//   posMin   the same for spacing
//   corners  the corner shrink and fade, which a globe doesn't need
export function zoomShape(Z, t) {
  'worklet'
  const g = Z >= 1 ? 0 : Math.min(1, Math.log(Z) / Math.log(ZOOM.min))
  const floor = spacingMin(t.smallest)
  return {
    k: Z,
    g,
    min: t.smallest + (1 - t.smallest) * g,
    posMin: floor + (1 - floor) * g,
    corners: t.corners * (1 - g),
  }
}

// The flat offset (tiles from the centre) under the screen offset (sx, sy) in points: undoes
// the sphere, then the fisheye. Used to find the cover under a tap; null where none is drawn
// (off the globe's edge, or past the board's faded edge).
export function unproject(sx, sy, t, zs) {
  'worklet'
  const P = (t.focus + t.spacing) * zs.k
  const r = Math.sqrt(sx * sx + sy * sy) / P
  if (r < 1e-9) return [0, 0]
  let s = r
  if (zs.g > 1e-6) {
    const rho = RHO / zs.g
    if (r >= rho) return null
    s = Math.asin(r / rho) * rho
  }
  const d = fishInverse(s, t.falloff, zs.posMin)
  if (d >= FADE_TO) return null
  return [(sx / P) * (d / r), (sy / P) * (d / r)]
}

// The pinch. `raw` is the start zoom × the pinch scale; past either end of the range the
// zoom follows with resistance (in log zoom, so it feels the same at both ends), and
// unstretchZoom undoes that, so a pinch can pick up a zoom that is still springing back.
export function stretchZoom(raw) {
  'worklet'
  const L = Math.log(raw)
  const lo = Math.log(ZOOM.min)
  const hi = Math.log(ZOOM.max)
  if (L > hi) return Math.exp(hi + (L - hi) * ZOOM.over)
  if (L < lo) return Math.exp(lo + (L - lo) * ZOOM.over)
  return raw
}

export function unstretchZoom(Z) {
  'worklet'
  const L = Math.log(Z)
  const lo = Math.log(ZOOM.min)
  const hi = Math.log(ZOOM.max)
  if (L > hi) return Math.exp(hi + (L - hi) / ZOOM.over)
  if (L < lo) return Math.exp(lo + (L - lo) / ZOOM.over)
  return Z
}

// Where a released pinch settles: back inside the range, or on exactly 1× when it's close.
export function settleZoom(Z) {
  'worklet'
  if (Math.abs(Math.log(Z)) < ZOOM.detent) return 1
  return Math.min(ZOOM.max, Math.max(ZOOM.min, Z))
}
