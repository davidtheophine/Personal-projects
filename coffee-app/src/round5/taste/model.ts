import { mixHex, pairStops, tone } from "../../coffee/data"
import type { AttributeId, Coffee } from "../../coffee/types"
import { coffeeOf } from "../data"
import type { R5Ctx, Tune } from "../types"

/**
 * The taste part's model: the rating's words and colours, a coffee's taste nudged by a Tune, and the machine's
 * settings that follow from both. Nothing here draws.
 */

/* ---------- the rating: −1 sour … 0 perfect … 1 bitter ---------- */

/** a rating this close to 0 is "perfect": the machine keeps what it did */
export const PERFECT = 0.15
/** past this it's plainly sour or bitter (two degrees, not one) */
export const STRONG = 0.7

/** the reading at the pin, in plain words */
export const rateWord = (r: number) =>
  r <= -STRONG ? "Sour" : r < -PERFECT ? "A touch sour" : r < PERFECT ? "Perfect" : r < STRONG ? "A touch bitter" : "Bitter"

/**
 * The scale's colour at v, from the palette only (BRIEF-6, his rating control): sour is citrus's lemon, perfect is
 * tea's aqua, bitter the roast's deepest ink, on black its lighter steps (so it never sinks). Lemon → aqua and aqua →
 * denim are neighbours on the wheel, so the engine's own pair stops blend them straight; past the denim it deepens
 * along the roast's own ramp. Nothing is mixed between far-apart hues.
 */
const SOUR_PERFECT = pairStops("citrus", "herbal", true)
const PERFECT_ROAST = pairStops("herbal", "roast", true)
const along = (stops: { colour: string; at: number }[], u: number) => {
  const x = Math.max(0, Math.min(1, u))
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i], b = stops[i + 1]
    if (x <= b.at) return mixHex(a.colour, b.colour, (x - a.at) / Math.max(1e-6, b.at - a.at))
  }
  return stops[stops.length - 1].colour
}
export function rateColour(v: number) {
  if (v <= 0) return along(SOUR_PERFECT, v + 1)
  if (v <= 0.6) return along(PERFECT_ROAST, v / 0.6)
  return tone("roast", 0.5 + (0.5 * (v - 0.6)) / 0.4, true)
}

/* ---------- a coffee's taste, nudged ---------- */

export const MEASURES: AttributeId[] = ["acidity", "sweetness", "body", "bitterness", "aroma"]
/** a nudge of 1 moves the measure this far along its 0–1 scale: what the machine can really do to a roasted bean */
export const SPAN = 0.3

const MORE: Record<AttributeId, string> = { acidity: "brighter", sweetness: "sweeter", body: "fuller", bitterness: "more bitter", aroma: "more fragrant" }
const LESS: Record<AttributeId, string> = { acidity: "softer", sweetness: "drier", body: "lighter", bitterness: "milder", aroma: "quieter" }

/** "a touch brighter", "softer", or null (as roasted) */
export function nudgeWord(id: AttributeId, t: number | undefined) {
  const x = t ?? 0
  if (Math.abs(x) < 0.05) return null
  const w = x > 0 ? MORE[id] : LESS[id]
  return Math.abs(x) < 0.5 ? `a touch ${w}` : w
}
/** the two ends' comparatives, for a row's ends */
export const endsOf = (id: AttributeId) => ({ less: LESS[id], more: MORE[id] })

/** "a, b and c" */
export const listWords = (ws: string[]) => (ws.length < 2 ? ws.join("") : `${ws.slice(0, -1).join(", ")} and ${ws[ws.length - 1]}`)
/** the nudges, in plain words, in the measures' order ([] when it's as roasted) */
export const nudgesOf = (t: Tune) => MEASURES.map((m) => nudgeWord(m, t[m])).filter((w): w is string => !!w)
export const isRoasted = (t: Tune) => nudgesOf(t).length === 0

export const clampTune = (x: number) => Math.round(Math.max(-1, Math.min(1, x)) * 20) / 20

/** the coffee as you've asked for it: each measure moved toward the end you nudged it to, its lean following (the
 * core rises as it brightens: Contour's pivot reads `axes.bright`) */
