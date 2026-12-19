import type { CSSProperties, ReactNode } from "react"
import { Mark } from "../../coffee/contour/Mark"
import type { Coffee } from "../../coffee/types"
import { ALL_COFFEES } from "../data"
import s from "./coffees.module.css"

/**
 * The coffee cards, his 160 × 171 at corners 16. Every card is a button tagged data-part="card", aria-pressed and
 * data-on on the picked one, so a material (src/round5/skins/) can restyle it. A pick shows the established way, never
 * a badge: the card turns into a light-mode card (`light`). Names stay on one line (his "Keep it to one line"),
 * truncated if ever needed.
 *
 * `shade` darkens a card toward the black (0 – 1): a black layer over everything in it, its rim too, so a card beside
 * the focus is solid and faded out, never see-through (his "They need to be opaque and faded out").
 */
export const CARD = { w: 160, h: 171, gap: 16, pad: 12 }
export const SLOT = CARD.w + CARD.gap
/** the room under a card's art for its name and second line */
const FOOT = 75

type CardProps = {
  /** the pick: data-on and aria-pressed, for the materials */
  picked: boolean
  /** light-mode (the pick, on black) */
  light?: boolean
  /** raised: the card in focus */
  raised?: boolean
  /** faded toward the black, 0 – 1 */
  shade?: number
  onPress?: () => void
  style?: CSSProperties
  className?: string
  /** the card's size, if not his 160 × 171 (the library's grid) */
  w?: number
  h?: number
  /** keeps the glass (data-glass): only a card that is a button for something new, Scan a bag (his "keep glass here but
   * remove glass from the other frames of coffee cards"); every other card is flat */
  glass?: boolean
}

/** The frame every card shares (a coffee, Scan a bag, All coffees): its art in the top box, a name and a second line */
export function Card({ picked, light, raised, shade, onPress, style, className, w = CARD.w, h = CARD.h, glass, art, name, sub, data }: CardProps & { art: ReactNode; name: string; sub: string; data?: string }) {
  return (
    <button
      data-part="card"
      className={`${s.card} ${className ?? ""}`}
      data-on={picked || undefined}
      data-light={light || undefined}
      data-raised={raised || undefined}
      data-glass={glass || undefined}
      onClick={onPress}
      style={{ ...style, width: w, height: h, flexBasis: w }}
      aria-label={name}
      aria-pressed={picked}
      data-coffee={data}
    >
      <span className={s.drawnMark} style={{ height: h - FOOT }}>
        {art}
      </span>
      <span className={s.name}>{name}</span>
      <span className={s.roaster}>{sub}</span>
      {!!shade && <span className={s.shade} style={{ opacity: shade }} aria-hidden />}
    </button>
  )
}

/** His card: the Contour at card size, the name and roaster at its foot */
export function DrawnCard({ coffee: c, ...p }: CardProps & { coffee: Coffee }) {
  const w = p.w ?? CARD.w
  const h = p.h ?? CARD.h
  return <Card {...p} data={c.id} name={c.name} sub={c.roaster} art={<Mark coffee={c} size="card" w={w - 2 * CARD.pad} h={h - FOOT - 6} dark={!p.light} />} />
}

/** The carousel's end: Scan a bag, the one card that keeps its glass. Its art is the scanner's own viewfinder, small */
export function ScanCard(p: CardProps) {
  return <Card {...p} glass data="scan" name="Scan a bag" sub="Add a new coffee" art={<Viewfinder w={62} h={80} ink={p.light ? "#000" : "#fff"} bag={p.light ? "rgba(0,0,0,0.08)" : "rgba(255,255,255,0.12)"} />} />
}

/** The carousel's end: All coffees. Its art is the library in small: every coffee's Contour at row size */
export function LibraryCard(p: CardProps) {
  return (
    <Card
      {...p}
      data="library"
      name="All coffees"
      sub="Yours and past ones"
      art={
        <span className={s.mini}>
          {ALL_COFFEES.map((c) => (
            <Mark key={c.id} coffee={c} size="row" w={26} h={26} dark={!p.light} />
          ))}
        </span>
      }
    />
  )
}

/**
 * A viewfinder: four corner brackets (arms a quarter of the short side, round ends) round a flat rounded rectangle,
 * the bag. Never the bag drawn as an object: a plain shape in a grey
 */
export function Viewfinder({ w, h, ink, bag, inset = 0.16, stroke = 2, className, style }: { w: number; h: number; ink: string; bag?: string; inset?: number; stroke?: number; className?: string; style?: CSSProperties }) {
  const a = Math.round(Math.min(w, h) * 0.25)
  const o = stroke / 2
  const r = Math.min(w, h) * 0.08
  const corner = (x: number, y: number, sx: number, sy: number) => `M${x} ${y + sy * a}V${y + sy * r}Q${x} ${y} ${x + sx * r} ${y}H${x + sx * a}`
  const bx = w * inset
  const by = h * inset
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden className={className} style={{ display: "block", overflow: "visible", ...style }}>
      {bag && <rect x={bx} y={by} width={w - 2 * bx} height={h - 2 * by} rx={Math.min(w, h) * 0.06} fill={bag} />}
      <path d={[corner(o, o, 1, 1), corner(w - o, o, -1, 1), corner(o, h - o, 1, -1), corner(w - o, h - o, -1, -1)].join("")} fill="none" stroke={ink} strokeWidth={stroke} strokeLinecap="round" />
    </svg>
  )
}
