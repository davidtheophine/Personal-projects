import type { CSSProperties, ReactNode } from "react"
import { Rings } from "../../coffee/contour/Contour"
import { Mark } from "../../coffee/contour/Mark"
import type { Coffee } from "../../coffee/types"
import { fieldOf } from "./field"
import s from "./coffees.module.css"

/**
 * The carousel's cards, his 160 × 171 at corners 16. Every card is a button tagged data-part="card", data-on on the
 * picked one, so a material (src/round3/skins/) can restyle it. A pick shows the established way, never a badge:
 * his card turns into a light-mode card (`light`), a Field tile takes a white stroke round it (`ring`).
 */
export const CARD = { w: 160, h: 171, gap: 16, pad: 12 }
export const SLOT = CARD.w + CARD.gap
/** the mark's box: one for all nine, so size still means taste */
const MARK_H = 96

type CardProps = {
  coffee: Coffee
  /** the pick: data-on, for the materials and the stroke */
  picked: boolean
  onPress?: () => void
  style?: CSSProperties
  className?: string
  children?: ReactNode
}

/**
 * His card: the Contour at card size in a 136 × 96 box, the name and roaster on its foot. `light` turns it into a
 * light-mode card (the pale sheet's #f2f2f2, black ink, the Contour drawn for a light ground): the pick, on black
 */
export function DrawnCard({ coffee: c, picked, light, raised, onPress, style, className, children }: CardProps & { light?: boolean; raised?: boolean }) {
  return (
    <button
      data-part="card"
      className={`${s.card} ${className ?? ""}`}
      data-on={picked || undefined}
      data-light={light || undefined}
      data-raised={raised || undefined}
      onClick={onPress}
      style={style}
      aria-label={c.name}
      aria-pressed={picked}
      data-coffee={c.id}
    >
      <span className={s.drawnMark}>
        <Mark coffee={c} size="card" w={CARD.w - 2 * CARD.pad} h={MARK_H} dark={!light} />
      </span>
      <span className={s.name}>{c.name}</span>
      <span className={s.roaster}>{c.roaster}</span>
      {children}
    </button>
  )
}

/**
 * Field: the card is a window onto the coffee's rings, edge to edge, its name printed on them in whichever ink reads.
 * `ring` draws the pick's white stroke round it, 3 px out (the black between keeps it off the colour)
 */
export function FieldCard({ coffee: c, picked, ring, onPress, style, className, children }: CardProps & { ring?: boolean }) {
  const { w, h, pad } = CARD
  const f = fieldOf(c, w, h, true)
  const two = c.name.length > 15
  const ink = f.inkFor({ x: pad, y: h - pad - (two ? 40 : 20), w: w - 2 * pad, h: two ? 40 : 20 })
  return (
    <button
      data-part="card"
      className={`${s.card} ${s.field} ${className ?? ""}`}
      data-on={picked || undefined}
      data-ring={ring || undefined}
      onClick={onPress}
      style={{ ...style, background: f.ground }}
      aria-label={c.name}
      aria-pressed={picked}
      data-coffee={c.id}
    >
      <svg className={s.fieldArt} width={w} height={h} viewBox={`${f.ox} ${f.oy} ${w} ${h}`} aria-hidden>
        <Rings st={f.st} dark />
      </svg>
      <span className={s.fieldName} style={{ color: ink.colour }}>
        {c.name}
      </span>
      {children}
    </button>
  )
}
