import { useId } from "react"
import type { Coffee, MarkProps } from "../types"
import { fieldOf, type Field } from "./field"
import { inkFor } from "./ink"
import s from "./aura.module.css"

/**
 * Aura: the coffee as a field of colour on a card, a print you'd keep. One radial gradient fills a rounded card: the
 * coffee's own gradient rolled round one centre, its deepest at the core and its lightest at the card's far corner,
 * each family a soft ring covering its share of the card. The centre sits high for a bright coffee and low for a rich
 * one, the rings meet softly for a full body and crisply for a bright acidity, and the roast sets how deep it all
 * goes. At hero size its notes are printed straight on the field, in the ink that reads there.
 */

/** A card's corner: hero 20, card 14, row 10 (an app-icon tile in Home's row) */
export const radiusFor = (w: number, h: number) => (Math.min(w, h) >= 200 ? 20 : Math.min(w, h) >= 100 ? 14 : 10)

export const cleanId = (id: string) => id.replace(/[^a-zA-Z0-9]/g, "")

/** The field itself: a rect with one radial gradient. `scale` blooms the rings out from the centre (motion) */
export function FieldSvg({ f, rx, scale = 1 }: { f: Field; rx: number; scale?: number }) {
  const id = cleanId(useId())
  return (
    <svg width={f.w} height={f.h} viewBox={`0 0 ${f.w} ${f.h}`} className={s.svg} aria-hidden>
      <defs>
        <radialGradient id={`a${id}`} gradientUnits="userSpaceOnUse" cx={f.cx} cy={f.cy} r={f.r * Math.max(0.001, scale)}>
          {f.stops.map((st, i) => (
            <stop key={i} offset={st.o} stopColor={st.c} />
          ))}
        </radialGradient>
      </defs>
      <rect width={f.w} height={f.h} rx={rx} fill={`url(#a${id})`} />
    </svg>
  )
}

/** The notes' type at hero size: Inter Semibold, stacked strongest first at the card's foot */
export const NOTE = { size: 15, line: 19, inset: 18 }

/** Where the notes sit and the one ink that reads there, judged under each word (a line's box: its cap height, its
 * width at Inter Semibold's average 0.58 em a letter) */
export function notesInk(c: Coffee, f: Pick<Field, "w" | "h" | "cx" | "cy" | "r" | "stops">) {
  const top = f.h - (NOTE.inset - 3) - NOTE.line * c.notes.length
  const boxes = c.notes.map((n, i) => ({
    x: NOTE.inset,
    y: top + NOTE.line * i + 3,
    w: Math.min(f.w - 2 * NOTE.inset, n.word.length * NOTE.size * 0.58),
    h: 12,
  }))
  return inkFor(f, boxes)
}

export function Notes({ c, f, opacity }: { c: Coffee; f: Field; opacity?: number }) {
  const { ink } = notesInk(c, f)
  return (
    <div className={s.notes} style={{ left: NOTE.inset, bottom: NOTE.inset - 3, color: ink, fontSize: NOTE.size, lineHeight: `${NOTE.line}px`, opacity }}>
      {c.notes.map((n) => (
        <span key={n.word}>{n.word}</span>
      ))}
    </div>
  )
}

export function Mark({ coffee, size, w, h, dark }: MarkProps) {
  const f = fieldOf(coffee, w, h, dark)
  return (
    <div className={s.mark} style={{ width: w, height: h }}>
      <FieldSvg f={f} rx={radiusFor(w, h)} />
      {size === "hero" && <Notes c={coffee} f={f} />}
    </div>
  )
}
