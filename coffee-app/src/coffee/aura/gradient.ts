import { coffeeTone, meets, roastDepth, toLab, tone } from "../data"
import type { Coffee, FamilyId } from "../types"

/**
 * Aura's colour, all of it from the coffee's one gradient: `coffeeTone`, the path the shared `coffeeStops` draw, from
 * its lightest (0) to its deepest (1), each family holding its colour in its share, neighbours on the wheel blended,
 * far ones through white, the roast setting how deep it all sits. Aura never mixes a colour. It only decides where
 * along that gradient each point of the card sits:
 *
 * - **Area.** Each family covers its weight of the card (field.ts lays the gradient's axis onto the card's area).
 * - **Meetings.** A bright acidity meets its neighbours quicker by the line, each family's colour held across its
 *   ring; a full body keeps the gradient's own soft blend. A meeting through white is never drawn narrower than the
 *   gradient's own, so it's a soft pale ring and never a rim. The lines between families never move, so the shares
 *   stay true.
 */

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/** A family's share of the gradient (0 lightest … 1 deepest), and the middle, where it holds its colour */
export type Span = { family: FamilyId; weight: number; from: number; to: number; mid: number }
/** A stop a renderer draws: `o` along the form's own axis, `x` where along the coffee's gradient its colour comes from */
export type Stop = { o: number; x: number; c: string }

/** Its families along the gradient, lightest to deepest at its roast's depth: the order `coffeeStops` lays them in */
export function spansOf(c: Coffee, dark = false): Span[] {
  const t = roastDepth(c.roast)
  const L = (id: FamilyId) => toLab(tone(id, t, dark))[0]
  const order = [...c.families].sort((a, b) => L(b.family) - L(a.family))
  let at = 0
  return order.map(({ family, weight }) => {
    const s = { family, weight, from: at, to: at + weight, mid: at + weight / 2 }
    at += weight
    return s
  })
}

/** 0 crisp … 1 soft: its body against its acidity */
export const softnessOf = (c: Coffee) => clamp(0.5 + 0.5 * (c.taste.body - c.taste.acidity))
/** How much quicker than the gradient's own blend two neighbours meet, by the line between them: up to this for
 * the crispest acidity, 1× (the blend as it is) for the fullest body */
export const CRISP_MAX = 1.8
export const crispOf = (soft: number) => (CRISP_MAX - 1) * (1 - soft)
/** How much wider than the gradient's own a white meeting is drawn: never narrower (a thin white ring reads as a
 * rim), wider for a softer body, and wider on a side that leaves the white steeply (a deep family's pale) */
export function whiteOf(soft: number, steep: number) {
  return clamp(lerp(0, 0.3, soft) + 4 * (steep - 0.06), 0, 0.6)
}

/**
 * Where along the coffee's gradient the colour at a point of the form comes from (`d` and the result both 0 lightest
 * … 1 deepest, before any area mapping). Every family's middle and every line between two families stay where they
 * are, so each family keeps its share; only the blend between them is drawn quicker (a crisp coffee's neighbours) or
 * slower (a white meeting, widened into a soft pale ring). A quadratic each side of the line, so nothing steps.
 */
export function meetingsOf(c: Coffee, spans: Span[], dark = false) {
  const soft = softnessOf(c)
  const L = (x: number) => toLab(coffeeTone(c, clamp(x), dark))[0]
  // each line's pace either side of it: k > 0 the blend is quicker by the line, k < 0 slower (eased the other way
  // at the family's middle, so its share and its colour stay)
  const paces = spans.slice(0, -1).map((s, i) => {
    if (meets(s.family, spans[i + 1].family) !== "white") return [crispOf(soft), crispOf(soft)]
    const e = s.to, peak = L(e)
    return [-whiteOf(soft, peak - L(e - 0.04)), -whiteOf(soft, peak - L(e + 0.04))]
  })
  const F = (u: number, k: number) => (1 - k) * u + k * u * u
  return (d: number) => {
    for (let i = 0; i < spans.length - 1; i++) {
      const m0 = spans[i].mid, edge = spans[i].to, m1 = spans[i + 1].mid
      if (d >= m0 && d <= edge) return m0 + (edge - m0) * F((d - m0) / (edge - m0), paces[i][0])
      if (d > edge && d <= m1) return edge + (m1 - edge) * (1 - F(1 - (d - edge) / (m1 - edge), paces[i][1]))
    }
    return d
  }
}

/** Points along a form's axis to sample: an even run, plus every family's middle and edges (a white meeting peaks
 * on the edge, so it's never stepped over) */
function samplePoints(spans: Span[], n: number) {
  const pts = new Set<number>()
  for (let i = 0; i <= n; i++) pts.add(i / n)
  spans.forEach((s) => [s.from, s.mid, s.to].forEach((v) => pts.add(Math.round(clamp(v) * 1e6) / 1e6)))
  return [...pts].sort((a, b) => a - b)
}

/** How finely the gradient is sampled: SVG and Figma blend in sRGB between stops, so they sit close enough that the
 * straight blend between two stays on the gradient's own path */
const SAMPLES = 64

/**
 * The card's gradient, core to edge (`o` is a share of the card's area, 0 the centre): the coffee's gradient from its
 * deepest at the core out to its lightest at the card's edge, each family a ring as big as its weight
 */
export function auraGradient(c: Coffee, dark = false) {
  const spans = spansOf(c, dark)
  const soft = softnessOf(c)
  const at = meetingsOf(c, spans, dark)
  const stops: Stop[] = samplePoints(spans, SAMPLES)
    .reverse()
    .map((d) => {
      const x = at(d)
      return { o: 1 - d, x, c: coffeeTone(c, x, dark) }
    })
  return { spans, soft, stops }
}

/* ---------- the bands: the cup as it unfolds ---------- */

/** How long the first sip opens from its palest (aroma) and how soon the finish reaches its deepest (bitterness) */
export const openingOf = (c: Coffee) => lerp(0.8, 2.4, c.taste.aroma)
export const finishOf = (c: Coffee) => lerp(1, 2.6, c.taste.bitterness)

/**
 * The bands' gradient, top to bottom (`o` 0 the top): the coffee's gradient from the first sip, its lightest family,
 * to the finish, its deepest, each band as tall as its weight and meeting as crisply as the card's rings. A fragrant
 * coffee opens from its palest for longer; a bitter one reaches its deepest sooner and holds it to the foot.
 */
export function bandGradient(c: Coffee, dark = false) {
  const spans = spansOf(c, dark)
  const soft = softnessOf(c)
  const mid = meetingsOf(c, spans, dark)
  const m0 = spans[0].mid, mL = spans[spans.length - 1].mid
  const q = openingOf(c), r = finishOf(c)
  const at = (d: number) =>
    d < m0 ? m0 * (d / m0) ** q : d > mL ? mL + (1 - mL) * (1 - (1 - (d - mL) / (1 - mL)) ** r) : mid(d)
  const stops: Stop[] = samplePoints(spans, SAMPLES).map((d) => {
    const x = at(d)
    return { o: d, x, c: coffeeTone(c, x, dark) }
  })
  return { spans, soft, q, r, stops }
}
