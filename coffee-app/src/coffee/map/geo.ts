import { FAMILIES, coffeeStops, coffeeTone, roastDepth, roastOf, toLab, tone } from "../data"
import type { Coffee, FamilyId, RoastId } from "../types"

/**
 * The map's geometry, in its own two plain axes: u runs across from Bright (0, left) to Rich (1, right), v runs up
 * from Clean (0, bottom) to Wild (1, top). A coffee's place is data (`coffee.axes`); the territories are Ondo's
 * reference map of where each family usually lives, drawn so every coffee in the library sits in one of its own.
 */

export type Pt = [number, number]

/** Where a coffee sits: across, rich = 1 − bright; up, wild (from the process) */
export const place = (c: Coffee): Pt => [1 - c.axes.bright, c.axes.wild]

/* ---------- the territories ---------- */

/**
 * Seven territories, a level zone map: the wild families across the top (fruit, then berry & wine), the clean ones in
 * the bright corner (floral above citrus and tea), caramel & cocoa filling the middle of the rich side, roast & spice
 * at the rich edge. Each is an outline of straight runs (it runs past the map's edges; the tile crops it).
 */
export const CUT = { fruitBerry: 0.38, berryCocoa: 0.62, cocoaRoast: 0.84, wildClean: 0.56, floralLow: 0.3, citrusTea: 0.26 }
const { fruitBerry: X1, berryCocoa: X2, cocoaRoast: X3, wildClean: Y1, floralLow: Y2, citrusTea: X0 } = CUT
const O = -1
const I = 2
export const TERRITORIES: { family: FamilyId; pts: Pt[] }[] = [
  { family: "fruit", pts: [[O, Y1], [X1, Y1], [X1, I], [O, I]] },
  { family: "berry", pts: [[X1, Y1], [X2, Y1], [X2, I], [X1, I]] },
  { family: "cocoa", pts: [[X1, O], [X3, O], [X3, I], [X2, I], [X2, Y1], [X1, Y1]] },
  { family: "roast", pts: [[X3, O], [I, O], [I, I], [X3, I]] },
  { family: "floral", pts: [[O, Y2], [X1, Y2], [X1, Y1], [O, Y1]] },
  { family: "citrus", pts: [[O, O], [X0, O], [X0, Y2], [O, Y2]] },
  { family: "herbal", pts: [[X0, O], [X1, O], [X1, Y2], [X0, Y2]] },
]

/** Where each family's name goes on the reference map (the system frame's key) */
export const HOME: Record<FamilyId, Pt> = {
  fruit: [0.13, 0.78],
  berry: [0.5, 0.78],
  cocoa: [0.62, 0.26],
  roast: [0.94, 0.5],
  floral: [0.13, 0.43],
  citrus: [0.07, 0.11],
  herbal: [0.32, 0.11],
}

/** Which territory a point falls in (even-odd ray cast) */
export function territoryAt(p: Pt): FamilyId | undefined {
  for (const t of TERRITORIES) {
    let inside = false
    const q = t.pts
    for (let i = 0, j = q.length - 1; i < q.length; j = i++) {
      const [xi, yi] = q[i]
      const [xj, yj] = q[j]
      if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside
    }
    if (inside) return t.family
  }
  return undefined
}

/* ---------- from the map to the box ---------- */

/** A map drawn in a box: the plot (where u and v run 0 to 1) sits inside it with room at the edges */
export type Frame = { w: number; h: number; l: number; r: number; t: number; b: number }
export const toPx = (f: Frame, [u, v]: Pt): Pt => [f.l + u * (f.w - f.l - f.r), f.t + (1 - v) * (f.h - f.t - f.b)]
export const fromPx = (f: Frame, [x, y]: Pt): Pt => [(x - f.l) / (f.w - f.l - f.r), 1 - (y - f.t) / (f.h - f.t - f.b)]
export const pathD = (f: Frame, pts: Pt[], close = true) =>
  pts.map((p, i) => {
    const [x, y] = toPx(f, p)
    return `${i ? "L" : "M"}${x.toFixed(2)} ${y.toFixed(2)}`
  }).join("") + (close ? "Z" : "")

/**
 * A territory as Figma would hold it: its outline in the box, pulled in by half the gap on every side (so two
 * neighbours are cut apart by one clean gap), every corner rounded (convex and concave alike).
 */
