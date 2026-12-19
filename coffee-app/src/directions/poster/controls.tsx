import { motion, useReducedMotion } from "motion/react"
import { useRef, type ReactNode } from "react"
import type { Bag, Machine } from "../../brew/types"
import { Grain } from "./Art"
import { Motif } from "./Motif"
import { MODES, SPRING } from "./tokens"
import s from "./poster.module.css"

/** The status bar in the side's ink */
export function StatusBar() {
  return (
    <div className={s.status} aria-hidden>
      <span className={s.statusTime}>9:41</span>
      <span className={s.statusLevels} />
    </div>
  )
}

/** The Brew pill: solid ink, its label knocked out in the ground colour. Used once per screen. `force` pins a state for the board */
export function Pill({ children, onClick, disabled, force, wide = true }: { children: ReactNode; onClick?: () => void; disabled?: boolean; force?: "pressed"; wide?: boolean }) {
  const reduce = useReducedMotion()
  if (disabled)
    return (
      <button type="button" className={`${s.pill} ${s.pillOff}`} aria-disabled disabled style={wide ? undefined : { flex: "none" }}>
        <span className={s.hatch} aria-hidden />
        <span className={s.pillOffLabel}>{children}</span>
      </button>
    )
  return (
    <motion.button
      type="button"
      className={s.pill}
      onClick={onClick}
      style={wide ? undefined : { flex: "none" }}
      animate={force === "pressed" ? { scale: 0.97 } : undefined}
      whileTap={reduce ? undefined : { scale: 0.97 }}
      transition={SPRING.press}
    >
      <Grain />
      <span className={s.pillLabel}>{children}</span>
    </motion.button>
  )
}

/** Outline pill: the secondary action (Stop, the taste chips). Pressed fills with the 14% screen */
export function OutlinePill({ children, onClick, small, force, grow }: { children: ReactNode; onClick?: () => void; small?: boolean; force?: "pressed"; grow?: boolean }) {
  const reduce = useReducedMotion()
  return (
    <motion.button
      type="button"
      className={`${s.outline} ${small ? s.outlineSmall : ""} ${force === "pressed" ? s.isPressed : ""}`}
      onClick={onClick}
      style={grow ? { flex: 1 } : undefined}
      whileTap={reduce ? undefined : { scale: 0.97 }}
      transition={SPRING.press}
    >
      {children}
    </motion.button>
  )
}

/** A round outline button with a glyph (Adjust, close) */
export function RoundButton({ label, glyph, size = 60, onClick }: { label: string; glyph: "adjust" | "close"; size?: number; onClick?: () => void }) {
  const reduce = useReducedMotion()
  return (
    <motion.button type="button" aria-label={label} className={s.round} style={{ width: size, height: size }} onClick={onClick} whileTap={reduce ? undefined : { scale: 0.94 }} transition={SPRING.press}>
      {glyph === "adjust" ? (
        <svg width="26" height="26" viewBox="0 0 26 26" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden>
          <path d="M3 8h20M3 18h20" />
          <circle cx="9" cy="8" r="3.25" fill="var(--ground)" />
          <circle cx="17" cy="18" r="3.25" fill="var(--ground)" />
        </svg>
      ) : (
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden>
          <path d="M3 3l10 10M13 3L3 13" />
        </svg>
      )}
    </motion.button>
  )
}

