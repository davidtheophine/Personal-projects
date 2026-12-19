import { useId, useRef, type KeyboardEvent as RKeyboardEvent, type ReactNode, type PointerEvent as RPointerEvent } from "react"
import { motion, useReducedMotion } from "motion/react"
import { ChevronsUpDown } from "lucide-react"
import type { HomeState } from "../types"
import { MOTION, N, cupsWord } from "./tokens"
import s from "./night.module.css"

/**
 * The carafe as a ring of eight cups, read clockwise from 12 o'clock. Each segment is a cup: open (a faint slot),
 * this brew's (outlined in white, to be made), full (solid white), short (this brew's, but the water can't cover it:
 * a red dashed outline), dry (past the water, not in this brew: a grey dashed outline) or off (nothing live: a
 * hairline). While it brews, this brew's cups fill with white in order. In Figma each segment is an Ellipse with Arc
 * (start, sweep 42°, ratio), the partial fill the same arc with a shorter sweep.
 */

export type Cup = "open" | "brew" | "full" | "short" | "dry" | "off"
export type RingModel = { cups: Cup[]; fill: number[]; water: number | null }

export const SEGMENTS = 8
/** degrees between two cups */
const GAP = 3
const STEP = 360 / SEGMENTS

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))
const rad = (d: number) => (d * Math.PI) / 180
const deg = (r: number) => (r * 180) / Math.PI
const f2 = (v: number) => Math.round(v * 100) / 100
/** 0° at 12 o'clock, clockwise */
const pt = (c: number, r: number, a: number) => [f2(c + r * Math.sin(rad(a))), f2(c - r * Math.cos(rad(a)))] as const

/** a cup's segment from a0 to a1, its edges pulled in by `inset` px (so a centred stroke sits inside the shape) */
function wedge(c: number, a0: number, a1: number, ro: number, ri: number, inset = 0) {
  const o = ro - inset
  const i = ri + inset
  const ao = deg(inset / o)
  const ai = deg(inset / i)
  const [x0, y0] = pt(c, o, a0 + ao)
  const [x1, y1] = pt(c, o, a1 - ao)
  const [x2, y2] = pt(c, i, a1 - ai)
  const [x3, y3] = pt(c, i, a0 + ai)
  const large = a1 - a0 > 180 ? 1 : 0
  return `M${x0} ${y0}A${o} ${o} 0 ${large} 1 ${x1} ${y1}L${x2} ${y2}A${i} ${i} 0 ${large} 0 ${x3} ${y3}Z`
}
function arc(c: number, r: number, a0: number, a1: number, sweep: 0 | 1 = 1) {
  const [x0, y0] = pt(c, r, a0)
  const [x1, y1] = pt(c, r, a1)
  const large = Math.abs(a1 - a0) > 180 ? 1 : 0
  return `M${x0} ${y0}A${r} ${r} 0 ${large} ${sweep} ${x1} ${y1}`
}

/** Home's states as the ring draws them; "pick" is the brew sheet, where the water matters as you choose */
export function ringModel(phase: HomeState | "pick", cups: number, progress = 0, waterCups: number = SEGMENTS): RingModel {
  const kinds: Cup[] = []
  const fill: number[] = []
  for (let i = 0; i < SEGMENTS; i++) {
    const mine = i < cups
    const wet = i < waterCups
    let k: Cup = "open"
    if (phase === "offline") k = "off"
    else if (phase === "done") k = mine ? "full" : "open"
    else if (phase === "water") k = mine ? (wet ? "brew" : "short") : "open"
    else if (phase === "pick") k = mine ? (wet ? "brew" : "short") : wet ? "open" : "dry"
    else k = mine ? "brew" : "open"
    kinds.push(k)
    fill.push(phase === "brewing" && mine ? clamp(progress * cups - i) : 0)
  }
  return { cups: kinds, fill, water: phase === "water" || phase === "pick" ? clamp(waterCups, 0, SEGMENTS) : null }
}

