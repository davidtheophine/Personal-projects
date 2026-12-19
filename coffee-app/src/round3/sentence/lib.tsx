import { AnimatePresence, motion } from "motion/react"
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react"
import { coffeeOf, coffeeStops } from "../../coffee/data"
import { coffeeWord, drinkNoun, drinkOf, timeWord, whenWords } from "../data"
import { GAP, R3, SHEET_MIN, Sentence, Word, springOr } from "../kit"
import kit from "../kit/kit.module.css"
import type { Order, R3Ctx, When } from "../types"
import s from "./sentence.module.css"

/* ---------- the time: now, or a half-hour slot from the prototype's clock to the end of tomorrow ---------- */

/** The prototype's clock: 5:20pm today. Today's times start at the next half hour, so nothing in the past is offered */
export const NOW_MIN = 17 * 60 + 20
const FIRST = Math.ceil((NOW_MIN + 1) / 30) * 30
const LAST = 2 * 1440 - 30
const toMin = (w: NonNullable<When>) => (w.day === "tomorrow" ? 1440 : 0) + w.h * 60 + w.m
const fromMin = (t: number): NonNullable<When> => ({ day: t >= 1440 ? "tomorrow" : "today", h: Math.floor((t % 1440) / 60), m: t % 60 })
/** every time you can pick, in order */
export const SLOTS: NonNullable<When>[] = Array.from({ length: (LAST - FIRST) / 30 + 1 }, (_, i) => fromMin(FIRST + i * 30))
/** the slot a time sits on (−1: now) */
export const slotOf = (w: When) => (w ? Math.max(0, Math.min(SLOTS.length - 1, Math.round((toMin(w) - FIRST) / 30))) : -1)
/** a step through now and the slots: − from the first time reaches now */
export const stepWhen = (w: When, d: number): When => {
  const i = Math.min(SLOTS.length - 1, slotOf(w) + d)
  return i < 0 ? null : SLOTS[i]
}
/** today ↔ tomorrow, at the same hour (or the first time today, if that hour has gone) */
export const swapDay = (w: NonNullable<When>): NonNullable<When> => SLOTS[slotOf({ ...w, day: w.day === "today" ? "tomorrow" : "today" })]
/** the time a + proposes: his frame's 6:00pm */
export const SUGGEST: NonNullable<When> = { day: "today", h: 18, m: 0 }
export const sameWhen = (a: When, b: When) => (a && b ? toMin(a) === toMin(b) : a === b)
export const daySlots = (day: "today" | "tomorrow") => SLOTS.filter((w) => w.day === day)

/* ---------- fitting the sentence: 40 while it fits above the bar, then a size down at a time ---------- */

/** the block's room: the most the Fit can hold with the sheet at its shortest (500): 799 − 37 − 37 − 500 */
export const ROOM = R3.barTop - GAP - GAP - SHEET_MIN
const SIZES = [40, 36, 34, 32, 30, 28]

/**
 * Sizes the sentence (a kit Sentence) so it never runs into the bar: his 40 while it fits, then the next size down. Put
 * `ref` on a span inside the Sentence; `size` goes on the Sentence's style. Measured before paint, and again once the
 * fonts are in, so a frozen frame is already right
 */
export function useFit(key: string, room = ROOM, sizes = SIZES) {
  const ref = useRef<HTMLSpanElement>(null)
  const [size, setSize] = useState(sizes[0])
  useLayoutEffect(() => {
    let live = true
    const fit = () => {
      const p = ref.current?.parentElement
      if (!p || !live) return
      let pick = sizes[sizes.length - 1]
      for (const z of sizes) {
        p.style.fontSize = `${z}px`
        // fits its room, and no line that mustn't break ([−] 8 steamed milks [+]) runs past the edge
        const edge = p.getBoundingClientRect().right + 1
        const whole = [...p.querySelectorAll<HTMLElement>("[data-whole]")].every((e) => e.getBoundingClientRect().right <= edge)
        if (p.offsetHeight <= room && whole) {
          pick = z
          break
        }
      }
      p.style.fontSize = `${pick}px`
      setSize(pick)
    }
    fit()
    document.fonts?.ready.then(fit)
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, room])
  return { ref, size }
}

/* ---------- words ---------- */

/**
 * A white word that may be several (Pink Bourbon Thermal Shock, today at 6:00pm): one kit Word per word, so the line
 * breaks between them as it would in plain text; the first carries the label
 */
export function Words({ text, onPress, label, className, style }: { text: string; onPress?: () => void; label?: string; className?: string; style?: CSSProperties }) {
  const parts = text.split(" ")
  return (
    <span className={s.group}>
      {parts.map((p, i) => (
        <span key={i}>
          {i > 0 && " "}
          <Word onPress={onPress} label={i === 0 ? label : undefined} className={className} style={style}>
            {p}
          </Word>
        </span>
      ))}
    </span>
  )
}

