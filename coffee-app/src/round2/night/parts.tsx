import { useRef, type ReactNode, type PointerEvent as RPointerEvent } from "react"
import { motion, useReducedMotion } from "motion/react"
import { Check, ChevronRight, Minus, Plus } from "lucide-react"
import type { Bag } from "../../brew/types"
import { MOTION, N } from "./tokens"
import s from "./night.module.css"

/** Night's parts: the three buttons, the segmented control, the coffee as a row, the taste ruler, the number rows */

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))
const tap = (reduce: boolean | null, off?: boolean) => (reduce || off ? undefined : { scale: 0.97 })

/* ------------------------------------------------------------------ buttons */

type ButtonProps = {
  children: ReactNode
  onClick?: () => void
  disabled?: boolean
  /** drawn pressed in (the board's frames) */
  pressed?: boolean
  /** working: locked, and it looks it (Connecting…) */
  busy?: boolean
  className?: string
}

/** The one primary on a screen: a pale, matte pill with a soft top light. Disabled: dark, its reason said above it */
export function Primary({ children, onClick, disabled, pressed, busy, className }: ButtonProps) {
  const reduce = useReducedMotion()
  const off = disabled || busy
  return (
    <motion.button
      type="button"
      className={`${s.primary} ${className ?? ""}`}
      data-pressed={pressed || undefined}
      data-busy={busy || undefined}
      disabled={off}
      onClick={off ? undefined : onClick}
      whileTap={tap(reduce, off)}
      transition={MOTION.press}
      style={pressed ? { scale: 0.97 } : undefined}
    >
      {children}
    </motion.button>
  )
}

/** A quiet secondary: the same pill in dark matte (Stop while it brews) */
export function Secondary({ children, onClick, disabled, pressed, className }: ButtonProps) {
  const reduce = useReducedMotion()
  return (
    <motion.button
      type="button"
      className={`${s.secondary} ${className ?? ""}`}
      data-pressed={pressed || undefined}
      disabled={disabled}
      onClick={disabled ? undefined : onClick}
      whileTap={tap(reduce, disabled)}
      transition={MOTION.press}
      style={pressed ? { scale: 0.97 } : undefined}
    >
      {children}
    </motion.button>
  )
}

/** A dark round button: matte, a lip of light on its top edge, pressed in when touched */
export function Round({ children, label, onClick, disabled, pressed, size = 36, className }: { children: ReactNode; label: string; onClick?: () => void; disabled?: boolean; pressed?: boolean; size?: number; className?: string }) {
  const reduce = useReducedMotion()
  return (
    <motion.button
      type="button"
      aria-label={label}
      className={`${s.round} ${className ?? ""}`}
      data-pressed={pressed || undefined}
      disabled={disabled}
      onClick={disabled ? undefined : onClick}
      whileTap={reduce || disabled ? undefined : { scale: 0.92 }}
      transition={MOTION.press}
      style={{ width: size, height: size, ...(pressed ? { scale: 0.92 } : {}) }}
    >
      {children}
    </motion.button>
  )
}

/** Words that act (Scan again, Back to the preset): no fill, the strong body style */
export function TextButton({ children, onClick, pressed, disabled, className }: { children: ReactNode; onClick?: () => void; pressed?: boolean; disabled?: boolean; className?: string }) {
  return (
    <button type="button" className={`${s.textButton} ${className ?? ""}`} data-pressed={pressed || undefined} disabled={disabled} onClick={onClick}>
      {children}
    </button>
  )
}

/** A single choice among a few: a pressed-in track, one raised thumb that slides */
export function Segmented<T extends string>({ options, value, onChange, disabled, pressed }: { options: { id: T; label: string; sub?: string }[]; value: T; onChange?: (id: T) => void; disabled?: boolean; pressed?: T }) {
  const i = Math.max(0, options.findIndex((o) => o.id === value))
  return (
    <div className={s.seg} role="radiogroup" aria-disabled={disabled || undefined} style={{ ["--n" as string]: options.length, ["--i" as string]: i }}>
      <span className={s.segThumb} aria-hidden />
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={o.id === value}
          className={s.segOpt}
          data-on={o.id === value || undefined}
          data-pressed={o.id === pressed || undefined}
          disabled={disabled}
          onClick={() => onChange?.(o.id)}
        >
          <span className={s.strong}>{o.label}</span>
          {o.sub && <span className={s.caption}>{o.sub}</span>}
        </button>
      ))}
    </div>
  )
}

/* ------------------------------------------------------------------ the coffee */

/** Its roaster and its dial-in word: the one line under its name, everywhere */
export const coffeeLine = (bag: Bag) => `${bag.roaster} · ${bag.dialIn.word}`

/**
 * The coffee in the machine, on Home: a quiet tile that opens the coffee sheet. Its leading slot is where the
 * coffee exploration's mark drops in (it's empty until that one is picked)
 */
