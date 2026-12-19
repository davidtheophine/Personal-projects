import { coffeeTone, toLab, tone } from "../data"
import type { Coffee, FamilyId } from "../types"
import { contrast, INK } from "./labels"
import { bandsOf, bounds, reachFrom, type Pt, type Stack } from "./stack"

/**
 * The notes set flat on the rings (round 3's treatments; round 2's along-the-band words stay in labels.ts).
 *
 * A cartographer's rules: words are level, never turned, and every name sits inside the ground it names. Here every
 * note of a family (not just its first) is set in that family's band, all of them centred on one axis: a straight line
 * down (or up) through the summit, tilted at most 32° from upright, the way a section line cuts a hill. The search
 * tries each axis and each side of the summit for each band, and keeps the one where every word fits its band best
 * without touching another word or the rim.
 */

export type Flat = {
  family: FamilyId
  lines: string[]
  /** the block's centre, in the mark's box (offset already added) */
  x: number
  y: number
  w: number
  h: number
  size: number
  lead: number
  /** the ring under its centre, and its colour */
  ring: number
  ground: string
  /** how much of the block lies inside its band, 0–1 */
  fit: number
}

/** Inter's advance widths at 1 em (Regular; Medium is ~3 % wider), near enough to place and test a word */
const ADV: Record<string, number> = {
  a: 0.56, b: 0.6, c: 0.54, d: 0.6, e: 0.57, f: 0.35, g: 0.6, h: 0.58, i: 0.24, j: 0.24, k: 0.52, l: 0.24, m: 0.87,
  n: 0.58, o: 0.59, p: 0.6, q: 0.6, r: 0.37, s: 0.51, t: 0.35, u: 0.58, v: 0.52, w: 0.78, x: 0.51, y: 0.52, z: 0.51,
  A: 0.67, B: 0.64, C: 0.7, D: 0.7, E: 0.58, F: 0.56, G: 0.72, H: 0.72, I: 0.26, J: 0.51, K: 0.64, L: 0.53, M: 0.86,
  N: 0.73, O: 0.75, P: 0.62, Q: 0.75, R: 0.63, S: 0.62, T: 0.62, U: 0.71, V: 0.67, W: 0.95, X: 0.65, Y: 0.64, Z: 0.62,
  " ": 0.27, "-": 0.4, "'": 0.22,
}
export const textWidth = (s: string, size: number, weight = 400, tracking = 0) =>
  [...s].reduce((a, ch) => a + (ADV[ch] ?? 0.6) + tracking, 0) * size * (weight >= 500 ? 1.03 : 1)

/** How far out a point is, as a ring's scale: 0 at the pivot, 1 on the rim (local coordinates, before the offset) */
export function scaleAt(st: Stack, p: Pt) {
  const a = Math.atan2(p.y - st.pivot.y, p.x - st.pivot.x)
  return Math.hypot(p.x - st.pivot.x, p.y - st.pivot.y) / reachFrom(st, a)
}
/** The ring whose visible step a scale falls in (-1 outside the rim) */
export function ringAt(st: Stack, s: number) {
  if (s > 1) return -1
  let r = 0
  st.scales.forEach((x, i) => {
    if (x >= s) r = i
  })
  return r
}
/** The family under a point in the mark's box (null off the mark) */
export function familyAt(st: Stack, x: number, y: number): FamilyId | null {
  const r = ringAt(st, scaleAt(st, { x: x - st.dx, y: y - st.dy }))
  return r < 0 ? null : st.steps[r].family
}

/** A family's notes, strongest first */
export const notesOf = (c: Coffee, f: FamilyId) => c.notes.filter((n) => n.family === f).map((n) => n.word)

type Band = ReturnType<typeof bandsOf>[number]
type Box = { cx: number; cy: number; w: number; h: number }

