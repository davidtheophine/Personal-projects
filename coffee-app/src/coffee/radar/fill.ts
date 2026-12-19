import { coffeeStops, coffeeTone, roastDepth, toLab, tone } from "../data"
import type { Coffee, FamilyId } from "../types"
import { contrast } from "./colour"
import { shareCuts, type Pt } from "./geometry"

/**
 * The radar's fill: the coffee's one gradient (`coffeeStops`, the palette's, the same in every form), laid across the
 * shape at 150°. Its stops keep their colours; only their offsets move, so each family's stretch of the gradient
 * covers its share of the shape's area rather than its share of the line. Nothing here mixes a colour.
 */

/** The gradient's direction, as Figma and CSS read it: 150°, down and leaning right (lightest top left, deepest bottom right) */
export const ANGLE = 150

/** The families in the order the coffee's gradient runs them: lightest at its roast's depth first, as the palette lays them out */
export function orderOf(c: Coffee, dark?: boolean) {
  const t = roastDepth(c.roast)
  const light = (f: FamilyId) => toLab(tone(f, t, dark))[0]
  return [...c.families].sort((x, y) => light(y.family) - light(x.family))
}

/** Where each family's share starts and ends along the coffee's gradient (0 lightest … 1 deepest) */
function placesOf(c: Coffee, dark?: boolean) {
  const order = orderOf(c, dark)
  const ends = [0]
  order.forEach((f) => ends.push(ends[ends.length - 1] + f.weight))
  ends[ends.length - 1] = 1
  return { order, ends }
}

/** A family's colour as this coffee wears it: the coffee's gradient at the middle of that family's share */
export function familyAt(c: Coffee, family: FamilyId, dark?: boolean) {
  const { order, ends } = placesOf(c, dark)
  const i = order.findIndex((f) => f.family === family)
  return i < 0 ? tone(family, roastDepth(c.roast), dark) : coffeeTone(c, (ends[i] + ends[i + 1]) / 2, dark)
}

export type Stop = { offset: number; colour: string }
/** A family's stretch: its share, its colour, and where it starts and ends along the gradient's line (0–1) */
export type Band = { family: FamilyId; share: number; colour: string; from: number; to: number }
export type Fill = { from: Pt; to: Pt; stops: Stop[]; bands: Band[] }

export function fillFor(c: Coffee, polys: Pt[][], o: { dark?: boolean } = {}): Fill {
  const dark = o.dark
  const { order, ends } = placesOf(c, dark)
  // the line across the shape, and where each family's share of the area ends along it
  const { from, to, cuts } = shareCuts(polys, ANGLE, order.map((f) => f.weight))
  const edges = [0, ...cuts, 1]
  // a place on the gradient → its offset on the line: straight within each family's stretch
  const onLine = (x: number) => {
    const k = Math.max(0, ends.findIndex((e, i) => i > 0 && x <= e) - 1)
    const u = (x - ends[k]) / Math.max(1e-9, ends[k + 1] - ends[k])
    return edges[k] + (edges[k + 1] - edges[k]) * u
  }
  // the palette's dense stops, plus one where each share ends (a white meeting peaks exactly there)
  const stops: Stop[] = coffeeStops(c, dark).map((st) => ({ offset: onLine(st.at), colour: st.colour }))
  ends.slice(1, -1).forEach((x) => {
    if (Math.abs(x * 24 - Math.round(x * 24)) > 0.1) stops.push({ offset: onLine(x), colour: coffeeTone(c, x, dark) })
  })
  stops.sort((a, b) => a.offset - b.offset)
  const bands = order.map((f, i) => ({ family: f.family, share: f.weight, colour: familyAt(c, f.family, dark), from: edges[i], to: edges[i + 1] }))
  return { from, to, stops: stops.map((st) => ({ offset: +st.offset.toFixed(4), colour: st.colour })), bands }
}

/** The edge's opacity: a 1 px line inside the shape, in the ink */
export const EDGE = 0.24
/** The edge's rule: on black, when more than this share of the coffee's gradient is under 3:1 against the ground */
export const SINKS = 0.75
/**
 * Would the shape sink into black? Its deep tones go dim there, so when most of its gradient (sampled evenly, as its
 * families share the area) is under 3:1 against black, it gets a 1 px edge in the ink. On white the pales keep their
 * colour, and a white meeting is the palette's, so nothing is outlined there.
 */
export function needsEdge(c: Coffee, dark?: boolean) {
  if (!dark) return false
  const xs = Array.from({ length: 49 }, (_, i) => i / 48)
  return xs.filter((x) => contrast(coffeeTone(c, x, true), "#000000") < 3).length / xs.length > SINKS
}
