import { useRef, type CSSProperties, type ReactNode } from "react"
import { Check, Minus, Plus, X } from "lucide-react"
import type { Bag } from "../../brew/types"
import { DEEP, coffeeVars } from "./theme"
import s from "./studio.module.css"

/** Studio's parts: the coffee card (the main element), the tactile buttons, the stepper, the segmented control */

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ")
const clamp = (x: number) => Math.max(0, Math.min(1, x))
const UI_INK = "#141414"

export type CardMode = "ready" | "water" | "brewing" | "done" | "offline"

/**
 * The coffee in the machine, as one lifted card in its label colour, carrying the machine's state:
 * ready, at rest · brewing, its deeper tone rises (fill) · done, full · water, only the part the tank covers is
 * there (cover) and the shortfall is a dashed red outline · offline, flat and grey.
 * Its type takes the ink that reads on each tone: drawn once per ink, each masked to its zone.
 */
export function CoffeeCard({ bag, mode, fill = 0, cover = 1, lines, w = 354, h = 388, onPress, disabled, pressed, live, label }: {
  bag: Bag
  mode: CardMode
  /** brewing: how far the brew is, 0–1 */
  fill?: number
  /** water: how much of this brew the tank covers, 0–1 */
  cover?: number
  /** the lines under the name (the roaster, a fact) */
  lines: string[]
  w?: number
  h?: number
  onPress?: () => void
  disabled?: boolean
  /** drawn pressed (frames) */
  pressed?: boolean
  /** the level follows a running brew frame by frame (no easing) */
  live?: boolean
  label?: string
}) {
  const off = mode === "offline"
  const f = mode === "done" ? 1 : mode === "brewing" ? clamp(fill) : 0
  const c = mode === "water" ? clamp(cover) : 1
  const ink = off ? "var(--ink-2)" : bag.label.ink
  const deepInk = DEEP[bag.id].ink
  const splitDeep = !off && deepInk !== bag.label.ink
  const splitGhost = !off && UI_INK !== bag.label.ink
  const zones = [
    { ink, top: splitGhost ? 1 - c : 0, bottom: splitDeep ? f : 0 },
    ...(splitDeep ? [{ ink: deepInk, top: 1 - f, bottom: 0 }] : []),
    ...(splitGhost ? [{ ink: UI_INK, top: 0, bottom: c }] : []),
  ]
  const text = (
    <>
      <span className={cx(s.tName, s.cardName)}>{bag.name}</span>
      {lines.map((l) => (
        <span key={l} className={cx(s.tBody, s.cardLine)}>{l}</span>
      ))}
    </>
  )
  const R = 28
  return (
    <button
      type="button"
      className={cx(s.card, s[`card_${mode}`], pressed && s.isPressed, live && s.live)}
      style={{ ...coffeeVars(bag), width: w, height: h, "--fill": f, "--cover": c } as CSSProperties}
      onClick={onPress}
      disabled={disabled || !onPress}
      aria-label={label ?? `${bag.name}, ${bag.roaster}`}
    >
      {mode === "water" && (
        <svg className={s.ghost} width={w} height={h} aria-hidden>
          <rect x={0.75} y={0.75} width={w - 1.5} height={h - 1.5} rx={R - 0.75} />
        </svg>
      )}
      <span className={cx(s.solid, c >= 1 && s.whole)} aria-hidden>
        <span className={s.level} />
      </span>
      {zones.map((z, i) => (
        <span key={i} className={s.cardInk} style={{ color: z.ink, clipPath: `inset(${(z.top * 100).toFixed(3)}% 0 ${(z.bottom * 100).toFixed(3)}% 0)` }} aria-hidden>
          {text}
        </span>
      ))}
    </button>
  )
}

/** The pill: primary (ink, once per screen), secondary (white), each raised; pressed in when pressed or busy */
export function Pill({ kind = "primary", children, onClick, disabled, pressed, busy, wide, small, className }: {
  kind?: "primary" | "secondary"
  children: ReactNode
  onClick?: () => void
  disabled?: boolean
  pressed?: boolean
  /** working (Connecting…): stays pressed in, locked */
  busy?: boolean
  wide?: boolean
  small?: boolean
  className?: string
}) {
  return (
    <button
      type="button"
      className={cx(s.pill, s[kind], wide && s.wide, small && s.small, pressed && s.isPressed, busy && s.isBusy, disabled && !busy && s.isOff, className)}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      onClick={onClick}
    >
      {children}
    </button>
  )
}

const ICONS = { minus: Minus, plus: Plus, close: X }

/** A round tactile button: white and raised; glass on the dark camera */
export function Round({ icon, size = 48, onClick, disabled, pressed, label, glass, className }: {
  icon: keyof typeof ICONS
  size?: number
  onClick?: () => void
  disabled?: boolean
  pressed?: boolean
  label: string
  glass?: boolean
  className?: string
}) {
  const Icon = ICONS[icon]
  return (
    <button type="button" aria-label={label} className={cx(s.round, glass && s.glass, pressed && s.isPressed, className)} style={{ width: size, height: size }} disabled={disabled} onClick={onClick}>
      <Icon size={size >= 44 ? 20 : 16} strokeWidth={2} absoluteStrokeWidth />
    </button>
  )
}