/** Every point's scale on a 2 px grid over the box (local coordinates), so the search can test thousands of spots */
export type Field = { at: (x: number, y: number) => number }
const fields = new WeakMap<Stack, Field>()
export function fieldOf(st: Stack): Field {
  const got = fields.get(st)
  if (got) return got
  const G = 2
  const bb = bounds(st.poly)
  const x0 = bb.x0 - 12, y0 = bb.y0 - 12
  const W = Math.ceil((bb.w + 24) / G) + 1, H = Math.ceil((bb.h + 24) / G) + 1
  const grid = new Float32Array(W * H)
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) grid[j * W + i] = scaleAt(st, { x: x0 + i * G, y: y0 + j * G })
  const f: Field = {
    at: (x, y) => {
      const i = Math.round((x - x0) / G), j = Math.round((y - y0) / G)
      return i < 0 || j < 0 || i >= W || j >= H ? 9 : grid[j * W + i]
    },
  }
  fields.set(st, f)
  return f
}

/** Sample points over a block's box, padded a little so a word keeps clear of an edge */
function samples(b: Box, pad: number): Pt[] {
  const out: Pt[] = []
  const W = b.w + 2 * pad, H = b.h + 2 * pad
  for (let i = 0; i <= 6; i++) for (let j = 0; j <= 2; j++) out.push({ x: b.cx - W / 2 + (W * i) / 6, y: b.cy - H / 2 + (H * j) / 2 })
  return out
}
/** A white seam ring (where far-apart families meet through white): no word sits on one */
const seams = new WeakMap<Stack, boolean[]>()
function seamsOf(st: Stack) {
  let got = seams.get(st)
  if (!got) {
    got = st.steps.map((x) => {
      const [L, a, b] = toLab(x.colour)
      return L > 0.93 && Math.hypot(a, b) < 0.035
    })
    seams.set(st, got)
  }
  return got
}
/** The share of a box inside a band (its rings' visible region, less any white seam), and whether any of it leaves
 * the mark */
function fitIn(st: Stack, F: Field, b: Box, band: Band, pad: number, rimMargin: number) {
  const pts = samples(b, pad)
  const seam = seamsOf(st)
  let inside = 0, out = false
  for (const p of pts) {
    const s = F.at(p.x, p.y)
    if (s > band.inner && s <= band.outer && !seam[ringAt(st, s)]) inside++
    if (s > 1 - rimMargin) out = true
  }
  return { fit: inside / pts.length, out }
}
const overlaps = (a: Box, b: Box, gap: number) => Math.abs(a.cx - b.cx) * 2 < a.w + b.w + 2 * gap && Math.abs(a.cy - b.cy) * 2 < a.h + b.h + 2 * gap

export type FlatOpts = { size: number; weight: number; lead: number; tracking?: number; pad?: number; gap?: number; only?: "first"; breaks?: boolean }

/** Words grow a little with the mark: their size at hero (R 130), up to 15 % more on a bigger one (the coffee page) */
export const sized = (o: FlatOpts, st: Stack): FlatOpts => ({ ...o, size: Math.round(o.size * Math.max(1, Math.min(1.15, st.R / 130)) * 2) / 2 })

/** A block's lines as set, and (for one note of two words or more, where `breaks`) broken onto two lines */
function variants(lines: string[], o: FlatOpts) {
  const out = [lines]
  if (o.breaks !== false && lines.length === 1 && lines[0].includes(" ")) {
    const ws = lines[0].split(" ")
    const k = Math.ceil(ws.length / 2)
    out.push([ws.slice(0, k).join(" "), ws.slice(k).join(" ")])
  }
  return out.map((ls) => {
    const w = Math.max(...ls.map((l) => textWidth(l, o.size, o.weight, o.tracking)))
    // the ink's height: a line is about its cap height and descender (0.95 em); each more line adds the leading
    return { lines: ls, w, h: o.size * 0.95 + (ls.length - 1) * o.size * o.lead }
  })
}

/**
 * Every band's notes, flat, on one axis through the summit. `fit` tells how well each sits in its band; the search
 * never lets two blocks touch or a block leave the rim.
 */
