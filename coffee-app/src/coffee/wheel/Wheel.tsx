import { useId } from "react"
import { ATTRIBUTES, ROASTS, coffeeTone, roastDepth, roastOf, toLab, tone } from "../data"
import type { AttributeId, Coffee, FamilyId, MarkProps, MarkSize, RoastId } from "../types"
import { deg, overTop, polar, sector, textArc } from "./geometry"
import { textWidth } from "./metrics"
import s from "./wheel.module.css"

/**
 * The flavour wheel. Seven families round one ring, always in the same order from the same seam, so every coffee is
 * read on one map: the brief's tasting order, which is also their order round the hue wheel (lemon, aqua, navy,
 * indigo, lilac, wine, raspberry), so neighbouring arcs are neighbouring colours. A coffee lights the families it tastes
 * of, each as much of the ring as it tastes of them and in its own place on the coffee's one gradient; an absent family
 * keeps a faint dot in its place. Its notes stand on the arc over their family, its five measures run round an inner
 * ring, and its roast is the hub's tone (and, through the gradient, the ring's depth).
 */

export const ORDER: FamilyId[] = ["citrus", "herbal", "roast", "berry", "floral", "cocoa", "fruit"]
export const SLOT = 360 / ORDER.length
/** Where a family sits on the even wheel: the centre of its slot, citrus at 12 o'clock */
export const slotCentre = (id: FamilyId) => ORDER.indexOf(id) * SLOT
/** The seam every ring starts from: the start of citrus's slot, between raspberry and lemon (the wheel's widest step) */
export const SEAM = slotCentre(ORDER[0]) - SLOT / 2

/**
 * A family's place on the coffee's one gradient (0 lightest … 1 deepest): the families run lightest to deepest at the
 * roast's depth, each holding the middle of its share, as `coffeeStops` lays them out
 */
export function placeOf(c: Coffee, id: FamilyId, dark = false) {
  const t = roastDepth(c.roast)
  const L = (f: FamilyId) => toLab(tone(f, t, dark))[0]
  let pos = 0
  for (const f of [...c.families].sort((x, y) => L(y.family) - L(x.family))) {
    if (f.family === id) return pos + f.weight / 2
    pos += f.weight
  }
  return 0.5
}
/** A lit family's colour on the ring: the coffee's gradient at its place, so the ring, the coffee's gradient elsewhere
 * and its roast's depth always agree (brief rule 4: flat fields side by side come from `coffeeTone`) */
export const arcColour = (c: Coffee, id: FamilyId, dark = false) => coffeeTone(c, placeOf(c, id, dark), dark)
/** The taste ring: five slots of 72°, acidity centred at 12, then sweetness, body, bitterness, aroma clockwise */
export const TASTE_ORDER: AttributeId[] = ATTRIBUTES.map((a) => a.id)
export const TASTE_SLOT = 360 / TASTE_ORDER.length
export const tasteCentre = (id: AttributeId) => TASTE_ORDER.indexOf(id) * TASTE_SLOT

export type Look = {
  /**
   * How a family's weight shows. donut: its share of the ring (the Mark). even: every family a fixed slot of an even
   * ring, lit as strongly as it tastes. depth: every family a fixed slot, filled inward as deep as it tastes.
   */
  weight: "donut" | "even" | "depth"
  /** the five measures as an inner ring, each slot's stroke as heavy as the measure */
  taste: boolean
}

