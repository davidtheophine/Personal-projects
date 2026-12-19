import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { useEffect, useRef, type CSSProperties, type ReactNode } from "react"
import type { Bag } from "../../brew/types"
import s from "./number.module.css"

/** The number's parts: the rolling figure, the word, the pill, the tab pill, the levels, the keypad, the taste scale */

const hex = (h: string) => {
  const n = parseInt(h.slice(1), 16)
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`
}

/** A surface's variables: paper (white, near-black ink) or the bag's label (its colour, its ink) */
export function surface(bag: Bag, onLabel = false): Record<string, string> {
  return {
    "--label": bag.label.colour,
    "--label-ink": bag.label.ink,
    "--ground": onLabel ? bag.label.colour : "#ffffff",
    "--ink-rgb": onLabel ? hex(bag.label.ink) : "10 10 10",
    // on the label, a tint of the ink turns muddy (black on yellow reads olive): quiet text keeps the full ink
    ...(onLabel ? { "--ink-2": bag.label.ink, "--ink-3": bag.label.ink } : {}),
  }
}

export const ROLL = { type: "spring", stiffness: 420, damping: 34, mass: 1 } as const
export const PRESS = { type: "spring", stiffness: 700, damping: 40 } as const
const STAGGER = 0.04

const digitsOf = (v: string) => Number(v.replace(/\D/g, "") || 0)

/**
 * The figure: every character in its own window, and a changed one rolls to its new value (up when the figure grows,
 * down when it falls), staggered left to right. Figma: Motion text stagger, per letter, on a figure variable.
 */
export function Roll({ value, className, style }: { value: string; className?: string; style?: CSSProperties }) {
  const reduce = useReducedMotion()
  const prev = useRef(value)
  const dir = digitsOf(value) >= digitsOf(prev.current) ? 1 : -1
  useEffect(() => {
    prev.current = value
  }, [value])
  const chars = value.split("")
  return (
    <span className={`${s.roll} ${className ?? ""}`} style={style} role="text" aria-label={value}>
      {chars.map((c, i) => (
        <Slot key={chars.length - i} char={c} index={i} dir={dir} reduce={!!reduce} />
      ))}
    </span>
  )
}

/** One character's window. A character that changes faster than it can roll (a seconds digit at the prototype's
 * speed) swaps in place, so the figure never shows an empty window mid-roll */
function Slot({ char, index, dir, reduce }: { char: string; index: number; dir: number; reduce: boolean }) {
  const last = useRef({ char, at: 0 })
  const now = typeof performance !== "undefined" ? performance.now() : 0
  const changed = last.current.char !== char
  const fast = changed && now - last.current.at < 320
  if (changed) last.current = { char, at: now }
  return (
    <span className={s.slot} aria-hidden>
      <span className={s.sizer}>{char}</span>
      {fast ? (
        <span className={s.glyph}>{char}</span>
      ) : (
        <AnimatePresence initial={false} custom={dir}>
          <motion.span
            key={char}
            className={s.glyph}
            custom={dir}
            variants={
              reduce
                ? { enter: { opacity: 0 }, center: { opacity: 1 }, exit: { opacity: 0 } }
                : {
                    enter: (d: number) => ({ y: d > 0 ? "62%" : "-62%", opacity: 0 }),
                    center: { y: "0%", opacity: 1 },
                    exit: (d: number) => ({ y: d > 0 ? "-62%" : "62%", opacity: 0 }),
                  }
            }
            initial="enter"
            animate="center"
            exit="exit"
            transition={reduce ? { duration: 0.16 } : { ...ROLL, delay: index * STAGGER, opacity: { duration: 0.18, delay: index * STAGGER } }}
          >
            {char}
          </motion.span>
        </AnimatePresence>
      )}
    </span>
  )
}

/** The word: when it changes, its letters arrive one after another from just below; the old word fades */
export function Word({ text, className }: { text: string; className?: string }) {
  const reduce = useReducedMotion()
  return (
    <span className={`${s.wordRoll} ${className ?? ""}`}>
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span key={text} className={s.wordInner} exit={{ opacity: 0, transition: { duration: 0.12, ease: "easeIn" } }}>
          {text.split("").map((ch, i) => (
            <motion.span
              key={i}
              className={s.letter}
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: "0.45em" }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: reduce ? 0.16 : 0.26, ease: [0.2, 0.8, 0.2, 1], delay: reduce ? 0 : i * 0.014 }}
            >
              {ch === " " ? " " : ch}
            </motion.span>
          ))}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}

/** The bag's name printed on its roaster's label colour: the one hue on a screen */
export function Label({ bag, className }: { bag: Bag; className?: string }) {
  return (
    <span className={`${s.label} ${className ?? ""}`} style={{ background: bag.label.colour, color: bag.label.ink }}>
      {bag.name}
    </span>
  )
}

type PillKind = "primary" | "quiet" | "off"
/** The pill: primary (ink, once per screen), quiet (the ground a step darker) or off (grey, its reason beside it) */
export function Pill({ kind = "primary", children, onClick, className, pressed }: { kind?: PillKind; children: ReactNode; onClick?: () => void; className?: string; pressed?: boolean }) {
  const cls = kind === "primary" ? s.pillPrimary : kind === "quiet" ? s.pillQuiet : s.pillOff
  return (
    <motion.button
      type="button"
      className={`${s.pill} ${cls} ${className ?? ""}`}
      onClick={kind === "off" ? undefined : onClick}
      aria-disabled={kind === "off" || undefined}
      whileTap={kind === "off" ? undefined : { scale: 0.97 }}
      animate={pressed ? { scale: 0.97 } : undefined}
      transition={PRESS}
    >
      {children}
    </motion.button>
  )
}

/** A 44 round button with one line icon */
export function Circle({ children, onClick, label, className }: { children: ReactNode; onClick?: () => void; label: string; className?: string }) {
  return (
    <motion.button type="button" aria-label={label} className={`${s.circle} ${className ?? ""}`} onClick={onClick} whileTap={{ scale: 0.92 }} transition={PRESS}>
      {children}
    </motion.button>
  )
}

/** The status bar, in the screen's ink */
export function Status() {
  return (
    <div className={s.status}>
      <span className={s.statusTime}>9:41</span>
      <span className={s.statusIcons} aria-hidden>
        <svg width="19" height="12" viewBox="0 0 19 12" fill="currentColor">
          <rect x="0" y="8" width="3.2" height="4" rx="1" />
          <rect x="5" y="5.5" width="3.2" height="6.5" rx="1" />
          <rect x="10" y="3" width="3.2" height="9" rx="1" />
          <rect x="15" y="0" width="3.2" height="12" rx="1" />
        </svg>
        <svg width="17" height="12" viewBox="0 0 17 12" fill="currentColor">
          <path d="M8.5 2.4c2.4 0 4.6.9 6.2 2.5l1.2-1.2A10.4 10.4 0 0 0 8.5.7 10.4 10.4 0 0 0 1.1 3.7l1.2 1.2a8.7 8.7 0 0 1 6.2-2.5Z" />
          <path d="M8.5 5.8c1.5 0 2.8.6 3.8 1.5l1.2-1.2a7 7 0 0 0-10 0l1.2 1.2c1-.9 2.3-1.5 3.8-1.5Z" />
          <path d="M8.5 9.2c.6 0 1.1.2 1.5.6L8.5 11.3 7 9.8c.4-.4.9-.6 1.5-.6Z" />
        </svg>
        <svg width="27" height="13" viewBox="0 0 27 13" fill="none">
          <rect x="0.5" y="0.5" width="23" height="12" rx="3.8" stroke="currentColor" opacity="0.4" />
          <rect x="2" y="2" width="20" height="9" rx="2.5" fill="currentColor" />
          <path d="M25 4.5v4c.8-.3 1.4-1.1 1.4-2s-.6-1.7-1.4-2Z" fill="currentColor" opacity="0.45" />
        </svg>
      </span>
    </div>
  )
}

export type Tab = "brew" | "bags" | "care"
/** The tab pill: the active slot holds the live figure instead of an icon */
export function TabPill({ live, active = "brew" }: { live: string; active?: Tab }) {
  return (
    <nav className={s.tabs} aria-label="Sections">
      <button type="button" className={`${s.tab} ${active === "brew" ? s.tabOn : ""}`} aria-label={`Brew, ${live}`}>
        <Roll value={live} className={s.tabFigure} />
      </button>
      <button type="button" className={`${s.tab} ${active === "bags" ? s.tabOn : ""}`} aria-label="Bags">
        <BagGlyph />
      </button>
      <button type="button" className={`${s.tab} ${active === "care" ? s.tabOn : ""}`} aria-label="Care">
        <DropGlyph />
      </button>
    </nav>
  )
}

export function BagGlyph() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
      <path d="M6.5 3.5h11l1 4v12a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1v-12l1-4Z" />
      <path d="M5.5 7.5h13" />
      <path d="M10 12.5h4" strokeLinecap="round" />
    </svg>
  )
}
export function DropGlyph() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
      <path d="M12 3.2c3.2 4 5.8 7.4 5.8 10.6a5.8 5.8 0 0 1-11.6 0c0-3.2 2.6-6.6 5.8-10.6Z" />
    </svg>
  )
}
export function ScanGlyph() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M7 12h10" />
    </svg>
  )
}
export function CloseGlyph() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  )
}

/** One level as a figure with its word: "4 / cups of water", and "Low" beside the figure when it is */
export function Level({ cups, what, low, onClick }: { cups: number; what: "water" | "beans"; low: boolean; onClick?: () => void }) {
  return (
    <button type="button" className={s.level} onClick={onClick}>
      <span className={s.levelRow}>
        <Roll value={String(cups)} className={s.levelFigure} />
        {low && <span className={s.levelLow}>Low</span>}
      </span>
      <span className={s.levelWord}>
        {cups === 1 ? "cup" : "cups"} of {what}
      </span>
    </button>
  )
}

/** Cups, 1–8, like a keypad: digits only, no keys drawn; the chosen one sits on a quiet disc */
export function Keypad({ value, onPick }: { value: number; onPick?: (n: number) => void }) {
  return (
    <div className={s.keypad} role="radiogroup" aria-label="Cups">
      {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
        <motion.button
          key={n}
          type="button"
          role="radio"
          aria-checked={n === value}
          className={`${s.key} ${n === value ? s.keyOn : ""}`}
          onClick={() => onPick?.(n)}
          whileTap={{ scale: 0.9 }}
          transition={PRESS}
        >
          <span>{n}</span>
        </motion.button>
      ))}
    </div>
  )
}

/** Taste as a number scale, −2 (brighter) to +2 (richer), read back as a word above it */
export const TASTE_STEPS = [-2, -1, 0, 1, 2]
export const stepOf = (strength: number) => Math.round((strength - 0.5) * 5)
export const strengthOf = (step: number) => 0.5 + step * 0.2
export const stepLabel = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0")

export function TasteScale({ step, onPick, left = "Brighter", right = "Richer" }: { step: number; onPick?: (n: number) => void; left?: string; right?: string }) {
  return (
    <div className={s.taste}>
      <div className={s.tasteScale} role="radiogroup" aria-label="Taste">
        {TASTE_STEPS.map((n) => (
          <motion.button
            key={n}
            type="button"
            role="radio"
            aria-checked={n === step}
            className={`${s.key} ${s.tasteKey} ${n === step ? s.keyOn : ""}`}
            onClick={() => onPick?.(n)}
            whileTap={{ scale: 0.9 }}
            transition={PRESS}
          >
            <span>{stepLabel(n)}</span>
          </motion.button>
        ))}
      </div>
      <div className={s.tasteEnds}>
        <span>{left}</span>
        <span>{right}</span>
      </div>
    </div>
  )
}

/** The recipe the taste works out, one step down: for anyone who wants the numbers */
export function recipeLine(bag: Bag, step: number) {
  const base = Number(bag.recipe.ratio.split(":")[1])
  const ratio = base - step * 0.5
  const temp = bag.recipe.tempC + step
  return `${temp} °C · 1:${Number.isInteger(ratio) ? ratio : ratio.toFixed(1)} · ${bag.recipe.grind}`
}