export function flatLayout(c: Coffee, st: Stack, o: FlatOpts): Flat[] {
  const F = fieldOf(st)
  const bands = bandsOf(st)
  const pad = o.pad ?? 3, gap = o.gap ?? 4
  const rim = 2 / (st.R || 100)
  const vars = bands.map((b) => variants(o.only === "first" ? notesOf(c, b.family).slice(0, 1) : notesOf(c, b.family), o))
  const core = bands.length - 1
  const outer = bands.slice(0, -1)
  // the summit: the core's block where it best fits the core band, as near the pivot as that allows (a few of the
  // best, so the axis can choose among them)
  type Spot = { box: Box; v: number; fit: number; out: boolean; score: number }
  const spots: Spot[] = []
  vars[core].forEach((d, v) => {
    for (let dx = -84; dx <= 84; dx += 3) {
      for (let dy = -84; dy <= 84; dy += 3) {
        const box = { cx: st.pivot.x + dx, cy: st.pivot.y + dy, w: d.w, h: d.h }
        const f = fitIn(st, F, box, bands[core], pad, rim)
        spots.push({ box, v, fit: f.fit, out: f.out, score: f.fit - (f.out ? 2 : 0) - Math.hypot(dx, dy) / 900 - v * 0.04 })
      }
    }
  })
  spots.sort((a, b) => b.score - a.score)
  const summits: Spot[] = []
  for (const sp of spots) {
    if (summits.length >= 10) break
    if (summits.every((x) => Math.hypot(x.box.cx - sp.box.cx, x.box.cy - sp.box.cy) > 5 || x.v !== sp.v)) summits.push(sp)
  }
  // each outer band: along the axis either way from the summit, the stop where its block fits best
  const along = (from: Box, deg: number, k: number, dir: 1 | -1): Spot | null => {
    const a = (deg * Math.PI) / 180, ux = Math.cos(a) * dir, uy = Math.sin(a) * dir
    let best: Spot | null = null
    const mid = (bands[k].outer + bands[k].inner) / 2
    for (let t = 6; t < 420; t += 1.5) {
      const p = { x: from.cx + ux * t, y: from.cy + uy * t }
      const s = F.at(p.x, p.y)
      if (s > bands[k].outer + 0.04) break
      if (s < bands[k].inner - 0.04) continue
      vars[k].forEach((d, v) => {
        const box = { cx: p.x, cy: p.y, w: d.w, h: d.h }
        const f = fitIn(st, F, box, bands[k], pad, rim)
        const score = f.fit - (f.out ? 2 : 0) - Math.abs(s - mid) * 0.2 - v * 0.04
        if (!best || score > best.score) best = { box, v, fit: f.fit, out: f.out, score }
      })
    }
    return best
  }
  let pick: { spots: Spot[]; score: number } = { spots: [], score: -Infinity }
  for (const sm of summits) {
    for (let tilt = -32; tilt <= 32; tilt += 4) {
      const deg = 90 + tilt
      const cands = outer.map((_, k) => [along(sm.box, deg, k, 1), along(sm.box, deg, k, -1)])
      const n = outer.length
      for (let m = 0; m < 1 << n; m++) {
        const chosen = cands.map((cs, k) => cs[(m >> k) & 1])
        if (chosen.some((x) => !x)) continue
        const all = [...(chosen as Spot[]), sm]
        let clash = false
        for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) if (overlaps(all[i].box, all[j].box, gap)) clash = true
        const fits = all.map((x) => x.fit)
        const out = all.some((x) => x.out)
        const breaks = all.reduce((a, x) => a + x.v, 0)
        const score = Math.min(...fits) * 2 + fits.reduce((a, b) => a + b, 0) * 0.1 - (clash ? 5 : 0) - (out ? 3 : 0) - Math.abs(tilt) * 0.002 - breaks * 0.03
        if (score > pick.score) pick = { spots: all, score }
      }
    }
  }
  if (!pick.spots.length) pick = { spots: [...outer.map(() => null as unknown as Spot), summits[0]].filter(Boolean), score: 0 }
  const placed = pick.spots.length === bands.length ? bands : [bands[core]]
  return placed.map((b, k) => {
    const sp = pick.spots[k]
    const ring = Math.max(0, ringAt(st, F.at(sp.box.cx, sp.box.cy)))
    const r = Math.min(b.i1, Math.max(b.i0, ring))
    const d = vars[bands.indexOf(b)][sp.v]
    return { family: b.family, lines: d.lines, x: sp.box.cx + st.dx, y: sp.box.cy + st.dy, w: d.w, h: d.h, size: o.size, lead: o.lead, ring: r, ground: st.steps[r].colour, fit: sp.fit }
  })
}