/** Each size's drawing at its standard box; scaled with the box's short side */
export type Geo = {
  base: number
  /** the family ring: its outer edge, its band, the surface gap between families and their corners */
  R: number
  band: number
  gap: number
  corner: number
  /** the donut: an absent family's share of the ring (deg, not scaled) and its dot (0: dropped) */
  tick: number
  dot: number
  /** the depth wheel: a slot's depth at weight 1, and an unlit slot's rail */
  depth: number
  rail: number
  /** the roast hub */
  hub: number
  /** the taste ring: its centre line, its stroke at 0 and at 1, the gap between slots (0: dropped) */
  tasteR: number
  taste0: number
  taste1: number
  tasteGap: number
  /** the notes: their size (0: dropped), and how far out from the ring they stand */
  text: number
  textGap: number
}
export const GEO: Record<MarkSize, Geo> = {
  hero: { base: 260, R: 98, band: 18, gap: 3, corner: 2, tick: 7, dot: 1.75, depth: 41, rail: 1, hub: 28, tasteR: 60, taste0: 1.25, taste1: 7.5, tasteGap: 3.5, text: 13, textGap: 8 },
  card: { base: 128, R: 56, band: 11, gap: 2, corner: 1.5, tick: 8, dot: 1.25, depth: 23.5, rail: 1, hub: 16, tasteR: 34.5, taste0: 0.9, taste1: 4.5, tasteGap: 2.25, text: 0, textGap: 0 },
  row: { base: 48, R: 22, band: 6, gap: 1.5, corner: 1, tick: 10, dot: 0, depth: 9.5, rail: 0.75, hub: 7, tasteR: 0, taste0: 0, taste1: 0, tasteGap: 0, text: 0, textGap: 0 },
}
const UNSCALED = new Set(["base", "tick"])
export const geoFor = (size: MarkSize, w: number, h: number): Geo => {
  const g0 = GEO[size]
  const k = Math.min(w, h) / g0.base
  return Object.fromEntries(Object.entries(g0).map(([key, v]) => [key, UNSCALED.has(key) ? v : v * k])) as Geo
}

/**
 * Every colour in the wheel comes from data.ts, and nothing is mixed here: the ring through `coffeeTone` (each arc at
 * its family's place on the coffee's gradient, so the roast sets its depth), the even ring's weaker families through
 * `tone` (a lighter or deeper step of that one family), the key through `familyColour`, the hub through `ROASTS`, and
 * the quiet parts on the roast & spice family's own ramp, the palette's ink. The only literals are the plain grounds
 * and the words' ink, the shared screens' own (context.module.css).
 */
export const GROUND = { light: "#FFFFFF", dark: "#000000" }
export const INK = "#111113"
/** where the quiet parts sit on the roast & spice ramp (`tone("roast", t, dark)`): the taste ring (quiet, so the
 * families lead), an absent family's dot, and the even and depth wheels' empty slots; pale steps on white, deep on black */
const STEPS = { light: { taste: 0.14, dot: 0.06, track: 0 }, dark: { taste: 0.7, dot: 0.8, track: 1 } }
/** The quiet parts on a ground, each a solid colour (in Figma, one colour variable each with a light and a dark mode;
 * never a translucent layer), and the words' ink */
export function neutrals(dark = false) {
  const st = dark ? STEPS.dark : STEPS.light
  const step = (t: number) => tone("roast", t, dark)
  return {
    ground: dark ? GROUND.dark : GROUND.light,
    ink: dark ? GROUND.light : INK,
    /** the quieter words: the ink at 60%, as the shared screens set them (words only: marks stay opaque) */
    ink2: dark ? "#FFFFFF9E" : `${INK}99`,
    taste: step(st.taste),
    dot: step(st.dot),
    track: step(st.track),
  }
}
/**
 * The hub's hairline, only where its tone would melt into the ground (Light on white, Dark on black): the next step
 * along the roast ramp, toward the ground's opposite
 */
export function hubEdge(id: RoastId, dark = false): string | undefined {
  const i = ROASTS.findIndex((r) => r.id === id)
  if (dark ? i === ROASTS.length - 1 : i === 0) return ROASTS[i + (dark ? -1 : 1)].tone
  return undefined
}
/** Inter's x-height in em: words over the top stand on the arc, words under the bottom hang from it */
const X_HEIGHT = 0.546
const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
/**
 * The even ring's colour strength, as a step along the family's own ramp from where the coffee's gradient puts it (the
 * roast's depth): from four fifths of the cup a family is exactly its colour in the Mark, and a weaker one is up to
 * .18 lighter (on black, deeper)
 */
