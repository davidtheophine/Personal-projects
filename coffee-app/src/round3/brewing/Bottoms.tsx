import { Fragment, type ReactNode } from "react"
import { coffeeOf } from "../../coffee/data"
import { stepsOf } from "../../coffee/contour/stack"
import { coffeeWord, cupsWords, drinkOf, timeWord } from "../data"
import { Bar, Fit as Block, GAP, Key, R3, SHEET_MIN, Sentence, Word } from "../kit"
import type { Order, R3Ctx } from "../types"
import { useFit } from "./fit"
import { DISPLAY_RINGS, ringsAt } from "./Screen"
import { leftWord, readyWord, stageAt, startsWords, whatWords } from "./time"
import s from "./brewing.module.css"

/**
 * The bottoms after Brew, one per look. Each view is ONE block above the bar (the kit's Fit): the sentence and
 * whatever goes with it (Scheduled's line, the steps line, the countdown's figure), so the sheet ends GAP above it and
 * follows its height. The sentence keeps his grammar: the order's own words ("2 cups", "Geisha") stay white where his
 * sentence put them, the words between stay dim, so Brew only turns "Make me" into "Making" and the time into what's
 * left. Nothing in it can be changed while it brews; in Scheduled the time can (it opens When), so it stays a word.
 */

/* ---------- shared pieces ---------- */

/** the tallest the block can be: the sheet at its shortest */
const BLOCK_MAX = R3.barTop - GAP - SHEET_MIN - GAP
/** Scheduled's line under the sentence: 12 above it, 24 tall */
const NOTE = 12 + 24

/** "2 cups of Geisha": the count and the coffee white (the order's words), "of" dim */
export function What({ order, on = true }: { order: Order; on?: boolean }) {
  const c = on ? s.on : undefined
  return (
    <>
      <span className={c}>{cupsWords(order)}</span>
      {!drinkOf(order.drink).noCoffee && (
        <>
          {" of "}
          <span className={c}>{coffeeWord(order)}</span>
        </>
      )}
    </>
  )
}

/** The sentence at his size, stepped down only if the order is too long for the block (`less`: what else is in it) */
function Said({ text, less = 0, children }: { text: string; less?: number; children: ReactNode }) {
  const { ref, size } = useFit(text, BLOCK_MAX - less)
  return (
    <Sentence style={{ fontSize: size }}>
      <span ref={ref} className={s.block}>
        {children}
      </span>
    </Sentence>
  )
}

const Line = ({ children }: { children: ReactNode }) => <span className={s.line}>{children}</span>
/** a time that ticks, white, in tabular figures */
const Num = ({ children }: { children: ReactNode }) => <span className={`${s.num} ${s.on}`}>{children}</span>

/** "at 6:00pm", a word you tap (it opens When); the day is on the line under it */
const At = ({ ctx }: { ctx: R3Ctx }) => (
  <Word onPress={() => ctx.go("when")} label="When">
    at {timeWord(ctx.order.when!)}
  </Word>
)

const brewNow = (ctx: R3Ctx) => {
  ctx.set({ when: null })
  ctx.go("brewing")
}
/** Scheduled's bar: Cancel (a key: back to the sentence, the order kept), Brew now, and the alarm lit (it opens When) */
const ScheduledBar = (ctx: R3Ctx) => (
  <Bar label="Brew now" onPress={() => brewNow(ctx)} onAlarm={() => ctx.go("when")} alarmOn>
    <Key onPress={ctx.stop}>Cancel</Key>
  </Bar>
)
/** Brewing's bar: Stop (back to the sentence, the order kept) */
const StopBar = (ctx: R3Ctx) => <Bar label="Stop" onPress={ctx.stop} alarm={false} />
/** Done's bar: Make another (a key: the same order, back in the sentence), then Done (home) */
const DoneBar = (ctx: R3Ctx) => (
  <Bar label="Done" onPress={() => ctx.go("home")} alarm={false}>
    <Key onPress={() => ctx.go("sentence")}>Make another</Key>
  </Bar>
)