export function cellPath(f: Frame, pts: Pt[], inset: number, radius: number) {
  const p = pts.map((q) => toPx(f, q))
  const n = p.length
  let area = 0
  for (let i = 0; i < n; i++) area += p[i][0] * p[(i + 1) % n][1] - p[(i + 1) % n][0] * p[i][1]
  const sgn = area > 0 ? 1 : -1
  const normal = (a: Pt, b: Pt): Pt => {
    const dx = b[0] - a[0]
    const dy = b[1] - a[1]
    const l = Math.hypot(dx, dy) || 1
    return [(-dy / l) * sgn, (dx / l) * sgn]
  }
  // pull each edge in, then meet the neighbours (orthogonal runs: the corner moves by both normals)
  const q: Pt[] = p.map((v, i) => {
    const n1 = normal(p[(i - 1 + n) % n], v)
    const n2 = normal(v, p[(i + 1) % n])
    const dot = n1[0] * n2[0] + n1[1] * n2[1]
    const k = inset / (1 + dot)
    return [v[0] + (n1[0] + n2[0]) * k, v[1] + (n1[1] + n2[1]) * k]
  })
  const K = 0.5523
  let d = ""
  for (let i = 0; i < n; i++) {
    const v = q[i]
    const a = q[(i - 1 + n) % n]
    const b = q[(i + 1) % n]
    const la = Math.hypot(a[0] - v[0], a[1] - v[1])
    const lb = Math.hypot(b[0] - v[0], b[1] - v[1])
    const r = Math.min(radius, la / 2, lb / 2)
    const pa: Pt = [v[0] + ((a[0] - v[0]) / la) * r, v[1] + ((a[1] - v[1]) / la) * r]
    const pb: Pt = [v[0] + ((b[0] - v[0]) / lb) * r, v[1] + ((b[1] - v[1]) / lb) * r]
    const c1: Pt = [pa[0] + (v[0] - pa[0]) * K, pa[1] + (v[1] - pa[1]) * K]
    const c2: Pt = [pb[0] + (v[0] - pb[0]) * K, pb[1] + (v[1] - pb[1]) * K]
    const f2 = (x: number) => x.toFixed(2)
    d += `${i ? "L" : "M"}${f2(pa[0])} ${f2(pa[1])}C${f2(c1[0])} ${f2(c1[1])} ${f2(c2[0])} ${f2(c2[1])} ${f2(pb[0])} ${f2(pb[1])}`
  }
  return d + "Z"
}

/* ---------- colour ---------- */

/** The map's grounds and inks, light and dark. The neutral is a cell that isn't this coffee's: a surface, not a family */
export const GROUND = { light: "#FFFFFF", dark: "#000000" }
export const TILE = { light: "#F3F3F5", dark: "#141416" }
export const INK = { light: "#111113", dark: "#FFFFFF" }
/** Which ink reads on a fill: the dark ink on a light fill, white on a deep one (whichever has more contrast; they
 * cross at a luminance of 0.19). On black a lit cell can be light (lemon, aqua), so words there take the dark ink */
