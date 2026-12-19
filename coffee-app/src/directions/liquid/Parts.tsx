import { useRef, type CSSProperties, type ReactNode } from "react"
import { motion, type MotionStyle } from "motion/react"
import { Droplet, Square } from "lucide-react"
import type { Bag, BagId, Level } from "../../brew/types"
import { strengthWord } from "../../brew/data"
import { ArcText, Cup, rimOf, type CupHandle } from "./Cup"
import { toneHex } from "./tone"
import s from "./liquid.module.css"

/** The coffee's own colour, as a fill: its deep tone at the chosen taste (the primary button wears it) */
export const coffeeInk = (bag: BagId, strength: number) => toneHex(bag, Math.min(1, 0.35 + strength * 0.5), 0.8)

/** A press: within 120 ms, a firm spring */
export const PRESS = { type: "spring", stiffness: 700, damping: 40 } as const

export function StatusBar({ ink = "var(--ink)" }: { ink?: string }) {
  return (
    <div className={s.status} style={{ color: ink }} aria-hidden>
      <span className={s.statusTime}>9:41</span>
      <svg width="78" height="13" viewBox="0 0 78 13" fill="currentColor">
        <rect x="0" y="8.5" width="3.2" height="4" rx="0.8" />
        <rect x="4.8" y="6.2" width="3.2" height="6.3" rx="0.8" />
        <rect x="9.6" y="3.6" width="3.2" height="8.9" rx="0.8" />
        <rect x="14.4" y="1" width="3.2" height="11.5" rx="0.8" />
        <path d="M30.6 3.4a9.6 9.6 0 0 1 13 0l-1.3 1.3a7.8 7.8 0 0 0-10.4 0zM33.1 5.9a6 6 0 0 1 8 0l-1.3 1.3a4.2 4.2 0 0 0-5.4 0zM35.6 8.4a2.5 2.5 0 0 1 3 0L37.1 10z" transform="translate(-6 0.6)" />
        <rect x="50.5" y="1" width="24" height="11.5" rx="3.6" fill="none" stroke="currentColor" strokeOpacity="0.4" />
        <rect x="52.5" y="3" width="17" height="7.5" rx="2" />
        <path d="M76 4.6v4.3c.8-.3 1.4-1.2 1.4-2.15S76.8 4.9 76 4.6z" fillOpacity="0.45" />
      </svg>
    </div>
  )
}

export type BrewLook = "rest" | "pressed" | "disabled" | "brewing"

/** The one main action. Its fill is the coffee you're about to brew; brewing, it steps down to a quiet Stop */
export function BrewButton({ look, label, reason, ink, onPress, style, icon = true }: { look: BrewLook; label: string; reason?: string | null; ink: string; onPress?: () => void; style?: CSSProperties; icon?: boolean }) {
  if (look === "brewing")
    return (
      <motion.button type="button" className={s.quiet} whileTap={{ scale: 0.97 }} transition={PRESS} onClick={onPress} style={style as MotionStyle}>
        {icon && <Square size={10} fill="currentColor" strokeWidth={0} />}
        {label}
      </motion.button>
    )
  if (look === "disabled")
    return (
      <div className={s.blocked} style={style}>
        <p className={s.reason}>
          <Droplet size={14} strokeWidth={1.75} />
          {reason}
        </p>
        <button type="button" className={s.primary} disabled aria-disabled>
          {label}
        </button>
      </div>
    )
  return (
    <motion.button
      type="button"
      className={s.primary}
      style={{ ...style, ["--fill" as string]: ink, ...(look === "pressed" ? { scale: 0.97, filter: "brightness(1.5)", boxShadow: "0 1px 1px rgba(0,0,0,.2)" } : {}) } as MotionStyle}
      whileTap={{ scale: 0.97 }}
      transition={PRESS}
      onClick={onPress}
    >
      {label}
    </motion.button>
  )
}

/** A level, read in cups, on a hairline; low says so in words and the line runs short */
export function LevelLine({ name, level, onTap, hint }: { name: string; level: Level; onTap?: () => void; hint?: string }) {
  const frac = Math.max(0.02, level.now / level.capacity)
  const body = (
    <>
      <span className={s.levelName}>{name}</span>
      <span className={s.levelValue} data-low={level.low || undefined}>
        {level.low ? (level.cups === 0 ? "Low · under a cup" : `Low · ${level.cups} ${level.cups === 1 ? "cup" : "cups"}`) : `${level.cups} cups`}
      </span>
      <span className={s.meter} data-low={level.low || undefined}>
        <span style={{ width: `${frac * 100}%` }} />
      </span>
      {level.low && hint && <span className={s.levelHint}>{hint}</span>}
    </>
  )
  return onTap ? (
    <button type="button" className={s.level} onClick={onTap}>
      {body}
    </button>
  ) : (
    <div className={s.level}>{body}</div>
  )
}

/** Cups, 1–8: eight cups seen from above; the ones you'll brew hold coffee */
export function CupsRow({ bag, cups, onChange, pitch = 44, size = 54 }: { bag: BagId; cups: number; onChange?: (n: number) => void; pitch?: number; size?: number }) {
  return (
    <div className={s.cupsRow} role="radiogroup" aria-label="Cups" style={{ width: pitch * 8, height: size - 12 }}>
      {Array.from({ length: 8 }, (_, i) => (
        <button
          key={i}
          type="button"
          role="radio"
          aria-checked={cups === i + 1}
          aria-label={`${i + 1} ${i ? "cups" : "cup"}`}
          className={s.cupDot}
          style={{ left: i * pitch + pitch / 2 - size / 2, width: size, height: size, top: -6 }}
          onClick={() => onChange?.(i + 1)}
        >
          <Cup size={size} bag={bag} small level={i < cups ? 1 : 0} />
        </button>
      ))}
    </div>
  )
}