/** Scheduled, as most looks have it: what, then "at 6:00pm" (a word you tap), then the day and how long until */
function Scheduled(ctx: R3Ctx & { whatOn?: boolean }) {
  const { order } = ctx
  const w = order.when
  if (!w) return <Done {...ctx} />
  return (
    <>
      <Block>
        <Said text={`${whatWords(order)} at ${timeWord(w)}`} less={NOTE}>
          <Line>
            <What order={order} on={ctx.whatOn ?? true} />
          </Line>
          <Line>
            <At ctx={ctx} />
          </Line>
        </Said>
        <p className={s.note}>{startsWords(w)}</p>
      </Block>
      <ScheduledBar {...ctx} />
    </>
  )
}

const DoneWords = ({ order, less }: { order: Order; less?: number }) => (
  <Said text={`${whatWords(order)} ready to pour`} less={less}>
    <Line>
      <What order={order} />
    </Line>
    <Line>
      <span className={s.on}>ready to pour</span>
    </Line>
  </Said>
)

/** Done, as most looks have it: "2 cups of Geisha / ready to pour" */
function Done(ctx: R3Ctx) {
  return (
    <>
      <Block>
        <DoneWords order={ctx.order} />
      </Block>
      <DoneBar {...ctx} />
    </>
  )
}

/** "Making / 2 cups of Geisha / 1:15 left": his sentence, its verb in the present and its time turned to what's left */
const MakingWords = ({ ctx, verb = "Making", whatOn = true, less }: { ctx: R3Ctx; verb?: ReactNode; whatOn?: boolean; less?: number }) => (
  <Said text={`Making ${whatWords(ctx.order)}`} less={less}>
    <Line>{verb}</Line>
    <Line>
      <What order={ctx.order} on={whatOn} />
    </Line>
    <Line>
      <Num>{leftWord(ctx.order, ctx.progress)}</Num> left
    </Line>
  </Said>
)

/* ---------- As drawn: the sentence changes tense; the time becomes what's left ---------- */

export function AsDrawn(ctx: R3Ctx) {
  if (ctx.view === "scheduled") return <Scheduled {...ctx} />
  if (ctx.view === "done") return <Done {...ctx} />
  return (
    <>
      <Block>
        <MakingWords ctx={ctx} />
      </Block>
      <StopBar {...ctx} />
    </>
  )
}

/* ---------- Fill: the sentence is the progress, filling dim to white letter by letter ---------- */

/** A sentence whose letters turn white in reading order up to `p` (0–1); words never break */
function Filling({ lines, p }: { lines: string[]; p: number }) {
  const total = lines.reduce((a, l) => a + l.replace(/ /g, "").length, 0)
  let k = Math.round(p * total)
  return (
    <>
      {lines.map((l, i) => (
        <Line key={i}>
          {l.split(" ").map((word, j) => (
            <Fragment key={j}>
              {j > 0 && " "}
              <span className={s.word}>
                {[...word].map((ch, n) => (
                  <span key={n} className={k-- > 0 ? s.on : undefined}>
                    {ch}
                  </span>
                ))}
              </span>
            </Fragment>
          ))}
        </Line>
      ))}
    </>
  )
}

export function Fill(ctx: R3Ctx) {
  const { view, order, progress } = ctx
  if (view === "scheduled" && order.when) return <Scheduled {...ctx} whatOn={false} />
  const done = view !== "brewing"
  const lines = done ? [whatWords(order), "ready to pour"] : ["Making", whatWords(order), `ready at ${readyWord(order)}`]
  return (
    <>
      <Block>
        <Said text={lines.join(" ")}>
          <Filling lines={lines} p={done ? 1 : progress} />
        </Said>
      </Block>
      {done ? <DoneBar {...ctx} /> : <StopBar {...ctx} />}
    </>
  )
}