export function inkFor(fill: string): "ink" | "white" {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(fill.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.19 ? "ink" : "white"
}

/**
 * How far along its own ramp a cell sits (`tone()`: 0 its pale, 1 its deep). On white the reference map is every family
 * at its pale, and a coffee's own cells step up from the pale by weight, its top family furthest. On black a cell is an
 * opaque tone from the deep end (never a translucent layer, which muddies), its top family nearest its colour.
 */
export const LIT = { light: 0.2, dark: 0.3 }
/** A family's weight against the coffee's top family's (1 for the top family) */
export const litShare = (weight: number, top: number) => weight / top
/** Where a cell sits on its ramp: `lit` undefined is the reference map, `lit` > 0 lit for one coffee by its share */
export const cellAt = (lit: number | undefined, dark = false) => (dark ? 1 - LIT.dark * (lit ?? 0) : LIT.light * (lit ?? 0))
/** A territory's fill: a tone on its family's ramp, or (`lit` 0, not this coffee's) the neutral */
export function territoryTint(f: FamilyId, dark = false, lit?: number) {
  if (lit === 0) return dark ? TILE.dark : TILE.light
  return tone(f, cellAt(lit, dark), dark)
}

/**
 * The ring is the roast, on the roast ramp (ROASTS: pale slate to navy). On black the two deepest lift up the roast's
 * own dark ramp (navy would vanish into the ground) and take a hairline in the ink, so a dark roast still reads dark
 * but never sinks.
 */
const ON_DARK: Partial<Record<RoastId, string>> = { "medium-dark": tone("roast", 0.36, true), dark: tone("roast", 0.5, true) }
export const roastToneOf = (r: RoastId, dark = false) => (dark && ON_DARK[r]) || roastOf(r).tone
/** On black, those two also carry a hairline in the ink, so a dim point never sinks into a dim map */
export const edgedOnDark = (r: RoastId) => r in ON_DARK
export const roastTone = (c: Coffee, dark = false) => roastToneOf(c.roast, dark)

/**
 * The point's fill is the coffee's own gradient (`coffeeStops`), top to bottom, lightest first: the same stops as in
 * every other form, so in Figma it's one gradient style per coffee. The map never blends two families itself.
 */
export const pointCss = (c: Coffee, dark = false) =>
  `linear-gradient(180deg, ${coffeeStops(c, dark).map((st) => `${st.colour} ${(st.at * 100).toFixed(2)}%`).join(", ")})`

/**
 * Its families in the order the gradient runs them (lightest first at the roast's depth, as `coffeeStops` sorts
 * them), each with the middle of its share (0 at the top of the point … 1 at the bottom) and the colour there.
 */
export function gradientOrder(c: Coffee, dark = false) {
  const depth = roastDepth(c.roast)
  const L = (f: FamilyId) => toLab(tone(f, depth, dark))[0]
  let from = 0
  return [...c.families]
    .sort((a, b) => L(b.family) - L(a.family))
    .map((f) => {
      const at = from + f.weight / 2
      from += f.weight
      return { ...f, at, colour: coffeeTone(c, at, dark) }
    })
}

export const familyName = (f: FamilyId) => FAMILIES.find((x) => x.id === f)!.name

/* ---------- words ---------- */

/** Inter's advances, roughly (em), to place labels without measuring (the same layout on every render) */
const ADV: Record<string, number> = {
  a: 0.56, b: 0.61, c: 0.55, d: 0.61, e: 0.58, f: 0.36, g: 0.61, h: 0.6, i: 0.25, j: 0.25, k: 0.55, l: 0.25, m: 0.89,
  n: 0.6, o: 0.6, p: 0.61, q: 0.61, r: 0.38, s: 0.53, t: 0.36, u: 0.6, v: 0.55, w: 0.8, x: 0.54, y: 0.55, z: 0.53,
  " ": 0.28, "-": 0.4, "‐": 0.4, ",": 0.27, ".": 0.27, "·": 0.27, "ú": 0.6, "é": 0.58,
}
export function textWidth(s: string, size: number, weight = 400) {
  let w = 0
  for (const ch of s) {
    const lower = ch.toLowerCase()
    const base = ADV[lower] ?? 0.6
    w += ch !== lower ? Math.max(0.6, base + 0.12) : base
  }
  return w * size * (weight >= 600 ? 1.04 : 1)
}

/* ---------- placing a block of words beside a point ---------- */

export type Box = { x: number; y: number; w: number; h: number }
export type Side = "right" | "left" | "above" | "below"
const overlap = (a: Box, b: Box) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y))

/** A place for a label: its box, which side of the point it reads from, and whether it's a step out (it takes a leader) */
export type Spot = { side: Side; box: Box; far?: boolean }

