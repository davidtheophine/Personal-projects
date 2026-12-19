import { useLayoutEffect, useRef, type PointerEvent, type ReactNode } from "react"
import { ratingWord } from "../../brewing/Brews"
import { CLOCK } from "../../brewing/stages"
import { fade, place, type Geom } from "../../drink/drum"
import { useWheel } from "../../drink/wheel"
import { blockOf, careOf, coffeeOf, drinkOf, levelsOf } from "../../data"
import { Bar, Fit, GAP, LeadPill } from "../../kit"
import { part as sheet } from "../../sheet"
import type { DrinkId, IdeaImpl, Order, R4Ctx, View } from "../../types"
import s from "./usual.module.css"

/**
 * Home · Your usual. Home is the sentence, already written: what you usually make at this hour (the app's clock is
 * 3:40pm, CLOCK), so Brew is one tap. Your last orders sit on his wheel above it, the past receding up under the sheet,
 * each with when you had it and how it was; roll one into the sentence and Brew makes it again. Brew stays the one
 * action, and it never lies: while the machine can't make the order in the sentence, Brew is off and says why (blockOf,
 * as the pick does), and the pill on the sheet opens the fix; Descale due is the pill alone, and Brew still runs.
 *
 * The sheet is the app's own (the sheet part, drawn as it draws the sentence: shorter, the circles showing this
 * order's levels), so the circles open the same rulers and the gear opens Settings.
 */

/* ---------- what you've made: Your brews' list, and the afternoons before it ---------- */

type Made = { coffee: string; drink: DrinkId; cups: number; when: string; min: number; rating: number | null }
/**
 * The last four brews, as Your brews lists them (src/round4/brewing/Brews.tsx keeps them module-private: mirrored
 * here, see Asks), newest first, with the time of day each was made (minutes from midnight)
 */
const RECENT: Made[] = [
  { coffee: "geisha", drink: "drip", cups: 2, when: "Today, 7:00am", min: 7 * 60, rating: 0 },
  { coffee: "pink", drink: "espresso", cups: 1, when: "Yesterday, 2:15pm", min: 14 * 60 + 15, rating: -0.6 },
  { coffee: "hambela", drink: "latte", cups: 1, when: "Yesterday, 7:00am", min: 7 * 60, rating: 0.3 },
  { coffee: "gayo", drink: "drip", cups: 4, when: "Sunday, 10:30am", min: 10 * 60 + 30, rating: null },
]
/** the afternoons before those four (the week before): where the usual comes from */
const EARLIER: Made[] = [
  { coffee: "hambela", drink: "drip", cups: 2, when: "Last Friday, 3:45pm", min: 15 * 60 + 45, rating: 0 },
  { coffee: "hambela", drink: "drip", cups: 2, when: "Last Thursday, 3:30pm", min: 15 * 60 + 30, rating: 0.1 },
  { coffee: "hambela", drink: "drip", cups: 2, when: "Last Tuesday, 4:05pm", min: 16 * 60 + 5, rating: 0 },
]
const NOW = CLOCK.h * 60 + CLOCK.m
/** within this many minutes of now, a brew counts toward the usual */
const NEAR = 90

const same = (a: { coffee: string; drink: DrinkId; cups: number }, b: { coffee: string; drink: DrinkId; cups: number }) =>
  a.coffee === b.coffee && a.drink === b.drink && a.cups === b.cups
const orderOf = (m: { coffee: string; drink: DrinkId; cups: number }): Partial<Order> => ({ coffee: m.coffee, drink: m.drink, cups: m.cups, when: null, levels: levelsOf(m.drink) })

/** the usual at this hour: what you've made most within 90 minutes of now (the latest, on a tie) */
function usualNow(): Made {
  const near = [...RECENT, ...EARLIER].filter((m) => Math.abs(m.min - NOW) <= NEAR)
  const count = (m: Made) => near.filter((x) => same(x, m)).length
  return near.reduce((best, m) => (count(m) > count(best) ? m : best), near[0] ?? RECENT[0])
}
const USUAL = usualNow()

