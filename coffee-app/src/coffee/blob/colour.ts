import { coffeeStops, coffeeTone, roastDepth, toLab, tone } from "../data"
import type { Coffee, FamilyId } from "../types"

/**
 * The blob's colours all come from the coffee's one gradient (`coffeeStops`, data.ts): its families lightest to
 * deepest, neighbours on the wheel blended, far ones through white, the roast setting the depth. The blob runs it
 * deepest first, from low on the left (the heavy end) to the top right (the bright end):
 *
 * - the gradient variant is that gradient itself, its stops placed by share of the shape's area;
 * - the lobes are its families as flat fields, each the gradient's colour at that family's place (`coffeeTone`), so
 *   neighbours always agree, in the same order.
 *
 * Nothing here mixes two family colours, and nothing is translucent. In Figma: the lobe colours are variables (family ×
 * roast, light and dark modes), the gradient is a fill whose stops are coffeeStops'.
 */

/** A lobe: its family, its share, its colour, and on black, if the blob can't hold its edge, its rim */
export type Band = { family: FamilyId; weight: number; colour: string; rim?: string }
/** A gradient stop: its colour, and where it sits as a share of the shape's area (0 nearest the gradient's centre) */
export type AreaStop = { colour: string; at: number }

/** The families lightest first, as the coffee's gradient orders them (by their lightness at the roast's depth) */
function lightestFirst(c: Coffee, dark: boolean) {
  const t = roastDepth(c.roast)
  const L = (f: FamilyId) => toLab(tone(f, t, dark))[0]
  return [...c.families].sort((x, y) => L(y.family) - L(x.family))
}

/**
 * On black, a blob none of whose lobes reaches 3:1 loses its edge (a dark roast's navy: Gayo). Each lobe then gets a
 * 1 px rim inside the outline: its own family, stepped lighter along its ramp (`tone`) until it reaches 3:1. Opaque and
 * its own colour: a crisp edge, never a glow or a translucent line.
 */
export const RIM = { contrast: 3, width: 1 }
const BLACK = "#000000"
/** The deepest step of a family's ramp on black, from t up toward its pale, that reaches the rim's contrast */
function rimOf(f: FamilyId, t: number) {
  let lo = 0, hi = t
  for (let i = 0; i < 18; i++) {
    const mid = (lo + hi) / 2
    if (contrast(tone(f, mid, true), BLACK) >= RIM.contrast) lo = mid
    else hi = mid
  }
  return tone(f, lo, true)
}

/** The lobes: deepest first, each at its share, its colour the gradient's at its place */
export function bandsOf(c: Coffee, dark = false): Band[] {
  let pos = 0
  const bands: Band[] = lightestFirst(c, dark).map((f) => {
    const place = pos + f.weight / 2
    pos += f.weight
    return { family: f.family, weight: f.weight, colour: coffeeTone(c, place, dark) }
  })
  bands.reverse()
  if (!dark || bands.some((b) => contrast(b.colour, BLACK) >= RIM.contrast)) return bands
  const t = roastDepth(c.roast)
  return bands.map((b) => ({ ...b, rim: rimOf(b.family, t) }))
}

/** The gradient variant's stops, deepest first (0 nearest its centre, low on the left) */
export const stopsOf = (c: Coffee, dark = false): AreaStop[] => coffeeStops(c, dark).map((s) => ({ colour: s.colour, at: 1 - s.at })).reverse()

const toLin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
/** WCAG contrast between two colours (1 to 21) */
export function contrast(a: string, b: string) {
  const Y = (hex: string) => {
    const n = parseInt(hex.slice(1), 16)
    const [r, g, bl] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => toLin(v / 255))
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl
  }
  const x = Y(a), y = Y(b)
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}
