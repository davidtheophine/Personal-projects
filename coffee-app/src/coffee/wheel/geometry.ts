/**
 * The wheel's geometry. Angles are degrees clockwise from 12 o'clock, as Figma's arc tool and a clock face count
 * them; radii are px from the centre.
 */

const RAD = Math.PI / 180
const f = (n: number) => Math.round(n * 100) / 100

export type P = [number, number]
export const polar = (cx: number, cy: number, r: number, a: number): P => [cx + r * Math.sin(a * RAD), cy - r * Math.cos(a * RAD)]

/**
 * An annular sector from angle a0 to a1 between radii r0 < r1, as one closed path. Its sides are pulled in by
 * `inset` px, parallel to the radius they sit on, so the gap between two neighbours is the same width at every radius
 * (2 × inset, like a 2 px surface gap), and its four corners are rounded to `corner` px.
 */
export function sector(cx: number, cy: number, r0: number, r1: number, a0: number, a1: number, inset = 0, corner = 0): string {
  if (a1 - a0 >= 359.99 && inset === 0) return ring(cx, cy, r0, r1)
  const thick = r1 - r0
  let c = Math.max(0, Math.min(corner, thick / 2 - 0.01))
  // too narrow at the inner edge for the inset and corners: shrink the corners, then give up
  const narrow = () => 2 * Math.asin(Math.min(1, (inset + c) / Math.max(0.01, r0 + c))) / RAD > a1 - a0
  while (c > 0 && narrow()) c = Math.max(0, c - 0.25)
  if (narrow()) return ""
  const side = (a: number, dir: 1 | -1) => {
    // the side's line runs along the radius at angle a, `inset` px into the sector
    const u: P = [Math.sin(a * RAD), -Math.cos(a * RAD)]
    const n: P = [dir * Math.cos(a * RAD), dir * Math.sin(a * RAD)]
    const at = (s: number, d: number): P => [cx + s * u[0] + d * n[0], cy + s * u[1] + d * n[1]]
    const d = inset + c
    // outer corner: a fillet circle inside the outer edge, c from the side
    const so = Math.sqrt(Math.max(0, (r1 - c) ** 2 - d ** 2))
    const co = at(so, d)
    const outerArc: P = [cx + ((co[0] - cx) * r1) / (r1 - c), cy + ((co[1] - cy) * r1) / (r1 - c)]
    const outerSide = at(so, inset)
    // inner corner: a fillet circle outside the inner edge
    const si = Math.sqrt(Math.max(0, (r0 + c) ** 2 - d ** 2))
    const ci = at(si, d)
    const innerArc: P = r0 > 0 ? [cx + ((ci[0] - cx) * r0) / (r0 + c), cy + ((ci[1] - cy) * r0) / (r0 + c)] : [cx, cy]
    const innerSide = at(si, inset)
    return { outerArc, outerSide, innerArc, innerSide }
  }
  const s0 = side(a0, 1)
  const s1 = side(a1, -1)
  const ang = (p: P) => Math.atan2(p[0] - cx, -(p[1] - cy)) / RAD
  const span = (p: P, q: P) => {
    let d = ang(q) - ang(p)
    while (d < 0) d += 360
    return d
  }
  const lgO = span(s0.outerArc, s1.outerArc) > 180 ? 1 : 0
  const lgI = span(s0.innerArc, s1.innerArc) > 180 ? 1 : 0
  const pt = (p: P) => `${f(p[0])} ${f(p[1])}`
  const fil = (p: P) => (c > 0 ? `A${f(c)} ${f(c)} 0 0 1 ${pt(p)}` : `L${pt(p)}`)
  return [
    `M${pt(s0.outerArc)}`,
    `A${f(r1)} ${f(r1)} 0 ${lgO} 1 ${pt(s1.outerArc)}`,
    fil(s1.outerSide),
    `L${pt(s1.innerSide)}`,
    fil(s1.innerArc),
    r0 > 0 ? `A${f(r0)} ${f(r0)} 0 ${lgI} 0 ${pt(s0.innerArc)}` : "",
    fil(s0.innerSide),
    `L${pt(s0.outerSide)}`,
    fil(s0.outerArc),
    "Z",
  ].join("")
}

/** A whole ring (or a disc, r0 = 0) */
export function ring(cx: number, cy: number, r0: number, r1: number): string {
  const c = (r: number, sweep: 0 | 1) => `M${f(cx)} ${f(cy - r)}A${f(r)} ${f(r)} 0 1 ${sweep} ${f(cx)} ${f(cy + r)}A${f(r)} ${f(r)} 0 1 ${sweep} ${f(cx)} ${f(cy - r)}Z`
  return r0 > 0 ? c(r1, 1) + c(r0, 0) : c(r1, 1)
}

/**
 * An open arc for a word to sit on, centred on angle a and `half` degrees each side. Over the top it runs clockwise
 * (the word stands on it, facing out); under the bottom it runs anticlockwise (the word hangs from it, facing in), so
 * every word reads left to right.
 */
export function textArc(cx: number, cy: number, r: number, a: number, half: number, top: boolean): string {
  const [x0, y0] = polar(cx, cy, r, top ? a - half : a + half)
  const [x1, y1] = polar(cx, cy, r, top ? a + half : a - half)
  return `M${f(x0)} ${f(y0)}A${f(r)} ${f(r)} 0 ${2 * half > 180 ? 1 : 0} ${top ? 1 : 0} ${f(x1)} ${f(y1)}`
}

/** Whether a word centred at angle a reads over the top (else it hangs under the bottom) */
export const overTop = (a: number) => Math.cos(a * RAD) >= -0.02

export const deg = (px: number, r: number) => px / r / RAD
export const norm = (a: number) => ((a % 360) + 360) % 360
