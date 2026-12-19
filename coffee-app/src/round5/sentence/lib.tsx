import { AnimatePresence, motion } from "motion/react"
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type Ref } from "react"
import { coffeeWord, drinkNoun, drinkOf, ofWord, whenWords } from "../data"
import { Bar, GAP, R5, SHEET_MIN, Sentence, Warning, Word, springOr } from "../kit"
import { needOf } from "../sheet/speaks"
import kit from "../kit/kit.module.css"
import { fade, place, type Geom } from "../drink/drum"
import type { WheelState } from "../drink/wheel"
import type { Order, R5Ctx, When } from "../types"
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
export const ROOM = R5.barTop - GAP - GAP - SHEET_MIN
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
export function Roll({ value, still, className, dir: force }: { value: string | number; still: boolean; className?: string; dir?: 1 | -1 }) {
  const last = useRef(value)
  const dir = useRef(1)
  const at = useRef(0)
  const fast = useRef(false)
  if (last.current !== value) {
    const a = Number.parseFloat(String(last.current)), b = Number.parseFloat(String(value))
    dir.current = force ?? (Number.isFinite(a) && Number.isFinite(b) && b < a ? -1 : 1)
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

/* ---------- the schedule key: the round key at the sentence's end, the clock in it ---------- */

/** the clock, his alarm's own drawing (24 box, stroke 1.5, white at 92 %) */
export const Clock = ({ size = 24 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="white" strokeOpacity={0.92} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M17 13H12V8" />
    <path d="M5 3.5L7 2" />
    <path d="M19 3.5L17 2" />
    <circle cx="12" cy="13" r="9" />
  </svg>
)

/**
 * His "make the plus button the schedule button": with no time set, the sentence ends in a round key (the type's
 * size, a kit key) holding the clock; it opens `when`. It's the only way to schedule: the bar has no alarm
 */
export function ScheduleKey({ onPress, quiet }: { onPress?: () => void; quiet?: boolean }) {
  return (
    <button className={`${kit.key} ${s.inKey} ${s.clockKey} ${quiet ? s.quietKey : ""}`} onClick={onPress} aria-label="Schedule it" data-part="key" data-ground="black">
      <Clock />
    </button>
  )
}

/* ---------- the sentence, word by word ---------- */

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

/**
 * His sentence: "Make me" on its line, then the order. At rest every white word opens its editor; with no time, the
 * schedule key ends it. While a word is being changed in the line (`editing`, the In the line look), the rest steps
 * back to 16 % and goes still, and the word itself is what the editor gives (`count`, `time`: a barrel that rolls)
 */
export function TheWords({ ctx, editing = null, count, noun, time, top, fitKey = "", room = ROOM }: {
  ctx: R5Ctx
  editing?: null | "cups" | "drink" | "when"
  /** the count's place while it's being changed (the barrel) */
  count?: ReactNode
  /** the noun's place while the drink is being changed (the barrel) */
  noun?: ReactNode
  /** the time's place while it's being changed (the day and hour barrels) */
  time?: ReactNode
  /** its top, if not in the Fit (a close-up frame) */
  top?: number
  /** what else changes the words' size (a barrel's word) */
  fitKey?: string
  /** the most it may be tall (ROOM, less whatever else shares the block: a warning, a row of cards) */
  room?: number
}) {
  const { order, go } = ctx
  const d = drinkOf(order.drink)
  const quiet = editing ? s.quiet : undefined
  const open = (v: "cups" | "drink" | "coffee" | "when") => (editing ? undefined : () => go(v))
  const key = `${order.cups}|${order.drink}|${order.coffee}|${whenWords(order.when)}|${editing}|${fitKey}`
  return (
    <Fitted fitKey={key} top={top} room={room}>
      <span className={quiet}>Make me</span>
      <span className={s.line}>
        {editing === "cups" && count ? count : (
          <Word onPress={open("cups")} label="Cups" className={quiet}>
            {order.cups}
          </Word>
        )}{" "}
        {(() => {
          const nounW =
            editing === "drink" && noun ? noun : (
              <Word onPress={open("drink")} label="Drink" className={`${s.name} ${editing === "cups" ? "" : (quiet ?? "")}`}>
                {drinkNoun(order)}
              </Word>
            )
          // steamed milk has no coffee: "of Geisha" goes; a latte is made "with" it (his "of -> with")
          const coffeeW = d.noCoffee ? null : (
            <Word onPress={open("coffee")} label="Coffee" className={`${s.name} ${quiet ?? ""}`}>
              {coffeeWord(order)}
            </Word>
          )
          const timeW = editing === "when" && time ? time : order.when ? <Words text={whenWords(order.when).replace(" at ", " at\u00a0")} onPress={open("when")} label="When" className={quiet} /> : null
          // with no time, the schedule key keeps to the last word, so it never sits on a line of its own
          const tail = (last: ReactNode) =>
            timeW ? (
              <>
                {last} {timeW}
              </>
            ) : (
              <span className={s.keepTogether} data-whole>
                {last} <ScheduleKey onPress={open("when")} quiet={!!editing} />
              </span>
            )
          return d.noCoffee ? (
            tail(nounW)
          ) : (
            <>
              {nounW}
              <span className={quiet ?? s.dim}>{` ${ofWord(order.drink)} `}</span>
              {tail(coffeeW)}
            </>
          )
        })()}
      </span>
    </Fitted>
  )
}

/** Brew, or Schedule once the order has a time: the bar's word */
export const brewWord = (o: Order) => (o.when ? "Schedule" : "Brew")

/* ---------- Home's bar and its warning (the pick and the Home ideas share them) ---------- */

/**
 * Home's bar: Brew (Schedule once there's a time), full width, and it brews. While the machine can't make the order,
 * the machine says so on its display (the sheet closes in on it) and Brew becomes the fix: "Fill the tank" opens Add
 * water, "Add beans" Add beans. Descale due doesn't stop a brew: the pill says it, and Brew still runs
 */
export function HomeBar({ ctx }: { ctx: R5Ctx }) {
  const need = needOf(ctx.order, ctx.machine)
  if (need) return <Bar label={need.fixLabel} onPress={() => ctx.go(need.fix)} alarm={false} />
  return <Bar label={brewWord(ctx.order)} onPress={ctx.brew} alarm={false} />
}

/** the warning's line and the room under it, over the sentence (17/24 and 12) */
export const WARN_H = 36
/**
 * What stops Brew, about the order, in yellow on the black under the sheet (his round-5 "let's have a yellow warning
 * text here"; kit Warning): "Not enough water for 2 cups". Nothing when it can brew. Put it first in the Fit
 */
export function HomeWarning({ ctx }: { ctx: R5Ctx }) {
  const need = needOf(ctx.order, ctx.machine)
  if (!need) return null
  return (
    <Warning className={s.warn} style={{ marginBottom: WARN_H - 24 }}>
      {need.warn}
    </Warning>
  )
}

/* ---------- a barrel: a word that rolls in its own line (the In the line look) ---------- */

/** a barrel one line tall: the next value is round the back until it turns into the line */
const BARREL: Geom = { R: 0.65, pitch: 1.21, P: 2400, near: 4 }

/**
 * One value of the sentence on a barrel in its line, turned by its wheel (drink/wheel.tsx useWheel): the rows are the
 * values; the one in the line white, the next rolling up into it as you drag. `sizer` is the word that sets its width
 * (the widest it holds, so the line doesn't shift as it turns). Its surface reaches past the word, so a drag that
 * starts near it turns it
 */
export function Barrel({ wheel, items, sizer, label, align = "left", className, surface = true }: { wheel: WheelState; items: string[]; sizer: string; label: string; align?: "left" | "right"; className?: string; /** false: something round it is the surface */ surface?: boolean }) {
  const em = 40
  const g: Geom = { R: BARREL.R * em, pitch: BARREL.pitch * em, P: BARREL.P, near: BARREL.near * em }
  const out: ReactNode[] = []
  for (let i = Math.max(0, Math.floor(wheel.pos) - 1); i <= Math.min(items.length - 1, Math.ceil(wheel.pos) + 1); i++) {
    const o = i - wheel.pos
    const pl = place(o, g)
    if (!pl.front) continue
    out.push(
      <span key={i} className={s.barrelRow} data-align={align} style={{ transform: pl.transform, opacity: fade(o, [1, 0, 0]) }}>
        {items[i]}
      </span>,
    )
  }
  return (
    <span
      ref={surface ? (wheel.ref as unknown as Ref<HTMLSpanElement>) : undefined}
      className={`${s.barrel} ${className ?? ""}`}
      role="slider"
      aria-label={label}
      aria-valuetext={items[wheel.near]}
      tabIndex={0}
      data-part={`barrel-${label.toLowerCase()}`}
      data-surface={surface || undefined}
      {...(surface ? wheel.bind({ geom: { ...g, pitch: 40 }, cy: 24, taps: false }) : {})}
    >
      <span className={s.barrelSizer} aria-hidden>
        {sizer}
      </span>
      <span className={s.barrelRows}>{out}</span>
    </span>
  )
}
