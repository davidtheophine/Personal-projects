import { useId } from "react"
import type { Coffee, MarkProps } from "../types"
import { fieldOf, type Field } from "./field"
import { bandGradient } from "./gradient"
import { INK, inkFor } from "./ink"
import { FieldSvg, cleanId, radiusFor } from "./Mark"
import { contrast } from "./colour"
import s from "./aura.module.css"

/* ---------- aura-bands: the cup as it unfolds, top to bottom ---------- */

/** The colour a band field draws at a height (0 top … 1 foot) */
function bandColourAt(stops: { o: number; c: string }[], t: number) {
  for (let i = 0; i < stops.length; i++) if (t <= stops[i].o) return stops[i].c
  return stops[stops.length - 1].c
}

/** Each family's notes, printed on its own band at the left, in the ink that reads there */
function BandWords({ c, w, h, g }: { c: Coffee; w: number; h: number; g: ReturnType<typeof bandGradient> }) {
  const size = 13, line = 16, inset = 16
  return (
    <>
      {g.spans.map((sp) => {
        const words = c.notes.filter((n) => n.family === sp.family).map((n) => n.word)
        const mid = ((sp.from + sp.to) / 2) * h
        const top = mid - (words.length * line) / 2
        let dark = Infinity, light = Infinity
        for (let j = 0; j <= 4; j++) {
          const col = bandColourAt(g.stops, (top + (words.length * line * j) / 4) / h)
          dark = Math.min(dark, contrast(col, INK.dark))
          light = Math.min(light, contrast(col, INK.light))
        }
        return (
          <div key={sp.family} className={s.bandWords} style={{ left: inset, top, width: w - 2 * inset, fontSize: size, lineHeight: `${line}px`, color: dark >= light ? INK.dark : INK.light }}>
            {words.map((wd) => (
              <span key={wd}>{wd}</span>
            ))}
          </div>
        )
      })}
    </>
  )
}

export function BandsMark({ coffee, size, w, h, dark }: MarkProps) {
  const id = cleanId(useId())
  const g = bandGradient(coffee, dark)
  return (
    <div className={s.mark} style={{ width: w, height: h }}>
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className={s.svg} aria-hidden>
        <defs>
          <linearGradient id={`b${id}`} gradientUnits="userSpaceOnUse" x1={0} y1={0} x2={0} y2={h}>
            {g.stops.map((st, i) => (
              <stop key={i} offset={st.o} stopColor={st.c} />
            ))}
          </linearGradient>
        </defs>
        <rect width={w} height={h} rx={radiusFor(w, h)} fill={`url(#b${id})`} />
      </svg>
      {size === "hero" && <BandWords c={coffee} w={w} h={h} g={g} />}
    </div>
  )
}

/* ---------- aura-print: the card as a print, its brew temperature big at the foot ---------- */

/** The print's type: the temperature big (Inter Regular), the name and notes small (Semibold, Regular) */
export function printType(w: number, h: number) {
  const inset = Math.round(Math.min(w, h) * 0.06)
  const figure = Math.round(Math.min(96, Math.max(h * 0.15, w * 0.13)))
  return { inset, figure, name: figure >= 40 ? 15 : 12, notes: 12 }
}

function PrintWords({ c, f, small }: { c: Coffee; f: Field; small: boolean }) {
  const t = printType(f.w, f.h)
  const temp = `${c.settings.tempC}°`
  const figW = temp.length * t.figure * 0.56
  // one ink for everything at the foot, judged under the figure and the name together
  const box = { x: t.inset, y: f.h - t.inset - t.figure * 0.78, w: f.w - 2 * t.inset, h: t.figure * 0.78 }
  const { ink } = inkFor(f, box)
  return (
    <div className={s.printFoot} style={{ left: t.inset, right: t.inset, bottom: t.inset, color: ink }}>
      <span className={s.printFigure} style={{ fontSize: t.figure }}>
        {temp}
      </span>
      {!small && (
        <span className={s.printName} style={{ maxWidth: f.w - 3 * t.inset - figW }}>
          <b style={{ fontSize: t.name }}>{c.name}</b>
          <span style={{ fontSize: t.notes }}>{c.notes.map((n) => n.word).join(", ")}</span>
        </span>
      )}
    </div>
  )
}

export function PrintMark({ coffee, size, w, h, dark }: MarkProps) {
  const f = fieldOf(coffee, w, h, dark)
  return (
    <div className={s.mark} style={{ width: w, height: h }}>
      <FieldSvg f={f} rx={radiusFor(w, h)} />
      {size !== "row" && <PrintWords c={coffee} f={f} small={size === "card"} />}
    </div>
  )
}
