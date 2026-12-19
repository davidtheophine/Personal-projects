import { useId } from "react"
import type { MarkProps } from "../types"
import { RADIUS } from "./Mark"
import { INK, gradientOf, partsOf, rim } from "./palette"
import s from "./colour.module.css"

/**
 * Colour's other forms, for the vote. Each uses the same parts as the Mark (palette.ts). The chip and the disc are the
 * coffee's one gradient (`coffeeStops`: its families lightest to deepest, each holding its colour in its share,
 * neighbours on the wheel blended, far ones through white). The strip lays its families flat, each field taken from
 * that gradient at the family's place.
 */

const labelStyle = { font: "600 13px/1 Inter, system-ui, sans-serif", letterSpacing: "-0.006em", fontFeatureSettings: '"cv11" 1' }
const CAP = 0.727 * 13

/** A paint chip: the coffee's gradient as one field, lightest at the left, deepest at the right, the notes on its label */
export function ChipMark({ coffee, size, w, h, dark }: MarkProps) {
  const id = useId()
  const label = size === "hero" ? 48 : 0
  const fh = h - label
  const r = RADIUS[size]
  const ink = dark ? "#FFFFFF" : INK
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ display: "block" }} role="img" aria-label={coffee.name}>
      <defs>
        <linearGradient id={`${id}g`} x1="0" x2="1" y1="0" y2="0">
          {gradientOf(coffee, dark).map((st, i) => (
            <stop key={i} offset={st.at} stopColor={st.colour} />
          ))}
        </linearGradient>
        <clipPath id={`${id}c`}>
          <rect width={w} height={h} rx={r} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id}c)`}>
        <rect width={w} height={fh} fill={`url(#${id}g)`} />
      </g>
      {label > 0 && (
        <text x={14} y={fh + 18 + CAP} fill={ink} style={labelStyle}>
          {coffee.notes.map((n) => n.word).join(", ")}
        </text>
      )}
      <rect x={0.5} y={0.5} width={w - 1} height={h - 1} rx={r - 0.5} fill="none" stroke={rim(dark)} />
    </svg>
  )
}

/** A path for a rectangle with its own corner radii */
const roundRect = (x: number, y: number, w: number, h: number, [tl, tr, br, bl]: number[]) =>
  `M${x + tl} ${y}H${x + w - tr}${tr ? `A${tr} ${tr} 0 0 1 ${x + w} ${y + tr}` : ""}V${y + h - br}${br ? `A${br} ${br} 0 0 1 ${x + w - br} ${y + h}` : ""}H${x + bl}${bl ? `A${bl} ${bl} 0 0 1 ${x} ${y + h - bl}` : ""}V${y + tl}${tl ? `A${tl} ${tl} 0 0 1 ${x + tl} ${y}` : ""}Z`

/** A paint strip: one chip per family, stacked strongest first, each as tall as its share, its notes printed on it */
export function BandsMark({ coffee, size, w, h, dark }: MarkProps) {
  const parts = partsOf(coffee, dark)
  const gap = size === "hero" ? 3 : size === "card" ? 2 : 1.5
  const r = RADIUS[size]
  const room = h - gap * (parts.length - 1)
  let y = 0
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ display: "block" }} role="img" aria-label={coffee.name}>
      {parts.map((p, i) => {
        const bh = room * p.weight
        const top = y
        y += bh + gap
        const first = i === 0
        const last = i === parts.length - 1
        const corners = [first ? r : 2, first ? r : 2, last ? r : 2, last ? r : 2]
        const showWords = size === "hero"
        const ty = bh >= 44 ? top + 14 + CAP : top + bh / 2 + CAP / 2
        return (
          <g key={p.family}>
            <path d={roundRect(0, top, w, bh, corners)} fill={p.colour} />
            <path d={roundRect(0.5, top + 0.5, w - 1, bh - 1, corners.map((c) => Math.max(0, c - 0.5)))} fill="none" stroke={rim(dark)} />
            {showWords && (
              <text x={14} y={ty} fill={p.ink} style={labelStyle}>
                {p.words.join(", ")}
              </text>
            )}
          </g>
        )
      })}
    </svg>
  )
}

/** The width of a label in Inter Semibold 13, near enough to size its arc */
const textWidth = (s: string) => s.length * 13 * 0.58

/**
 * Round 1's disc, made flat: the coffee's gradient swept round it and back, lightest at the top, deepest at the
 * bottom, the same down both sides (an angular gradient with no seam). Each family's notes sit on the arc at its place
 */
export function DiscMark({ coffee, size, w, h, dark }: MarkProps) {
  const id = useId()
  const parts = partsOf(coffee, dark)
  const ring = size === "hero" ? 36 : size === "card" ? 6 : 0
  const d = Math.min(w, h) - ring * 2
  const cx = w / 2
  const cy = h / 2
  const g = gradientOf(coffee, dark)
  const sweep = [...g.map((x) => ({ deg: x.at * 180, colour: x.colour })), ...[...g].reverse().map((x) => ({ deg: 360 - x.at * 180, colour: x.colour }))]
  const conic = `conic-gradient(from 0deg, ${sweep.map((x) => `${x.colour} ${x.deg.toFixed(2)}deg`).join(", ")})`
  const ink = dark ? "#FFFFFF" : INK
  const R = d / 2
  return (
    <div className={s.disc} style={{ width: w, height: h }}>
      <div className={s.discFill} style={{ width: d, height: d, left: cx - R, top: cy - R, background: conic, boxShadow: `inset 0 0 0 1px ${rim(dark)}` }} />
      {size === "hero" && (
        <svg className={s.discWords} width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden>
          {parts.map((p, i) => {
            // the lightest family wraps the top, the deepest the bottom; one in between sits on the right
            const lo = p.place - p.weight / 2
            const hi = p.place + p.weight / 2
            const [mid, span] = lo < 1e-6 ? [0, p.weight * 360] : hi > 1 - 1e-6 ? [180, p.weight * 360] : [p.place * 180, p.weight * 180]
            const words = p.words.join(", ")
            // only the words round the bottom turn over; a family on the side always reads down, whichever coffee
            const bottom = Math.cos((mid * Math.PI) / 180) < -0.5
            const rr = bottom ? R + 10 + CAP : R + 10
            const half = Math.max(Math.min(span / 2, 80), ((textWidth(words) / rr) * 90) / Math.PI + 4)
            const at = (deg: number) => [cx + rr * Math.sin((deg * Math.PI) / 180), cy - rr * Math.cos((deg * Math.PI) / 180)]
            const [a, b] = bottom ? [mid + half, mid - half] : [mid - half, mid + half]
            const [x1, y1] = at(a)
            const [x2, y2] = at(b)
            const path = `M${x1} ${y1}A${rr} ${rr} 0 0 ${bottom ? 0 : 1} ${x2} ${y2}`
            return (
              <g key={p.family}>
                <path id={`${id}${i}`} d={path} fill="none" />
                <text fill={ink} style={labelStyle}>
                  <textPath href={`#${id}${i}`} startOffset="50%" textAnchor="middle">
                    {words}
                  </textPath>
                </text>
              </g>
            )
          })}
        </svg>
      )}
    </div>
  )
}
