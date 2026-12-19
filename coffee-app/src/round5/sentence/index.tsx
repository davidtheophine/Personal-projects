import { useRef, useState } from "react"
import { MAX_CUPS, drinkOf, levelsOf, timeWord } from "../data"
import { Bar, Fit } from "../kit"
import { BackKey } from "../sheet"
import { Rows, Stage, origin, useWheel, type WheelState } from "../drink/wheel"
import type { BottomPart, R5Ctx, Shot, When } from "../types"
import { Barrel, HomeBar, HomeWarning, ROOM, Roll, SUGGEST, TheWords, WARN_H, daySlots, sameWhen, swapDay } from "./lib"
import { needOf } from "../sheet/speaks"
import s from "./sentence.module.css"

/**
 * The sentence, "Make me 2 cups of Geisha today at 6:00pm", and its editors, the cup count and the time. Tap a white
 * word to change it: the count → cups, the noun → the drink, the coffee → the carousel, the time → when. With no time
 * set, the sentence ends in the schedule key (the clock), the only way to schedule: the bar has no alarm (his "make the
 * plus button the schedule button"). The bar is Brew, or Schedule once there's a time, full width; while the machine
 * can't make the order it's disabled and says why as its word (blockOf).
 *
 * Every editor is the app's one wheel (drink/wheel.tsx). The looks differ in what the rest of the sentence does while
 * a word is being changed (his "the surrounding words that are not being picked is distracting"):
 *
 *   wheel    the words leave: only the wheel stays, centred, his three lines tall (the cups' noun beside its middle row)
 *   in-line  the words step back to 16 % and stay where they are; the word being changed rolls on a barrel in its line
 */
type Look = "wheel" | "in-line"
const lookOf = (id: string): Look => (id === "in-line" ? "in-line" : "wheel")

type Day = "now" | "today" | "tomorrow"
const DAYS: Day[] = ["now", "today", "tomorrow"]
/** to a day, keeping the hour where it can (from now: his 6:00pm) */
const toDay = (d: Day, x: When): When => (d === "now" ? null : x ? (x.day === d ? x : swapDay(x)) : d === "today" ? SUGGEST : swapDay(SUGGEST))
const CUPS = Array.from({ length: MAX_CUPS }, (_, i) => String(i + 1))

function Bottom_(ctx: R5Ctx) {
  const look = lookOf(ctx.look)
  if (ctx.view === "cups") return look === "wheel" ? <CupsWheel ctx={ctx} /> : <CupsInLine ctx={ctx} />
  if (ctx.view === "when") return <WhenOf ctx={ctx} look={look} />
  return <AtRest ctx={ctx} />
}

/**
 * Home: the sentence and its bar (his round-5 "we need to have the sentence in this screen or else how are they
 * brewing?"; the views home and sentence are this one screen). Brew, or Schedule once it has a time, full width. While
 * the machine can't make it, the reason in yellow over the sentence, and Brew is the fix (lib.tsx HomeBar)
 */
function AtRest({ ctx }: { ctx: R5Ctx }) {
  const need = needOf(ctx.order, ctx.machine)
  return (
    <>
      <Fit>
        <HomeWarning ctx={ctx} />
        <TheWords ctx={ctx} room={need ? ROOM - WARN_H : ROOM} />
      </Fit>
      <HomeBar ctx={ctx} />
    </>
  )
}

/** an editor's bar: Back | Done (his "should have a back button for these states"). Back puts it back as it was */
export function EditBar({ done, undo }: { done: () => void; undo: () => void }) {
  return (
    <Bar label="Done" onPress={done} alarm={false}>
      <BackKey onPress={undo} />
    </Bar>
  )
}

/* ---------- the cups ---------- */

function useCups(ctx: R5Ctx) {
  const { order, set, still } = ctx
  const wheel = useWheel({ name: "cups", count: MAX_CUPS, index: order.cups - 1, onPick: (i) => set({ cups: i + 1 }), still })
  // the count as it was when the editor opened: Back puts it back (the wheel sets it live as it turns)
  const was = useRef(order.cups)
  const done = () => {
    const i = wheel.settle()
    if (i + 1 !== order.cups) set({ cups: i + 1 })
    ctx.back()
  }
  const undo = () => {
    wheel.settle()
    set({ cups: was.current })
    ctx.back()
  }
  return { wheel, done, undo }
}