/** The eight places a label can take around a point, as a map labels a town, in the order they're tried */
export function labelSpots(p: { x: number; y: number; r: number }, bw: number, bh: number, prefer: "right" | "left", gap = 8, far = false): Spot[] {
  const R = p.r + gap
  const d = p.r * 0.62 + gap * 0.5
  const E = { side: "right" as Side, box: { x: p.x + R, y: p.y - bh / 2, w: bw, h: bh } }
  const W = { side: "left" as Side, box: { x: p.x - R - bw, y: p.y - bh / 2, w: bw, h: bh } }
  const NE = { side: "right" as Side, box: { x: p.x + d, y: p.y - d - bh, w: bw, h: bh } }
  const NW = { side: "left" as Side, box: { x: p.x - d - bw, y: p.y - d - bh, w: bw, h: bh } }
  const SE = { side: "right" as Side, box: { x: p.x + d, y: p.y + d, w: bw, h: bh } }
  const SW = { side: "left" as Side, box: { x: p.x - d - bw, y: p.y + d, w: bw, h: bh } }
  const N = { side: "above" as Side, box: { x: p.x - bw / 2, y: p.y - p.r - gap / 2 - bh, w: bw, h: bh } }
  const S = { side: "below" as Side, box: { x: p.x - bw / 2, y: p.y + p.r + gap / 2, w: bw, h: bh } }
  const first = prefer === "left" ? [W, E, NW, SW, NE, SE, N, S] : [E, W, NE, SE, NW, SW, N, S]
  if (!far) return first
  // a step further out, on the diagonals and above and below, for a point hemmed in by its neighbours
  const f = p.r * 0.62 + gap * 2.6
  const v = p.r + gap * 2.6
  const NE2 = { side: "right" as Side, box: { x: p.x + f, y: p.y - f - bh, w: bw, h: bh }, far: true }
  const NW2 = { side: "left" as Side, box: { x: p.x - f - bw, y: p.y - f - bh, w: bw, h: bh }, far: true }
  const SE2 = { side: "right" as Side, box: { x: p.x + f, y: p.y + f, w: bw, h: bh }, far: true }
  const SW2 = { side: "left" as Side, box: { x: p.x - f - bw, y: p.y + f, w: bw, h: bh }, far: true }
  const N2 = { side: "above" as Side, box: { x: p.x - bw / 2, y: p.y - v - bh, w: bw, h: bh }, far: true }
  const S2 = { side: "below" as Side, box: { x: p.x - bw / 2, y: p.y + v, w: bw, h: bh }, far: true }
  // and straight down or up past a neighbour's label: a plumb leader reads at any length
  const S3 = { side: "below" as Side, box: { x: p.x - bw / 2, y: p.y + v + 20, w: bw, h: bh }, far: true }
  const N3 = { side: "above" as Side, box: { x: p.x - bw / 2, y: p.y - v - 20 - bh, w: bw, h: bh }, far: true }
  return [...first, ...(prefer === "left" ? [NW2, SW2, NE2, SE2] : [NE2, SE2, NW2, SW2]), S2, N2, S3, N3]
}

const outside = (b: Box, bounds: Box) => Math.max(0, bounds.x - b.x) + Math.max(0, b.x + b.w - (bounds.x + bounds.w)) + Math.max(0, bounds.y - b.y) + Math.max(0, b.y + b.h - (bounds.y + bounds.h))
export const grow = (b: Box, k: number): Box => ({ x: b.x - k, y: b.y - k, w: b.w + 2 * k, h: b.h + 2 * k })

/**
 * A block of words kept inside one territory, as near the point as it can sit, so it never runs across a cell's edge.
 * The tile is read on a 1-px grid of which cell each pixel is in (a pixel nearer an edge than the gap and `margin`
 * belongs to none, as does anything near the tile's rounded edge), and the clear spot nearest the point wins: level
 * with it first, on the side it prefers. Null if no cell has room within `far` of the point.
 */
export function placeInCell(
  f: Frame,
  tile: { radius: number; gap: number },
  p: { x: number; y: number; r: number },
  bw: number,
  bh: number,
  avoid: Box[],
  opts: { gap: number; margin: number; prefer: "left" | "right"; far: number },
): { box: Box; side: Side; family: FamilyId } | null {
  const W = Math.floor(f.w)
  const H = Math.floor(f.h)
  const bW = Math.ceil(bw)
  const bH = Math.ceil(bh)
  const span = [f.w - f.l - f.r, f.h - f.t - f.b]
  const index = new Map(TERRITORIES.map((t, i) => [t.family, i]))
  const raw = new Int8Array(W * H)
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const fam = territoryAt([(x + 0.5 - f.l) / span[0], 1 - (y + 0.5 - f.t) / span[1]])
      raw[y * W + x] = fam ? index.get(fam)! : -1
    }
  // pull every cell in by half the gap and the margin, and keep off the tile's rounded edge
  const d = Math.ceil(tile.gap / 2 + opts.margin)
  const m = opts.margin
  const R = tile.radius
  const inTile = (x: number, y: number) => {
    const cx = Math.min(Math.max(x, R), f.w - R)
    const cy = Math.min(Math.max(y, R), f.h - R)
    return x >= m && y >= m && x <= f.w - m && y <= f.h - m && Math.hypot(x - cx, y - cy) <= R - m
  }
  const id = new Int8Array(W * H).fill(-1)
  // the cells run on past the tile, so off the grid a pixel keeps its neighbour's cell (the tile's own edge is `inTile`)
  const at = (x: number, y: number) => raw[Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x))]
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const k = raw[y * W + x]
      if (k < 0 || !inTile(x + 0.5, y + 0.5)) continue
      let ok = true
      for (const [ox, oy] of [[d, 0], [-d, 0], [0, d], [0, -d], [d, d], [d, -d], [-d, d], [-d, -d]]) if (at(x + ox, y + oy) !== k) ok = false
      if (ok) id[y * W + x] = k
    }
  // a summed-area table per cell, so a box's count is four reads
  const n = TERRITORIES.length
  const S = Array.from({ length: n }, () => new Int32Array((W + 1) * (H + 1)))
  for (let k = 0; k < n; k++) {
    const t = S[k]
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) t[(y + 1) * (W + 1) + x + 1] = (id[y * W + x] === k ? 1 : 0) + t[y * (W + 1) + x + 1] + t[(y + 1) * (W + 1) + x] - t[y * (W + 1) + x]
  }
  const count = (k: number, x: number, y: number) => {
    const t = S[k]
    return t[(y + bH) * (W + 1) + x + bW] - t[y * (W + 1) + x + bW] - t[(y + bH) * (W + 1) + x] + t[y * (W + 1) + x]
  }
  let best: { box: Box; score: number; k: number } | null = null
  for (let y = 0; y + bH <= H; y++)
    for (let x = 0; x + bW <= W; x++) {
      const k = id[y * W + x]
      if (k < 0) continue
      const box = { x, y, w: bW, h: bH }
      const g = edgeGap(box, p)
      if (g < opts.gap || g > opts.far) continue
      if (count(k, x, y) !== bW * bH) continue
      if (avoid.some((o) => overlap(box, o) > 0)) continue
      const mid = { x: x + bW / 2, y: y + bH / 2 }
      const side = mid.x < p.x ? "left" : "right"
      const score = g + 0.35 * Math.abs(mid.y - p.y) + (side === opts.prefer ? 0 : 3)
      if (!best || score < best.score) best = { box, score, k }
    }
  if (!best) return null
  const b = best.box
  const level = b.x + b.w <= p.x - p.r * 0.5 || b.x >= p.x + p.r * 0.5
  const side: Side = level ? (b.x + b.w / 2 < p.x ? "left" : "right") : b.y + b.h / 2 < p.y ? "above" : "below"
  return { box: b, side, family: TERRITORIES[best.k].family }
}