/** The cups: − n cups +, round tactile buttons; a tap on the number opens the brew sheet (onValue) */
export function Stepper({ value, sub, onMinus, onPlus, atMin, atMax, locked, onValue, pressed, size = 48, what = "cups" }: {
  value: ReactNode
  sub?: ReactNode
  onMinus?: () => void
  onPlus?: () => void
  atMin?: boolean
  atMax?: boolean
  /** while it brews: shown, not changeable */
  locked?: boolean
  onValue?: () => void
  pressed?: "minus" | "plus"
  size?: number
  what?: string
}) {
  return (
    <div className={cx(s.stepper, locked && s.stepLocked)}>
      <Round icon="minus" size={size} label={`Fewer ${what}`} disabled={locked || atMin} pressed={pressed === "minus"} onClick={onMinus} />
      <button type="button" className={s.stepValue} disabled={locked || !onValue} onClick={onValue} aria-label={onValue ? "Cups and amount" : undefined}>
        <span className={s.tName}>{value}</span>
        {sub && <span className={cx(s.tCaption, s.stepSub)}>{sub}</span>}
      </button>
      <Round icon="plus" size={size} label={`More ${what}`} disabled={locked || atMax} pressed={pressed === "plus"} onClick={onPlus} />
    </div>
  )
}

/** One choice among a few: a pressed-in track with one raised thumb that slides to the pick */
export function Segmented({ options, value, onChange, disabled, pressed, label }: {
  options: { id: string; label: string; sub?: string }[]
  value: string
  onChange?: (id: string) => void
  disabled?: boolean
  /** drawn with the thumb pressed in (frames) */
  pressed?: boolean
  label: string
}) {
  const i = Math.max(0, options.findIndex((o) => o.id === value))
  return (
    <div role="radiogroup" aria-label={label} className={cx(s.seg, disabled && s.segOff, options.some((o) => o.sub) && s.segTall)} style={{ "--n": options.length, "--i": i } as CSSProperties}>
      <span className={cx(s.segThumb, pressed && s.isPressed)} aria-hidden />
      {options.map((o) => (
        <button key={o.id} type="button" role="radio" aria-checked={o.id === value} className={s.segItem} disabled={disabled} onClick={() => onChange?.(o.id)}>
          <span className={s.tLabel}>{o.label}</span>
          {o.sub && <span className={cx(s.tCaption, s.segSub)}>{o.sub}</span>}
        </button>
      ))}
    </div>
  )
}

/** Taste, Brighter ↔ Richer: a pressed-in track, a matte raised thumb; the notch is the coffee's own balance */
export function Taste({ value, onChange, disabled }: { value: number; onChange?: (v: number) => void; disabled?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const set = (x: number) => {
    const r = ref.current?.getBoundingClientRect()
    if (!r || !onChange) return
    const v = clamp((x - r.left - 16) / (r.width - 32))
    onChange(Math.round(v * 20) / 20)
  }
  const lo = Math.min(value, 0.5)
  const hi = Math.max(value, 0.5)
  return (
    <div
      ref={ref}
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label="Taste"
      aria-valuemin={0}
      aria-valuemax={1}
      aria-valuenow={value}
      aria-disabled={disabled || undefined}
      className={s.taste}
      style={{ "--v": value, "--lo": lo, "--hi": hi } as CSSProperties}
      onPointerDown={(e) => {
        if (disabled) return
        ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
        set(e.clientX)
      }}
      onPointerMove={(e) => e.buttons && !disabled && set(e.clientX)}
      onKeyDown={(e) => {
        if (disabled || !onChange) return
        if (e.key === "ArrowLeft") onChange(clamp(Math.round((value - 0.05) * 20) / 20))
        if (e.key === "ArrowRight") onChange(clamp(Math.round((value + 0.05) * 20) / 20))
      }}
    >
      <span className={s.tasteTrack} />
      <span className={s.tasteFill} />
      <span className={s.tasteNotch} />
      <span className={s.tasteThumb} />
    </div>
  )
}

/** A coffee as a flat rounded swatch in its label colour (the bag, nothing more) */
export function Swatch({ bag, w = 40, h = 52 }: { bag: Bag; w?: number; h?: number }) {
  return <span className={s.swatch} style={{ background: bag.label.colour, width: w, height: h }} aria-hidden />
}

/** A coffee in the coffee sheet: its swatch, name and roaster; a check on the one in the machine */
export function CoffeeRow({ bag, current, onPress, pressed }: { bag: Bag; current?: boolean; onPress?: () => void; pressed?: boolean }) {
  return (
    <button type="button" className={cx(s.crow, pressed && s.isPressed)} disabled={current || !onPress} onClick={onPress} aria-current={current || undefined} aria-label={current ? `${bag.name}, in the machine` : `Put ${bag.name} in`}>
      <Swatch bag={bag} />
      <span className={s.crowText}>
        <span className={cx(s.tLabel, s.crowName)}>{bag.name}</span>
        <span className={cx(s.tBody, s.crowLine)}>{bag.roaster}</span>
      </span>
      <span className={cx(s.crowEnd, current && s.crowOn)}>{current ? <Check size={20} strokeWidth={2.25} absoluteStrokeWidth /> : null}</span>
    </button>
  )
}

/** A number of the preset, as a quiet row: its name, then − value + */
export function PresetRow({ label, value, onMinus, onPlus, atMin, atMax, minus = "Less", plus = "More" }: {
  label: string
  value: ReactNode
  onMinus?: () => void
  onPlus?: () => void
  atMin?: boolean
  atMax?: boolean
  minus?: string
  plus?: string
}) {
  return (
    <div className={s.prow}>
      <span className={cx(s.tBody, s.prowLabel)}>{label}</span>
      <span className={s.prowCtl}>
        <Round icon="minus" size={36} label={`${minus} (${label})`} disabled={atMin} onClick={onMinus} />
        <span className={cx(s.tLabel, s.prowValue)}>{value}</span>
        <Round icon="plus" size={36} label={`${plus} (${label})`} disabled={atMax} onClick={onPlus} />
      </span>
    </div>
  )
}