export const strengthTone = (w: number, depth: number, dark = false) => {
  const k = Math.min(1, w / 0.8)
  return Math.max(0.04, Math.min(0.96, dark ? depth + 0.18 * (1 - k) : depth - 0.18 * (1 - k)))
}

export type Slot = { id: FamilyId; a0: number; a1: number; w: number }

/** The families' arcs round the ring, in order from the seam */
export function slotsFor(coffee: Coffee, weight: Look["weight"], tick: number): Slot[] {
  const weightOf = (id: FamilyId) => coffee.families.find((f) => f.family === id)?.weight ?? 0
  if (weight !== "donut") return ORDER.map((id) => ({ id, a0: slotCentre(id) - SLOT / 2, a1: slotCentre(id) + SLOT / 2, w: weightOf(id) }))
  // an absent family keeps a sliver in its place; the families it tastes of share the rest by weight
  const lit = ORDER.filter((id) => weightOf(id) > 0).length
  const rest = 360 - (ORDER.length - lit) * tick
  let a = SEAM
  return ORDER.map((id) => {
    const w = weightOf(id)
    const span = w > 0 ? w * rest : tick
    const sl = { id, a0: a, a1: a + span, w }
    a += span
    return sl
  })
}

/** The inner ring's five strokes, each as heavy as its measure */
export function tasteStrokes(cx: number, cy: number, g: Geo, taste: Coffee["taste"]) {
  return TASTE_ORDER.map((id) => {
    const c = tasteCentre(id)
    const t = g.taste0 + clamp01(taste[id]) * (g.taste1 - g.taste0)
    return { id, d: sector(cx, cy, g.tasteR - t / 2, g.tasteR + t / 2, c - TASTE_SLOT / 2, c + TASTE_SLOT / 2, g.tasteGap / 2, t / 2) }
  })
}

export function Wheel({ coffee, size, w, h, dark, look }: MarkProps & { look: Look }) {
  const uid = useId().replace(/:/g, "")
  const g = geoFor(size, w, h)
  const cx = w / 2
  const cy = h / 2
  const n = neutrals(dark)
  const inset = g.gap / 2

  /* ---------- the family ring ---------- */
  const slots = slotsFor(coffee, look.weight, g.tick)
  const shapes: { key: string; d: string; fill: string }[] = []
  const dots: { key: string; x: number; y: number }[] = []
  for (const sl of slots) {
    const colour = sl.w > 0 ? arcColour(coffee, sl.id, dark) : ""
    if (look.weight === "donut") {
      if (sl.w > 0) shapes.push({ key: sl.id, d: sector(cx, cy, g.R - g.band, g.R, sl.a0, sl.a1, inset, g.corner), fill: colour })
      else if (g.dot > 0) {
        const [x, y] = polar(cx, cy, g.R - g.band / 2, (sl.a0 + sl.a1) / 2)
        dots.push({ key: sl.id, x, y })
      }
    } else if (look.weight === "even") {
      const d = sector(cx, cy, g.R - g.band, g.R, sl.a0, sl.a1, inset, g.corner)
      shapes.push({ key: sl.id, d, fill: sl.w > 0 ? tone(sl.id, strengthTone(sl.w, roastDepth(coffee.roast), dark), dark) : n.track })
    } else {
      const t = sl.w > 0 ? Math.max(g.corner * 2.5, sl.w * g.depth) : g.rail
      shapes.push({ key: sl.id, d: sector(cx, cy, g.R - t, g.R, sl.a0, sl.a1, inset, Math.min(g.corner, t / 2)), fill: sl.w > 0 ? colour : n.track })
    }
  }
  /** where a family's words go: over its arc */
  const centreOf = (id: FamilyId) => {
    const sl = slots.find((x) => x.id === id)!
    return (sl.a0 + sl.a1) / 2
  }

  /* ---------- the taste ring and the roast hub ---------- */
  const strokes = look.taste && g.tasteR > 0 ? tasteStrokes(cx, cy, g, coffee.taste) : []
  const roast = roastOf(coffee.roast)
  const edge = hubEdge(roast.id, dark)

  /* ---------- the notes ---------- */
  const words = g.text > 0 ? placeNotes(coffee, centreOf, g.R + g.textGap, g.text) : []

  return (
    <svg className={s.wheel} width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={label(coffee)}>
      {shapes.map((a) => a.d && <path key={a.key} d={a.d} fill={a.fill} />)}
      {dots.map((d) => (
        <circle key={d.key} cx={d.x} cy={d.y} r={g.dot} fill={n.dot} />
      ))}
      {strokes.map((st) => (
        <path key={st.id} d={st.d} fill={n.taste} />
      ))}
      <circle cx={cx} cy={cy} r={g.hub} fill={roast.tone} stroke={edge ?? "none"} strokeWidth={edge ? 1 : 0} />
      {words.length > 0 && (
        <>
          <defs>
            {words.map((wd, i) => (
              <path key={i} id={`${uid}-n${i}`} d={textArc(cx, cy, wd.r, wd.a, wd.half + 4, wd.top)} />
            ))}
          </defs>
          {words.map((wd, i) => (
            <text key={i} className={s.note} fontSize={g.text} fill={n.ink}>
              <textPath href={`#${uid}-n${i}`} startOffset="50%" textAnchor="middle">
                {wd.word}
              </textPath>
            </text>
          ))}
        </>
      )}
    </svg>
  )
}