export function CoffeeTile({ bag, onClick, pressed, dim, locked }: { bag: Bag; onClick?: () => void; pressed?: boolean; dim?: boolean; locked?: boolean }) {
  const reduce = useReducedMotion()
  return (
    <motion.button
      type="button"
      className={s.coffee}
      data-pressed={pressed || undefined}
      data-dim={dim || undefined}
      disabled={locked}
      onClick={locked ? undefined : onClick}
      aria-label={locked ? `${bag.name}, ${coffeeLine(bag)}: brewing` : `${bag.name}, ${coffeeLine(bag)}: change the coffee`}
      whileTap={reduce || locked ? undefined : { scale: 0.98 }}
      transition={MOTION.press}
      style={pressed ? { scale: 0.98 } : undefined}
    >
      <span className={s.coffeeText}>
        <span className={s.label}>{bag.name}</span>
        <span className={s.body}>{coffeeLine(bag)}</span>
      </span>
      {/* while it brews the coffee can't change, so the tile doesn't offer to */}
      {!locked && <ChevronRight className={s.chevron} size={20} strokeWidth={1.75} aria-hidden />}
    </motion.button>
  )
}

/** A coffee in the coffee sheet: the one in the machine has a check; a tap on another puts it in */
export function CoffeeRow({ bag, current, onClick }: { bag: Bag; current?: boolean; onClick?: () => void }) {
  return (
    <button type="button" className={s.coffeeRow} data-current={current || undefined} onClick={current ? undefined : onClick} aria-pressed={current}>
      <span className={s.coffeeText}>
        <span className={s.label}>{bag.name}</span>
        <span className={s.body}>{coffeeLine(bag)}</span>
      </span>
      {current ? <Check className={s.check} size={20} strokeWidth={2} aria-label="In the machine" /> : <span className={s.putIn}>Put in</span>}
    </button>
  )
}

/* ------------------------------------------------------------------ the taste */

/**
 * Brighter ↔ Richer: a ruler whose lines lengthen and brighten toward a white pin. A dot under it marks the coffee's
 * own balance. Drag anywhere on it
 */
export function TasteRuler({ value, onValue, width = 354 }: { value: number; onValue?: (v: number) => void; width?: number }) {
  const pad = 8
  const span = width - pad * 2
  const n = 41
  const step = span / (n - 1)
  const px = pad + value * span
  const dragging = useRef(false)
  const set = (e: RPointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const v = clamp(((e.clientX - r.left) * (width / r.width) - pad) / span)
    onValue?.(Math.round(v * 40) / 40)
  }
  // ink/4 → ink/2 as a line nears the pin
  const mix = (t: number) => {
    const v = Math.round(0x47 + (0xa6 - 0x47) * t).toString(16).padStart(2, "0")
    return `#${v}${v}${v}`
  }
  return (
    <svg
      className={s.ruler}
      width={width}
      height={60}
      viewBox={`0 0 ${width} 60`}
      role="slider"
      aria-label="Taste, brighter to richer"
      aria-valuemin={0}
      aria-valuemax={1}
      aria-valuenow={value}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") onValue?.(clamp(value + 0.025))
        if (e.key === "ArrowLeft") onValue?.(clamp(value - 0.025))
      }}
      onPointerDown={(e) => {
        dragging.current = true
        e.currentTarget.setPointerCapture(e.pointerId)
        set(e)
      }}
      onPointerMove={(e) => dragging.current && set(e)}
      onPointerUp={() => (dragging.current = false)}
      onPointerCancel={() => (dragging.current = false)}
    >
      {Array.from({ length: n }, (_, i) => {
        const x = pad + i * step
        const t = Math.max(0, 1 - Math.abs(x - px) / (step * 6)) ** 1.5
        const len = 10 + 18 * t
        return <rect key={i} x={x - 0.75} y={26 - len / 2} width={1.5} height={len} rx={0.75} fill={mix(t)} />
      })}
      <rect x={px - 1} y={4} width={2} height={44} rx={1} fill={N.ink1} />
      {/* the coffee's own balance */}
      <circle cx={pad + span / 2} cy={56} r={2} fill={N.ink3} />
    </svg>
  )
}

/* ------------------------------------------------------------------ the numbers */

/** A number one step down (temperature, ratio, grind, bloom): its name, then − value + */
export function Stepper({ label, value, onDown, onUp, canDown = true, canUp = true }: { label: string; value: string; onDown?: () => void; onUp?: () => void; canDown?: boolean; canUp?: boolean }) {
  return (
    <div className={s.stepper}>
      <span className={s.body}>{label}</span>
      <span className={s.stepperControl}>
        <Round label={`Less ${label.toLowerCase()}`} onClick={onDown} disabled={!canDown}>
          <Minus size={16} strokeWidth={2} />
        </Round>
        <span className={s.stepperValue}>{value}</span>
        <Round label={`More ${label.toLowerCase()}`} onClick={onUp} disabled={!canUp}>
          <Plus size={16} strokeWidth={2} />
        </Round>
      </span>
    </div>
  )
}

/** The reason Brew can't, with the shortfall's red mark; a tap on it refills (the machine's sensor would) */
export function Reason({ children, onClick }: { children: ReactNode; onClick?: () => void }) {
  return (
    <button type="button" className={s.reason} onClick={onClick}>
      <span className={s.shortMark} aria-hidden />
      {children}
    </button>
  )
}

/** Stop's mark: a small square, the media sign for stop */
export const StopMark = () => <span className={s.stopMark} aria-hidden />