/** A figure that rolls as it changes: up when it grows, down when it shrinks (frozen: it just is) */
export function Roll({ value, still, className }: { value: string | number; still: boolean; className?: string }) {
  const last = useRef(value)
  const dir = useRef(1)
  const at = useRef(0)
  const fast = useRef(false)
  if (last.current !== value) {
    const a = Number.parseFloat(String(last.current)), b = Number.parseFloat(String(value))
    dir.current = Number.isFinite(a) && Number.isFinite(b) && b < a ? -1 : 1
    last.current = value
    // a held key steps 11 times a second: faster than a roll can play, so it just changes
    const t = performance.now()
    fast.current = t - at.current < 200
    at.current = t
  }
  const d = dir.current
  return (
    <span className={`${s.roll} ${className ?? ""}`}>
      <AnimatePresence initial={false} mode="popLayout" custom={d}>
        <motion.span
          key={String(value)}
          className={s.rollIn}
          custom={d}
          variants={{ in: (x: number) => ({ y: `${x * 70}%`, opacity: 0 }), at: { y: "0%", opacity: 1 }, out: (x: number) => ({ y: `${-x * 70}%`, opacity: 0 }) }}
          initial="in"
          animate="at"
          exit="out"
          transition={fast.current ? { duration: 0 } : springOr(still)}
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}

/** The coffee's own gradient, lightest to deepest, for its name on black (background-clip text) */
export const coffeePaint = (id: string): CSSProperties => {
  const stops = coffeeStops(coffeeOf(id), true)
  return { backgroundImage: `linear-gradient(90deg, ${stops.map((x) => `${x.colour} ${(x.at * 100).toFixed(1)}%`).join(", ")})` }
}

/* ---------- keys: the alarm's own shape (80 × 52, #242424), with − and + drawn like its clock ---------- */

const ICON = { width: 24, height: 24, viewBox: "0 0 24 24", fill: "none", stroke: "white", strokeOpacity: 0.92, strokeWidth: 1.5, strokeLinecap: "round" as const }
export const Minus = () => (
  <svg {...ICON} aria-hidden>
    <path d="M5 12h14" />
  </svg>
)
export const PlusIcon = ({ size = 24 }: { size?: number }) => (
  <svg {...ICON} width={size} height={size} aria-hidden>
    <path d="M12 5v14M5 12h14" />
  </svg>
)

/**
 * A key in the alarm's shape. Press for one step; hold and it repeats (after 0.4 s, then 11 a second), so a long way
 * through the times is one hold
 */
export function Key({ onStep, disabled, label, children, className, style, on, inline }: { onStep: () => void; disabled?: boolean; label: string; children: ReactNode; className?: string; style?: CSSProperties; on?: boolean; inline?: boolean }) {
  const timer = useRef<number>(0)
  const held = useRef(false)
  const step = useRef(onStep)
  step.current = onStep
  const end = () => {
    window.clearTimeout(timer.current)
    window.clearInterval(timer.current)
  }
  // a key that turns disabled mid-hold (8 cups) gets no pointerup, and one that's gone must stop: end then too
  useEffect(() => {
    if (disabled) end()
  }, [disabled])
  useEffect(() => end, [])
  return (
    <button
      className={`${kit.key} ${s.key} ${inline ? s.inKey : ""} ${className ?? ""}`}
      style={style}
      disabled={disabled}
      aria-label={label}
      data-part="key"
      data-ground="black"
      data-on={on || undefined}
      onPointerDown={() => {
        held.current = false
        end()
        window.addEventListener("pointerup", end, { once: true })
        timer.current = window.setTimeout(() => {
          held.current = true
          step.current()
          timer.current = window.setInterval(() => step.current(), 90)
        }, 400)
      }}
      onPointerUp={end}
      onPointerLeave={end}
      onPointerCancel={end}
      onClick={() => {
        if (!held.current) step.current()
        held.current = false
      }}
    >
      {children}
    </button>
  )
}

/* ---------- the sentence, word by word ---------- */

export type Plus = "glyph" | "key" | "word"
type Editing = null | "cups" | "when"

/** The kit's Sentence, sized to fit its room (useFit). `fitKey` names what's in it, so it measures again when that changes */
export function Fitted({ fitKey, room = ROOM, top, className, style, children }: { fitKey: string; room?: number; top?: number; className?: string; style?: CSSProperties; children: ReactNode }) {
  const { ref, size } = useFit(fitKey, room)
  return (
    <Sentence top={top} className={className} style={{ ...style, fontSize: size }}>
      <span ref={ref} />
      {children}
    </Sentence>
  )
}

/** − and + either side of what they change, in the line: round keys at the type's size, or the glyphs as words */
export type Stepper = { less: () => void; more: () => void; noLess?: boolean; noMore?: boolean; glyph?: boolean; labels?: [string, string] }
export function Keyed({ step, children }: { step: Stepper; children: ReactNode }) {
  const [l, m] = step.labels ?? ["One fewer", "One more"]
  const key = (d: -1 | 1) =>
    step.glyph ? (
      <Word onPress={d < 0 ? step.less : step.more} label={d < 0 ? l : m} className={`${s.glyphKey} ${(d < 0 ? step.noLess : step.noMore) ? s.off : ""}`}>
        {d < 0 ? "\u2212" : "+"}
      </Word>
    ) : (
      <Key inline onStep={d < 0 ? step.less : step.more} disabled={d < 0 ? step.noLess : step.noMore} label={d < 0 ? l : m}>
        {d < 0 ? <Minus /> : <PlusIcon />}
      </Key>
    )
  return (
    <span className={s.keyed} data-whole>
      {key(-1)}
      <span className={s.keyedWords}>{children}</span>
      {key(1)}
    </span>
  )
}

/**
 * His sentence: "Make me" on its line, then the order. At rest every white word opens its editor. While one is being
 * changed (`editing`), it stays white where it is and the rest goes quiet and still; with `step`, its − and + stand
 * either side of it in the line
 */
export function TheWords({ ctx, editing = null, when, onDay, plus = "glyph", paint, roll, room, top, upTo = "when", hush = "quiet", step }: {
  ctx: R3Ctx
  /** its top, if not in the Fit (a close-up frame) */
  top?: number
  /** while editing, the other words: quiet (16 %, the default) or his dim (38 %) */
  hush?: "quiet" | "dim"
  editing?: Editing
  /** the time to show (the editor's draft); defaults to the order's */
  when?: When
  /** while editing the time: the day word swaps today and tomorrow */
  onDay?: () => void
  plus?: Plus
  /** paint the coffee's name in its gradient */
  paint?: boolean
  /** the count and the time roll as they change */
  roll?: boolean
  room?: number
  /** how far to write it: to the noun ("Make me 2 cups"), or the whole */
  upTo?: "noun" | "when"
  /** the − and + of the word being changed, either side of it */
  step?: Stepper
}) {
  const { order, go, still } = ctx
  const w = when === undefined ? order.when : when
  const d = drinkOf(order.drink)
  const quiet = editing ? (hush === "dim" ? s.dim : s.quiet) : undefined
  const off = (v: "cups" | "when") => (editing !== null && editing !== v ? quiet : undefined)
  const open = (v: "cups" | "drink" | "coffee" | "when") => (editing ? undefined : () => go(v))
  const key = `${order.cups}|${order.drink}|${order.coffee}|${whenWords(w)}|${editing}|${upTo}|${plus}|${!!step}`
  const count = (
    <>
      <Word onPress={open("cups")} label="Cups" className={off("cups")}>
        {roll ? <Roll value={order.cups} still={still} /> : order.cups}
      </Word>{" "}
      <Words text={drinkNoun(order)} onPress={open("drink")} label="Drink" className={off("cups")} />
    </>
  )
  const time = (x: NonNullable<When> | null) => <Word label="Time">{roll ? <Roll value={x ? timeWord(x) : "now"} still={still} /> : x ? timeWord(x) : "now"}</Word>
  return (
    <Fitted fitKey={key} room={room} top={top}>
      <span className={quiet}>Make me</span>
      <span className={s.line}>
        {editing === "cups" && step ? (
          <>
            <Keyed step={step}>{count}</Keyed>
            {/* the rest starts its own line, so the keys never leave a word hanging after them */}
            {upTo === "when" && <br />}
          </>
        ) : (
          count
        )}
        {upTo === "when" && !d.noCoffee && (
          <>
            <span className={quiet}>{editing === "cups" && step ? "of " : " of "}</span>
            {paint && !editing ? (
              <span className={s.paint} style={coffeePaint(order.coffee)}>
                <Words text={coffeeWord(order)} onPress={open("coffee")} label="Coffee" className={s.painted} />
              </span>
            ) : (
              <Words text={coffeeWord(order)} onPress={open("coffee")} label="Coffee" className={quiet} />
            )}
          </>
        )}
        {upTo === "when" && (
          <>
            {" "}
            {editing === "when" ? (
              w ? (
                <span className={step ? s.keyed : undefined} data-whole={step ? true : undefined}>
                  <Word onPress={onDay} label="Day">{w.day}</Word>
                  <span className={s.dim}>{" at "}</span>
                  {step ? <Keyed step={step}>{time(w)}</Keyed> : time(w)}
                </span>
              ) : step ? (
                <Keyed step={step}>{time(null)}</Keyed>
              ) : (
                time(null)
              )
            ) : w ? (
              <Words text={whenWords(w).replace(" at ", " at\u00a0")} onPress={open("when")} label="When" className={off("when")} />
            ) : (
              <PlusWord kind={plus} onPress={open("when")} quiet={!!editing} />
            )}
          </>
        )}
      </span>
    </Fitted>
  )
}

/** The + that adds a time: a glyph, a round key in the line, or "+ time" */
export function PlusWord({ kind, onPress, quiet }: { kind: Plus; onPress?: () => void; quiet?: boolean }) {
  if (kind === "key")
    return (
      <button className={`${kit.key} ${s.inKey} ${s.plusKey} ${quiet ? s.quietKey : ""}`} onClick={onPress} aria-label="Add a time" data-part="key" data-ground="black">
        <PlusIcon size={20} />
      </button>
    )
  if (kind === "word")
    return (
      <Word onPress={onPress} label="Add a time" className={`${s.plusWord} ${quiet ? s.quiet : ""}`}>
        +<span className={s.plusTime}> time</span>
      </Word>
    )
  return (
    <Word onPress={onPress} label="Add a time" className={`${s.plusGlyph} ${quiet ? s.quiet : ""}`}>
      +
    </Word>
  )
}

/** Brew, or schedule: what the bar's word says for an order */
export const brewWord = (o: Order) => (o.when ? "Schedule" : "Brew")

/** a row's white by its distance from the middle: 1, then 38 % a row away, 16 % two away, gone past that */
const RADIUS = 80
const fade = (a: number) => (a <= 1 ? 1 - a * 0.62 : a <= 2 ? 0.38 - (a - 1) * 0.22 : Math.max(0, 0.16 - (a - 2) * 0.27))

/* ---------- a small wheel of my own: like iOS's picker, the one in the middle white ---------- */

/**
 * A drum: the item in the middle is in focus, those above and below dimmer and smaller, as on a turning cylinder.
 * Drag it, scroll it, or tap one above or below. The drink part's wheel has the same numbers (52 apart, 12 % smaller and
 * 38 % / 16 % white a row away), so the three pickers read as one
 */
export function Drum({ items, index, onChange, still, label, width, quiet }: {
  items: string[]
  index: number
  onChange: (i: number) => void
  still: boolean
  label: string
  width: number
  /** inert and quiet (the time while the day is "now") */
  quiet?: boolean
}) {
  const PITCH = 52
  const [drag, setDrag] = useState<null | { y0: number; p0: number; pos: number; moved: boolean }>(null)
  const wheelAt = useRef(0)
  const pos = drag ? drag.pos : index
  const clamp = (p: number) => Math.max(-0.4, Math.min(items.length - 0.6, p))
  const pick = (i: number) => onChange(Math.max(0, Math.min(items.length - 1, i)))
  return (
    <div
      className={s.drum}
      style={{ width, opacity: quiet ? 0.4 : 1, pointerEvents: quiet ? "none" : undefined }}
      role="listbox"
      aria-label={label}
      data-part={`drum-${label.toLowerCase()}`}
      onPointerDown={(e) => {
        ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
        setDrag({ y0: e.clientY, p0: index, pos: index, moved: false })
      }}
      onPointerMove={(e) => {
        if (!drag) return
        const dy = e.clientY - drag.y0
        setDrag({ ...drag, pos: clamp(drag.p0 - dy / PITCH), moved: drag.moved || Math.abs(dy) > 4 })
      }}
      onPointerUp={(e) => {
        if (!drag) return
        if (drag.moved) pick(Math.round(drag.pos))
        else {
          // a tap: the row under the finger
          const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
          const scale = r.height / (e.currentTarget as HTMLElement).offsetHeight || 1
          const off = Math.round((e.clientY - (r.top + r.height / 2)) / (PITCH * scale))
          pick(index + off)
        }
        setDrag(null)
      }}
      onPointerCancel={() => setDrag(null)}
      onWheel={(e) => {
        const t = performance.now()
        if (t - wheelAt.current < 90 || Math.abs(e.deltaY) < 2) return
        wheelAt.current = t
        pick(index + Math.sign(e.deltaY))
      }}
    >
      {items.map((it, i) => {
        const off = i - pos
        const a = Math.abs(off)
        if (a > 2.6) return null
        // on a cylinder: rows bunch and flatten toward its edges, so the ones two away still clear the sheet and the bar
        const th = Math.max(-1.45, Math.min(1.45, off * 0.56))
        return (
          <motion.span
            key={it}
            className={s.drumItem}
            role="option"
            aria-selected={i === index}
            initial={false}
            animate={{ y: RADIUS * Math.sin(th), scaleY: Math.cos(th), scaleX: 1 - Math.min(a, 2.5) * 0.06, opacity: fade(a) }}
            transition={drag ? { duration: 0 } : springOr(still)}
          >
            {it}
          </motion.span>
        )
      })}
    </div>
  )
}
