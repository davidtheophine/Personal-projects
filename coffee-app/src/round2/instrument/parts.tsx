import { useRef, useState, type CSSProperties, type ReactNode } from "react"
import { Check, ChevronRight, ChevronsUpDown, type LucideIcon } from "lucide-react"
import type { Bag, BagId } from "../../brew/types"
import type { HomeState } from "../types"
import type { Home } from "../useHome"
import s from "./instrument.module.css"

/**
 * Instrument's parts. Each is one simple Figma element: the status light, the three gauges, the coffee card, the keys,
 * the segmented control (a track with one raised thumb), the stepper and the taste slider.
 */

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ")
const cupsWord = (n: number) => (n === 1 ? "cup" : "cups")

/* ---------- the status light ---------- */

export type Tone = "ready" | "brewing" | "alert" | "off"
/** green: ready (to brew or to pour); blue: working; red: it needs you; unlit: it can't be seen */
export const toneOf = (phase: HomeState): Tone => (phase === "water" ? "alert" : phase === "brewing" ? "brewing" : phase === "offline" ? "off" : "ready")

export function Light({ tone, breathe }: { tone: Tone; breathe?: boolean }) {
  return <span className={s.light} data-tone={tone} data-breathe={breathe || undefined} aria-hidden />
}

/* ---------- the three gauges ---------- */

type Reading = {
  /** 0–1 of the column */
  level: number
  /** 0–1: the line this brew needs */
  need: number
  short: boolean
  figure: string
}
export type Readings = { water: Reading; beans: Reading; carafe: { cups: number; fill: number; figure: string; adjustable: boolean }; dim: boolean; flow: boolean }

/** What the gauges read, from Home's model: the tank (1.5 L), the hopper (300 g) and the carafe (this brew, a cell a cup) */
export function readGauges(home: Home): Readings {
  const { phase, water, beans, cups, volumeMl, preset, progress } = home
  const offline = phase === "offline"
  const checking = phase === "ready" || phase === "water"
  const waterNeed = volumeMl / 1000
  const beansNeed = volumeMl / preset.ratio
  const poured = phase === "brewing" ? progress : phase === "done" ? 1 : 0
  const unit = cupsWord(cups)
  // the shared model takes the water as it pours and the dose as it grinds, and keeps them gone at Ready to pour
  const waterNow = water.now
  const beansNow = beans.now
  return {
    water: {
      level: offline ? 0 : waterNow / water.capacity,
      need: waterNeed / water.capacity,
      short: checking && water.now + 1e-6 < waterNeed,
      figure: offline ? "–.– L" : `${waterNow.toFixed(1)} L`,
    },
    beans: {
      level: offline ? 0 : beansNow / beans.capacity,
      need: beansNeed / beans.capacity,
      short: checking && beans.now + 1e-6 < beansNeed,
      figure: offline ? "–– g" : `${Math.round(beansNow)} g`,
    },
    carafe: {
      cups,
      fill: poured,
      figure: offline ? `– of ${cups} ${unit}` : phase === "brewing" ? `${(progress * cups).toFixed(1)} of ${cups} ${unit}` : `${phase === "done" ? cups : 0} of ${cups} ${unit}`,
      adjustable: checking,
    },
    dim: offline,
    flow: phase === "brewing",
  }
}

function Gauge({ name, figure, fill, cells = 1, short, level = 0, need = 0, adjust, onPress, label }: {
  name: string
  figure: string
  /** 0–1 of the whole column, across its cells */
  fill: number
  cells?: number
  short?: boolean
  level?: number
  need?: number
  adjust?: boolean
  onPress?: () => void
  label?: string
}) {
  const parts = Array.from({ length: cells }, (_, i) => Math.max(0, Math.min(1, fill * cells - i)))
  const body = (
    <>
      <span className={s.well}>
        <span className={s.cells}>
          {parts.map((f, i) => (
            <span key={i} className={s.cell}>
              <span className={s.fill} style={{ height: `${f * 100}%` }} />
              {short && i === 0 && <span className={s.short} style={{ bottom: `${level * 100}%`, height: `${(need - level) * 100}%` }} />}
            </span>
          ))}
          {short && <span className={s.need} style={{ bottom: `${need * 100}%` }} />}
        </span>
      </span>
      <span className={cx(s.tFig, s.gFig)}>
        {figure}
        {adjust && <ChevronsUpDown size={13} strokeWidth={2.25} aria-hidden />}
      </span>
      <span className={cx(s.tCaption, s.gName)}>{name}</span>
    </>
  )
  if (onPress)
    return (
      <button type="button" className={s.gauge} onClick={onPress} aria-label={label}>
        {body}
      </button>
    )
  return <div className={s.gauge}>{body}</div>
}

