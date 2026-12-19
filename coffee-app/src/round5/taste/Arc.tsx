import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from "react"
import { useMotionValueEvent, useSpring } from "motion/react"
import { SPRING } from "../kit"
import { rateColour, rateWord } from "./model"
import s from "./taste.module.css"

/**
 * His rating control: a vertical arc, sour at the bottom, perfect in the middle, bitter at the top. The pin is still
 * and white; the scale turns under it like his wheel picker (drag the word you mean to the pin). Lines lengthen,
 * brighten and take the scale's colour toward the pin, the rest a dim grey; the words are set on the curve glyph by
 * glyph, the one at the pin white and larger. While it's held the ruler zooms (the lines spread, finer ones grow
 * between them) and a pointer appears outside the words, pointing in.
 *
 * `side` is the screen edge it hugs: the circle's centre sits far off that edge, so the arc bows into the screen.
 * Coordinates are the phone's px; the svg covers the whole box it's given.
 */
export type ArcGeom = {
  side: "right" | "left"
  /** the pin: where the ruler's edge crosses the pin's line, and the circle's radius */
  pinX: number
  pinY: number
  R: number
  /** half the visible arc's height */
  reach: number
}

const TICK = 0.05
const RISE = 44
const SIGMA = 72
const WORDS = [
  { v: -1, word: "Sour" },
  { v: 0, word: "Perfect" },
  { v: 1, word: "Bitter" },
]
const smooth = (a: number, b: number, x: number) => {
  const u = Math.max(0, Math.min(1, (x - a) / (b - a)))
  return u * u * (3 - 2 * u)
}

