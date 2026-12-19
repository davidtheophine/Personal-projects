import type { Coffee } from "../types"
import { auraGradient, type Span } from "./gradient"

/**
 * An aura card's field: the coffee's gradient (gradient.ts) laid round one centre as a radial fill, its deepest at
 * the core and its lightest at the card's far corner.
 *
 * - The centre sits high for a bright coffee and low for a rich one (`axes.bright`), always across the middle.
 * - The gradient's radius reaches the far corner, so the card is its own colour edge to edge.
 * - Area is truth: a point that's a share `a` of the way out along the gradient lands on the ring enclosing `a` of
 *   the card's area, corners and all, so each family covers exactly its weight of the card wherever the centre sits.
 */

export type Field = {
  w: number
  h: number
  cx: number
  cy: number
  /** the gradient's radius: the far corner */
  r: number
  /** what the renderer draws: radial offsets (0 the centre, 1 the far corner), deepest first */
  stops: { o: number; x: number; c: string }[]
  /** each family's ring on the card, as radial offsets (`r0` its inner edge, `r1` its outer) */
  zones: (Span & { r0: number; r1: number })[]
  soft: number
}

/** Where the centre sits, as a fraction of the card's height: high for bright (1), low for rich (0) */
export const centreY = (bright: number) => 0.94 - 0.88 * bright

/** The card's area as radial offsets: `warp(a)` is the radius (0–1 of the far corner) that encloses `a` of it */
export function areaWarp(w: number, h: number, cx: number, cy: number, r: number) {
  const nx = 120
  const ny = Math.max(40, Math.round((nx * h) / w))
  const ts = new Float64Array(nx * ny)
  let n = 0
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) ts[n++] = Math.hypot(((i + 0.5) / nx) * w - cx, ((j + 0.5) / ny) * h - cy) / r
  ts.sort()
  return (a: number) => {
    if (a <= 0) return 0
    if (a >= 1) return 1
    const x = a * (ts.length - 1)
    const i = Math.floor(x)
    return ts[i] + (ts[Math.min(ts.length - 1, i + 1)] - ts[i]) * (x - i)
  }
}

/**
 * A smooth, rising curve through points (Fritsch–Carlson monotone cubic): exact at every point, no kinks between
 * them, never overshooting
 */
export function monotone(xs: number[], ys: number[]) {
  const n = xs.length
  const d = xs.slice(1).map((x, i) => (ys[i + 1] - ys[i]) / (x - xs[i]))
  const m = xs.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2))
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = m[i + 1] = 0; continue }
    const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b
    if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i] }
  }
  return (x: number) => {
    if (x <= xs[0]) return ys[0]
    if (x >= xs[n - 1]) return ys[n - 1]
    let i = 0
    while (x > xs[i + 1]) i++
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h
    const t2 = t * t, t3 = t2 * t
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1]
  }
}

export function fieldOf(c: Coffee, w: number, h: number, dark = false, at?: { cx?: number; cy?: number }): Field {
  const cx = at?.cx ?? w / 2
  const cy = at?.cy ?? h * centreY(c.axes.bright)
  const r = Math.max(Math.hypot(cx, cy), Math.hypot(w - cx, cy), Math.hypot(cx, h - cy), Math.hypot(w - cx, h - cy))
  const warp = areaWarp(w, h, cx, cy, r)
  const g = auraGradient(c, dark)
  // the lines between rings sit exactly where each family's share of the area ends; between them the radius runs
  // smoothly (a curve through those lines), so the core is a soft deepening, never a flat disc
  const lines = [0, ...g.spans.map((s) => 1 - s.from).slice(1).reverse(), 1]
  const radius = monotone(lines, lines.map(warp))
  return {
    w,
    h,
    cx,
    cy,
    r,
    stops: g.stops.map((s) => ({ ...s, o: radius(s.o) })),
    // a family from `from` to `to` along the gradient (0 lightest) is a ring from 1 − to to 1 − from of the area
    zones: g.spans.map((s) => ({ ...s, r0: warp(1 - s.to), r1: warp(1 - s.from) })),
    soft: g.soft,
  }
}

/** The colour a field draws at a point: for choosing the ink of words printed on it */
export function colourAt(f: Pick<Field, "cx" | "cy" | "r" | "stops">, x: number, y: number) {
  const t = Math.hypot(x - f.cx, y - f.cy) / f.r
  const s = f.stops
  for (let i = 0; i < s.length; i++) if (t <= s[i].o) return s[i].c
  return s[s.length - 1].c
}