/**
 * The cup as the taste control: drag across it (right is richer) and the coffee deepens. Under it, a wide shallow arc
 * carries the words at its ends and five stops whose ticks lengthen toward the pin; a tap on the arc sets it there.
 */
export function TasteCup({ bag, strength, size, width, live, onChange, cupRef }: { bag: Bag; strength: number; size: number; width: number; live?: boolean; onChange?: (v: number) => void; cupRef?: React.RefObject<CupHandle | null> }) {
  const rim = rimOf(size)
  const cx = width / 2
  const cy = size / 2
  const K = 300
  const R = K + rim + 22
  const ox = cx
  const oy = cy - K
  const span = 30
  const angleOf = (v: number) => 90 + span / 2 - span * v
  const drag = useRef<{ x: number; v: number } | null>(null)
  const rad = (d: number) => (d * Math.PI) / 180
  const at = (r: number, d: number) => [ox + r * Math.cos(rad(d)), oy + r * Math.sin(rad(d))] as const
  const set = (v: number) => onChange?.(Math.max(0, Math.min(1, v)))
  const pin = at(R, angleOf(strength))
  const word = strengthWord(strength)
  const height = cy + rim + 64
  const [xa] = at(R, angleOf(0))
  const [xb] = at(R, angleOf(1))
  return (
    <div
      className={s.tasteCup}
      style={{ width, height }}
      role="slider"
      tabIndex={0}
      aria-label="Taste, brighter to richer"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(strength * 100)}
      aria-valuetext={word}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight" || e.key === "ArrowUp") set(strength + 0.25)
        if (e.key === "ArrowLeft" || e.key === "ArrowDown") set(strength - 0.25)
      }}
      onPointerDown={(e) => {
        const box = e.currentTarget.getBoundingClientRect()
        const px = e.clientX - box.left
        const py = e.clientY - box.top
        const x = (px - cx) / rim
        const y = -(py - cy) / rim
        e.currentTarget.setPointerCapture(e.pointerId)
        if (py > cy + rim + 8) {
          // on the arc: straight to the nearest stop
          set(Math.round(((px - xa) / (xb - xa)) * 4) / 4)
          return
        }
        if (Math.hypot(x, y) < 0.93) cupRef?.current?.ripple(x, y, 0.0005)
        drag.current = { x: e.clientX, v: strength }
      }}
      onPointerMove={(e) => {
        if (!drag.current) return
        set(drag.current.v + (e.clientX - drag.current.x) / (size * 0.9))
      }}
      onPointerUp={() => {
        if (drag.current) set(Math.round(strength * 4) / 4)
        drag.current = null
      }}
    >
      <div className={s.tasteCupCup} style={{ left: cx - size / 2, width: size, height: size }}>
        <Cup size={size} bag={bag.id} strength={strength} live={live} handle={cupRef} />
      </div>
      <svg className={s.overlay} width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden>
        {[0, 0.25, 0.5, 0.75, 1].map((v) => {
          const near = Math.max(0, 1 - Math.abs(v - strength) / 0.5)
          const len = 6 + near * 9
          const [x1, y1] = at(R - len, angleOf(v))
          const [x2, y2] = at(R, angleOf(v))
          return <line key={v} x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--ink)" strokeOpacity={0.2 + near * 0.6} strokeWidth={1} strokeLinecap="round" />
        })}
        <path d={`M ${at(R, angleOf(0)).join(" ")} A ${R} ${R} 0 0 0 ${at(R, angleOf(1)).join(" ")}`} fill="none" stroke="var(--ink)" strokeOpacity={0.14} strokeWidth={1} />
        <circle cx={pin[0]} cy={pin[1]} r={4} fill="var(--ink)" />
        <ArcText cx={ox} cy={oy} r={R - 3} side="bottom" anchor="end" range={[angleOf(0) + 26, angleOf(0) + 3]} className={s.arcWord}>
          Brighter
        </ArcText>
        <ArcText cx={ox} cy={oy} r={R - 3} side="bottom" anchor="start" range={[angleOf(1) - 3, angleOf(1) - 26]} className={s.arcWord}>
          Richer
        </ArcText>
      </svg>
    </div>
  )
}

/** Words in the cup: a figure printed on the coffee (light) or on the empty glaze (ink) */
export function InCup({ children, dark }: { children: ReactNode; dark?: boolean }) {
  return <div className={s.inCup} data-dark={dark || undefined}>{children}</div>
}

/** The tasting notes, set round the top of the cup */
export function NotesArc({ bag, size, rim }: { bag: Bag; size: number; rim: number }) {
  const text = bag.notes.join("  ·  ")
  const span = Math.min(120, (text.length * 7.4 * 180) / (Math.PI * (rim + 18)))
  return (
    <svg className={s.overlay} width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
      <ArcText cx={size / 2} cy={size / 2} r={rim + 16} span={span} side="top" className={s.notesArc}>
        {text}
      </ArcText>
    </svg>
  )
}

/** The coffee's name as you'd say it ("the Pink Bourbon", not "the Pink") */
export const shortName = (b: Bag) => (b.id === "pink" ? "Pink Bourbon" : b.name.split(" ")[0])
