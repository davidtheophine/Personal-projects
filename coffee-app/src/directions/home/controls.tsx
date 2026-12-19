import { useRef, useState, type ReactNode } from "react"
import { motion, useReducedMotion } from "motion/react"
import type { Bag, Brew } from "../../brew/types"
import { ATTN, brewColour, DialIn, Disc, Glyph, Pouch, RUBY } from "./art"
import { Machine } from "./machine"
import { Glass } from "./glass"
import s from "./home.module.css"

/** Apple's springs, as response/damping → stiffness/damping (mass 1) */
export const SPRING = {
  press: { type: "spring", stiffness: 987, damping: 63 },
  default: { type: "spring", stiffness: 322, damping: 36 },
  sheet: { type: "spring", stiffness: 224, damping: 26 },
  fill: { type: "spring", stiffness: 632, damping: 50 },
} as const

/* ---------- the tall strength pill: a light's brightness, filled with the coffee ---------- */
const STOPS = [0, 0.25, 0.5, 0.75, 1]
const fillOf = (v: number) => 0.2 + v * 0.8

export function StrengthPill({
  value,
  onChange,
  w = 132,
  h = 330,
  still,
  held,
}: {
  value: number
  onChange?: (v: number) => void
  w?: number
  h?: number
  still?: boolean
  /** drawn as if a finger is on it (for the board) */
  held?: boolean
}) {
  const reduce = useReducedMotion()
  const drag = useRef<{ y: number; v: number; id: number } | null>(null)
  const [dragging, setDragging] = useState(false)
  const set = (v: number) => onChange?.(Math.max(0, Math.min(1, v)))
  const on = dragging || held
  return (
    <motion.div
      className={s.pill}
      style={{ width: w, height: h, borderRadius: Math.min(44, w / 3) }}
      initial={false}
      animate={{ scale: on ? 1.03 : 1 }}
      transition={still || reduce ? { duration: 0 } : SPRING.default}
      role="slider"
      aria-label="Taste, brighter to richer"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(value * 100)}
      tabIndex={0}
      onKeyDown={(e) => {
        const i = STOPS.findIndex((x) => Math.abs(x - value) < 0.13)
        if (e.key === "ArrowUp") set(STOPS[Math.min(4, i + 1)])
        if (e.key === "ArrowDown") set(STOPS[Math.max(0, i - 1)])
      }}
      onPointerDown={(e) => {
        ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
        drag.current = { y: e.clientY, v: value, id: e.pointerId }
        setDragging(true)
      }}
      onPointerMove={(e) => {
        const d = drag.current
        if (!d) return
        // 1:1, relative to where the finger landed (drag anywhere, as Home's lights)
        const scale = (e.currentTarget as HTMLElement).getBoundingClientRect().height / h
        set(d.v + (d.y - e.clientY) / scale / (h * 0.8))
      }}
      onPointerUp={() => {
        drag.current = null
        setDragging(false)
        // settle on the nearest word
        set(STOPS.reduce((a, b) => (Math.abs(b - value) < Math.abs(a - value) ? b : a)))
      }}
      onPointerCancel={() => {
        drag.current = null
        setDragging(false)
      }}
    >
      <motion.div
        className={s.pillFill}
        initial={false}
        animate={{ height: `${fillOf(value) * 100}%`, backgroundColor: brewColour(value) }}
        transition={still || reduce ? { duration: 0 } : dragging ? { duration: 0 } : SPRING.fill}
      >
        <span className={s.pillSurface} />
        <Glyph name="bean" size={Math.round(w * 0.2)} color="rgba(255,255,255,.9)" style={{ position: "absolute", left: "50%", bottom: w * 0.16, transform: "translateX(-50%)" }} />
      </motion.div>
      <motion.span className={s.pillHeld} initial={false} animate={{ opacity: on ? 1 : 0 }} transition={{ duration: 0.12 }} />
    </motion.div>
  )
}