/** Wheel: 1–8 on the drum, the noun beside its middle row (it rolls as it turns between one and many) */
function CupsWheel({ ctx }: { ctx: R5Ctx }) {
  const { order, still } = ctx
  const { wheel, done, undo } = useCups(ctx)
  const d = drinkOf(order.drink)
  const noun = order.cups === 1 ? d.one : d.many
  return (
    <>
      <Stage>
        <div ref={wheel.ref} className={s.surface} role="listbox" aria-label="Cups" aria-activedescendant={`cups-${wheel.near}`} tabIndex={0} data-part="cups-wheel" {...wheel.bind()}>
          <div className={s.cupsGrid}>
            <span className={s.sizer} style={{ gridColumn: 2 }} aria-hidden>
              8
            </span>
            <span className={s.sizer} style={{ gridColumn: 4 }} aria-hidden>
              {d.many}
            </span>
            <div className={s.column} style={{ gridColumn: "1 / 3", perspectiveOrigin: origin("right") }}>
              <Rows pos={wheel.pos} count={MAX_CUPS} row={(i) => CUPS[i]} align="right" id="cups" />
            </div>
            <div className={s.nounAt} style={{ gridColumn: "4 / 6" }}>
              <Roll value={noun} still={still} dir={order.cups === 1 ? -1 : 1} />
            </div>
          </div>
        </div>
      </Stage>
      <EditBar done={done} undo={undo} />
    </>
  )
}

/** In the line: the sentence stays, stepped back; the count rolls on a barrel where it stands */
function CupsInLine({ ctx }: { ctx: R5Ctx }) {
  const { wheel, done, undo } = useCups(ctx)
  return (
    <>
      <Fit>
        <div className={s.inLine} ref={wheel.ref} {...wheel.bind({ geom: { R: 26, pitch: 40, P: 2400, near: 160 }, taps: false })}>
          <TheWords ctx={ctx} editing="cups" count={<Barrel wheel={wheel} items={CUPS} sizer="8" label="Cups" align="right" surface={false} />} />
        </div>
      </Fit>
      <EditBar done={done} undo={undo} />
    </>
  )
}

/* ---------- the time: two wheels, the day and the hour ---------- */

function WhenOf({ ctx, look }: { ctx: R5Ctx; look: Look }) {
  const { order, set, still } = ctx
  // a draft: from the schedule key (no time yet) it proposes his 6:00pm; Done writes it into the order
  const [w, setW] = useState<When>(order.when ?? SUGGEST)
  const day: Day = w ? w.day : "now"
  const listDay = day === "tomorrow" ? "tomorrow" : "today"
  const list = daySlots(listDay)
  const timeAt = Math.max(0, list.findIndex((x) => sameWhen(x, w ?? SUGGEST)))
  const dayWheel = useWheel({ name: "day", count: DAYS.length, index: DAYS.indexOf(day), onPick: (i) => setW((x) => toDay(DAYS[i], x)), still })
  const timeWheel = useWheel({ name: "time", count: list.length, index: timeAt, list: listDay, onPick: (i) => setW((x) => (x ? list[i] : x)), still })
  const done = () => {
    const d = DAYS[dayWheel.settle()]
    const t = timeWheel.settle()
    const next = d === "now" ? null : d === listDay && w ? list[t] : toDay(d, w)
    set({ when: next })
    ctx.back()
  }
  // the time is a draft until Done: Back leaves the order's time as it was
  const bar = <EditBar done={done} undo={ctx.back} />

  if (look === "in-line")
    return (
      <>
        <Fit>
          <div className={s.inLine}>
            <TheWords
              ctx={ctx}
              editing="when"
              fitKey={`${day}|${w ? timeWord(w) : ""}`}
              time={
                <span className={s.keepTogether}>
                  <Barrel wheel={dayWheel} items={DAYS} sizer={day} label="Day" />
                  {w && (
                    <>
                      <span className={s.dim}>{" at "}</span>
                      <Barrel wheel={timeWheel} items={list.map(timeWord)} sizer={timeWord(w)} label="Time" />
                    </>
                  )}
                </span>
              }
            />
          </div>
        </Fit>
        {bar}
      </>
    )

  return (
    <>
      <Stage>
        <div className={s.whenGrid}>
          <span className={s.sizer} style={{ gridColumn: 2 }} aria-hidden>
            tomorrow
          </span>
          <span className={s.sizer} style={{ gridColumn: 4 }} aria-hidden>
            10:30pm
          </span>
          <WheelColumn wheel={dayWheel} items={DAYS} label="Day" align="right" grid="1 / 3" />
          <WheelColumn wheel={timeWheel} items={list.map(timeWord)} label="Time" align="left" grid="3 / 6" quiet={!w} />
        </div>
      </Stage>
      {bar}
    </>
  )
}

