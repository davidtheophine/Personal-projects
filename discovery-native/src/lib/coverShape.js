import { GLASS } from '../config.js'

// The covers' shape, from the Grid tab's Shape choice (TUNING.shape): 'circle' (glass balls),
// 'square' (glass tiles: a rounded square, GLASS.tileCorner, at GLASS.tileFit of the ball's
// width) or 'zoom' (balls close up that turn into tiles as you zoom out, all tiles on the globe).
//
// A cover's glass shape is baked into its paint, so 'zoom' goes in LEVELS steps between the two,
// each cover with a paint for every step (useCoverPaints); its width eases straight through.
export const LEVELS = 12

function smoothstep(a, b, x) {
  'worklet'
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

// The corner, as a fraction of half the cover's width, of step k of LEVELS (0 = a ball).
export function levelCorner(k) {
  'worklet'
  return 1 + (GLASS.tileCorner - 1) * (k / (LEVELS - 1))
}

// The shape at the zoom whose globe curvature is `g` (zoomShape's: 0 flat … 1 the globe):
// `paint`, which of the cover's paints to draw with, `level`, which step of LEVELS its outline
// is (-1 for a plain circle), `corner` (1 = a circle) and `fit`, its width against the ball's.
export function coverShape(shape, g) {
  'worklet'
  if (shape === 'square') return { paint: 0, level: LEVELS - 1, corner: GLASS.tileCorner, fit: GLASS.tileFit }
  if (shape !== 'zoom') return { paint: 0, level: -1, corner: 1, fit: 1 }
  const s = smoothstep(GLASS.shapeFrom, GLASS.shapeTo, g)
  const level = Math.round(s * (LEVELS - 1))
  return { paint: level, level: level === 0 ? -1 : level, corner: levelCorner(level), fit: 1 + (GLASS.tileFit - 1) * s }
}

// The corners a cover's paints are built with, one per paint coverShape can ask for.
export function paintCorners(shape) {
  if (shape === 'square') return [GLASS.tileCorner]
  if (shape !== 'zoom') return [1]
  return Array.from({ length: LEVELS }, (_, k) => levelCorner(k))
}
