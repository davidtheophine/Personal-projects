import { inkOn } from "../../../coffee/contour/labels"
import { ringPath, sample, stackOf, type Pt, type Seg } from "../../../coffee/contour/stack"
import { stagesOf, type Placed } from "../../brewing/stages"
import { coffeeOf, drinkOf } from "../../data"
import type { Order } from "../../types"

/**
 * Rings forming: the coffee's Contour as a contour map of the brew. Every stage owns a band of rings (at least
 * three, so its name fits along it; the rest by its share of the time), rim first: heating is the rim, the last stage
 * the core. As a ring's slice of the brew runs, its colour flows in from its rim to the next ring's, so the colour's
 * front is now; rings still to come are hairlines, the map not yet coloured in. Each stage's name runs along the
 * middle of its band, all on one line out from the pivot where the rim is most nearly level, as a map names its
 * contours.
 *
 * Steamed milk has no coffee, so no taste and no Contour: the same rings, as plain circles round the centre, in
 * white.
 */

/** rings per whole brew, before each stage's minimum */
const PER = 16
/** the fewest rings a stage has: its name must fit along its band */
const MIN = 3
/** the core's scale (Contour's hero core) */
const CORE = 0.26
/** the Contour's radius over its usual (half the box's short side): it's the screen's figure */
const GROW = 1.3

export type Ring = {
  /** its scale about the pivot */
  s: number
  /** the slice of the brew it forms in (0–1) */
  t0: number
  t1: number
  colour: string
  stage: number
}
export type Band = { stage: Placed; i0: number; i1: number }
export type Plan = {
  segs: Seg[]
  poly: Pt[]
  pivot: Pt
  /** offset that centres it in its box */
  dx: number
  dy: number
  rings: Ring[]
  bands: Band[]
  milk: boolean
}

/** a circle of radius r about (0, 0), as Contour's segments (clockwise from the right) */
function circle(r: number): Seg[] {
  const k = 0.5523 * r
  return [
    { p0: { x: r, y: 0 }, c1: { x: r, y: k }, c2: { x: k, y: r }, p1: { x: 0, y: r } },
    { p0: { x: 0, y: r }, c1: { x: -k, y: r }, c2: { x: -r, y: k }, p1: { x: -r, y: 0 } },
    { p0: { x: -r, y: 0 }, c1: { x: -r, y: -k }, c2: { x: -k, y: -r }, p1: { x: 0, y: -r } },
    { p0: { x: 0, y: -r }, c1: { x: k, y: -r }, c2: { x: r, y: -k }, p1: { x: r, y: 0 } },
  ]
}

/** the rings each stage gets: its share of PER, never fewer than MIN */
const ringsPer = (stages: Placed[]) => stages.map((st) => Math.max(MIN, Math.round(st.share * PER)))

export function planOf(o: Order, w: number, h: number, dark = false): Plan {
  const stages = stagesOf(o)
  const per = ringsPer(stages)
  const n = per.reduce((a, x) => a + x, 0)
  const milk = !!drinkOf(o.drink).noCoffee
  const scales = Array.from({ length: n }, (_, i) => 1 - ((1 - CORE) * i) / (n - 1))
  let segs: Seg[], poly: Pt[], pivot: Pt, dx: number, dy: number, colours: string[]
  if (milk) {
    const r = Math.min(w, h) * 0.42
    segs = circle(r)
    poly = sample(segs)
    pivot = { x: 0, y: 0 }
    dx = w / 2
    dy = h / 2
    colours = scales.map(() => "#ffffff")
  } else {
    // a touch larger than Contour's own scale (it fits itself back into the box if that's too big): the figure leads
    const st = stackOf(coffeeOf(o.coffee), "hero", w, h, dark, { n, R: Math.min(w, h) * 0.5 * GROW })
    segs = st.segs
    poly = st.poly
    pivot = st.pivot
    dx = st.dx
    dy = st.dy
    colours = st.steps.map((x) => x.colour)
  }
  const rings: Ring[] = []
  const bands: Band[] = []
  stages.forEach((st, k) => {
    const i0 = rings.length
    for (let j = 0; j < per[k]; j++) {
      const i = rings.length
      rings.push({ s: scales[i], t0: st.a + (j / per[k]) * (st.b - st.a), t1: st.a + ((j + 1) / per[k]) * (st.b - st.a), colour: colours[i], stage: k })
    }
    bands.push({ stage: st, i0, i1: rings.length - 1 })
  })
  return { segs, poly, pivot, dx, dy, rings, bands, milk }
}

export const pathAt = (p: Plan, s: number) => ringPath(p.segs, p.pivot, Math.max(0.001, s))

/* ---------- where each ring is, at a progress ---------- */

/** 1 drawn, 0 to come, between: how far its colour has flowed in */
export const ringState = (r: Ring, progress: number) => (progress >= r.t1 - 1e-9 ? 1 : progress <= r.t0 ? 0 : (progress - r.t0) / (r.t1 - r.t0))

/* ---------- the stages' names along their bands ---------- */

/** Inter Medium's rough advance (capitals 0.68 em, lower case 0.55, a hyphen 0.38) */
const advance = (text: string, size: number) => [...text].reduce((a, ch) => a + (ch === " " ? 0.28 : ch === "-" ? 0.38 : /[A-Z]/.test(ch) ? 0.68 : 0.55), 0) * size
const PAD = 10

