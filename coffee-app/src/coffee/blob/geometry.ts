import type { AttributeId } from "../types"

/**
 * The blob's outline, from the five measures. Five vector points, one per measure, each on its spoke at a radius set
 * by the value, joined by smooth curves whose handles lie along the circle through the point (mirrored, 0.433 × its
 * radius: the handle that turns five equal points into a circle). It's exactly what Figma's pen draws with five
 * mirrored points, and the same five points let Smart Animate morph one coffee into another.
 */

export type Pt = { x: number; y: number }

/** The spokes in the shared order, clockwise, turned so body hangs straight down: bright and fragrant lift the top, full and bitter weigh the bottom */
export const SPOKES: AttributeId[] = ["acidity", "sweetness", "body", "bitterness", "aroma"]
const STEP = (Math.PI * 2) / 5
/** Radians, y down: acidity −54°, sweetness 18°, body 90°, bitterness 162°, aroma 234° */
export const spokeAngle = (i: number) => Math.PI / 2 + (i - 2) * STEP
/** The radius of a 0: a coffee is never a point, but 0.1 bitterness stays a dent */
export const FLOOR = 0.3
/** Handle length over radius that makes five equal points a circle: 4/3 · tan(36°/2) */
export const HANDLE = (4 / 3) * Math.tan(Math.PI / 10)

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
/** Each measure's radius as a share of the largest (1 = a perfect 1.0) */
export const unitRadii = (taste: Record<AttributeId, number>) => SPOKES.map((id) => FLOOR + (1 - FLOOR) * clamp01(taste[id]))

/** The five anchor points and their handles, around (0, 0), for radii in px */
export type Outline = { p: Pt[]; hin: Pt[]; hout: Pt[] }
export function outlineOf(radii: number[]): Outline {
  const p: Pt[] = [], hin: Pt[] = [], hout: Pt[] = []
  radii.forEach((r, i) => {
    const a = spokeAngle(i)
    const c = Math.cos(a), s = Math.sin(a)
    const h = HANDLE * r
    p.push({ x: c * r, y: s * r })
    // the tangent, clockwise on screen: (−sin, cos)
    hout.push({ x: c * r - s * h, y: s * r + c * h })
    hin.push({ x: c * r + s * h, y: s * r - c * h })
  })
  return { p, hin, hout }
}

const f = (n: number) => (Math.round(n * 100) / 100).toString()
/** The closed path, moved by (dx, dy) */
export function pathOf(o: Outline, dx = 0, dy = 0) {
  const n = o.p.length
  let d = `M${f(o.p[0].x + dx)} ${f(o.p[0].y + dy)}`
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    d += `C${f(o.hout[i].x + dx)} ${f(o.hout[i].y + dy)} ${f(o.hin[j].x + dx)} ${f(o.hin[j].y + dy)} ${f(o.p[j].x + dx)} ${f(o.p[j].y + dy)}`
  }
  return d + "Z"
}

const bez = (a: Pt, b: Pt, c: Pt, d: Pt, t: number): Pt => {
  const u = 1 - t
  return { x: u * u * u * a.x + 3 * u * u * t * b.x + 3 * u * t * t * c.x + t * t * t * d.x, y: u * u * u * a.y + 3 * u * u * t * b.y + 3 * u * t * t * c.y + t * t * t * d.y }
}

/** The outline as a dense polygon, clockwise on screen, starting at acidity */
export function samples(o: Outline, per = 32): Pt[] {
  const out: Pt[] = []
  const n = o.p.length
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    for (let k = 0; k < per; k++) out.push(bez(o.p[i], o.hout[i], o.hin[j], o.p[j], k / per))
  }
  return out
}

export type Box = { x0: number; y0: number; x1: number; y1: number }
export function boundsOf(pts: Pt[]): Box {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const q of pts) {
    x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y)
  }
  return { x0, y0, x1, y1 }
}

/** Cumulative length along a polyline */
export function lengths(chain: Pt[]) {
  const s = [0]
  for (let i = 1; i < chain.length; i++) s.push(s[i - 1] + Math.hypot(chain[i].x - chain[i - 1].x, chain[i].y - chain[i - 1].y))
  return s
}

export const polyPath = (pts: Pt[], dx = 0, dy = 0) => pts.map((p, i) => `${i ? "L" : "M"}${f(p.x + dx)} ${f(p.y + dy)}`).join("")

export function inside(poly: Pt[], x: number, y: number) {
  let c = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j]
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) c = !c
  }
  return c
}

/** Points on a grid inside the shape, for measuring shares of its area under any fill */
export function interior(poly: Pt[], n = 48): Pt[] {
  const bb = boundsOf(poly)
  const step = Math.max(bb.x1 - bb.x0, bb.y1 - bb.y0) / n
  const out: Pt[] = []
  for (let y = bb.y0 + step / 2; y < bb.y1; y += step) for (let x = bb.x0 + step / 2; x < bb.x1; x += step) if (inside(poly, x, y)) out.push({ x, y })
  return out
}

/** The values of a field at which its cumulative share of the area reaches each fraction */
export function quantiles(values: number[], fractions: number[]) {
  const v = [...values].sort((a, b) => a - b)
  return fractions.map((fr) => v[Math.min(v.length - 1, Math.max(0, Math.round(fr * (v.length - 1))))])
}

/** How far to shift a copy of the shape (along v) so it still covers `share` of the shape: the echo's lobes */
export function shiftFor(poly: Pt[], pts: Pt[], v: Pt, share: number) {
  const bb = boundsOf(poly)
  let a = 0, b = Math.hypot(bb.x1 - bb.x0, bb.y1 - bb.y0)
  for (let k = 0; k < 18; k++) {
    const m = (a + b) / 2
    let n = 0
    for (const p of pts) if (inside(poly, p.x - v.x * m, p.y - v.y * m)) n++
    if (n / pts.length > share) a = m
    else b = m
  }
  return (a + b) / 2
}
