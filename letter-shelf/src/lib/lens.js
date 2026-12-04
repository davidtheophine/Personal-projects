// The field's lens and motion: the item nearest the middle is in focus, the biggest, and the rest
// shrink away from it, like the Apple Watch's app grid. From the focus-grid kit
// (discovery-native/handoff/focus-grid/lib: fisheye.js, spring.js, gestures.js, layout.js), the
// same maths as the Badge Lab's canvas. Distances are in tiles, flat (before the lens).

// An item d tiles out is drawn at fishScale(d) of the focus size and placed fishRadius(d) out
// along its ray. The radius is the integral of the scale curve, so spacing shrinks smoothly
// outward with the items and they stay evenly packed. `falloff`: how many tiles out items stay
// big; `min`: the far-away scale.
export function fishScale(d, falloff, min) {
  const t = d / falloff
  return min + (1 - min) / (1 + t * t)
}
export function fishRadius(d, falloff, min) {
  return min * d + (1 - min) * falloff * Math.atan(d / falloff)
}
// the d whose fishRadius is r (the radius grows at least `min` per tile, so d <= r / min)
export function fishInverse(r, falloff, min) {
  let lo = 0
  let hi = r / min
  for (let i = 0; i < 48; i++) {
    const m = (lo + hi) / 2
    if (fishRadius(m, falloff, min) < r) lo = m
    else hi = m
  }
  return (lo + hi) / 2
}

export const smoothstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

// The look: focus px (the longest side of the item in focus, at 1×), spacing px round it, falloff
// (tiles), smallest (the far items' size, of the focus), corners (extra shrink and fade toward the
// screen's corners), floor (the spacing never shrinks below this of the middle's).
export const LENS = { falloff: 0.8, smallest: 0.22, corners: 0.75, floor: 0.42 }
// Toward the screen edges items shrink and fade further: an elliptical screen radius, 1 = the
// middle of an edge, about 1.41 = a corner.
export const EDGE = { start: 0.72, end: 1.38 }
// The one in focus holds at every zoom (his ask, 2026-12-03: "even when I zoom out, there should be
// one that's focused … considerable size"): zooming out shrinks the field, while the focus keeps
// zoom^FOCUS_HOLD of its size, and the items round it make way for it.
export const FOCUS_HOLD = 0.28

/** The lens weight at d tiles: 1 at the middle, falling off as an item's size does. */
export const lensWeight = (d, falloff) => 1 / (1 + (d / falloff) * (d / falloff))

/**
 * The lens (`on` false: flat, every item its own size, in its own place). At 1× the far items are
 * `smallest` (airy, the look he liked close up); zoomed out they grow back to their spacing
 * (`floor`), so the arrangement stays packed and reads as a pattern rather than confetti; `packed`
 * (masonry's wall) keeps them so at every zoom.
 */
export function lensAt(look, zoom, on = true, packed = false) {
  if (!on) return { falloff: look.falloff, size: 1, pos: 1, corners: 0 }
  const pos = Math.max(look.smallest, look.floor)
  const k = packed ? 0 : smoothstep(0.5, 1, zoom)
  return { falloff: look.falloff, size: pos + (look.smallest - pos) * k, pos, corners: look.corners }
}

/** How far (px) an item d tiles out is pushed away from the focus: `room` beyond it, none at it. */
export function pushAt(d, falloff, room) {
  const w = lensWeight(d, falloff)
  return room * (1 - w * w)
}
// the radius (px) an item d tiles out lands at
const radiusAt = (d, lens, pitch, room) => fishRadius(d, lens.falloff, lens.pos) * pitch + pushAt(d, lens.falloff, room)

/**
 * Where an item (dx, dy) tiles from the camera lands, in px from the view's middle, and how big:
 * { x, y, scale (of the focus size), alpha, d, w (its lens weight) }. `pitch`: px per tile at the
 * middle; `stretch`: the plane's width for its items' shape (envelopes are wide); `view`: { cx, cy }
 * half the view; `room`: px the items round the focus make way for it.
 */
export function project(dx, dy, lens, pitch, stretch, view, room = 0) {
  const d = Math.sqrt(dx * dx + dy * dy)
  const k = d > 1e-9 ? radiusAt(d, lens, pitch, room) / d : pitch
  const x = dx * k * stretch
  const y = dy * k
  const ex = x / view.cx
  const ey = y / view.cy
  const edge = smoothstep(EDGE.start, EDGE.end, Math.sqrt(ex * ex + ey * ey))
  return { x, y, scale: fishScale(d, lens.falloff, lens.size) * (1 - lens.corners * edge), alpha: 1 - 0.9 * lens.corners * edge, d, w: lensWeight(d, lens.falloff) }
}

/** A point on screen (px from the view's middle) back through the lens: the flat offset (tiles). */
export function unproject(sx, sy, lens, pitch, stretch, room = 0) {
  const fx = sx / stretch
  const R = Math.sqrt(fx * fx + sy * sy)
  if (R < 1e-9) return [0, 0]
  // the radius grows with d (fishRadius and the push both do): halve the way to it
  let lo = 0
  let hi = R / (lens.pos * pitch) + 1
  for (let i = 0; i < 52; i++) {
    const m = (lo + hi) / 2
    if (radiusAt(m, lens, pitch, room) < R) lo = m
    else hi = m
  }
  const d = (lo + hi) / 2
  return [(fx / R) * d, (sy / R) * d]
}

// --- motion -----------------------------------------------------------------------------------------
// A critically damped spring you step yourself. With omega = 2 / throwSec it's the glide: started
// at the release velocity it only ever slows into its target. Exact for any frame time.
//   const s = { x, v }; stepSpring(s, target, omega, dt)
export function stepSpring(s, target, omega, dt) {
  const x0 = s.x - target
  const c = s.v + omega * x0
  const e = Math.exp(-omega * dt)
  s.x = target + (x0 + c * dt) * e
  s.v = (c - omega * (x0 + c * dt)) * e
  return s
}
/** The omega that settles a move within `seconds` (to about 0.5% of the distance). */
export const omegaFor = (seconds) => 7.4 / seconds
export const THROW_SEC = 0.2
/** Where a throw coasts to: `throwSec` of its release velocity on. */
export const throwTarget = (x, v, throwSec = THROW_SEC) => x + v * throwSec

// A quick tap selects on a resting field, or while a tapped item still slides in; a tap that stops
// a throw only stops it, like a scroll view.
export const tapSelects = (wasMoving, wasSliding) => !wasMoving || wasSliding

// Pinch zoom: past either end of [min, max] the zoom follows with resistance `over` (in log zoom),
// and unstretchZoom undoes that. settleZoom is where a released zoom springs to: back inside the
// range, or exactly 1× when it's within `detent` (in log zoom, 0.1 ≈ ±10%).
export function stretchZoom(raw, min, max, over) {
  const Lr = Math.log(raw)
  if (Lr > Math.log(max)) return Math.exp(Math.log(max) + (Lr - Math.log(max)) * over)
  if (Lr < Math.log(min)) return Math.exp(Math.log(min) + (Lr - Math.log(min)) * over)
  return raw
}
export function unstretchZoom(z, min, max, over) {
  const Lz = Math.log(z)
  if (Lz > Math.log(max)) return Math.exp(Math.log(max) + (Lz - Math.log(max)) / over)
  if (Lz < Math.log(min)) return Math.exp(Math.log(min) + (Lz - Math.log(min)) / over)
  return z
}
export function settleZoom(z, min, max, detent) {
  if (Math.abs(Math.log(z)) < detent) return 1
  return Math.min(max, Math.max(min, z))
}