/** The rings a block lies on, sampled evenly over its ink (a ring counts as often as it's under the word) */
export function groundsUnder(st: Stack, f: Flat): string[] {
  const F = fieldOf(st)
  const out: string[] = []
  for (let i = 0; i <= 10; i++)
    for (let j = 0; j <= 3; j++) {
      const r = ringAt(st, F.at(f.x - st.dx - f.w / 2 + (f.w * i) / 10, f.y - st.dy - f.h / 2 + (f.h * j) / 3))
      if (r >= 0) out.push(st.steps[r].colour)
    }
  return out.length ? out : [f.ground]
}

const L = (hex: string) => toLab(hex)[0]
/** How well an ink reads over what's under it, as the eye takes a word whole: the contrast most of it (four fifths)
 * clears, held down to the worst spot plus 0.7, so no letter can sink */
export const reads = (ink: string, bg: string[]) => {
  const cs = bg.map((b) => contrast(ink, b)).sort((a, b) => a - b)
  return Math.min(cs[Math.floor(cs.length * 0.2)], cs[0] + 0.7)
}
const worst = reads

/**
 * A map's ink for a word: its own family's colour, deepened on a pale band or paled on a deep one (`tone`, the same
 * ramp the coffee's gradient is made of): the gentlest step that reads at `aim`:1 over what it lies on, else the
 * strongest its ramp has if that reaches `floor`. Where its own ramp can't (lemon has no dark end), the coffee's own
 * deepest or palest tone; only then near-black or white.
 */
export function mapInk(c: Coffee, family: FamilyId, bg: string[], dark: boolean, aim = 4.5, floor = 3): string {
  // on black the mark's own steps are the lighter ones, but its family's deep end (the white ground's) is still its
  // own colour, and a word on a ring can use it
  const deep = [...new Set([0.62, 0.7, 0.78, 0.86, 0.93, 1].flatMap((t) => [tone(family, t, dark), tone(family, t, false)]))]
  const pale = [0.4, 0.32, 0.24, 0.16, 0.08, 0].map((t) => tone(family, t, dark))
  const lightBg = bg.reduce((a, b) => a + L(b), 0) / bg.length > 0.72
  for (const ramp of lightBg ? [deep, pale] : [pale, deep]) for (const ink of ramp) if (worst(ink, bg) >= aim) return ink
  const best = (xs: string[]) => [...xs].sort((a, b) => worst(b, bg) - worst(a, bg))[0]
  const ends = best([...deep, ...pale])
  if (worst(ends, bg) >= floor) return ends
  const own = best([coffeeTone(c, 1, dark), coffeeTone(c, 1, false), coffeeTone(c, 0, dark)])
  if (worst(own, bg) >= floor) return own
  return worst(INK.dark, bg) >= worst(INK.light, bg) ? INK.dark : INK.light
}

/** Where a block's lines sit: the first baseline under its top by the cap height, the rest a leading apart */
export const CAP = 0.73
export const baselines = (f: Flat) => f.lines.map((_, j) => f.y - f.h / 2 + f.size * CAP + j * f.size * f.lead)