/** how far from the pivot the outline is, along angle a */
function reach(poly: Pt[], o: Pt, a: number) {
  const dx = Math.cos(a), dy = Math.sin(a)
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
const sc = (q: Pt, p: Pt, s: number): Pt => ({ x: p.x + (q.x - p.x) * s, y: p.y + (q.y - p.y) * s })

/** the stretch of the ring at scale s centred on angle a from the pivot, `len` long, running left to right */
function arcPoints(p: Plan, s: number, a: number, len: number): Pt[] {
  const pts = sample(
    p.segs.map((g) => ({ p0: sc(g.p0, p.pivot, s), c1: sc(g.c1, p.pivot, s), c2: sc(g.c2, p.pivot, s), p1: sc(g.p1, p.pivot, s) })),
    48,
  )
  const n = pts.length
  const ang = (q: Pt) => Math.atan2(q.y - p.pivot.y, q.x - p.pivot.x)
  let j = 0, bestD = Infinity
  pts.forEach((q, i) => {
    const d = Math.abs(Math.atan2(Math.sin(ang(q) - a), Math.cos(ang(q) - a)))
    if (d < bestD) {
      bestD = d
      j = i
    }
  })
  const walk = (dir: 1 | -1) => {
    const out: Pt[] = []
    let acc = 0
    for (let k = 1; k < n && acc < len / 2; k++) {
      const a0 = pts[(j + dir * (k - 1) + n * 4) % n], b0 = pts[(j + dir * k + n * 4) % n]
      acc += Math.hypot(b0.x - a0.x, b0.y - a0.y)
      out.push(b0)
    }
    return out
  }
  const line = [...walk(-1).reverse(), pts[j], ...walk(1)]
  return line[line.length - 1].x < line[0].x ? line.reverse() : line
}

export type StageLabel = { d: string; word: string; stage: number; size: number; mid: Pt[] }

/** the scale of a band's middle: between its rim and the next band (the last: between its rim and the core's edge) */
const midOf = (p: Plan, b: Band) => {
  const outer = p.rings[b.i0].s
  const inner = b.i1 + 1 < p.rings.length ? p.rings[b.i1 + 1].s : p.rings[b.i1].s * 0.55
  return (outer + inner) / 2
}

const widthsOf = (p: Plan) =>
  p.bands.map((b) => {
    const outer = p.rings[b.i0].s
    const inner = b.i1 + 1 < p.rings.length ? p.rings[b.i1 + 1].s : p.rings[b.i1].s * 0.55
    return outer - inner
  })

/**
 * The line out from the pivot that every name sits on: below it or above it, where the rim runs most nearly level and
 * the narrowest band is widest, so the names sit upright, stacked like a map's contour heights
 */
export function indexAngle(p: Plan) {
  const widths = widthsOf(p)
  let best = { a: Math.PI / 2, score: -Infinity }
  for (const base of [90, 270]) {
    for (let d = -40; d <= 40; d += 2) {
      const a = ((base + d) * Math.PI) / 180
      const r = reach(p.poly, p.pivot, a)
      const r0 = reach(p.poly, p.pivot, a - 0.05), r1 = reach(p.poly, p.pivot, a + 0.05)
      const q0 = { x: Math.cos(a - 0.05) * r0, y: Math.sin(a - 0.05) * r0 }
      const q1 = { x: Math.cos(a + 0.05) * r1, y: Math.sin(a + 0.05) * r1 }
      const tilt = Math.abs((Math.atan2(q1.y - q0.y, q1.x - q0.x) * 180) / Math.PI)
      const level = Math.min(tilt, 180 - tilt)
      const w = Math.min(...widths.map((x) => x * r))
      // below the pivot reads a touch better (the names smile); a lean off upright costs a little
      const score = w - level * 0.5 - Math.abs(d) * 0.05 + (base === 90 ? 2 : 0)
      if (score > best.score) best = { a, score }
    }
  }
  return best.a
}

/**
 * Every stage's name along the middle of its band, on the index line (the stage on now a size up). The one on now
 * rides just inside the colour's front (`front`, a scale), on the sheet, while there's room there; then it moves out
 * onto its coloured rings
 */
export function labelsOf(p: Plan, size: number, current: number, angle: number, front?: number): StageLabel[] {
  const mids = p.bands.map((b) => midOf(p, b))
  const r = reach(p.poly, p.pivot, angle)
  return p.bands.map((b, k) => {
    const z = k === current ? size + 2 : size
    let mid = mids[k]
    if (k === current && front !== undefined) {
      const outer = p.rings[b.i0].s
      const inner = b.i1 + 1 < p.rings.length ? p.rings[b.i1 + 1].s : p.rings[b.i1].s * 0.55
      if (front < outer && front > inner) mid = (front - inner) * r >= z + 6 ? (front + inner) / 2 : (outer + front) / 2
    }
    const pts = arcPoints(p, mid, angle, advance(b.stage.name, z) + 2 * PAD)
    const d = "M" + pts.map((q) => `${(q.x + p.dx).toFixed(2)} ${(q.y + p.dy).toFixed(2)}`).join("L")
    const inside = pts.length > 4 ? pts.slice(Math.floor(pts.length * 0.15), Math.ceil(pts.length * 0.85)) : pts
    return { d, word: b.stage.name, stage: k, size: z, mid: inside }
  })
}

/** the colours under a name (its middle stretch), as drawn now: inside the colour's front, the sheet */
export function inkFor(p: Plan, l: StageLabel, front: number, ground: string) {
  const under = l.mid.map((q) => {
    const a = Math.atan2(q.y - p.pivot.y, q.x - p.pivot.x)
    const s = Math.hypot(q.x - p.pivot.x, q.y - p.pivot.y) / reach(p.poly, p.pivot, a)
    let ring = 0
    p.rings.forEach((r, i) => {
      if (r.s >= s) ring = i
    })
    return s > front ? p.rings[ring].colour : ground
  })
  return inkOn(...under)
}
