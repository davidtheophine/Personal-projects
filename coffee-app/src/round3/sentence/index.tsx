import { useState } from "react"
import { MAX_CUPS, START_ORDER, drinkNoun, levelsOf, timeWord } from "../data"
import { Bar, Fit, Phone, Segmented, Word } from "../kit"
import type { BottomPart, Order, R3Ctx, When } from "../types"
import { Drum, Fitted, Key, Minus, PlusIcon, ROOM, Roll, SLOTS, SUGGEST, TheWords, brewWord, daySlots, sameWhen, slotOf, stepWhen, swapDay, type Plus, type Stepper } from "./lib"
import s from "./sentence.module.css"

/**
 * The sentence, "Make me 2 cups of Geisha today at 6:00pm", and its editors: the cup count (− and +, then Next) and
 * the time (now, or a day and an hour). Tap a white word to change it: the count → cups, the noun → the drink
 * wheel, the coffee → the carousel, the time → when. With no time set, a + at the end adds one; so does the alarm.
 * Next goes back to the sentence, now updated.
 *
 * Five looks: As drawn, In place, Big number, As words, Wheel. Each puts the sentence and whatever edits it in ONE kit
 * Fit, so the sheet follows its height. NOTES.md has each one's idea, tokens and Figma recipe.
 */

type Look = "as-drawn" | "in-place" | "big" | "words" | "wheel"
/** what each look does with the sentence at rest */
const REST: Record<Look, { plus: Plus; lit: boolean; paint?: boolean; say?: boolean }> = {
  "as-drawn": { plus: "glyph", lit: true },
  "in-place": { plus: "key", lit: true },
  big: { plus: "glyph", lit: true },
  words: { plus: "word", lit: true, paint: true, say: true },
  wheel: { plus: "key", lit: true },
}
const lookOf = (id: string): Look => (id in REST ? (id as Look) : "as-drawn")

type Day = "now" | "today" | "tomorrow"
const DAYS: Day[] = ["now", "today", "tomorrow"]
/** to a day, keeping the hour where it can (from now: his 6:00pm) */
const toDay = (d: Day) => (x: When): When => (d === "now" ? null : x ? (x.day === d ? x : swapDay(x)) : d === "today" ? SUGGEST : swapDay(SUGGEST))

function Bottom_(ctx: R3Ctx) {
  const { view } = ctx
  const look = lookOf(ctx.look)
  // Home: his Brew (tall) and the alarm, dark (nothing on Home says what a lit one would mean)
  if (view === "home") return <Bar tall label="Brew" onPress={() => ctx.go("sentence")} onAlarm={() => ctx.go("when")} />
  if (view === "cups") return <CupsOf look={look} ctx={ctx} />
  if (view === "when") return <WhenOf look={look} ctx={ctx} />
  return <AtRest look={look} ctx={ctx} />
}

function AtRest({ look, ctx }: { look: Look; ctx: R3Ctx }) {
  const r = REST[look]
  return (
    <>
      <TheWords ctx={ctx} plus={r.plus} paint={r.paint} />
      <Bar label={r.say ? brewWord(ctx.order) : "Brew"} onPress={ctx.brew} onAlarm={() => ctx.go("when")} alarmOn={r.lit && !!ctx.order.when} />
    </>
  )
}

/* ---------- the cup count: "Make me", then [−] 2 cups [+] on one line, in every look ---------- */

function CupsOf({ look, ctx }: { look: Look; ctx: R3Ctx }) {
  const { order, set, go, still } = ctx
  const step: Stepper = {
    less: () => set({ cups: Math.max(1, order.cups - 1) }),
    more: () => set({ cups: Math.min(MAX_CUPS, order.cups + 1) }),
    noLess: order.cups <= 1,
    noMore: order.cups >= MAX_CUPS,
  }
  const next = <Bar label="Next" onPress={() => go("sentence")} alarm={false} />

  // In place: the whole sentence stays; the keys stand either side of the count where it is, the rest goes quiet
  if (look === "in-place")
    return (
      <>
        <TheWords ctx={ctx} editing="cups" roll step={step} />
        {next}
      </>
    )

  // As words: the same, with − and + as words of the sentence (no key bodies)
  if (look === "words")
    return (
      <>
        <TheWords ctx={ctx} editing="cups" roll step={{ ...step, glyph: true }} />
        {next}
      </>
    )

  // Big number: Cash App's amount between two round keys, its noun under it
  if (look === "big")
    return (
      <>
        <Fit>
          <Fitted fitKey="big-lead">
            <span className={s.dim}>Make me</span>
          </Fitted>
          <div className={s.bigRow} data-part="cups-big">
            <Key onStep={step.less} disabled={step.noLess} label="One fewer" className={s.bigKey}><Minus /></Key>
            <span className={s.bigFigure}>
              <span className={s.bigCount} aria-label={`${order.cups}`}><Roll value={order.cups} still={still} /></span>
              <span className={s.bigNoun}>{drinkNoun(order)}</span>
            </span>
            <Key onStep={step.more} disabled={step.noMore} label="One more" className={s.bigKey}><PlusIcon /></Key>
          </div>
        </Fit>
        {next}
      </>
    )

  // As drawn and Wheel: the sentence's head, "Make me [−] 2 cups [+]" (Wheel rolls the count)
  return (
    <>
      <TheWords ctx={ctx} editing="cups" upTo="noun" hush="dim" roll={look === "wheel"} step={step} />
      {next}
    </>
  )
}