/** Water, Beans, Carafe: three slim columns in milled wells. The carafe is a cell a cup, so it's also the cups (tap: the brew sheet) */
export function Gauges({ home, onCups, height, className }: { home: Home; onCups?: () => void; height?: number; className?: string }) {
  const r = readGauges(home)
  return (
    <div className={cx(s.gauges, className)} data-dim={r.dim || undefined} data-flow={r.flow || undefined} style={height ? ({ "--gauge-h": `${height}px` } as CSSProperties) : undefined}>
      <Gauge name="Water" figure={r.water.figure} fill={r.water.level} level={r.water.level} need={r.water.need} short={r.water.short} />
      <Gauge name="Beans" figure={r.beans.figure} fill={r.beans.level} level={r.beans.level} need={r.beans.need} short={r.beans.short} />
      <Gauge
        name="Carafe"
        figure={r.carafe.figure}
        fill={r.carafe.fill}
        cells={r.carafe.cups}
        adjust={r.carafe.adjustable && !!onCups}
        onPress={r.carafe.adjustable ? onCups : undefined}
        label={`${r.carafe.cups} ${cupsWord(r.carafe.cups)}: change`}
      />
    </div>
  )
}

/* ---------- the coffee ---------- */

/** The coffee in the machine: one levitating card, no art. Its name, its roaster, one fact (how well it's dialled in) */
export function CoffeeCard({ bag, onOpen }: { bag: Bag; onOpen?: () => void }) {
  return (
    <button type="button" className={s.card} onClick={onOpen} aria-label={`${bag.name}, ${bag.roaster}: your coffees`}>
      <CoffeeText bag={bag} />
      <ChevronRight className={s.trail} size={18} strokeWidth={2} aria-hidden />
    </button>
  )
}

function CoffeeText({ bag }: { bag: Bag }) {
  return (
    <span className={s.cardText}>
      <span className={cx(s.tLabel, s.balance)}>{bag.name}</span>
      <span className={s.tBody}>
        {bag.roaster} · {bag.dialIn.word}
      </span>
    </span>
  )
}

/** His coffees as a pick-one: a track, the coffee in the machine raised in it */
export function CoffeeList({ coffees, current, onPick }: { coffees: Bag[]; current: BagId; onPick?: (id: BagId) => void }) {
  return (
    <div className={s.list} role="radiogroup" aria-label="The coffee in the machine">
      {coffees.map((b) => (
        <button key={b.id} type="button" role="radio" aria-checked={b.id === current} className={s.listRow} onClick={() => onPick?.(b.id)}>
          <CoffeeText bag={b} />
          {b.id === current && <Check size={18} strokeWidth={2.25} aria-hidden />}
        </button>
      ))}
    </div>
  )
}

/* ---------- keys ---------- */

export function Key({ tone = "primary", disabled, pressed, onPress, children }: { tone?: "primary" | "secondary" | "quiet"; disabled?: boolean; pressed?: boolean; onPress?: () => void; children: ReactNode }) {
  return (
    <button type="button" className={s.key} data-tone={tone} data-pressed={pressed || undefined} disabled={disabled} onClick={onPress}>
      {children}
    </button>
  )
}

export function RoundKey({ icon: Icon, label, disabled, pressed, onPress }: { icon: LucideIcon; label: string; disabled?: boolean; pressed?: boolean; onPress?: () => void }) {
  return (
    <button type="button" className={s.round} aria-label={label} data-pressed={pressed || undefined} disabled={disabled} onClick={onPress}>
      <Icon size={16} strokeWidth={2.25} aria-hidden />
    </button>
  )
}