/** the wheel, top to bottom: your last orders, oldest first, then the usual (now, by Brew) */
type Row = { order: { coffee: string; drink: DrinkId; cups: number }; when: string; key: string }
const lineOf = (m: Made) => `${m.when.replace(", ", " at ")}${m.rating == null ? "" : `, ${ratingWord(m.rating).toLowerCase()}`}`
const BASE: Row[] = [
  ...RECENT.filter((m) => !same(m, USUAL))
    .reverse()
    .map((m, i) => ({ order: m, when: lineOf(m), key: `r${i}` })),
  { order: USUAL, when: "Your usual around this time", key: "usual" },
]
/** the rows for this order: if it isn't one of them (you changed a word), it's the last row, as you set it */
const rowsFor = (o: Order): Row[] => (BASE.some((r) => same(r.order, o)) ? BASE : [...BASE, { order: o, when: "As you set it", key: "yours" }])

/* ---------- the wheel: his drum, every row his sentence on two lines and when you had it ---------- */

/** a row: the sentence's two lines (48 each) and the line under them (24), with 28 between rows */
const ROW_H = 120
const GEOM: Geom = { R: 200, pitch: 148, P: 2400, near: 420 }
/** how much of the wheel shows above the focus row: the row before it, turned away and dimmed */
const ABOVE = 112
/** the block: the row above, then the focus row; the sheet ends GAP above it */
const BLOCK = ABOVE + ROW_H
/** the focus row's middle, in the stage (which reaches GAP past the block both ways: sheet edge to bar) */
const CY = GAP + ABOVE + ROW_H / 2
const STAGE_H = BLOCK + 2 * GAP

/** once per phone: Home opens on the usual (coming back from a ruler or the sentence, it keeps what you set) */
const opened = new WeakMap<Element, true>()

/** a white word, and the editor a tap on it opens (his "every white word opens its editor"; the focus row only) */
function White({ children, cls, to }: { children: ReactNode; cls?: string; to?: View }) {
  return (
    <span className={`${s.on} ${cls ?? ""}`} data-go={to}>
      {children}
    </span>
  )
}

function Words({ o, focus }: { o: Row["order"]; focus: boolean }) {
  const d = drinkOf(o.drink)
  const noun = o.cups === 1 ? d.one : d.many
  const to = (v: View) => (focus ? v : undefined)
  return (
    <span className={s.say}>
      {d.noCoffee ? (
        <>
          <span className={s.line}>
            Make me <White to={to("cups")}>{o.cups}</White>
          </span>
          <span className={s.line}>
            <White cls={s.name} to={to("drink")}>
              {noun}
            </White>
          </span>
        </>
      ) : (
        <>
          <span className={s.line}>
            Make me <White to={to("cups")}>{o.cups}</White>{" "}
            <White cls={s.name} to={to("drink")}>
              {noun}
            </White>
          </span>
          <span className={s.line}>
            of{" "}
            <White cls={s.name} to={to("coffee")}>
              {coffeeOf(o.coffee).name}
            </White>
          </span>
        </>
      )}
    </span>
  )
}