/**
 * One block of words beside a point: the first spot inside the bounds and clear of what's already there (other
 * points, the axis words). `prefer` "left" starts west (the map's rich side, so the words run back into the map).
 */
export function placeBlock(p: { x: number; y: number; r: number }, bw: number, bh: number, bounds: Box, avoid: Box[], prefer: "right" | "left", gap = 8): { box: Box; side: Side } {
  const spots = labelSpots(p, bw, bh, prefer, gap)
  let best = spots[0]
  let bestCost = Infinity
  for (const sp of spots) {
    const cost = outside(sp.box, bounds) * 1000 + avoid.reduce((a, o) => a + overlap(sp.box, o), 0)
    if (cost === 0) return sp
    if (cost < bestCost) {
      bestCost = cost
      best = sp
    }
  }
  return best
}

/** How far a box is from a point's edge (0 if they touch) */
const edgeGap = (b: Box, q: { x: number; y: number; r: number }) => Math.max(0, Math.hypot(Math.max(b.x - q.x, 0, q.x - b.x - b.w), Math.max(b.y - q.y, 0, q.y - b.y - b.h)) - q.r)

/** A placed label, with a hairline from its point when it sits a step out */
export type Placed = { box: Box; side: Side; leader?: [number, number, number, number] }

/** The leader for a label a step out: from just off the point's edge to just off the box's nearest point */
function leaderOf(p: { x: number; y: number; r: number }, b: Box): [number, number, number, number] {
  const tx = Math.min(Math.max(p.x, b.x), b.x + b.w)
  const ty = Math.min(Math.max(p.y, b.y + 3), b.y + b.h - 3)
  const d = Math.hypot(tx - p.x, ty - p.y) || 1
  const ux = (tx - p.x) / d
  const uy = (ty - p.y) / d
  return [p.x + ux * (p.r + 2), p.y + uy * (p.r + 2), tx - ux * 3, ty - uy * 3]
}

/**
 * Labels for many points at once (the library as the map): each takes one of its spots, none touching another
 * label, a point or the axis words, and each next to its own point: nearer it than any other, by a clear margin, so
 * no name reads as a neighbour's. Where a point is hemmed in, its label goes a step out with a hairline leader. A
 * small search with backtracking, the most hemmed-in first; if there's no clean answer, each falls back to its least
 * crowded spot.
 */
