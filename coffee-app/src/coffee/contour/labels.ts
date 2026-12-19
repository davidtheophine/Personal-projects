import type { Coffee, FamilyId } from "../types"
import { bandsOf, reachFrom, sample, type Pt, type Stack } from "./stack"

/**
 * The notes set on the rings, as a contour map names its ground: each outer family's strongest note runs along the
 * middle of its own band, glyph by glyph (SVG textPath; in Figma a text layer per glyph, turned to the ring), all on
 * one line out from the pivot where the rim runs most nearly level; the core family's note sits flat across the
 * summit, as a map names its peak. Each word takes whichever ink reads best all along it.
 */

export const LABEL = { size: 11 }
/** Ink: the screens' one text colour, or white on a deep ring */
export const INK = { dark: "#111113", light: "#FFFFFF" }

const lum = (hex: string) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
}
/** WCAG contrast, 1–21 */
export const contrast = (a: string, b: string) => {
  const x = lum(a), y = lum(b)
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}
/** The ink that reads best on every one of these colours (the one whose worst contrast is higher) */
export const inkOn = (...bg: string[]) => {
  const worst = (ink: string) => Math.min(...bg.map((b) => contrast(ink, b)))
  return worst(INK.dark) >= worst(INK.light) ? INK.dark : INK.light
}

/** A word's width in Inter 400 at `size`, near enough to place it (Inter averages ~0.56 em a glyph in lower case) */
const widthOf = (word: string, size = LABEL.size) => word.length * size * 0.56
/** Room either side of a word, along its path */
const PAD = 12

export type Label = { family: FamilyId; word: string; d: string; ink: string }

type Band = ReturnType<typeof bandsOf>[number]

export function labelsOf(c: Coffee, st: Stack): Label[] {
  const bands = bandsOf(st)
  const words = bands.map((b) => c.notes.find((n) => n.family === b.family)?.word ?? "")
  const outer = bands.slice(0, -1)
  const mids = outer.map((b) => (b.outer + b.inner) / 2)
  const lens = outer.map((_, k) => widthOf(words[k]) + 2 * PAD)
  const at = (a: number) => {
    const r = reachFrom(st, a)
    return { x: st.pivot.x + Math.cos(a) * r, y: st.pivot.y + Math.sin(a) * r, r }
  }
  // the line for the outer words: near the top or the bottom, where the rim runs most nearly level, the narrowest
  // band is widest, and the words curl least
  let best = { a: Math.PI / 2, score: -Infinity }
  for (const base of [90, 270]) {
    for (let d = -48; d <= 48; d += 3) {
      const a = ((base + d) * Math.PI) / 180
      const p = at(a), q0 = at(a - 0.05), q1 = at(a + 0.05)
      const tilt = Math.abs((Math.atan2(q1.y - q0.y, q1.x - q0.x) * 180) / Math.PI)
      const level = Math.min(tilt, 180 - tilt)
      const w = outer.length ? Math.min(...outer.map((b) => (b.outer - b.inner) * p.r)) : 0
      const curl = outer.length ? Math.max(...outer.map((_, k) => turning(arcPoints(st, mids[k], a, lens[k])))) : 0
      const score = w - level * 0.4 - curl * 0.3
      if (score > best.score) best = { a, score }
    }
  }
  const out: Label[] = outer.map((b, k) => {
    const pts = arcPoints(st, mids[k], best.a, lens[k])
    return { family: b.family, word: words[k], d: pathOf(st, pts), ink: inkOn(...underneath(st, pts)) }
  })
  const core = bands[bands.length - 1]
  out.push({ family: core.family, word: words[bands.length - 1], ...summit(st, core, words[bands.length - 1]) })
  return out
}

