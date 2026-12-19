import { useRef, type ReactNode } from "react"
import { motion, useReducedMotion } from "motion/react"
import { ChevronRight, Minus, Plus, X } from "lucide-react"
import type { Bag } from "../../brew/types"
import { CoffeeMark } from "./Lens"
import s from "./lens.module.css"

/** Every press: a spring under the finger, shown within a frame (Figma: spring 600 / 40) */
const PRESS = { type: "spring", stiffness: 600, damping: 40 } as const

type Btn = { children: ReactNode; onClick?: () => void; disabled?: boolean; pressed?: boolean; className?: string; label?: string }

/** The one action: ink, a slight top light, a tight contact shadow and a faint wide one; pressed, it sinks in */
export function Primary({ children, onClick, disabled, pressed, className, label }: Btn) {
  const reduce = useReducedMotion()
  return (
    <motion.button
      type="button"
      className={`${s.btn} ${s.primary} ${className ?? ""}`}
      data-pressed={pressed || undefined}
      disabled={disabled}
      onClick={onClick}
      aria-label={label}
      whileTap={disabled || reduce ? undefined : { scale: 0.97 }}
      transition={PRESS}
    >
      {children}
    </motion.button>
  )
}

/** A quiet action (Stop, Use): white, raised */
export function Secondary({ children, onClick, disabled, pressed, className, label, small }: Btn & { small?: boolean }) {
  const reduce = useReducedMotion()
  return (
    <motion.button
      type="button"
      className={`${s.btn} ${s.secondary} ${small ? s.small : ""} ${className ?? ""}`}
      data-pressed={pressed || undefined}
      disabled={disabled}
      onClick={onClick}
      aria-label={label}
      whileTap={disabled || reduce ? undefined : { scale: 0.97 }}
      transition={PRESS}
    >
      {children}
    </motion.button>
  )
}

/** A round button: close, the steppers' − and + */
export function Round({ icon, onClick, disabled, pressed, size = 40, label, dark, className }: { icon: "minus" | "plus" | "close"; onClick?: () => void; disabled?: boolean; pressed?: boolean; size?: number; label: string; dark?: boolean; className?: string }) {
  const reduce = useReducedMotion()
  const Icon = icon === "minus" ? Minus : icon === "plus" ? Plus : X
  return (
    <motion.button
      type="button"
      className={`${s.round} ${dark ? s.roundDark : ""} ${className ?? ""}`}
      style={{ width: size, height: size }}
      data-pressed={pressed || undefined}
      disabled={disabled}
      onClick={onClick}
      aria-label={label}
      whileTap={disabled || reduce ? undefined : { scale: 0.94 }}
      transition={PRESS}
    >
      <Icon size={Math.round(size * 0.42)} strokeWidth={1.75} absoluteStrokeWidth />
    </motion.button>
  )
}

/** One choice among a few: a track pressed in, one raised thumb that slides to the pick */
export function Segmented<T extends string>({ options, value, onChange, disabled, pressed, label }: { options: { id: T; label: string; sub?: string }[]; value: T; onChange?: (id: T) => void; disabled?: boolean; pressed?: T; label: string }) {
  const i = Math.max(0, options.findIndex((o) => o.id === value))
  const reduce = useReducedMotion()
  return (
    <div className={s.seg} role="radiogroup" aria-label={label} data-disabled={disabled || undefined} style={{ ["--n" as string]: options.length }}>
      <motion.span className={s.segThumb} aria-hidden initial={false} animate={{ x: `${i * 100}%` }} transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 520, damping: 40 }} />
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={o.id === value}
          className={s.segOption}
          data-on={o.id === value || undefined}
          data-pressed={pressed === o.id || undefined}
          disabled={disabled}
          onClick={() => onChange?.(o.id)}
        >
          <span className={s.segLabel}>{o.label}</span>
          {o.sub && <span className={s.segSub}>{o.sub}</span>}
        </button>
      ))}
    </div>
  )
}

