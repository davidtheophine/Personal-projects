import { FAMILIES, ROASTS, coffeeStops, coffeeTone, pairStops, roastDepth, toLab, tone } from "../data"
import type { Coffee, FamilyId, RoastId } from "../types"

/**
 * Colour draws the shared palette (data.ts) and blends nothing itself. A coffee's colours all come from its one
 * gradient, `coffeeStops`: its families lightest to deepest, each holding its colour in its share, at the roast's
 * depth. The flat forms take each family's field from that gradient at the family's place (`coffeeTone`), so a coffee
 * looks the same in every form. The system frame shows the parts it's made of: each family's ramp (`tone`), a family
 * at each roast's depth (`roastDepth`) and how two families meet (`pairStops`).
 */

export type Stop = { at: number; colour: string }

/** A family's colour at a roast's depth, for the system's grid */
export const colourAt = (id: FamilyId, roast: RoastId, dark = false) => tone(id, roastDepth(roast), dark)

/** The seven families at one roast's depth: a row of the system */
export const row = (k: number, dark: boolean) => FAMILIES.map((f) => colourAt(f.id, ROASTS[k].id, dark))

/** A family's whole ramp, pale → colour → deep, sampled densely enough that an sRGB renderer keeps its OKLCH path */
export const rampStops = (id: FamilyId, dark = false): Stop[] => Array.from({ length: 25 }, (_, i) => ({ at: i / 24, colour: tone(id, i / 24, dark) }))

/** How two families meet, at their own colours (the shared stops, already dense) */
export const pairBar = (a: FamilyId, b: FamilyId, dark = false): Stop[] => pairStops(a, b, dark)

/** The coffee's one gradient, lightest to deepest (the shared stops, already dense) */
export const gradientOf = (c: Coffee, dark = false): Stop[] => coffeeStops(c, dark)

/** Where each family sits along the coffee's gradient (0 lightest … 1 deepest): the middle of its share */
export function placesOf(c: Coffee, dark = false) {
  const t = roastDepth(c.roast)
  const order = [...c.families].sort((x, y) => toLab(tone(y.family, t, dark))[0] - toLab(tone(x.family, t, dark))[0])
  const places = new Map<FamilyId, number>()
  let pos = 0
  for (const f of order) {
    places.set(f.family, pos + f.weight / 2)
    pos += f.weight
  }
  return places
}

/* ---------- ink on a colour, and the checks the dataviz validator runs ---------- */

const s2lin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const hexLin = (h: string) => [1, 3, 5].map((i) => s2lin(parseInt(h.slice(i, i + 2), 16) / 255))
const relLum = (h: string) => {
  const [r, g, b] = hexLin(h)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export const contrast = (a: string, b: string) => {
  const [hi, lo] = [relLum(a), relLum(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}
export const INK = "#111113"
/** The ink that reads on a colour: the page's ink or white, whichever contrasts more */
export const inkOn = (bg: string) => (contrast(INK, bg) >= contrast("#FFFFFF", bg) ? INK : "#FFFFFF")

type V3 = [number, number, number]
function linLab([r, g, b]: number[]): V3 {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]
}
// Machado, Oliveira & Fernandes (2009) at severity 1, the simulation the validator is calibrated to
const MACHADO = {
  protan: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deutan: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
}
const sim = (h: string, kind?: keyof typeof MACHADO) => {
  const v = hexLin(h)
  return kind ? MACHADO[kind].map((r) => Math.max(0, Math.min(1, r[0] * v[0] + r[1] * v[1] + r[2] * v[2]))) : v
}
const deltaE = (a: string, b: string, kind?: keyof typeof MACHADO) => {
  const p = linLab(sim(a, kind))
  const q = linLab(sim(b, kind))
  return 100 * Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])
}
/** Worst all-pairs ΔE (OKLab ×100) under protan/deutan and under normal vision: validate_palette.js --pairs all */
export function separation(colours: string[]) {
  let cvd = Infinity
  let normal = Infinity
  let cvdPair: [number, number] = [0, 1]
  let normalPair: [number, number] = [0, 1]
  for (let i = 0; i < colours.length; i++)
    for (let j = i + 1; j < colours.length; j++) {
      const c = Math.min(deltaE(colours[i], colours[j], "protan"), deltaE(colours[i], colours[j], "deutan"))
      const n = deltaE(colours[i], colours[j])
      if (c < cvd) [cvd, cvdPair] = [c, [i, j]]
      if (n < normal) [normal, normalPair] = [n, [i, j]]
    }
  return { cvd, normal, cvdPair, normalPair, pass: cvd >= 8 && normal >= 15 }
}

/* ---------- a coffee, as its parts ---------- */

export type Part = { family: FamilyId; weight: number; words: string[]; colour: string; ink: string; place: number }

/**
 * Its families, strongest first, each with its notes, its field colour (the coffee's gradient at the family's place)
 * and the ink that reads on it
 */
export function partsOf(c: Coffee, dark = false): Part[] {
  const places = placesOf(c, dark)
  return c.families.map(({ family, weight }) => {
    const place = places.get(family)!
    const colour = coffeeTone(c, place, dark)
    return { family, weight, words: c.notes.filter((n) => n.family === family).map((n) => n.word), colour, ink: inkOn(colour), place }
  })
}

/** The rim that holds a mark's edge on its ground (pale colours on white, dim ones on black) */
export const rim = (dark?: boolean) => (dark ? "rgb(255 255 255 / 14%)" : "rgb(17 17 19 / 7%)")