/* ---------- cups: one round button per cup, never a slider ---------- */
export function Cups({ cups, onCups, water, size = 58, pressed }: { cups: number; onCups?: (n: number) => void; water: number; size?: number; pressed?: number }) {
  return (
    <div className={s.cups} style={{ gridTemplateColumns: `repeat(4, ${size}px)` }} role="radiogroup" aria-label="Cups">
      {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => {
        const short = n > water
        const on = n === cups
        return (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={on}
            className={`${s.cup} ${on ? s.cupOn : ""} ${short && !on ? s.cupShort : ""} ${pressed === n ? s.isPressed : ""}`}
            style={{ width: size, height: size }}
            onClick={() => onCups?.(n)}
          >
            {n}
            {short && <Glyph name="drop" size={9} color={on ? "#fff" : ATTN} style={{ position: "absolute", bottom: size * 0.14, left: "50%", transform: "translateX(-50%)" }} />}
          </button>
        )
      })}
    </div>
  )
}

/* ---------- buttons ---------- */
/** The one primary: ruby glass, prominent. Once per screen */
/** Can't brew? It says why, in its own place, so nothing else moves */
export function BrewButton({ label, onClick, disabled, reason, pressed, w = 290, h = 56 }: { label: string; onClick?: () => void; disabled?: boolean; reason?: string | null; pressed?: boolean; w?: number | string; h?: number }) {
  return (
    <button type="button" className={`${s.primary} ${disabled ? s.primaryOff : ""} ${pressed ? s.isPressed : ""}`} style={{ width: w, height: h }} onClick={disabled ? undefined : onClick} aria-disabled={disabled}>
      {disabled && reason ? (
        <>
          <Glyph name="drop" size={16} color={ATTN} />
          {reason}
        </>
      ) : (
        label
      )}
    </button>
  )
}

export function GlassCircle({ glyph, size = 44, onClick, label, tone = "regular", pressed }: { glyph: Parameters<typeof Glyph>[0]["name"]; size?: number; onClick?: () => void; label: string; tone?: "regular" | "clear" | "dark"; pressed?: boolean }) {
  return (
    <Glass as="button" w={size} h={size} tone={tone} className={`${s.glassBtn} ${pressed ? s.isPressed : ""}`} onClick={onClick} aria-label={label} type="button">
      <Glyph name={glyph} size={Math.round(size * 0.45)} color={tone === "dark" ? "#fff" : "#000"} />
    </Glass>
  )
}

export function Toggle({ on }: { on: boolean }) {
  return (
    <span className={`${s.toggle} ${on ? s.toggleOn : ""}`} role="switch" aria-checked={on}>
      <i />
    </span>
  )
}

/* ---------- levels: Home's status pills, the machine's vitals ---------- */
export function LevelPills({ brew, onRefill }: { brew: Brew; onRefill?: () => void }) {
  const m = brew.machine
  const waterLow = m.water.low || !!brew.blocked
  return (
    <div className={s.pills}>
      <LevelPill glyph="drop" name="Water" value={waterLow ? (m.water.cups === 0 ? "Under a cup" : `Low · ${m.water.cups} cup${m.water.cups === 1 ? "" : "s"}`) : `${m.water.cups} cups`} attention={waterLow} onClick={waterLow ? onRefill : undefined} />
      <LevelPill glyph="bean" name="Beans" value={m.beans.low ? `Low · ${m.beans.cups}` : `${m.beans.cups} cups`} attention={m.beans.low} />
      <LevelPill glyph="care" name="Descale" value={m.descaleInDays <= 0 ? "Now" : `In ${m.descaleInDays} days`} attention={m.descaleInDays <= 0} />
    </div>
  )
}

export function LevelPill({ glyph, name, value, attention, onClick }: { glyph: "drop" | "bean" | "care"; name: string; value: string; attention?: boolean; onClick?: () => void }) {
  return (
    <button type="button" className={`${s.levelPill} ${attention ? s.levelAttn : ""}`} onClick={onClick}>
      <span className={s.levelIcon} style={{ background: attention ? ATTN : "transparent" }}>
        <Glyph name={glyph} size={attention ? 15 : 20} color={attention ? "#fff" : "rgba(60,60,67,.6)"} />
      </span>
      <span className={s.levelText}>
        <b>{name}</b>
        <span style={{ color: attention ? ATTN : undefined }}>{value}</span>
      </span>
    </button>
  )
}

