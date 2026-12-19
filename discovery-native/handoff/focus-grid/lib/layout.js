import { fishInverse, fishRadius, fishScale, spacingMin } from './fisheye.js'
import { ROW_STEP, wrap, wrapNear } from './lattice.js'

// Where and how each item is drawn this frame. `look` is the live tuning (the control panel's):
//   focus     pt, diameter of the item in focus at 1×
//   spacing   pt, gap around it (it shrinks outward with the items)
//   falloff   tiles: how far out items stay big (lower = smaller sooner)
//   smallest  the far items' size, as a fraction of the focus size
//   corners   extra shrink and fade toward the screen corners (0 … 0.85)
//   floor     spacing never shrinks below this fraction of the centre's (0.4)
// `view` is { cx, cy }: the screen centre, in pt. `zoom` scales everything (1 = the look).
//
// David's tuned values for album covers on an iPhone 17 Pro: focus 182, spacing 16, falloff
// 0.75, smallest 0.19, corners 0.85, floor 0.4.
export const LOOK = { focus: 182, spacing: 16, falloff: 0.75, smallest: 0.19, corners: 0.85, floor: 0.4 }

// Toward the screen edges items shrink and fade further, measured as an elliptical screen
// radius: 1 = the middle of an edge, about 1.41 = a corner.
export const EDGE = { start: 0.72, end: 1.38 }

function smoothstep(a, b, x) {
  'worklet'
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

// The item in cell (col, row) with the board panned to (panX, panY) tiles, or null when it isn't
// drawn (off screen, or faded out). `intro` runs 0 → 1.35 once at launch for a radial reveal
// from the centre (pass 1.35 to skip it). Returns its centre (x, y) and size in pt, its opacity,
// its flat distance `d` from the centre (tiles), `focus` (the one at the centre: draw it last,
// on top) and `shadow` (0 … 1, for a soft shadow under the item in focus).
export function itemLayout(col, row, panX, panY, board, view, look, zoom, intro) {
  'worklet'
  const dx = wrapNear(col + wrap(row, 2) * 0.5 - panX, board.cols)
  const dy = wrapNear(row * ROW_STEP - panY, board.rows * ROW_STEP)
  const d = Math.sqrt(dx * dx + dy * dy)
  const pitch = (look.focus + look.spacing) * zoom // pt per tile at the centre
  const k = d > 1e-9 ? (fishRadius(d, look.falloff, spacingMin(look.smallest, look.floor)) / d) * pitch : 0
  const sx = dx * k
  const sy = dy * k
  const ex = sx / view.cx
  const ey = sy / view.cy
  const er = Math.sqrt(ex * ex + ey * ey)
  const edge = smoothstep(EDGE.start, EDGE.end, er)
  const size = look.focus * zoom * fishScale(d, look.falloff, look.smallest) * (1 - look.corners * edge)
  if (Math.abs(sx) - size / 2 > view.cx || Math.abs(sy) - size / 2 > view.cy) return null
  const appear = Math.min(1, Math.max(0, (intro - er / Math.SQRT2) / 0.35))
  const opacity = appear * (1 - 0.9 * look.corners * edge)
  if (opacity < 0.004) return null
  return {
    x: view.cx + sx,
    y: view.cy + sy,
    size: size * (0.6 + 0.4 * appear),
    opacity,
    d,
    focus: d < 0.5,
    shadow: d < 0.6 ? 1 - d / 0.6 : 0,
  }
}

// A tap at screen offset (sx, sy) pt from the centre, back through the fisheye: the flat offset
// (tiles) from the pan, so nearestCell(panX + dx, panY + dy) is the item under the finger.
export function unprojectTap(sx, sy, look, zoom) {
  'worklet'
  const pitch = (look.focus + look.spacing) * zoom
  const r = Math.sqrt(sx * sx + sy * sy) / pitch
  if (r < 1e-9) return [0, 0]
  const d = fishInverse(r, look.falloff, spacingMin(look.smallest, look.floor))
  return [(sx / pitch) * (d / r), (sy / pitch) * (d / r)]
}

// Pinch zoom (optional). `raw` is the zoom at the pinch's start × the pinch scale; past either
// end of [min, max] the zoom follows with resistance `over` (in log zoom, so it feels the same
// at both ends), and unstretchZoom undoes that, so a pinch can pick up a zoom that is still
// springing back. settleZoom is where a released pinch springs to: back inside the range, or
// exactly 1× when it's within `detent` (in log zoom, 0.1 ≈ ±10%).
export function stretchZoom(raw, min, max, over) {
  'worklet'
  const L = Math.log(raw)
  if (L > Math.log(max)) return Math.exp(Math.log(max) + (L - Math.log(max)) * over)
  if (L < Math.log(min)) return Math.exp(Math.log(min) + (L - Math.log(min)) * over)
  return raw
}

export function unstretchZoom(z, min, max, over) {
  'worklet'
  const L = Math.log(z)
  if (L > Math.log(max)) return Math.exp(Math.log(max) + (L - Math.log(max)) / over)
  if (L < Math.log(min)) return Math.exp(Math.log(min) + (L - Math.log(min)) / over)
  return z
}

export function settleZoom(z, min, max, detent) {
  'worklet'
  if (Math.abs(Math.log(z)) < detent) return 1
  return Math.min(max, Math.max(min, z))
}