function UsualHome(ctx: R4Ctx) {
  const { order, set, still, machine, go, brew } = ctx
  const rows = rowsFor(order)
  const at = Math.max(0, rows.findIndex((r) => same(r.order, order)))
  const wheel = useWheel({ name: "usual", count: rows.length, index: at, onPick: (i) => set(orderOf(rows[i].order)), still })

  // Home opens on the usual, once per phone; frozen frames too (before paint, so no frame shows another)
  const block = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const phone = block.current?.closest("[data-r4-phone]")
    if (!phone || opened.has(phone)) return
    opened.set(phone, true)
    set(orderOf(USUAL))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // a drag (or a tap on another row) turns the wheel; a tap on the sentence opens it: a white word its own editor (the
  // count the cups, the noun the drink, the coffee the carousel), anywhere else the sentence itself
  const down = useRef<{ y: number; top: number; k: number } | null>(null)
  const h = wheel.bind({ geom: GEOM, cy: CY, taps: true }) as Partial<Record<"onPointerDown" | "onPointerUp", (e: PointerEvent<HTMLElement>) => void>>
  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    down.current = { y: e.clientY, top: r.top, k: r.height / (e.currentTarget.offsetHeight || r.height) || 1 }
    h.onPointerDown?.(e)
  }
  const onPointerUp = (e: PointerEvent<HTMLElement>) => {
    const d = down.current
    down.current = null
    h.onPointerUp?.(e)
    if (!d || Math.abs(e.clientY - d.y) > 4) return
    const y = (e.clientY - d.top) / d.k
    if (Math.abs(y - CY) > ROW_H / 2 || wheel.near !== at) return
    const word = [...e.currentTarget.querySelectorAll<HTMLElement>("[data-go]")].find((el) => {
      const r = el.getBoundingClientRect()
      return e.clientX >= r.left - 4 && e.clientX <= r.right + 4 && e.clientY >= r.top && e.clientY <= r.bottom
    })
    go((word?.dataset.go as View | undefined) ?? "sentence")
  }

  const blocked = blockOf(order, machine)
  const out: ReactNode[] = []
  const lo = Math.max(0, Math.floor(wheel.pos) - 2)
  const hi = Math.min(rows.length - 1, Math.ceil(wheel.pos) + 2)
  for (let i = lo; i <= hi; i++) {
    const o = i - wheel.pos
    const pl = place(o, GEOM)
    // the row before shows at his dim; past it, and anything below the sentence (in the bar's room), they're gone
    const op = o < 0 ? fade(o, [1, 0.38, 0]) : fade(o, [1, 0, 0])
    if (!pl.front || op <= 0.001) continue
    out.push(
      <div key={rows[i].key} id={`usual-${i}`} role="option" aria-selected={i === wheel.near} className={s.row} style={{ top: CY - ROW_H / 2, height: ROW_H, transform: pl.transform, opacity: op }}>
        <Words o={rows[i].order} focus={Math.abs(o) < 0.5} />
        <span className={s.when}>{rows[i].when}</span>
      </div>,
    )
  }

  return (
    <>
      <Fit>
        <div ref={block} className={s.block} style={{ height: BLOCK }}>
          <div
            ref={wheel.ref}
            className={s.stage}
            style={{ top: -GAP, height: STAGE_H, perspectiveOrigin: `16px ${CY}px` }}
            role="listbox"
            aria-label="Your usual, and your last orders"
            aria-activedescendant={`usual-${wheel.near}`}
            tabIndex={0}
            data-part="usual-wheel"
            {...h}
            onPointerDown={onPointerDown}
            onPointerUp={onPointerUp}
            onKeyDown={(e) => {
              if (e.key === "Enter") go("sentence")
              else (h as { onKeyDown?: (e: unknown) => void }).onKeyDown?.(e)
            }}
          >
            {out}
          </div>
        </div>
      </Fit>
      {blocked ? <Bar tall label={blocked.reason} disabled alarm={false} /> : <Bar tall label="Brew" onPress={brew} alarm={false} />}
    </>
  )
}

/* ---------- the sheet: the app's own, as it draws the sentence; and the care pill when Brew still runs ---------- */

const Chevron = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="m9 18 6-6-6-6" />
  </svg>
)

function UsualSheet(ctx: R4Ctx & { machineScreen?: ReactNode }) {
  // the sheet shows its pill itself while Brew can't run (Needs water ›); when Brew still runs but the machine wants
  // care, Home says so in the same pill
  const care = !blockOf(ctx.order, ctx.machine) ? careOf(ctx.machine) : null
  return (
    <>
      <sheet.Sheet {...ctx} view="sentence" />
      {care && (
        <LeadPill onPress={() => ctx.go(care.fix)}>
          <span className={s.leadWord}>
            Descale due
            <Chevron />
          </span>
        </LeadPill>
      )}
    </>
  )
}

export const yourUsual: IdeaImpl = {
  label: "Your usual",
  note: "Home is the sentence already written: what you usually make at this hour, so Brew is one tap; your last orders sit on his wheel above it, each with when you had it, and a roll repeats one",
  Sheet: UsualSheet,
  Bottom: UsualHome,
}
