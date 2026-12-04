// The category dial (config.js DIAL): an arc of fine lines, the inbox's categories along it and the
// current one over a white pin at the focus. It comes in two shapes, the control panel's Dial: a
// wide, shallow arc along the foot of the screen, or a small one tucked into its bottom-right corner.
//
// Angles are the screen's (y down, so they grow clockwise) about the arc's middle. G.p is the
// focus's angle and G.f the way the next category lies from it (+1 clockwise, −1 counter-clockwise),
// so marks are placed by their offset from the focus, the next's way positive. Positions are in
// slots (categories) at rest, and in envelopes on the ruler it zooms into when held. Its marks move
// with the finger, so turning it the previous way brings the next round. Pure worklets:
// render/dial.js draws with them, CategoryDial.jsx turns them, and Node tests them.

/**
 * The dial's shape on a screen view.w × view.h for `mode` (0 the arc at the foot, 1 the corner).
 * D: config.js DIAL. Returns { mode, cx, cy (its middle, on screen), R (the arc its lines stand on),
 * lift (how much the arc grows when held), labelGap, p, f, reach (how far either side of the focus
 * it shows, radians), every (radians between its lines at rest, a whole number to a category),
 * step (between categories), perSlot, per (between envelopes, zoomed in), near (radians over which
 * the lines rise toward the focus), slotPt, touch ({ x, y, w, h }: where a finger takes hold) }.
 */
export function geometryFor(mode, view, D) {
  'worklet'
  const corner = mode === 1
  const g = corner ? D.corner : D.arc
  const R = g.radius
  const step = g.slotPt / (R + g.labelGap)
  const perSlot = Math.max(1, Math.round(step / (g.tickPt / R)))
  const every = step / perSlot
  return {
    mode,
    cx: corner ? view.w + g.offset : view.w / 2,
    cy: corner ? view.h + g.offset : view.h - g.crest + R,
    R,
    lift: g.lift,
    labelGap: g.labelGap,
    p: corner ? (-3 * Math.PI) / 4 : -Math.PI / 2,
    f: corner ? -1 : 1,
    reach: corner ? (g.reach * Math.PI) / 180 : Math.asin(Math.min(0.99, g.span / R)),
    every,
    step,
    perSlot,
    per: every * D.zoom,
    near: g.nearPt / R,
    slotPt: g.slotPt,
    touch: corner ? { x: view.w - g.touch, y: view.h - g.touch, w: g.touch, h: g.touch } : { x: 0, y: view.h - D.footer, w: view.w, h: D.footer },
  }
}

/** An offset from the focus (the next's way positive), as an angle. */
export function angleOf(o, G) {
  'worklet'
  return G.p + G.f * o
}

/** Slot k's offset from the focus with the dial turned to c (slots, fractional while it turns). */
export function slotOffset(k, c, G) {
  'worklet'
  return (k - c) * G.step
}

/** The angle of a point about (cx, cy). */
export function angleAt(x, y, cx, cy) {
  'worklet'
  return Math.atan2(y - cy, x - cx)
}

/** b − a, the short way round, in (−π, π]. */
export function turnBetween(a, b) {
  'worklet'
  let d = b - a
  while (d > Math.PI) d -= 2 * Math.PI
  while (d <= -Math.PI) d += 2 * Math.PI
  return d
}

/**
 * The way round from category a to b of `count`, in slots: the short way, and halfway round the
 * way `prefer` points (the way the shelf is moving).
 */
export function categoryStep(a, b, count, prefer) {
  'worklet'
  let d = (((b - a) % count) + count) % count
  if (d > count / 2) d -= count
  if (count % 2 === 0 && Math.abs(d) === count / 2) d = prefer < 0 ? -count / 2 : count / 2
  return d
}

/**
 * The lines at rest: one every G.every radians, fixed to the dial (they turn with it, c slots), those
 * within G.reach of the focus, each { o (its offset from the focus), major (on a category's slot) }.
 */
export function rimTicks(c, G) {
  'worklet'
  const out = []
  const base = -c * G.step
  const j0 = Math.ceil((-G.reach - base) / G.every)
  const j1 = Math.floor((G.reach - base) / G.every)
  for (let j = j0; j <= j1; j++) out.push({ o: base + j * G.every, major: ((j % G.perSlot) + G.perSlot) % G.perSlot === 0 })
  return out
}

/**
 * The ruler it zooms into: a line for every envelope on the shelf, `per` radians apart, shelf
 * position U at the focus, one continuous run round and round; and a short line between each two.
 * Those within `reach` of the focus, each { o, kind ('mail' | 'minor'), k (its shelf position), cat,
 * start (the first of its category) }. ids: the shelf's order; of: each id's category; loop: whether
 * the shelf goes round.
 */
export function rulerTicks(U, per, ids, of, reach, loop) {
  'worklet'
  const n = ids.length
  const out = []
  if (!n || per <= 0) return out
  const far = Math.ceil(reach / per) + 1
  for (let k = Math.floor(U) - far; k <= Math.ceil(U) + far; k++) {
    if (!loop && (k < 0 || k > n - 1)) continue
    const i = ((k % n) + n) % n
    const cat = of[ids[i]] === undefined ? -1 : of[ids[i]]
    const before = of[ids[(((k - 1) % n) + n) % n]]
    const o = (k - U) * per
    if (Math.abs(o) <= reach) out.push({ o, kind: 'mail', k, cat, start: (loop || k > 0) && before !== cat })
    if (!loop && k === n - 1) continue
    const oh = (k + 0.5 - U) * per
    if (Math.abs(oh) <= reach) out.push({ o: oh, kind: 'minor', k: k + 0.5, cat, start: false })
  }
  return out
}

/** Is (x, y) in the box { x, y, w, h } (+ slop)? */
export function inBox(x, y, b, slop) {
  'worklet'
  return x >= b.x - slop && x <= b.x + b.w + slop && y >= b.y - slop && y <= b.y + b.h + slop
}