/* ---------- the time ---------- */

function WhenOf({ look, ctx }: { look: Look; ctx: R3Ctx }) {
  const { order, set, go, still } = ctx
  // the editor works on a draft: from the + (no time yet) it proposes his 6:00pm; Next writes it into the order
  const [w, setW] = useState<When>(order.when ?? SUGGEST)
  const next = () => {
    set({ when: w })
    go("sentence")
  }
  const step: Stepper = {
    less: () => setW((x) => stepWhen(x, -1)),
    more: () => setW((x) => stepWhen(x, 1)),
    noLess: !w,
    noMore: slotOf(w) >= SLOTS.length - 1,
    labels: ["Earlier", "Later"],
  }
  const keys = (
    <>
      <Key onStep={step.less} disabled={step.noLess} label="Earlier"><Minus /></Key>
      <Key onStep={step.more} disabled={step.noMore} label="Later"><PlusIcon /></Key>
    </>
  )
  const onDay = () => setW((x) => (x ? swapDay(x) : x))
  const day: Day = w ? w.day : "now"
  const bar = <Bar label="Next" onPress={next} alarm={false} />

  if (look === "in-place")
    return (
      <>
        <TheWords ctx={ctx} editing="when" when={w} onDay={onDay} roll step={step} />
        {bar}
      </>
    )

  if (look === "big")
    return (
      <>
        <Fit>
          <div className={s.bigWhen} data-part="when-big">
            <span className={s.bigTime}><Roll value={w ? timeWord(w) : "Now"} still={still} /></span>
            <Segmented label="Day" options={DAYS.map((d) => ({ id: d, label: d[0].toUpperCase() + d.slice(1) }))} value={day} onChange={(d) => setW(toDay(d))} />
          </div>
        </Fit>
        <Bar label="Next" onPress={next} alarm={false}>{keys}</Bar>
      </>
    )

  if (look === "words") {
    const list = daySlots(day === "tomorrow" ? "tomorrow" : "today")
    return (
      <>
        <Fitted fitKey="when-words">
          {/* the white words read as the sentence: "Make it now", or "Make it today at 6:00pm" */}
          <span className={s.quiet}>Make it </span>
          <button className={s.choice} data-on={day === "now" || undefined} onClick={() => setW(toDay("now"))}>
            now
          </button>
          <span className={`${s.line} ${s.dayRow}`} data-part="day-choices">
            {(["today", "tomorrow"] as const).map((d) => (
              <button key={d} className={s.choice} data-on={d === day || undefined} onClick={() => setW(toDay(d))}>
                {d}
              </button>
            ))}
          </span>
          <span className={`${s.line} ${s.timesRow}`}>
            <span className={s.quiet}>at&nbsp;</span>
            <TimesRow list={list} w={w} onPick={(x) => setW(x)} />
          </span>
        </Fitted>
        {bar}
      </>
    )
  }

  if (look === "wheel") {
    const list = daySlots(day === "tomorrow" ? "tomorrow" : "today")
    const at = w ? Math.max(0, list.findIndex((x) => sameWhen(x, w))) : 0
    return (
      <>
        <Fit>
          <div className={s.wheels}>
            <Drum items={DAYS} index={DAYS.indexOf(day)} onChange={(i) => setW(toDay(DAYS[i]))} still={still} label="Day" width={180} />
            <Drum items={list.map(timeWord)} index={at} onChange={(i) => setW(list[i])} still={still} label="Time" width={166} quiet={!w} />
          </div>
        </Fit>
        {bar}
      </>
    )
  }

  // As drawn: "Make it today at 6:00pm", the keys and Now under it
  return (
    <>
      <Fit>
        <Fitted fitKey={`when|${w ? timeWord(w) + w.day : "now"}`} room={ROOM - 68}>
          <span className={s.dim}>Make it</span>
          <span className={s.line}>
            {w ? (
              <>
                <Word onPress={onDay} label="Day">{w.day}</Word>
                <span className={s.dim}>{" at "}</span>
                <Word label="Time">{timeWord(w)}</Word>
              </>
            ) : (
              <Word label="Time">now</Word>
            )}
          </span>
        </Fitted>
        <div className={s.steps}>
          {keys}
          <Key onStep={() => setW(null)} on={!w} label="Now">Now</Key>
        </div>
      </Fit>
      {bar}
    </>
  )
}

