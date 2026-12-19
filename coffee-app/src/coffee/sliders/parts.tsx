import type { CSSProperties, ReactNode } from "react"
import { familyColour } from "../data"
import type { Coffee, RoastId } from "../types"
import { capIsDark, roastTone, type Band } from "./model"
import s from "./sliders.module.css"

/**
 * The neutrals, and the only colours set in Sliders: the ink (#111113) and the two grounds. Every coffee colour
 * comes from its one gradient (`coffeeTone`, in model.ts), the keys from `familyColour`, the caps from `ROASTS`
 */
const INK = "17 17 19"
const WHITE = "255 255 255"
const BLACK = "0 0 0"
const rgba = (rgb: string, pct: number) => `rgb(${rgb} / ${pct}%)`

/** The ink in its strengths, and the ground, on white or on black */
export const inks = (dark?: boolean) =>
  dark
    ? { ground: rgba(BLACK, 100), ink: rgba(WHITE, 100), ink2: rgba(WHITE, 62), ink3: rgba(WHITE, 34), line: rgba(WHITE, 22), tick: rgba(WHITE, 30), well: rgba(WHITE, 13) }
    : { ground: rgba(WHITE, 100), ink: rgba(INK, 100), ink2: rgba(INK, 60), ink3: rgba(INK, 34), line: rgba(INK, 13), tick: rgba(INK, 22), well: rgba(INK, 6) }

/** A word's strength from where the coffee leans on its scale: the end it leans to reads at full ink */
export function endInk(v: number, end: "low" | "high", dark?: boolean) {
  const k = inks(dark)
  const lean = v >= 0.58 ? "high" : v <= 0.42 ? "low" : "mid"
  if (lean === "mid") return k.ink2
  return lean === end ? k.ink : k.ink3
}

/** The rods' widths: the families side by side, each as wide as its share of the bundle (gaps between) */
export function rodWidths(bands: Band[], total: number, gap: number) {
  const usable = total - gap * (bands.length - 1)
  let at = -total / 2
  return bands.map((b) => {
    const w = usable * b.weight
    const r = { band: b, off: at, w }
    at += w + gap
    return r
  })
}

/**
 * The cap: a soft, matte thumb in the roast's tone (light roast pale, dark roast deep). A contact shadow and a
 * faint wide one, a thin light rim on top, a ring of the ground so it reads where it sits on its own rods.
 */
export function Cap({ roast, dark, x, y, w, h, ring = 1.5, style }: { roast: RoastId; dark?: boolean; x: number | string; y: number | string; w: number; h: number; ring?: number; style?: CSSProperties }) {
  const deep = capIsDark(roast)
  const g = inks(dark).ground
  const shadow = [
    `inset 0 1px 0 ${rgba(WHITE, deep ? 14 : 75)}`,
    `inset 0 -1px 0 ${deep ? rgba(BLACK, 22) : rgba(INK, 7)}`,
    dark && deep ? `inset 0 0 0 1px ${rgba(WHITE, 16)}` : `inset 0 0 0 0.5px ${rgba(INK, 10)}`,
    ring ? `0 0 0 ${ring}px ${g}` : "",
    dark ? "" : `0 ${ring + 1}px ${ring + 1.5}px ${rgba(INK, 14)}`,
    dark ? "" : `0 ${ring + 4}px ${ring * 4 + 6}px ${rgba(INK, 7)}`,
  ]
    .filter(Boolean)
    .join(", ")
  return (
    <i className={s.cap} style={{ left: x, top: y, marginLeft: -w / 2, marginTop: -h / 2, width: w, height: h, borderRadius: Math.min(w, h) / 2, background: roastTone(roast), boxShadow: shadow, ...style }} />
  )
}

/** A word placed by its centre (x) or an edge, in Inter */
export function Word({ x, y, w, align = "center", color, size = 13, weight = 400, style, children }: { x: number; y: number; w: number; align?: "center" | "left" | "right"; color: string; size?: number; weight?: 400 | 600; style?: CSSProperties; children: ReactNode }) {
  const left = align === "center" ? x - w / 2 : align === "left" ? x : x - w
  return (
    <span className={s.word} style={{ left, top: y, width: w, textAlign: align, color, fontSize: size, lineHeight: `${Math.round(size * 1.25)}px`, fontWeight: weight, ...style }}>
      {children}
    </span>
  )
}

/** The notes, strongest first, each with a short rod of its family's colour beside it (the words wear the ink) */
export function Notes({ coffee, dark, align = "center", style }: { coffee: Coffee; dark?: boolean; align?: "center" | "left"; style?: CSSProperties }) {
  const k = inks(dark)
  return (
    <div className={s.notes} data-align={align} style={style}>
      {coffee.notes.map((n) => (
        <span key={n.word} className={s.note} style={{ color: k.ink }}>
          <i className={s.noteRod} style={{ background: familyColour(n.family, dark) }} />
          {n.word}
        </span>
      ))}
    </div>
  )
}