const label = (c: Coffee) => `${c.name}: ${c.notes.map((n) => n.word).join(", ")}; ${roastOf(c.roast).name.toLowerCase()} roast`

export type Placed = { word: string; a: number; r: number; half: number; top: boolean }

/**
 * Words on the arc: each family's words together over its arc, strongest first in reading order; groups that would
 * touch are eased apart along the ring, never off it. Used for the notes, and for the system's names.
 */
export function placeNotes(coffee: Pick<Coffee, "notes">, centreOf: (id: FamilyId) => number, rIn: number, size: number, weight: 400 | 600 = 600): Placed[] {
  const byFamily = new Map<FamilyId, string[]>()
  for (const n of coffee.notes) byFamily.set(n.family, [...(byFamily.get(n.family) ?? []), n.word])
  return placeWords([...byFamily].map(([id, words]) => ({ a: centreOf(id), words })), rIn, size, weight)
}

export function placeWords(items: { a: number; words: string[] }[], rIn: number, size: number, weight: 400 | 600 = 600): Placed[] {
  const space = size * 0.85
  const groups = items.map(({ a, words }) => {
    const widths = words.map((wd) => textWidth(wd, size, weight))
    return { words, widths, px: widths.reduce((x, y) => x + y, 0) + space * (words.length - 1), a }
  })
  const radius = (a: number) => (overTop(a) ? rIn : rIn + X_HEIGHT * size)
  const spanOf = (gr: { px: number; a: number }) => deg(gr.px, radius(gr.a))
  const minGap = deg(size * 1.4, rIn)
  for (let round = 0; round < 24 && groups.length > 1; round++) {
    groups.sort((x, y) => x.a - y.a)
    let moved = false
    for (let i = 0; i < groups.length; i++) {
      const p = groups[i]
      const q = groups[(i + 1) % groups.length]
      const dist = q.a - p.a + (i === groups.length - 1 ? 360 : 0)
      const need = spanOf(p) / 2 + spanOf(q) / 2 + minGap
      if (dist < need) {
        const push = (need - dist) / 2 + 0.01
        p.a -= push
        q.a += push
        moved = true
      }
    }
    if (!moved) break
  }
  const out: Placed[] = []
  for (const gr of groups) {
    const top = overTop(gr.a)
    const r = radius(gr.a)
    // reading left to right: clockwise over the top, anticlockwise under the bottom
    let at = top ? gr.a - deg(gr.px, r) / 2 : gr.a + deg(gr.px, r) / 2
    gr.words.forEach((wd, i) => {
      const half = deg(gr.widths[i], r) / 2
      out.push({ word: wd, a: top ? at + half : at - half, r, half, top })
      const step = deg(gr.widths[i] + space, r)
      at = top ? at + step : at - step
    })
  }
  return out
}