/** the day's times as words in a row that scrolls, running off the phone's edge like his carousel; the chosen one in view */
function TimesRow({ list, w, onPick }: { list: NonNullable<When>[]; w: When; onPick: (x: NonNullable<When>) => void }) {
  const at = w ? list.findIndex((x) => sameWhen(x, w)) : -1
  return (
    <span
      className={s.times}
      data-part="time-choices"
      ref={(el) => {
        if (!el) return
        const b = at < 0 ? undefined : (el.children[at] as HTMLElement | undefined)
        el.scrollLeft = b ? Math.max(0, b.offsetLeft - el.offsetLeft) : 0
      }}
    >
      {list.map((x) => (
        <button key={timeWord(x)} className={s.choice} data-on={sameWhen(x, w) || undefined} onClick={() => onPick(x)}>
          {timeWord(x)}
        </button>
      ))}
    </span>
  )
}

/** As words, close up: the coffee's name in its own gradient, on the three coffees the prototype brews */
function PaintedNames() {
  const rows: Partial<Order>[] = [{ coffee: "geisha" }, { coffee: "hambela", cups: 1, drink: "latte" }, { coffee: "pink", cups: 3, drink: "americano", when: null }]
  return (
    <Phone>
      {rows.map((o, i) => {
        const ctx: R3Ctx = { view: "sentence", order: { ...START_ORDER, ...o }, set: () => {}, go: () => {}, brew: () => {}, stop: () => {}, progress: 0, look: "words", still: true, sheetH: 580, skin: "flat" }
        return (
          <div key={i} style={{ position: "absolute", left: 0, width: "100%", top: 16 + i * 184, height: 168 }}>
            <TheWords ctx={ctx} plus="word" paint top={0} />
          </div>
        )
      })}
    </Phone>
  )
}

const LONG = { cups: 8, coffee: "pink", when: { day: "tomorrow" as const, h: 10, m: 30 } }

export const part: BottomPart = {
  id: "sentence",
  name: "Sentence",
  looks: [
    { id: "as-drawn", label: "As drawn", note: "His frame: dim words, the ones you change white, a + glyph to add a time; cups is \"Make me [−] 2 cups [+]\", the time its words over − + Now" },
    { id: "in-place", label: "In place", note: "Nothing leaves the sentence: round keys open either side of the word you're changing, where it stands, and it rolls; the rest goes quiet; a round + key adds a time; the alarm lights" },
    { id: "big", label: "Big number", note: "The value grows huge, Cash App's amount: the count between two round keys, its noun under it; the time over Now · Today · Tomorrow, − and + beside Next" },
    { id: "words", label: "As words", note: "The sentence is the picker: − and + as words, the day and the times as words you tap; the coffee's name in its own gradient; Schedule says what Brew will do" },
    { id: "wheel", label: "Wheel", note: "The time as two small wheels like the drink's, day and hour side by side (the cups as As drawn, rolling)" },
  ],
  views: ["home", "sentence", "cups", "when"],
  shots: [
    { view: "sentence", name: "The sentence" },
    { view: "sentence", name: "No time: its +", id: "sentence-now", order: { when: null, cups: 1, drink: "latte", levels: levelsOf("latte") } },
    { view: "sentence", name: "The longest", id: "sentence-long", order: LONG },
    { view: "cups", name: "Cups at 1", id: "cups-1", order: { cups: 1, drink: "latte", levels: levelsOf("latte") } },
    { view: "cups", name: "Cups at 8, steamed milk", id: "cups-8", order: { cups: 8, drink: "milk", when: LONG.when, levels: levelsOf("milk") } },
    { view: "when", name: "When" },
    { view: "when", name: "When, tomorrow at 10:30am", id: "when-long", order: LONG },
  ],
  frames: [{ id: "words--painted", name: "The coffee's name in its colour", group: "As words", w: 402, h: 568, fill: "#000", render: () => <PaintedNames /> }],
  Bottom: Bottom_,
}