export function tunedCoffee(c: Coffee, t: Tune): Coffee {
  const taste = { ...c.taste }
  for (const m of MEASURES) taste[m] = Math.max(0.02, Math.min(1, c.taste[m] + (t[m] ?? 0) * SPAN))
  const bright = Math.min(1, Math.max(0, 0.5 + (taste.acidity - (taste.body + taste.bitterness) / 2) / 2))
  return { ...c, taste, axes: { ...c.axes, bright } }
}

/* ---------- the machine's settings, from the taste you asked for and the last cup's rating ---------- */

export const GRINDS = ["Fine", "Medium-fine", "Medium", "Medium-coarse", "Coarse"]
export type Settings = { tempC: number; bloomS: number; grind: string }

/**
 * What the machine will do. Brighter (and more bitter) means hotter and finer; fuller means cooler and coarser; sweeter
 * and more fragrant mean a longer bloom. A sour cup was under-extracted: finer and hotter next time; a bitter one,
 * coarser and cooler. One degree for a touch, two past STRONG.
 */
export function settingsOf(c: Coffee, t: Tune = {}, rating: number | null = null): Settings {
  const a = t.acidity ?? 0, s = t.sweetness ?? 0, b = t.body ?? 0, bi = t.bitterness ?? 0, ar = t.aroma ?? 0
  let dT = 2 * a + bi - 2 * b
  let dG = 0.9 * a + 0.6 * bi - 0.9 * b
  const dB = 10 * (s + ar)
  if (rating != null && Math.abs(rating) >= PERFECT) {
    const dir = rating < 0 ? 1 : -1
    dT += dir * (Math.abs(rating) >= STRONG ? 2 : 1)
    dG += dir
  }
  const g0 = Math.max(0, GRINDS.indexOf(c.settings.grind))
  return {
    tempC: Math.max(85, Math.min(96, c.settings.tempC + Math.round(dT))),
    bloomS: Math.max(20, Math.min(60, c.settings.bloomS + Math.round(dB / 5) * 5)),
    grind: GRINDS[Math.max(0, Math.min(GRINDS.length - 1, g0 - Math.round(dG)))],
  }
}

/** the rating's verdict as his sentence: the change in white, the words between dim. Read from what really changes,
 * so a grind already at its end says only the degrees */
export function verdictOf(before: Settings, after: Settings, rating: number | null): { text: string; on: boolean }[] {
  const r = rating ?? 0
  if (Math.abs(r) < PERFECT) return [{ text: "Just right", on: true }, { text: " — Ondo keeps it", on: false }]
  const touch = Math.abs(r) < STRONG
  const parts: string[] = []
  const gi = GRINDS.indexOf(after.grind) - GRINDS.indexOf(before.grind)
  if (gi) parts.push(gi < 0 ? "finer" : "coarser")
  const dt = after.tempC - before.tempC
  if (dt) parts.push(`${Math.abs(dt)}°\u00a0${dt > 0 ? "hotter" : "cooler"}`)
  if (!parts.length) return [{ text: "As far as it goes", on: true }, { text: " — Ondo keeps it", on: false }]
  const first = touch && gi ? `a touch ${parts[0]}` : parts[0]
  const cap = (x: string) => x[0].toUpperCase() + x.slice(1)
  const out: { text: string; on: boolean }[] = [{ text: cap(first), on: true }]
  if (parts[1]) out.push({ text: " and ", on: false }, { text: parts[1], on: true })
  out.push({ text: " next time", on: false })
  return out
}

/** why each setting moved, in a line each (the table look) */
export const whyOf = {
  tempC: (d: number) => (d > 0 ? "Hotter water draws out more sweetness" : "Cooler water pulls out less bitterness"),
  grind: (d: number) => (d < 0 ? "Finer grounds give the water more to work on" : "Coarser grounds let the water through sooner"),
  bloomS: (d: number) => (d > 0 ? "A longer bloom lets the aroma open" : "A shorter bloom keeps it cleaner"),
}

/** the settings now, and after a rating of r (the tune you asked of this coffee kept), and the verdict in words */
export const changeOf = (ctx: Pick<R5Ctx, "order" | "tune">, r: number | null) => {
  const c = coffeeOf(ctx.order.coffee)
  const t = ctx.tune[c.id] ?? {}
  const before = settingsOf(c, t)
  const after = settingsOf(c, t, r)
  return { c, before, after, verdict: verdictOf(before, after, r) }
}
