import { coffeeTone, roastDepth, toLab, tone } from "../data"
import type { AttributeId, Coffee, FamilyId, MarkSize } from "../types"

/**
 * Contour's model: a coffee becomes a stack of rings, each the same outline scaled about one off-centre point, each a
 * flat step of the coffee's gradient (data.ts): pale at the rim, deep at the core. In Figma it is one vector
 * path, duplicated and scaled about a pivot, every copy filled with a colour variable.
 *
 * - The outline is its taste: five anchors, one per measure, clockwise from acidity at the top.
 * - The pivot is its lean: up for bright, down for rich; right for wild, left for clean. The rings bunch toward it.
 * - The steps are its one gradient (`coffeeTone`), lightest at the rim to deepest at the core: its families a share of
 *   the rings each by weight, meeting as the gradient meets them, the roast setting how deep the whole stack goes.
 */

export type Pt = { x: number; y: number }
export type Seg = { p0: Pt; c1: Pt; c2: Pt; p1: Pt }

/* ---------- the outline: its taste ---------- */

/** The five measures, clockwise from the top. Acidity lifts it, body pulls it down and to the left */
export const SPOKES: AttributeId[] = ["acidity", "aroma", "sweetness", "body", "bitterness"]
export const spokeAngle = (i: number) => -Math.PI / 2 + (i * 2 * Math.PI) / 5
/** The radius at a measure of 0, as a share of the radius at 1 */
export const FLOOR = 0.34
/** Handle length: each anchor's handles lie along the line between its neighbours, this share of that distance */
export const HANDLE = 0.2

export function anchors(c: Coffee, R: number): Pt[] {
  return SPOKES.map((id, i) => {
    const r = R * (FLOOR + (1 - FLOOR) * c.taste[id])
    const a = spokeAngle(i)
    return { x: Math.cos(a) * r, y: Math.sin(a) * r }
  })
}

/** A closed curve through the anchors (Catmull-Rom as cubic Béziers): each anchor's two handles mirrored, along the
 * line between its neighbours, so a low measure between two high ones dents the outline */
export function curve(p: Pt[]): Seg[] {
  const n = p.length
  const at = (i: number) => p[(i + n) % n]
  return p.map((p0, i) => {
    const p1 = at(i + 1)
    const t0 = { x: (at(i + 1).x - at(i - 1).x) * HANDLE, y: (at(i + 1).y - at(i - 1).y) * HANDLE }
    const t1 = { x: (at(i + 2).x - at(i).x) * HANDLE, y: (at(i + 2).y - at(i).y) * HANDLE }
    return { p0, c1: { x: p0.x + t0.x, y: p0.y + t0.y }, c2: { x: p1.x - t1.x, y: p1.y - t1.y }, p1 }
  })
}

const bez = (s: Seg, t: number): Pt => {
  const u = 1 - t
  const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t
  return { x: a * s.p0.x + b * s.c1.x + c * s.c2.x + d * s.p1.x, y: a * s.p0.y + b * s.c1.y + c * s.c2.y + d * s.p1.y }
}
/** The curve as a polygon, n points a segment */
export const sample = (segs: Seg[], n = 24): Pt[] => segs.flatMap((s) => Array.from({ length: n }, (_, k) => bez(s, k / n)))

export function bounds(poly: Pt[]) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const q of poly) {
    x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y)
  }
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 }
}

export function centroid(poly: Pt[]): Pt {
  let a = 0, x = 0, y = 0
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length]
    const k = p.x * q.y - q.x * p.y
    a += k; x += (p.x + q.x) * k; y += (p.y + q.y) * k
  }
  return { x: x / (3 * a), y: y / (3 * a) }
}

/** How far from o the polygon's edge is, along the direction (dx, dy) */
function reach(poly: Pt[], o: Pt, dx: number, dy: number) {
  let best = Infinity
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length]
    const ex = q.x - p.x, ey = q.y - p.y
    const den = dx * ey - dy * ex
    if (Math.abs(den) < 1e-9) continue
    const t = ((p.x - o.x) * ey - (p.y - o.y) * ex) / den
    const u = ((p.x - o.x) * dy - (p.y - o.y) * dx) / den
    if (t > 0 && u >= 0 && u <= 1) best = Math.min(best, t)
  }
  return best
}

/** Every ray from o crosses the outline once (so the scaled copies nest and never cross it) */
function starFrom(poly: Pt[], o: Pt) {
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length]
    if ((p.x - o.x) * (q.y - o.y) - (p.y - o.y) * (q.x - o.x) <= 0) return false
  }
  return true
}

/* ---------- the lean: where the rings bunch ---------- */

/** How far toward its edge the pivot can sit, at the strongest lean */
export const LEAN = 0.84
/** Every coffee leans at least this much, the way it tastes (a perfectly central one would just be a target) */
export const LEAN_MIN = 0.3

/** Its lean as a direction and a strength (0–1): up for bright, down for rich, right for wild, left for clean */
export function leanOf(c: Coffee) {
  const x = (c.axes.wild - 0.5) * 2
  const y = -(c.axes.bright - 0.5) * 2
  const m = LEAN_MIN + (1 - LEAN_MIN) * Math.min(1, Math.hypot(x, y))
  const a = Math.atan2(y, x)
  return { x: Math.cos(a), y: Math.sin(a), m, deg: (Math.round((a * 180) / Math.PI) + 360) % 360 }
}

/* ---------- the steps: the coffee's one gradient, read from the rim to the core ---------- */