/* ---------- the room tile: Ondo in the Kitchen, on or off by its material ---------- */
export function RoomTile({ brew, onOpen, compact }: { brew: Brew; bag?: Bag; onOpen?: () => void; compact?: boolean }) {
  const { phase } = brew
  const m = brew.machine
  const on = phase === "brewing" || phase === "done" || phase === "ready" || !!brew.blocked
  const asleep = phase === "scheduled"
  const mode = brew.blocked ? "attention" : phase === "brewing" ? "brewing" : phase === "done" ? "done" : asleep ? "off" : "ready"
  const state = brew.blocked
    ? "Needs water"
    : phase === "brewing"
      ? brew.stageDetail
      : phase === "done"
        ? `Ready to pour · ${brew.cups} cups`
        : asleep
          ? `Off · brews at ${m.schedule.time}`
          : `Ready · ${brew.cups} cups`
  const hero = phase === "brewing" ? brew.timeLeft : null
  const heroColour = phase === "brewing" ? RUBY : "#000"
  if (compact) {
    return (
      <button type="button" className={`${s.tileSmall} ${asleep ? s.tileOff : s.tileOn}`} onClick={onOpen}>
        <Disc size={36} mode={mode} progress={brew.progress} />
        <span className={s.tileSmallText}>
          <b>Ondo</b>
          <span>{phase === "brewing" ? `${brew.timeLeft} left` : brew.blocked ? "Needs water" : asleep ? "Off" : "Ready"}</span>
        </span>
      </button>
    )
  }
  return (
    <motion.button type="button" layout={false} className={`${s.tile} ${on && !asleep ? s.tileOn : s.tileOff}`} onClick={onOpen} aria-label="Ondo, taste and cups">
      <span className={s.tileTop}>
        <Disc size={44} mode={mode} progress={brew.progress} />
      </span>
      <span className={s.tileFoot}>
        {hero && (
          <span className={s.hero} style={{ color: heroColour }}>
            {hero}
          </span>
        )}
        <b className={s.tileName}>Ondo</b>
        <span className={s.tileState} style={{ color: brew.blocked ? ATTN : undefined }}>
          {state}
        </span>
      </span>
      <span className={s.tileMachine}>
        <Machine
          width={104}
          water={Math.min(1, m.water.now / m.water.capacity)}
          beans={Math.min(1, m.beans.now / m.beans.capacity)}
          carafe={phase === "brewing" ? brew.progress * (brew.cups / 8) : phase === "done" ? brew.cups / 8 : 0}
          ring={brew.blocked ? "attention" : phase === "brewing" || phase === "done" ? "lit" : "off"}
          progress={phase === "done" ? 1 : brew.progress}
          strength={brew.strength}
        />
      </span>
    </motion.button>
  )
}

/* ---------- the bag in the hopper ---------- */
export function BagCard({ bag, cupsLeft }: { bag: Bag; cupsLeft?: number }) {
  const cups = cupsLeft ?? Math.floor(bag.leftG / 15)
  return (
    <button type="button" className={s.bag}>
      <span className={s.bagArt}>
        <Pouch bag={bag} width={72} />
      </span>
      <span className={s.bagText}>
        <b className={s.bagName}>{bag.name}</b>
        <span className={s.bagBy}>
          {bag.roaster} · {bag.country}
        </span>
        <span className={s.bagNotes}>{bag.notes.join(", ")}</span>
        <span className={s.bagFoot}>
          <DialIn bag={bag} />
          <span className={s.bagLeft}>
            {bag.leftG} g · {cups} cups
          </span>
        </span>
      </span>
      <Glyph name="chevron" size={16} color="rgba(60,60,67,.3)" style={{ alignSelf: "center", flex: "none" }} />
    </button>
  )
}

/* ---------- the schedule, Home's way: time first, then what, a switch on the right ---------- */
export function ScheduleRow({ brew, on }: { brew: Brew; on: boolean }) {
  const sc = brew.machine.schedule
  return (
    <div className={s.schedule}>
      <span className={s.scheduleTime}>{sc.time}</span>
      <span className={s.scheduleText}>
        <b>{sc.label}</b>
        <span>{on ? `${sc.cups} cups · ${sc.inText}` : `${sc.cups} cups · weekdays`}</span>
      </span>
      <Toggle on={on} />
    </div>
  )
}

/* ---------- section heads ---------- */
export function SectionHead({ children }: { children: ReactNode }) {
  return (
    <h2 className={s.sectionHead}>
      {children}
      <Glyph name="chevron" size={18} color="rgba(60,60,67,.3)" />
    </h2>
  )
}