export function Ring({
  model,
  size = 300,
  ro = 140,
  ri = 113,
  numerals,
  count,
  centre,
  still,
  onPick,
}: {
  model: RingModel
  size?: number
  ro?: number
  ri?: number
  /** the cups' numbers on the arc, set glyph by glyph (the brew sheet's control) */
  numerals?: boolean
  /** the picked count, for the numerals and the slider */
  count?: number
  centre?: ReactNode
  still?: boolean
  /** a tap or drag on a cup picks that many */
  onPick?: (n: number) => void
}) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "")
  const reduce = useReducedMotion()
  const c = size / 2
  const tr = still || reduce ? { duration: 0 } : MOTION.cup
  const rw = ri - 9
  const dragging = useRef(false)

  const pick = (e: RPointerEvent<SVGSVGElement>) => {
    if (!onPick) return
    const r = e.currentTarget.getBoundingClientRect()
    const x = ((e.clientX - r.left) / r.width) * size - c
    const y = ((e.clientY - r.top) / r.height) * size - c
    if (Math.hypot(x, y) < ri * 0.5) return
    let a = deg(Math.atan2(x, -y))
    if (a < 0) a += 360
    onPick(Math.min(SEGMENTS, Math.floor(a / STEP) + 1))
  }
  const control = onPick
    ? {
        role: "slider",
        tabIndex: 0,
        "aria-label": "Cups",
        "aria-valuemin": 1,
        "aria-valuemax": SEGMENTS,
        "aria-valuenow": count,
        "aria-valuetext": count ? cupsWord(count) : undefined,
        onKeyDown: (e: RKeyboardEvent) => {
          if (!count) return
          if (e.key === "ArrowRight" || e.key === "ArrowUp") onPick(Math.min(SEGMENTS, count + 1))
          if (e.key === "ArrowLeft" || e.key === "ArrowDown") onPick(Math.max(1, count - 1))
        },
        onPointerDown: (e: RPointerEvent<SVGSVGElement>) => {
          dragging.current = true
          e.currentTarget.setPointerCapture(e.pointerId)
          pick(e)
        },
        onPointerMove: (e: RPointerEvent<SVGSVGElement>) => dragging.current && pick(e),
        onPointerUp: () => (dragging.current = false),
        onPointerCancel: () => (dragging.current = false),
      }
    : { "aria-hidden": true }

  // the numerals: upright all the way round (the lower half runs the other way, a touch further out, so the glyphs
  // sit on the same circle as the upper half's)
  const rn = ro + 16
  return (
    <div className={s.ring} style={{ width: size, height: size }} data-control={onPick ? "" : undefined}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className={s.ringSvg} {...control}>
        {numerals && (
          <defs>
            {model.cups.map((_, i) => {
              const mid = i * STEP + STEP / 2
              const low = mid > 90 && mid < 270
              return <path key={i} id={`n${uid}${i}`} d={low ? arc(c, rn + 4.5, mid + 24, mid - 24, 0) : arc(c, rn - 4.5, mid - 24, mid + 24, 1)} />
            })}
          </defs>
        )}
        {model.cups.map((k, i) => {
          const a0 = i * STEP + GAP / 2
          const a1 = (i + 1) * STEP - GAP / 2
          const f = model.fill[i]
          const body = k === "open" || k === "brew" ? N.s2 : k === "full" ? N.ink1 : "rgba(0,0,0,0)"
          return (
            <g key={i}>
              <motion.path d={wedge(c, a0, a1, ro, ri)} initial={false} animate={{ fill: body }} transition={tr} />
              {f > 0.004 && <path d={wedge(c, a0, a0 + (a1 - a0) * f, ro, ri)} fill={N.ink1} />}
              {k === "brew" && <path d={wedge(c, a0, a1, ro, ri, 1)} fill="none" stroke={N.ink1} strokeWidth={2} />}
              {k === "short" && <path d={wedge(c, a0, a1, ro, ri, 0.75)} fill="none" stroke={N.short} strokeWidth={1.5} strokeDasharray="4 3" />}
              {k === "dry" && <path d={wedge(c, a0, a1, ro, ri, 0.5)} fill="none" stroke={N.ink4} strokeWidth={1} strokeDasharray="2 3" />}
              {k === "off" && <path d={wedge(c, a0, a1, ro, ri, 0.5)} fill="none" stroke={N.line} strokeWidth={1} />}
            </g>
          )
        })}
        {/* how far the water in the tank reaches, inside the cups it covers */}
        {model.water !== null && model.water > 0 && (
          model.water >= SEGMENTS ? (
            <circle cx={c} cy={c} r={rw} fill="none" stroke={N.water} strokeWidth={2} />
          ) : (
            <path d={arc(c, rw, GAP / 2 + 1, model.water * STEP - GAP / 2 - 1)} fill="none" stroke={N.water} strokeWidth={2} strokeLinecap="round" />
          )
        )}
        {numerals &&
          model.cups.map((k, i) => {
            const n = i + 1
            const fill = n === count ? N.ink1 : k === "dry" ? N.ink4 : k === "short" ? N.short : N.ink3
            return (
              <text key={i} className={s.numeral} fill={fill}>
                <textPath href={`#n${uid}${i}`} startOffset="50%" textAnchor="middle">
                  {n}
                </textPath>
              </text>
            )
          })}
      </svg>
      {centre && <div className={s.ringCentre}>{centre}</div>}
    </div>
  )
}

/**
 * The figure in the ring's centre: the cups, in every state but offline (nothing live, no figure). When a tap changes
 * them, the unit carries the pop-up sign (up and down chevrons), as an iOS pop-up button does
 */
export function RingFigure({ phase, cups, changeable }: { phase: HomeState | "pick"; cups: number; changeable?: boolean }) {
  if (phase === "offline") return null
  return (
    <>
      <span className={s.figure}>{cups}</span>
      <span className={s.unit}>
        {cups === 1 ? "cup" : "cups"}
        {changeable && <ChevronsUpDown size={12} strokeWidth={2} aria-hidden />}
      </span>
    </>
  )
}

/** Home's ring: the state, drawn; a tap opens the brew sheet (when there's a brew to change) */
export function HomeRing({ phase, cups, progress, waterCups, still, onPress, changeable = !!onPress }: { phase: HomeState; cups: number; progress: number; waterCups: number; still?: boolean; onPress?: () => void; changeable?: boolean }) {
  const reduce = useReducedMotion()
  const ring = <Ring model={ringModel(phase, cups, progress, waterCups)} centre={<RingFigure phase={phase} cups={cups} changeable={changeable} />} still={still} />
  if (!onPress) return ring
  return (
    <motion.button type="button" className={s.ringButton} onClick={onPress} aria-label={`${cupsWord(cups)}: change the cups`} whileTap={reduce ? undefined : { scale: 0.98 }} transition={MOTION.press}>
      {ring}
    </motion.button>
  )
}