/** Its families along its gradient as `coffeeStops` lays them: lightest first (at its roast's depth), each holding a
 * share of 0–1 by weight. `tone` is read here only for each family's lightness, to know which rings are whose (for
 * the words); every colour comes from `coffeeTone` */
export function sharesOf(c: Coffee, dark = false) {
  const t = roastDepth(c.roast)
  const L = (f: FamilyId) => toLab(tone(f, t, dark))[0]
  const order = [...c.families].sort((a, b) => L(b.family) - L(a.family))
  let x = 0
  return order.map((f) => {
    const x0 = x
    x += f.weight
    return { family: f.family, weight: f.weight, x0, x1: x }
  })
}

export type Step = { family: FamilyId; x: number; colour: string }

/** Rings by size, and the scale of the core's ring: fewer, bigger steps as it shrinks */
export const RINGS: Record<MarkSize, { n: number; core: number }> = {
  hero: { n: 12, core: 0.26 },
  card: { n: 9, core: 0.2 },
  row: { n: 5, core: 0.3 },
}

/** Each ring's colour: the coffee's gradient (`coffeeTone`) at even steps, its lightest at the rim, its deepest at
 * the core. Its families take rings in proportion, they meet as the gradient meets them (straight, or through white),
 * and the roast sets how deep the whole stack goes */
export function stepsOf(c: Coffee, size: MarkSize, dark = false, opts: { n?: number } = {}): Step[] {
  const n = opts.n ?? RINGS[size].n
  const sh = sharesOf(c, dark)
  return Array.from({ length: n }, (_, i) => {
    const x = i / (n - 1)
    const family = (sh.find((s) => x < s.x1 - 1e-9) ?? sh[sh.length - 1]).family
    return { family, x, colour: coffeeTone(c, x, dark) }
  })
}

/* ---------- the stack, fitted to its box ---------- */

export type Stack = {
  /** the radius at a measure of 1, and the sideways stretch, as fitted to the box */
  R: number
  k: number
  segs: Seg[]
  poly: Pt[]
  pivot: Pt
  scales: number[]
  steps: Step[]
  /** offset that centres it in its box */
  dx: number
  dy: number
}

/** The radius at a measure of 1, for a box: every coffee at the same scale, so size means taste */
export const radiusFor = (w: number, h: number) => Math.min(w, h) * 0.5
/** Landscape boxes stretch it a little sideways, to sit in them as a landscape */
export const stretchFor = (w: number, h: number) => (w > h * 1.2 ? 1.1 : 1)

/** The share of its box a mark may fill at most (its rim never closer than this to the box's edge) */
export const FILL = 0.94

export function stackOf(c: Coffee, size: MarkSize, w: number, h: number, dark = false, opts: { n?: number; R?: number } = {}): Stack {
  const R0 = opts.R ?? radiusFor(w, h)
  const k = stretchFor(w, h)
  const build = (R: number) => curve(anchors(c, R).map((q) => ({ x: q.x * k, y: q.y })))
  let segs = build(R0)
  const b0 = bounds(sample(segs, 12))
  const fit = Math.min(1, (w * FILL) / b0.w, (h * FILL) / b0.h)
  const R = R0 * fit
  if (fit < 1) segs = build(R)
  const poly = sample(segs)
  const o = centroid(poly)
  const L = leanOf(c)
  const far = reach(poly, o, L.x, L.y)
  let pivot = o
  for (let f = LEAN; f >= 0; f -= 0.04) {
    const p = { x: o.x + L.x * L.m * f * far, y: o.y + L.y * L.m * f * far }
    if (starFrom(poly, p)) {
      pivot = p
      break
    }
  }
  const n = opts.n ?? RINGS[size].n
  const s0 = RINGS[size].core
  const scales = Array.from({ length: n }, (_, i) => 1 - ((1 - s0) * i) / (n - 1))
  const bb = bounds(poly)
  return { R, k, segs, poly, pivot, scales, steps: stepsOf(c, size, dark, opts), dx: w / 2 - bb.cx, dy: h / 2 - bb.cy }
}

/** Each family's run of rings, rim first: the first and last ring, and the scales its band spans (to the next ring, or
 * to the pivot for the core's) */
export function bandsOf(st: Stack) {
  const out: { family: FamilyId; i0: number; i1: number; outer: number; inner: number }[] = []
  st.steps.forEach((s, i) => {
    const last = out[out.length - 1]
    if (last && last.family === s.family) last.i1 = i
    else out.push({ family: s.family, i0: i, i1: i, outer: st.scales[i], inner: 0 })
  })
  for (const b of out) b.inner = b.i1 + 1 < st.scales.length ? st.scales[b.i1 + 1] : 0
  return out
}

/** How far from the pivot the outline is, along angle a (radians, screen coordinates) */
export const reachFrom = (st: Stack, a: number) => reach(st.poly, st.pivot, Math.cos(a), Math.sin(a))

/* ---------- paths ---------- */

const f2 = (v: number) => Math.round(v * 100) / 100
/** The outline scaled by s about the pivot, as an SVG path */
export function ringPath(segs: Seg[], pivot: Pt, s: number) {
  const m = (q: Pt) => `${f2(pivot.x + (q.x - pivot.x) * s)} ${f2(pivot.y + (q.y - pivot.y) * s)}`
  return `M${m(segs[0].p0)}` + segs.map((g) => `C${m(g.c1)} ${m(g.c2)} ${m(g.p1)}`).join("") + "Z"
}
export const scalePt = (q: Pt, pivot: Pt, s: number): Pt => ({ x: pivot.x + (q.x - pivot.x) * s, y: pivot.y + (q.y - pivot.y) * s })