/** Taste, Brighter ↔ Richer: a pressed-in track with five stops and a raised thumb; drag it or tap a stop */
export function TasteTrack({ value, onChange, disabled }: { value: number; onChange?: (v: number) => void; disabled?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const reduce = useReducedMotion()
  const pick = (clientX: number, snap: boolean) => {
    const r = ref.current?.getBoundingClientRect()
    if (!r || !onChange) return
    const inner = r.width - 40
    const v = Math.max(0, Math.min(1, (clientX - r.left - 20) / inner))
    onChange(snap ? Math.round(v * 4) / 4 : v)
  }
  return (
    <div
      ref={ref}
      className={s.taste}
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label="Taste, brighter to richer"
      aria-valuemin={0}
      aria-valuemax={1}
      aria-valuenow={value}
      data-disabled={disabled || undefined}
      onPointerDown={(e) => {
        if (disabled) return
        ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
        pick(e.clientX, false)
      }}
      onPointerMove={(e) => e.buttons && !disabled && pick(e.clientX, false)}
      onPointerUp={(e) => !disabled && pick(e.clientX, true)}
      onKeyDown={(e) => {
        if (disabled || !onChange) return
        if (e.key === "ArrowLeft") onChange(Math.max(0, Math.round(value * 4 - 1) / 4))
        if (e.key === "ArrowRight") onChange(Math.min(1, Math.round(value * 4 + 1) / 4))
      }}
    >
      {[0, 0.25, 0.5, 0.75, 1].map((v) => (
        <span key={v} className={`${s.tasteStop} ${v === 0.5 ? s.tasteOwn : ""}`} style={{ left: `calc(20px + (100% - 40px) * ${v})` }} />
      ))}
      <motion.span className={s.tasteThumb} initial={false} animate={{ left: `calc(20px + (100% - 40px) * ${value})` }} transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 600, damping: 44 }} />
    </div>
  )
}

/** The coffee in the machine, on Home: its mark, its name, its roaster and dial-in word. A tap opens the coffee sheet */
export function CoffeeRow({ bag, onOpen, locked, pressed }: { bag: Bag; onOpen?: () => void; locked?: boolean; pressed?: boolean }) {
  return (
    <button type="button" className={s.coffeeRow} onClick={onOpen} disabled={locked || !onOpen} data-pressed={pressed || undefined} aria-label={`${bag.name}: the coffee in the machine`}>
      <CoffeeMark bag={bag} size={44} />
      <span className={s.coffeeText}>
        <span className={s.label}>{bag.name}</span>
        <span className={`${s.body} ${s.ink2}`}>
          {bag.roaster} · {bag.dialIn.word}
        </span>
      </span>
      {!locked && onOpen && <ChevronRight className={s.chev} size={20} strokeWidth={1.75} absoluteStrokeWidth aria-hidden />}
    </button>
  )
}

/** A coffee in the coffee sheet: the mark, the name, where it's from and how it's made, and how far it's dialled in */
export function CoffeeCard({ bag }: { bag: Bag }) {
  return (
    <div className={s.coffeeCard}>
      <CoffeeMark bag={bag} size={72} />
      <div className={s.coffeeCardText}>
        <span className={s.title}>{bag.name}</span>
        <span className={`${s.body} ${s.ink2}`}>
          {bag.roaster} · {bag.country}
        </span>
        <span className={`${s.body} ${s.ink2}`}>
          {bag.process} · {bag.altitude}
        </span>
        <span className={`${s.body} ${s.cardNotes}`}>{bag.notes.join(" · ")}</span>
        <span className={s.dial}>
          <Dots n={bag.dialIn.tastings} />
          <span className={s.caption}>
            {bag.dialIn.word} · {bag.leftG} g left
          </span>
        </span>
      </div>
    </div>
  )
}

/** How far the taste calibration has got: three dots, one per tasting */
export function Dots({ n }: { n: number }) {
  return (
    <span className={s.dots} aria-hidden>
      {[0, 1, 2].map((i) => (
        <span key={i} data-on={i < n || undefined} />
      ))}
    </span>
  )
}