/** Water, beans and the bag's dial-in, on one rule. Low shows a solid tag; low water is a button that fills (the prototype's sensor) */
export function Levels({ machine, bag, onFill }: { machine: Machine; bag: Bag; onFill?: () => void }) {
  const w = machine.water
  const b = machine.beans
  const cups = (n: number) => `${n} ${n === 1 ? "cup" : "cups"}`
  return (
    <div className={s.levels}>
      {w.low ? (
        <button type="button" className={`${s.level} ${s.levelButton}`} onClick={onFill}>
          <span className={s.levelName}>Water</span>
          <span className={s.levelValue}>
            {cups(w.cups)} <span className={s.tag}>Low</span>
          </span>
          <span className={s.levelAction}>Tap when filled</span>
        </button>
      ) : (
        <div className={s.level}>
          <span className={s.levelName}>Water</span>
          <span className={s.levelValue}>{cups(w.cups)}</span>
        </div>
      )}
      <div className={s.level}>
        <span className={s.levelName}>Beans</span>
        <span className={s.levelValue}>
          {cups(b.cups)} {b.low && <span className={s.tag}>Low</span>}
        </span>
      </div>
      <div className={s.level}>
        <span className={s.levelName}>Taste</span>
        <span className={s.levelValue}>{bag.dialIn.word}</span>
      </div>
    </div>
  )
}

/** Cups, 1–8: the big numeral, and a row of the bag's motif, printed solid up to the count and screened after it */
export function Cups({ bag, cups, onCups }: { bag: Bag; cups: number; onCups?: (n: number) => void }) {
  const kind = MODES[bag.id].motif
  const reduce = useReducedMotion()
  return (
    <div className={s.cups}>
      <div className={s.cupsHead}>
        <motion.span key={cups} className={s.cupsFigure} initial={reduce ? false : { y: 8, opacity: 0.4 }} animate={{ y: 0, opacity: 1 }} transition={SPRING.value}>
          {cups}
        </motion.span>
        <span className={s.cupsWords}>
          <span className={s.lead}>{cups === 1 ? "cup" : "cups"}</span>
          <span className={s.body}>{cups === 8 ? "a full carafe" : "of 8"}</span>
        </span>
      </div>
      <div className={s.cupsRow} role="radiogroup" aria-label="Cups">
        {Array.from({ length: 8 }, (_, i) => (
          <button key={i} type="button" role="radio" aria-checked={i + 1 === cups} aria-label={`${i + 1} ${i ? "cups" : "cup"}`} className={s.cupMark} onClick={() => onCups?.(i + 1)}>
            <Motif kind={kind} size={36} look={i < cups ? "print" : "line"} />
          </button>
        ))}
      </div>
    </div>
  )
}

/** Taste, Brighter ↔ Richer: the word, then a ruler whose ticks lengthen toward the pin. Drag or tap anywhere on it */
export function Taste({ strength, word, onStrength, width = 362 }: { strength: number; word: string; onStrength?: (v: number) => void; width?: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const N = 31
  const at = strength * (N - 1)
  const set = (x: number) => {
    const r = ref.current?.getBoundingClientRect()
    if (!r || !onStrength) return
    onStrength(Math.max(0, Math.min(1, (x - r.left) / r.width)))
  }
  return (
    <div className={s.taste}>
      <div className={s.tasteWord}>{word}</div>
      <div
        ref={ref}
        className={s.ruler}
        style={{ width }}
        role="slider"
        aria-label="Taste"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(strength * 100)}
        aria-valuetext={word}
        tabIndex={0}
        onPointerDown={(e) => {
          ;(e.target as HTMLElement).setPointerCapture?.(e.pointerId)
          set(e.clientX)
        }}
        onPointerMove={(e) => e.buttons && set(e.clientX)}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") onStrength?.(Math.max(0, strength - 0.05))
          if (e.key === "ArrowRight") onStrength?.(Math.min(1, strength + 0.05))
        }}
      >
        {Array.from({ length: N }, (_, i) => {
          const d = Math.abs(i - at)
          const h = 8 + (d < 5 ? 20 * Math.cos((d / 5) * (Math.PI / 2)) : 0)
          return <span key={i} className={s.tick} style={{ left: (i / (N - 1)) * width, height: h }} />
        })}
        <span className={s.pin} style={{ left: strength * width }} />
      </div>
      <div className={s.rulerEnds} style={{ width }}>
        <span>Brighter</span>
        <span>Richer</span>
      </div>
    </div>
  )
}
