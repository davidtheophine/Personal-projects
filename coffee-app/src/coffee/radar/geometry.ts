/**
 * The radar's geometry: five spokes, a shape from five measures, its corners rounded the way Figma rounds a vector's
 * points, the petals as rounded wedges, and the cut lines that give each flavour family its share of the shape's area.
 * Pure functions, no imports, so they run in Node for checks.
 */

export type Pt = [number, number]

/** The five spokes, clockwise from the top: acidity, sweetness, body, bitterness, aroma (bright up top, heavy below) */
export const spokeAngle = (i: number) => -Math.PI / 2 + (i * 2 * Math.PI) / 5

/** A measure of 0 still reaches a tenth of the way out, so a shape never collapses to a sliver */
export const FLOOR = 0.1
export const reach = (v: number, R: number) => R * (FLOOR + (1 - FLOOR) * Math.min(1, Math.max(0, v)))

export function radarPoints(values: number[], cx: number, cy: number, R: number): Pt[] {
  return values.map((v, i) => {
    const a = spokeAngle(i)
    const r = reach(v, R)
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)]
  })
}

/** The regular pentagon at radius R (the rim: every measure at 1) */
export const rimPoints = (cx: number, cy: number, R: number): Pt[] => [0, 1, 2, 3, 4].map((i) => [cx + R * Math.cos(spokeAngle(i)), cy + R * Math.sin(spokeAngle(i))])

export function area(p: Pt[]) {
  let s = 0
  for (let i = 0; i < p.length; i++) {
    const [x1, y1] = p[i]
    const [x2, y2] = p[(i + 1) % p.length]
    s += x1 * y2 - x2 * y1
  }
  return Math.abs(s) / 2
}

/** The part of a polygon on the near side of a line (p·u ≤ t) */
export function clip(p: Pt[], u: Pt, t: number): Pt[] {
  const out: Pt[] = []
  const d = (q: Pt) => q[0] * u[0] + q[1] * u[1] - t
  for (let i = 0; i < p.length; i++) {
    const A = p[i]
    const B = p[(i + 1) % p.length]
    const da = d(A)
    const db = d(B)
    if (da <= 0) out.push(A)
    if (da < 0 !== db < 0) {
      const k = da / (da - db)
      out.push([A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k])
    }
  }
  return out
}

const f = (n: number) => +n.toFixed(2)
const sub = (a: Pt, b: Pt): Pt => [a[0] - b[0], a[1] - b[1]]
const len = (a: Pt) => Math.hypot(a[0], a[1])
const unit = (a: Pt): Pt => {
  const l = len(a) || 1
  return [a[0] / l, a[1] / l]
}

/**
 * A closed path through the points with each corner rounded by a circular arc of radius r, as Figma's corner radius
 * does (the radius shrinks where an edge is too short to hold it). Works for convex and concave corners.
 */
export function roundedPath(p: Pt[], r: number) {
  const n = p.length
  const corners = p.map((P, i) => {
    const A = p[(i + n - 1) % n]
    const B = p[(i + 1) % n]
    const v1 = unit(sub(A, P))
    const v2 = unit(sub(B, P))
    const cos = Math.min(1, Math.max(-1, v1[0] * v2[0] + v1[1] * v2[1]))
    const theta = Math.acos(cos)
    const tanHalf = Math.tan(theta / 2)
    let t = tanHalf > 1e-6 ? r / tanHalf : 0
    t = Math.min(t, len(sub(A, P)) * 0.5, len(sub(B, P)) * 0.5)
    const rr = t * tanHalf
    const d1 = sub(P, A)
    const d2 = sub(B, P)
    const sweep = d1[0] * d2[1] - d1[1] * d2[0] > 0 ? 1 : 0
    return { t1: [P[0] + v1[0] * t, P[1] + v1[1] * t] as Pt, t2: [P[0] + v2[0] * t, P[1] + v2[1] * t] as Pt, rr, sweep }
  })
  let d = `M${f(corners[0].t2[0])} ${f(corners[0].t2[1])}`
  for (let k = 1; k <= n; k++) {
    const c = corners[k % n]
    d += `L${f(c.t1[0])} ${f(c.t1[1])}`
    d += c.rr > 0.05 ? `A${f(c.rr)} ${f(c.rr)} 0 0 ${c.sweep} ${f(c.t2[0])} ${f(c.t2[1])}` : `L${f(c.t2[0])} ${f(c.t2[1])}`
  }
  return d + "Z"
}

/* ---------- petals: one rounded wedge per spoke, its length the measure ---------- */

export type PetalOpts = {
  /** half the wedge's angle, radians (a spoke's slot is 72°) */
  half: number
  /** the even gap between neighbours, px */
  gap: number
  /** the outer corners' radius, px, and the inner point's */
  round: number
  inner: number
}