/** one wheel of a pair: its column is the surface you turn it on */
function WheelColumn({ wheel, items, label, align, grid, quiet }: { wheel: WheelState; items: string[]; label: string; align: "left" | "right"; grid: string; quiet?: boolean }) {
  return (
    <div
      ref={wheel.ref}
      className={s.column}
      data-align={align}
      data-quiet={quiet || undefined}
      style={{ gridColumn: grid, perspectiveOrigin: origin(align) }}
      role="listbox"
      aria-label={label}
      aria-activedescendant={`${label}-${wheel.near}`}
      tabIndex={0}
      data-part={`${label.toLowerCase()}-wheel`}
      {...wheel.bind()}
    >
      <Rows pos={wheel.pos} count={items.length} row={(i) => items[i]} align={align} id={label} />
    </div>
  )
}

/* ---------- the part ---------- */

const PINK8 = { cups: 8, coffee: "pink" }
const SHOTS: Shot[] = [
  // Make me…: the sentence with no time (Brew, the schedule key at its end), then its extremes
  { view: "sentence", name: "2 cups of Geisha, now", looks: ["wheel"], id: "sentence-now", order: { when: null }, flow: "make", group: "The sentence" },
  { view: "sentence", name: "1 latte with Geisha", looks: ["wheel"], id: "sentence-latte", order: { when: null, cups: 1, drink: "latte", levels: levelsOf("latte") }, flow: "make", group: "The sentence" },
  { view: "sentence", name: "8 cups of Pink Bourbon", looks: ["wheel"], id: "sentence-pink8", order: { ...PINK8, when: null }, flow: "make", group: "The sentence" },
  { view: "sentence", name: "3 steamed milks (no coffee)", looks: ["wheel"], id: "sentence-milk", order: { when: null, cups: 3, drink: "milk", levels: levelsOf("milk") }, flow: "make", group: "The sentence" },
  { view: "sentence", name: "Needs water: Brew says why", looks: ["wheel"], id: "sentence-water", order: { when: null }, machine: { water: 1 }, flow: "make", group: "The sentence" },
  { view: "cups", name: "2 cups", id: "cups", flow: "make", group: "Cups" },
  { view: "cups", name: "1 cup", id: "cups-1", order: { cups: 1 }, flow: "make", group: "Cups" },
  { view: "cups", name: "8 cups of Pink Bourbon", id: "cups-8", order: { ...PINK8, when: null }, flow: "make", group: "Cups" },
  { view: "cups", name: "4 steamed milks", id: "cups-milk", order: { cups: 4, drink: "milk", levels: levelsOf("milk"), when: null }, flow: "make", group: "Cups" },
  // Schedule: the two wheels, then the sentence with its time (Schedule, full width)
  { view: "when", name: "Today at 6:00pm", id: "when", flow: "schedule", group: "When" },
  { view: "when", name: "Tomorrow at 7:30am", id: "when-tomorrow", order: { when: { day: "tomorrow", h: 7, m: 30 } }, flow: "schedule", group: "When" },
  { view: "when", name: "From the clock key (proposes 6:00pm)", id: "when-from-key", order: { when: null, cups: 1, drink: "latte", levels: levelsOf("latte") }, flow: "schedule", group: "When" },
  { view: "sentence", name: "2 cups of Geisha today at 6:00pm", looks: ["wheel"], id: "sentence-scheduled", flow: "schedule", group: "With a time" },
  { view: "sentence", name: "8 cups of Pink Bourbon tomorrow at 10:30pm", looks: ["wheel"], id: "sentence-scheduled-long", order: { ...PINK8, when: { day: "tomorrow", h: 22, m: 30 } }, machine: { water: 10, beans: 14 }, flow: "schedule", group: "With a time" },
]

export const part: BottomPart = {
  id: "sentence",
  name: "Sentence",
  looks: [
    { id: "wheel", label: "Wheel, words leave", note: "Every editor is the one wheel, centred under the sheet; while a word is being changed the rest of the sentence leaves" },
    { id: "in-line", label: "In the line", note: "The sentence stays where it is, stepped back to 16 %; the word being changed rolls on a barrel in its own line as you drag" },
  ],
  views: ["home", "sentence", "cups", "when"],
  shots: SHOTS,
  Bottom: Bottom_,
}