/* ---------- Rings: As drawn's sentence over a line of the coffee's own steps (the display's rings) ---------- */

/** the steps line: one flat step per ring on the display, its tone when that ring is drawn (white for steamed milk,
 * which has no coffee and so no colour) */
function Steps({ order, count }: { order: Order; count: number }) {
  const milk = drinkOf(order.drink).noCoffee
  const tones = milk ? Array.from({ length: DISPLAY_RINGS }, () => "#fff") : stepsOf(coffeeOf(order.coffee), "card", true, { n: DISPLAY_RINGS }).map((t) => t.colour)
  return (
    <div className={s.steps} aria-label={`${count} of ${DISPLAY_RINGS}`}>
      {tones.map((c, i) => (
        <span key={i} style={i < count ? { background: c } : undefined} />
      ))}
    </div>
  )
}
/** the steps line's room in the block: 20 above it, 4 tall */
const STEPS = 20 + 4

export function Rings(ctx: R3Ctx) {
  const { view, order, progress } = ctx
  if (view === "scheduled") return <Scheduled {...ctx} />
  const done = view === "done"
  return (
    <>
      <Block>
        {done ? <DoneWords order={order} less={STEPS} /> : <MakingWords ctx={ctx} less={STEPS} />}
        <Steps order={order} count={done ? DISPLAY_RINGS : ringsAt(progress)} />
      </Block>
      {done ? <DoneBar {...ctx} /> : <StopBar {...ctx} />}
    </>
  )
}

/* ---------- Countdown: the time left, big, in tabular figures, at the top of the block ---------- */

/** the order under the figure at 20, in the lines it has (one when Scheduled's line follows it; 18 for the longest name) */
function Under({ text, lines, children }: { text: string; lines: number; children: ReactNode }) {
  const { ref, size } = useFit(text, 24 * lines, [20, 18, 16])
  return (
    <p className={s.under} style={{ fontSize: size }}>
      <span ref={ref} className={s.block}>
        {children}
      </span>
    </p>
  )
}

export function Countdown(ctx: R3Ctx) {
  const { view, order, progress, go } = ctx
  const w = order.when
  const sched = view === "scheduled" && w
  const lead = view === "brewing" ? "Making " : ""
  const tail = view === "done" ? " to pour" : ""
  return (
    <>
      <Block>
        <div className={s.big}>
          {view === "brewing" ? (
            <>
              <span className={s.num}>{leftWord(order, progress)}</span>
              <span className={s.bigUnit}>left</span>
            </>
          ) : sched ? (
            <Word onPress={() => go("when")} label="When">
              <span className={s.num}>{timeWord(w).slice(0, -2)}</span>
              <span className={s.bigUnit}>{timeWord(w).slice(-2)}</span>
            </Word>
          ) : (
            "Ready"
          )}
        </div>
        <Under text={`${lead}${whatWords(order)}${tail}`} lines={sched ? 1 : 2}>
          {lead}
          <What order={order} />
          {tail}
        </Under>
        {sched && <p className={s.noteTight}>{startsWords(w)}</p>}
      </Block>
      {sched ? <ScheduledBar {...ctx} /> : view === "done" ? <DoneBar {...ctx} /> : <StopBar {...ctx} />}
    </>
  )
}

/* ---------- Steps: what the machine is doing, as the sentence's verb ---------- */

export function Stages(ctx: R3Ctx) {
  const { view, order, progress } = ctx
  if (view === "scheduled") return <Scheduled {...ctx} />
  if (view === "done") return <Done {...ctx} />
  const { all, at } = stageAt(order, progress)
  const stage = all[Math.min(at, all.length - 1)]
  return (
    <>
      <Block>
        <MakingWords ctx={ctx} verb={<span className={s.on}>{stage.verb}</span>} whatOn={false} />
      </Block>
      <StopBar {...ctx} />
    </>
  )
}