/** One petal: the path (Figma: a vector with three points, corner radius `round`, one arc edge) and a polygon for area */
export function petal(cx: number, cy: number, i: number, L: number, o: PetalOpts): { d: string; poly: Pt[] } {
  const phi = spokeAngle(i)
  const ax: Pt = [Math.cos(phi), Math.sin(phi)]
  const side = (s: 1 | -1) => {
    const a = phi + s * o.half
    const d: Pt = [Math.cos(a), Math.sin(a)]
    let n: Pt = [-d[1], d[0]]
    if (n[0] * ax[0] + n[1] * ax[1] < 0) n = [-n[0], -n[1]]
    return { d, n }
  }
  const S = { [-1]: side(-1), [1]: side(1) } as Record<-1 | 1, { d: Pt; n: Pt }>
  const g2 = o.gap / 2
  const vDist = g2 / Math.sin(o.half)
  const V: Pt = [cx + ax[0] * vDist, cy + ax[1] * vDist]
  // the outer corners' radius can't outgrow the petal
  const halfWidth = L * Math.sin(o.half) - g2
  const rho = Math.max(0, Math.min(o.round, halfWidth * 0.62, (L - vDist) * 0.34))
  const at = (s: -1 | 1, off: number, t: number): Pt => [cx + S[s].n[0] * off + S[s].d[0] * t, cy + S[s].n[1] * off + S[s].d[1] * t]
  const tau = Math.sqrt(Math.max(0, (L - rho) ** 2 - (g2 + rho) ** 2))
  const corner = (s: -1 | 1) => {
    const C = at(s, g2 + rho, tau)
    const k = L / Math.max(1e-6, L - rho)
    return { line: at(s, g2, tau), circ: [cx + (C[0] - cx) * k, cy + (C[1] - cy) * k] as Pt }
  }
  const c1 = corner(-1)
  const c2 = corner(1)
  // the inner point, rounded
  const ti = o.inner / Math.tan(o.half)
  const tv = g2 / Math.tan(o.half)
  const tInner = Math.min(ti, Math.max(0, tau - tv) * 0.4)
  const ri = tInner * Math.tan(o.half)
  const i1 = at(-1, g2, tv + tInner)
  const i2 = at(1, g2, tv + tInner)
  let d = `M${f(i1[0])} ${f(i1[1])}L${f(c1.line[0])} ${f(c1.line[1])}`
  d += `A${f(rho)} ${f(rho)} 0 0 1 ${f(c1.circ[0])} ${f(c1.circ[1])}`
  d += `A${f(L)} ${f(L)} 0 0 1 ${f(c2.circ[0])} ${f(c2.circ[1])}`
  d += `A${f(rho)} ${f(rho)} 0 0 1 ${f(c2.line[0])} ${f(c2.line[1])}`
  d += `L${f(i2[0])} ${f(i2[1])}`
  d += ri > 0.05 ? `A${f(ri)} ${f(ri)} 0 0 1 ${f(i1[0])} ${f(i1[1])}Z` : "Z"
  // for area: the wedge without its rounding
  const tEnd = Math.sqrt(Math.max(0, L * L - g2 * g2))
  const p1 = at(-1, g2, tEnd)
  const p2 = at(1, g2, tEnd)
  const a1 = Math.atan2(p1[1] - cy, p1[0] - cx)
  let a2 = Math.atan2(p2[1] - cy, p2[0] - cx)
  if (a2 < a1) a2 += Math.PI * 2
  const arc: Pt[] = []
  for (let k = 1; k < 12; k++) {
    const a = a1 + ((a2 - a1) * k) / 12
    arc.push([cx + L * Math.cos(a), cy + L * Math.sin(a)])
  }
  return { d, poly: [V, p1, ...arc, p2] }
}

/* ---------- the families' shares of the shape ---------- */

/**
 * A linear gradient across the shape at `angleDeg` (CSS convention: 180 runs top to bottom), and the cut lines, as
 * fractions along it, that split the shape's area into the given shares: the gradient's stops sit on these cuts, so a
 * family's colour covers its share of the shape, whatever the shape.
 */
export function shareCuts(polys: Pt[][], angleDeg: number, shares: number[]) {
  const a = ((angleDeg - 90) * Math.PI) / 180
  const u: Pt = [Math.cos(a), Math.sin(a)]
  const all = polys.flat()
  const proj = all.map((q) => q[0] * u[0] + q[1] * u[1])
  const t0 = Math.min(...proj)
  const t1 = Math.max(...proj)
  const total = polys.reduce((s, p) => s + area(p), 0)
  const below = (t: number) => polys.reduce((s, p) => s + area(clip(p, u, t)), 0) / total
  const cuts: number[] = []
  let acc = 0
  for (let i = 0; i < shares.length - 1; i++) {
    acc += shares[i]
    let lo = t0
    let hi = t1
    for (let k = 0; k < 32; k++) {
      const m = (lo + hi) / 2
      if (below(m) < acc) lo = m
      else hi = m
    }
    cuts.push((lo - t0) / (t1 - t0))
  }
  // the gradient line: through the shapes' middle, along u, from t0 to t1
  const cx = all.reduce((s, q) => s + q[0], 0) / all.length
  const cy = all.reduce((s, q) => s + q[1], 0) / all.length
  const base = cx * u[0] + cy * u[1]
  const from: Pt = [cx + u[0] * (t0 - base), cy + u[1] * (t0 - base)]
  const to: Pt = [cx + u[0] * (t1 - base), cy + u[1] * (t1 - base)]
  return { from, to, cuts }
}