export function Arc({ g, value, onChange, onRelease, held: forceHeld, still, label = "How was it?" }: {
  g: ArcGeom
  value: number
  onChange?: (v: number) => void
  onRelease?: (v: number) => void
  /** draw it held (a frozen frame) */
  held?: boolean
  still: boolean
  label?: string
}) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "")
  const [drag, setDrag] = useState(false)
  const held = forceHeld || drag
  // the zoom springs in while held (frozen frames take it as it is)
  const zs = useSpring(held ? 1 : 0, SPRING)
  const [z, setZ] = useState(held ? 1 : 0)
  useMotionValueEvent(zs, "change", (v) => setZ(v))
  useEffect(() => {
    if (still) {
      zs.jump(held ? 1 : 0)
      setZ(held ? 1 : 0)
    } else zs.set(held ? 1 : 0)
  }, [held, still, zs])

  const sgn = g.side === "right" ? 1 : -1
  const cx = g.pinX + sgn * g.R
  const cy = g.pinY
  const half = Math.asin(Math.min(0.95, g.reach / g.R))
  // radians per unit of rating: ±1 reaches the arc's ends when the pin is at perfect; held, it spreads by 1.35
  const K = 0.86 * half * (1 + 0.35 * z)
  const pt = (th: number, r: number) => ({ x: cx - sgn * r * Math.cos(th), y: cy - r * Math.sin(th) })
  const ang = (v: number) => (v - value) * K
  // the ends fade, and nothing runs under the bar or over the statement's line
  const endFade = (th: number, r = g.R) => {
    const y = cy - r * Math.sin(th)
    return (1 - smooth(half - 0.1, half + 0.02, Math.abs(th))) * (1 - smooth(752, 784, y)) * smooth(150, 180, y)
  }

  const ticks = []
  const n = Math.round(2 / (TICK / 2))
  for (let i = 0; i <= n; i++) {
    const v = -1 + i * (TICK / 2)
    const fine = i % 2 === 1
    const major = !fine && Math.abs(v * 2 - Math.round(v * 2)) < 1e-6
    if (fine && z < 0.02) continue
    const th = ang(v)
    if (Math.abs(th) > half + 0.03) continue
    const d = th * g.R
    const b = Math.exp(-((d / SIGMA) ** 2))
    const len = (major ? 16 : fine ? 6 * z : 10) + b * RISE * (fine ? z : 1)
    const p0 = pt(th, g.R)
    const p1 = pt(th, g.R + len)
    // lit or not: a dim line can't take the colour (lemon dimmed on black is olive), so the window lights whole
    const c = b > 0.32 ? 1 : 0
    const f = endFade(th)
    const w = major ? 2 : 1.5
    const grey = (major ? 0.42 : fine ? 0.2 : 0.26) * f
    ticks.push(
      <g key={i}>
        {c < 1 && <line x1={p0.x} y1={p0.y} x2={p1.x} y2={p1.y} stroke="#fff" strokeOpacity={grey * (1 - c)} strokeWidth={w} strokeLinecap="round" />}
        {c > 0 && <line x1={p0.x} y1={p0.y} x2={p1.x} y2={p1.y} stroke={rateColour(v)} strokeOpacity={c * f} strokeWidth={w + 0.5 * b} strokeLinecap="round" />}
      </g>,
    )
  }

  // the words: on a path from the bottom up (so they read like a spine), outside the lines
  const rw = g.R + RISE + (g.side === "right" ? 30 : 44)
  const span = half + 0.4
  const a0 = pt(-span, rw)
  const a1 = pt(span, rw)
  const sweep = g.side === "right" ? 1 : 0
  const wordPath = `M ${a0.x} ${a0.y} A ${rw} ${rw} 0 0 ${sweep} ${a1.x} ${a1.y}`
  const pin0 = pt(0, g.R - 10)
  const pin1 = pt(0, g.R + RISE + 14)
  const ptr = pt(0, rw + (g.side === "right" ? 34 : 14))
  const tri = g.side === "right" ? `M ${ptr.x} ${ptr.y - 6} L ${ptr.x + 9} ${ptr.y} L ${ptr.x} ${ptr.y + 6} Z` : `M ${ptr.x} ${ptr.y - 6} L ${ptr.x - 9} ${ptr.y} L ${ptr.x} ${ptr.y + 6} Z`

  /* ---------- the drag: the scale follows the finger (pointer events, captured; the phone may be scaled) ---------- */
  const st = useRef<{ y: number; k: number; v: number } | null>(null)
  const pxPerUnit = K * g.R
  const end = () => {
    if (st.current) onRelease?.(value)
    st.current = null
    setDrag(false)
  }
  const handlers = onChange
    ? {
        onPointerDown: (e: PointerEvent<HTMLDivElement>) => {
          if (e.button !== 0) return
          e.currentTarget.setPointerCapture(e.pointerId)
          const el = e.currentTarget
          const k = el.offsetWidth ? el.getBoundingClientRect().width / el.offsetWidth : 1
          st.current = { y: e.clientY, k: k || 1, v: value }
          setDrag(true)
        },
        onPointerMove: (e: PointerEvent<HTMLDivElement>) => {
          const d = st.current
          if (!d) return
          const v = Math.max(-1, Math.min(1, d.v + (e.clientY - d.y) / d.k / pxPerUnit))
          onChange(v)
        },
        onPointerUp: end,
        onPointerCancel: end,
        onLostPointerCapture: end,
        onKeyDown: (e: KeyboardEvent<HTMLDivElement>) => {
          const by = { ArrowUp: 0.1, ArrowRight: 0.1, ArrowDown: -0.1, ArrowLeft: -0.1 }[e.key]
          let v: number | null = null
          if (by) v = Math.round((value + by) * 20) / 20
          else if (e.key === "Home") v = -1
          else if (e.key === "End") v = 1
          if (v == null) return
          e.preventDefault()
          v = Math.max(-1, Math.min(1, v))
          onChange(v)
          onRelease?.(v)
        },
      }
    : {}

  return (
    <div
      className={s.arcBox}
      role="slider"
      tabIndex={onChange ? 0 : -1}
      aria-label={label}
      aria-orientation="vertical"
      aria-valuemin={-1}
      aria-valuemax={1}
      aria-valuenow={Math.round(value * 100) / 100}
      aria-valuetext={rateWord(value)}
      data-part="rate-arc"
      data-held={held || undefined}
      {...handlers}
    >
      <svg width="100%" height="100%" viewBox="0 0 402 874" preserveAspectRatio="none" aria-hidden>
        <defs>
          <path id={`w${id}`} d={wordPath} />
        </defs>
        {ticks}
        {WORDS.map((w) => {
          const th = ang(w.v)
          const b = Math.exp(-(((th * g.R) / (SIGMA * 1.5)) ** 2))
          const f = endFade(th, rw)
          if (f <= 0.01) return null
          return (
            <text key={w.word} className={s.arcWord} style={{ fontSize: 17 + 7 * b }} fill="#fff" fillOpacity={(0.38 + 0.62 * b) * f}>
              <textPath href={`#w${id}`} startOffset={(span + th) * rw} textAnchor="middle">
                {w.word}
              </textPath>
            </text>
          )
        })}
        <line x1={pin0.x} y1={pin0.y} x2={pin1.x} y2={pin1.y} stroke="#fff" strokeWidth={2.5} strokeLinecap="round" />
        <circle cx={pin1.x} cy={pin1.y} r={4} fill="#fff" />
        <path d={tri} fill="#fff" opacity={z} />
      </svg>
    </div>
  )
}