/** The core's word, flat on the widest level line across its band, nearest the pivot */
function summit(st: Stack, b: Band, word: string) {
  const S = st.scales[b.i0]
  const poly = sample(st.segs, 24).map((q) => sc(q, st.pivot, S))
  const ys = poly.map((q) => q.y)
  const y0 = Math.min(...ys), y1 = Math.max(...ys)
  let best = { y: st.pivot.y, xl: st.pivot.x, xr: st.pivot.x, score: -Infinity }
  for (let y = y0 + LABEL.size * 0.6; y <= y1 - LABEL.size * 0.6; y += 1) {
    const xs: number[] = []
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i], q = poly[(i + 1) % poly.length]
      if ((p.y - y) * (q.y - y) < 0) xs.push(p.x + ((y - p.y) / (q.y - p.y)) * (q.x - p.x))
    }
    if (xs.length < 2) continue
    const xl = Math.min(...xs), xr = Math.max(...xs)
    const score = xr - xl - Math.abs(y - st.pivot.y) * 0.5
    if (score > best.score) best = { y, xl, xr, score }
  }
  const mid = (best.xl + best.xr) / 2, w = widthOf(word)
  const pts = [{ x: mid - w / 2 - PAD, y: best.y }, { x: mid + w / 2 + PAD, y: best.y }]
  const span = Array.from({ length: 9 }, (_, i) => ({ x: mid - w / 2 + (i / 8) * w, y: best.y }))
  return { d: pathOf(st, pts), ink: inkOn(...underneath(st, span)) }
}

/** The ring colours under a word, sampled along it (a path's padded ends left out) */
function underneath(st: Stack, pts: Pt[]) {
  const inner = pts.length > 4 ? pts.slice(Math.floor(pts.length * 0.15), Math.ceil(pts.length * 0.85)) : pts
  return inner.map((q) => {
    const a = Math.atan2(q.y - st.pivot.y, q.x - st.pivot.x)
    const s = Math.hypot(q.x - st.pivot.x, q.y - st.pivot.y) / reachFrom(st, a)
    let ring = 0
    st.scales.forEach((x, i) => {
      if (x >= s) ring = i
    })
    return st.steps[ring].colour
  })
}

const f2 = (v: number) => Math.round(v * 100) / 100
const pathOf = (st: Stack, pts: Pt[]) => "M" + pts.map((q) => `${f2(q.x + st.dx)} ${f2(q.y + st.dy)}`).join("L")

/** How far a line of points turns from its start to its end, in degrees */
function turning(pts: Pt[]) {
  if (pts.length < 3) return 0
  const h = (i: number) => Math.atan2(pts[i + 1].y - pts[i].y, pts[i + 1].x - pts[i].x)
  let sum = 0
  for (let i = 1; i < pts.length - 1; i++) sum += Math.abs(Math.atan2(Math.sin(h(i) - h(i - 1)), Math.cos(h(i) - h(i - 1))))
  return (sum * 180) / Math.PI
}

/** The stretch of the ring at scale s centred on angle a from the pivot, `len` long, running left to right */
function arcPoints(st: Stack, s: number, a: number, len: number): Pt[] {
  const segs = st.segs.map((g) => ({ p0: sc(g.p0, st.pivot, s), c1: sc(g.c1, st.pivot, s), c2: sc(g.c2, st.pivot, s), p1: sc(g.p1, st.pivot, s) }))
  const pts = sample(segs, 48)
  const n = pts.length
  const ang = (q: Pt) => Math.atan2(q.y - st.pivot.y, q.x - st.pivot.x)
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
      const p = pts[(j + dir * (k - 1) + n * 4) % n], q = pts[(j + dir * k + n * 4) % n]
      acc += Math.hypot(q.x - p.x, q.y - p.y)
      out.push(q)
    }
    return out
  }
  const line = [...walk(-1).reverse(), pts[j], ...walk(1)]
  return line[line.length - 1].x < line[0].x ? line.reverse() : line
}

const sc = (q: Pt, p: Pt, s: number): Pt => ({ x: p.x + (q.x - p.x) * s, y: p.y + (q.y - p.y) * s })