export function placeLabels(items: { p: { x: number; y: number; r: number }; bw: number; bh: number; prefer: "right" | "left" }[], fixed: Box[], bounds: Box, gap = 7, pad = 2): Placed[] {
  const pointBox = (o: (typeof items)[number]) => grow({ x: o.p.x - o.p.r, y: o.p.y - o.p.r, w: 2 * o.p.r, h: 2 * o.p.r }, pad)
  // its own point is the nearest to the box's edge, by a clear margin; off the level (above, below, a corner), the
  // nearest to its middle as well, so a neighbour under the words can't take them
  const owns = (sp: Spot, i: number) => {
    const p = items[i].p
    const own = edgeGap(sp.box, p)
    const mid = { x: sp.box.x + sp.box.w / 2, y: sp.box.y + sp.box.h / 2 }
    const level = Math.abs(mid.y - p.y) < 1
    const toMid = (q: { x: number; y: number; r: number }) => Math.hypot(q.x - mid.x, q.y - mid.y) - q.r
    return items.every((o, j) => j === i || (edgeGap(sp.box, o.p) >= Math.max(2 * own, own + 10) && (level || toMid(o.p) > toMid(p))))
  }
  // two labels side by side on a line would read as one: keep them a word space apart
  const apart = (a: Box, b: Box) => overlap({ x: a.x - 12, y: a.y - pad, w: a.w + 24, h: a.h + 2 * pad }, b) > 0
  // a leader mustn't pass through another point
  const clearLeader = (sp: Spot, i: number) => {
    const [x1, y1, x2, y2] = leaderOf(items[i].p, sp.box)
    return items.every((o, j) => {
      if (j === i) return true
      const t = Math.max(0, Math.min(1, ((o.p.x - x1) * (x2 - x1) + (o.p.y - y1) * (y2 - y1)) / ((x2 - x1) ** 2 + (y2 - y1) ** 2 || 1)))
      return Math.hypot(x1 + t * (x2 - x1) - o.p.x, y1 + t * (y2 - y1) - o.p.y) > o.p.r + 3
    })
  }
  const spots = items.map((it, i) => {
    const others = [...fixed, ...items.filter((_, j) => j !== i).map(pointBox)]
    const all = labelSpots(it.p, it.bw, it.bh, it.prefer, gap, true)
    const clean = all.filter((sp) => outside(sp.box, bounds) === 0 && !others.some((o) => overlap(sp.box, o) > 0) && (sp.far ? clearLeader(sp, i) : owns(sp, i)))
    if (clean.length) return clean
    // nowhere clean: its least crowded spot, so the rest can still be solved
    return [all.reduce((a, b) => (cost(b, others) < cost(a, others) ? b : a))]
  })
  function cost(sp: { box: Box }, others: Box[]) {
    return outside(sp.box, bounds) * 1000 + others.reduce((a, o) => a + overlap(sp.box, o), 0)
  }
  // a leader mustn't run through another label
  const crosses = (sp: Spot, i: number, b: Box) => {
    if (!sp.far) return false
    const [x1, y1, x2, y2] = leaderOf(items[i].p, sp.box)
    const g = grow(b, 2)
    for (let t = 0; t <= 1; t += 1 / 16) {
      const x = x1 + t * (x2 - x1)
      const y = y1 + t * (y2 - y1)
      if (x > g.x && x < g.x + g.w && y > g.y && y < g.y + g.h) return true
    }
    return false
  }
  const withLeader = (sp: Spot, i: number): Placed => (sp.far ? { box: sp.box, side: sp.side, leader: leaderOf(items[i].p, sp.box) } : { box: sp.box, side: sp.side })
  const order = items.map((_, i) => i).sort((a, b) => spots[a].length - spots[b].length)
  const chosen: (Spot | undefined)[] = []
  let steps = 0
  const go = (k: number): boolean => {
    if (k === order.length) return true
    const i = order[k]
    for (const sp of spots[i]) {
      if (++steps > 40000) return false
      if (order.slice(0, k).some((j) => apart(chosen[j]!.box, sp.box) || crosses(chosen[j]!, j, sp.box) || crosses(sp, i, chosen[j]!.box))) continue
      chosen[i] = sp
      if (go(k + 1)) return true
    }
    chosen[i] = undefined
    return false
  }
  if (go(0)) return chosen.map((sp, i) => withLeader(sp!, i))
  const placed: Box[] = []
  return items.map((it, i) => {
    const at = placeBlock(it.p, it.bw, it.bh, bounds, [...fixed, ...items.filter((_, j) => j !== i).map(pointBox), ...placed.map((b) => grow(b, pad))], it.prefer, gap)
    placed.push(at.box)
    return at
  })
}
