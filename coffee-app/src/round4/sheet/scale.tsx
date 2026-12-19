import { useId } from "react"
import type { Control } from "../types"
import { levelWord } from "./shared"
import s from "./scale.module.css"

/**
 * A scale of lines on a circle, with a focus pin: the ruler (a wide, shallow arc, the scale sliding under a still pin)
 * and the dial (the circle grown, the pin turning round a still scale) are both this, at two radii. His rules for a
 * radial control: lines lengthen and darken toward the pin (black at the focus, a lighter grey away from it); the
 * numbers are set on the arc glyph by glyph (SVG textPath), never on a disc or a pill; "Off" where it reads 0; an extra
 * pointer (the drink's own amount) only while it's held.
 */
export type ScaleSpec = {
  c: Control
  v: number
  /** the circle's centre and the radius of the lines' foot, in the svg's px */
  cx: number
  cy: number
  r: number
  /** a value's angle (radians, clockwise from 12 o'clock), and the pin's */
  angle: (x: number) => number
  pin: number
  /** how far from the pin, in px along the arc, lines still draw (they fade out toward it), and how far the emphasis runs */
  reach: number
  falloff: number
  /** a number every `every`; lines `min` long far off, `max` at the pin */
  every: number
  len: [number, number]
  /** the numbers inside the lines (toward the centre) or outside */
  labels: "in" | "out"
  /** the drink's own amount, marked while held */
  usual?: number
  engaged: boolean
  w: number
  h: number
}

const GREY = [198, 198, 198]
const ink = (e: number) => {
  const k = (g: number) => Math.round(g * (1 - e))
  return `rgb(${k(GREY[0])},${k(GREY[1])},${k(GREY[2])})`
}
const ease = (t: number) => t * t * (3 - 2 * t)
const at = (cx: number, cy: number, r: number, a: number) => [cx + r * Math.sin(a), cy - r * Math.cos(a)] as const

export function Scale(p: ScaleSpec) {
  const { c, cx, cy, r, angle, pin } = p
  const id = useId().replace(/:/g, "")
  const ticks: { x: number; a: number; d: number }[] = []
  for (let x = c.min; x <= c.max + 1e-9; x += c.step) {
    const a = angle(x)
    const d = Math.abs(a - pin) * r
    if (d <= p.reach) ticks.push({ x, a, d })
  }
  const emph = (d: number) => ease(Math.max(0, 1 - d / p.falloff))
  const fade = (d: number) => Math.min(1, Math.max(0, (p.reach - d) / (p.reach * 0.28)))
  const CAP = 8.6
  const GAP = 9
  return (
    <svg width={p.w} height={p.h} viewBox={`0 0 ${p.w} ${p.h}`} className={s.scale} aria-hidden>
      {ticks.map(({ x, a, d }) => {
        const e = emph(d)
        const major = Math.round(x / p.every) * p.every === x
        const len = p.len[0] + (p.len[1] - p.len[0]) * e + (major ? 5 : 0)
        const [x1, y1] = at(cx, cy, r, a)
        const [x2, y2] = at(cx, cy, r + len, a)
        return <line key={x} x1={x1} y1={y1} x2={x2} y2={y2} stroke={ink(major ? Math.max(e, 0.18) : e)} strokeOpacity={fade(d)} strokeWidth={major ? 2 : 1.5} strokeLinecap="round" />
      })}
      {ticks
        .filter(({ x }) => Math.round(x / p.every) * p.every === x)
        .map(({ x, a, d }) => {
          // upright everywhere: across the top the path runs clockwise, across the bottom counter-clockwise
          const top = Math.cos(a) > -0.25
          const rho = p.labels === "in" ? (top ? r - GAP - CAP : r - GAP) : top ? r + p.len[1] + 12 : r + p.len[1] + 12 + CAP
          const span = 0.9 * (40 / rho)
          const [ax, ay] = at(cx, cy, rho, a - span)
          const [bx, by] = at(cx, cy, rho, a + span)
          const path = top ? `M${ax},${ay} A${rho},${rho} 0 0 1 ${bx},${by}` : `M${bx},${by} A${rho},${rho} 0 0 0 ${ax},${ay}`
          const e = emph(d)
          return (
            <g key={`n${x}`}>
              <path id={`${id}-${x}`} d={path} fill="none" />
              <text className={s.num} fill={ink(Math.max(0.42, e))} fillOpacity={fade(d)}>
                <textPath href={`#${id}-${x}`} startOffset="50%" textAnchor="middle">
                  {levelWord(x)}
                </textPath>
              </text>
            </g>
          )
        })}
      {p.engaged && p.usual !== undefined && p.usual !== p.v && Math.abs(angle(p.usual) - pin) * r <= p.reach && (
        <circle cx={at(cx, cy, r - 4, angle(p.usual))[0]} cy={at(cx, cy, r - 4, angle(p.usual))[1]} r={2.5} fill="#000" />
      )}
      <Pin cx={cx} cy={cy} r={r} a={pin} len={p.len[1] + 12} />
    </svg>
  )
}

/** the focus: a black line, longer than any, with a round head at its outer end (pointing in, at the scale) */
function Pin({ cx, cy, r, a, len }: { cx: number; cy: number; r: number; a: number; len: number }) {
  const [x1, y1] = at(cx, cy, r, a)
  const [x2, y2] = at(cx, cy, r + len, a)
  const [hx, hy] = at(cx, cy, r + len + 3, a)
  return (
    <g>
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#000" strokeWidth={2.5} strokeLinecap="round" />
      <circle cx={hx} cy={hy} r={4.5} fill="#000" />
    </g>
  )
}
