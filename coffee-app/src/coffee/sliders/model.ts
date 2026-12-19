import { ATTRIBUTES, coffeeTone, familyOf, roastDepth, roastOf, toLab, tone } from "../data"
import type { AttributeId, Coffee, FamilyId, RoastId } from "../types"

/**
 * Sliders' model: what a coffee's data becomes before it's drawn. Positions come from the five measures, colour from
 * the coffee's one gradient (`coffeeStops`), depth from the roast. Every part of the mark reads from here, so the same
 * coffee always draws the same mark, and looks the same here as in every other direction.
 */

/** The five scales, top to bottom (or left to right): the shared order of ATTRIBUTES */
export const SCALES = ATTRIBUTES

/**
 * A family's share of the coffee, as a run from `from` to `to` (0–1) along the coffee's one gradient. `colour` is the
 * gradient at the middle of that run (`coffeeTone`): the family at its roast's depth, so a light roast stays light and
 * a dark one deep, and families side by side always agree with the coffee's strip
 */
export type Band = { family: FamilyId; name: string; colour: string; from: number; to: number; weight: number }

/**
 * The coffee's families as bands in the order its gradient runs, lightest first (as `coffeeStops` orders them: by
 * lightness at the roast's depth), each as wide as its share, each coloured from the gradient at its place
 */
export function bandsOf(c: Coffee, dark = false): Band[] {
  const depth = roastDepth(c.roast)
  const light = (id: FamilyId) => toLab(tone(id, depth, dark))[0]
  const order = [...c.families].sort((x, y) => light(y.family) - light(x.family))
  let at = 0
  return order.map((f) => {
    const from = at
    const to = at + f.weight
    at = to
    return { family: f.family, name: familyOf(f.family).name, colour: coffeeTone(c, (from + to) / 2, dark), from, to, weight: f.weight }
  })
}

/** The bands as flat runs along one small shape, each in its share (a row bar's stripes, a tick's stack): hard stops,
 * two at each boundary, so no two families ever blend */
export function runs(bands: Band[], dir: string) {
  const stops = bands.map((b) => `${b.colour} ${(b.from * 100).toFixed(2)}% ${(b.to * 100).toFixed(2)}%`).join(", ")
  return `linear-gradient(${dir}, ${stops})`
}

export const taste = (c: Coffee, id: AttributeId) => c.taste[id]

/** Which end a measure leans to: its word there reads at full ink */
export const leanOf = (v: number): "low" | "high" | "mid" => (v >= 0.58 ? "high" : v <= 0.42 ? "low" : "mid")

/** The roast as depth: the cap's tone, from the roast ramp (light roast pale slate, dark roast navy) */
export const roastTone = (r: RoastId) => roastOf(r).tone
/** A cap reads deep when its own tone is dark (OKLab lightness under .6), so its rim and shading follow the roast ramp */
export const capIsDark = (r: RoastId) => toLab(roastTone(r))[0] < 0.6