/** One choice among a few: a track with one raised thumb */
export function Segmented<T extends string | number>({ label, options, value, onChange, mono, disabled, pressedThumb }: {
  label: string
  options: { id: T; label: string; sub?: string }[]
  value: T
  onChange?: (id: T) => void
  mono?: boolean
  disabled?: boolean
  /** draw the thumb pressed in (the buttons frame) */
  pressedThumb?: boolean
}) {
  const i = Math.max(0, options.findIndex((o) => o.id === value))
  const tall = options.some((o) => o.sub)
  return (
    <div
      className={s.seg}
      role="radiogroup"
      aria-label={label}
      data-tall={tall || undefined}
      data-disabled={disabled || undefined}
      data-pressed-thumb={pressedThumb || undefined}
      style={{ "--n": options.length, "--i": i } as CSSProperties}
    >
      <span className={s.segThumb} aria-hidden />
      {options.map((o) => (
        <button key={o.id} type="button" role="radio" aria-checked={o.id === value} disabled={disabled} className={s.segOpt} onClick={() => onChange?.(o.id)}>
          <span className={mono ? s.tFig : s.tBody}>{o.label}</span>
          {o.sub && <span className={s.tCaption}>{o.sub}</span>}
        </button>
      ))}
    </div>
  )
}

/** A quiet row: its name, then − value + */
export function StepRow({ label, value, mono, onDown, onUp, atMin, atMax, icons }: {
  label: string
  value: string
  mono?: boolean
  onDown: () => void
  onUp: () => void
  atMin?: boolean
  atMax?: boolean
  icons: { down: LucideIcon; up: LucideIcon }
}) {
  return (
    <div className={s.row}>
      <span className={s.tBody}>{label}</span>
      <span className={s.stepper}>
        <RoundKey icon={icons.down} label={`Lower the ${label.toLowerCase()}`} disabled={atMin} onPress={onDown} />
        <span className={cx(mono ? s.tFig : s.tBody, s.stepVal)} aria-live="polite">
          {value}
        </span>
        <RoundKey icon={icons.up} label={`Raise the ${label.toLowerCase()}`} disabled={atMax} onPress={onUp} />
      </span>
    </div>
  )
}

/** Taste, Brighter ↔ Richer: a milled groove, eleven detents, the coffee's own balance marked, one raised thumb */
export function TasteSlider({ value, onChange }: { value: number; onChange?: (v: number) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const [drag, setDrag] = useState(false)
  const at = (v: number) => `calc(14px + (100% - 28px) * ${v})`
  const set = (clientX: number) => {
    const el = ref.current
    if (!el || !onChange) return
    const r = el.getBoundingClientRect()
    const v = Math.max(0, Math.min(1, (clientX - r.left - 14) / (r.width - 28)))
    onChange(Math.round(v * 10) / 10)
  }
  return (
    <div
      ref={ref}
      className={s.slider}
      role="slider"
      tabIndex={0}
      aria-label="Taste, brighter to richer"
      aria-valuemin={0}
      aria-valuemax={1}
      aria-valuenow={value}
      data-drag={drag || undefined}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        setDrag(true)
        set(e.clientX)
      }}
      onPointerMove={(e) => drag && set(e.clientX)}
      onPointerUp={() => setDrag(false)}
      onPointerCancel={() => setDrag(false)}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          e.preventDefault()
          onChange?.(Math.max(0, Math.min(1, Math.round((value + (e.key === "ArrowRight" ? 0.1 : -0.1)) * 10) / 10)))
        }
      }}
    >
      <span className={s.groove} aria-hidden />
      {Array.from({ length: 11 }, (_, k) => (
        <span key={k} className={s.tick} data-own={k === 5 || undefined} style={{ left: at(k / 10) }} aria-hidden />
      ))}
      <span className={s.thumb} style={{ left: at(value) }} aria-hidden />
    </div>
  )
}
