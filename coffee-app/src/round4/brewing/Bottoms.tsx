import type { ReactNode } from "react"
import { coffeeTone } from "../../coffee/data"
import { coffeeOf, drinkOf, timeWord } from "../data"
import { Bar, Fit as Block, GAP, Key, R4, SHEET_MIN, Sentence, Word } from "../kit"
import type { Order, R4Ctx } from "../types"
import { BrewArc, type ArcRun } from "./Arc"
import { StageDrum, type DrumRow } from "./Drum"
import { useFit } from "./fit"
import { BrewRuler } from "./Ruler"
import { CLOCK, leftWord, madeWords, minutesUntil, mss, readyWord, stageAt, stageFrac, stageLeft, startsWords, whatWords } from "./stages"
import s from "./brewing.module.css"

/**
 * The bottoms after Brew, one per look. Every view is ONE block above the bar (the kit's Fit), so the sheet ends GAP
 * above it and follows its height. The bar never has the alarm: the main action takes the full width. While it brews
 * there is no main action at all, only Stop, a quiet key in the bar's place.
 *
 *   ruler  what it's doing and the time left at 40, what that means in plain words, then the whole brew as a ruler
 *   drum   the stages on the wheel, the one on now in focus with its own time, a line filling under it
 *   arc    what it's doing and the time left, over a shallow arc of the brew sliding under a still pin
 */

/* ---------- shared pieces ---------- */

/** the tallest the block can be: the sheet at its shortest */
const BLOCK_MAX = R4.barTop - GAP - SHEET_MIN - GAP

/** "2 cups of Geisha": the count and the coffee white (the order's words), "of" dim */
export function What({ order }: { order: Order }) {
  const d = drinkOf(order.drink)
  return (
    <>
      <span className={s.on}>{`${order.cups} ${order.cups === 1 ? d.one : d.many}`}</span>
      {!d.noCoffee && (
        <>
          {" of "}
          <span className={s.on}>{coffeeOf(order.coffee).name}</span>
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
/** a figure that ticks, in tabular figures */
const Num = ({ children, dim }: { children: ReactNode; dim?: boolean }) => <span className={`${s.num} ${dim ? "" : s.on}`}>{children}</span>

/** the coffee's colour at x (0 lightest … 1 deepest) on black; steamed milk has none, so white */
export const toneOf = (o: Order) => (x: number) => (drinkOf(o.drink).noCoffee ? "rgba(255,255,255,0.78)" : coffeeTone(coffeeOf(o.coffee), x, true))

/** the bar while it brews: no main action, only Stop, a quiet key across the bar's place */
const StopBar = ({ ctx }: { ctx: R4Ctx }) => (
  <div className={s.keyBar} data-part="bar">
    <Key onPress={ctx.stop} className={s.wide}>
      Stop
    </Key>
  </div>
)
/** a line of detail with a quiet key at its end (Done) */
const DetailRow = ({ children, keyLabel, onKey }: { children: ReactNode; keyLabel: string; onKey: () => void }) => (
  <div className={s.detailRow}>
    <p className={s.detail}>{children}</p>
    <Key onPress={onKey} className={s.quiet}>
      {keyLabel}
    </Key>
  </div>
)

/** "Blooming ········ 1:16": what it's doing, and the time left on the whole brew */
const Statement = ({ ctx }: { ctx: R4Ctx }) => (
  <div className={s.statement}>
    <span>{stageAt(ctx.order, ctx.progress).now.name}</span>
    <Num>{leftWord(ctx.order, ctx.progress)}</Num>
  </div>
)
const Doing = ({ ctx }: { ctx: R4Ctx }) => <p className={s.detail}>{stageAt(ctx.order, ctx.progress).now.doing(ctx.order)}</p>

const brewNow = (ctx: R4Ctx) => {
  ctx.set({ when: null })
  ctx.go("brewing")
}
const cancel = (ctx: R4Ctx) => {
  ctx.set({ when: null })
  ctx.go("sentence")
}
/** while it waits: Cancel, a key, beside Brew, which takes the rest of the row */
const ScheduledBar = ({ ctx }: { ctx: R4Ctx }) => (
  <Bar label="Brew" onPress={() => brewNow(ctx)} alarm={false}>
    <Key onPress={() => cancel(ctx)} className={s.cancelKey}>
      Cancel
    </Key>
  </Bar>
)
const DoneBar = ({ ctx }: { ctx: R4Ctx }) => <Bar label="Rate this cup" onPress={() => ctx.go("rate")} alarm={false} />

/** "2 cups of Geisha / at 6:00pm": the time a word you tap (it opens When) */
const WaitWords = ({ ctx, less }: { ctx: R4Ctx; less: number }) => (
  <Said text={`${whatWords(ctx.order)} at ${timeWord(ctx.order.when!)}`} less={less}>
    <Line>
      <What order={ctx.order} />
    </Line>
    <Line>
      <Word onPress={() => ctx.go("when")} label="When">
        at {timeWord(ctx.order.when!)}
      </Word>
    </Line>
  </Said>
)
/** "2 cups of Geisha / ready to pour", his words */
const ReadyWords = ({ order, less }: { order: Order; less: number }) => (
  <Said text={`${whatWords(order)} ready to pour`} less={less}>
    <Line>
      <What order={order} />
    </Line>
    <Line>
      <span className={s.on}>ready to pour</span>
    </Line>
  </Said>
)

const DETAIL_ROOM = 8 + 40

/* ---------- Ruler ---------- */

const RULER_ROOM = 20 + 36 + 8 + 16

function RulerLook(ctx: R4Ctx) {
  const { view, order, progress } = ctx
  if (view === "scheduled" && order.when)
    return (
      <>
        <Block>
          <WaitWords ctx={ctx} less={DETAIL_ROOM + RULER_ROOM} />
          <p className={`${s.detail} ${s.afterWords}`}>{startsWords(order.when)}</p>
          <div className={s.track}>
            <BrewRuler order={order} progress={0} mode="empty" />
          </div>
        </Block>
        <ScheduledBar ctx={ctx} />
      </>
    )
  if (view !== "brewing")
    return (
      <>
        <Block>
          <ReadyWords order={order} less={DETAIL_ROOM + RULER_ROOM} />
          <DetailRow keyLabel="Done" onKey={() => ctx.go("home")}>
            {madeWords(order)}
          </DetailRow>
          <div className={s.track}>
            <BrewRuler order={order} progress={1} mode="done" />
          </div>
        </Block>
        <DoneBar ctx={ctx} />
      </>
    )
  return (
    <>
      <Block>
        <Statement ctx={ctx} />
        <Doing ctx={ctx} />
        <div className={s.track}>
          <BrewRuler order={order} progress={progress} />
        </div>
      </Block>
      <StopBar ctx={ctx} />
    </>
  )
}

/* ---------- Drum ---------- */

function DrumLook(ctx: R4Ctx) {
  const { view, order, progress, still } = ctx
  const { all, at } = stageAt(order, progress)
  const tone = toneOf(order)
  const stageRows: DrumRow[] = all.map((st) => ({ key: st.name, left: st.name, right: <Num>{mss(stageLeft(order, st, progress))}</Num> }))
  if (view === "scheduled" && order.when) {
    const rows: DrumRow[] = [
      {
        key: "wait",
        left: (
          <Word onPress={() => ctx.go("when")} label="When">
            At {timeWord(order.when)}
          </Word>
        ),
      },
      ...stageRows,
    ]
    return (
      <>
        <Block>
          <StageDrum rows={rows} focus={0} still={still} above={0} />
          <p className={`${s.detail} ${s.afterWords}`}>
            {whatWords(order)}
            <br />
            {startsWords(order.when)}
          </p>
        </Block>
        <ScheduledBar ctx={ctx} />
      </>
    )
  }
  if (view !== "brewing") {
    const rows: DrumRow[] = [...all.map((st) => ({ key: st.name, left: st.name })), { key: "ready", left: "Ready to pour" }]
    return (
      <>
        <Block>
          <StageDrum rows={rows} focus={all.length} still={still} above={2} below={0} />
          <DetailRow keyLabel="Done" onKey={() => ctx.go("home")}>
            {whatWords(order)}, made at {readyWord(order)}
          </DetailRow>
        </Block>
        <DoneBar ctx={ctx} />
      </>
    )
  }
  const st = all[Math.min(at, all.length - 1)]
  return (
    <>
      <Block>
        <StageDrum rows={stageRows} focus={Math.min(at, all.length - 1)} still={still} fill={{ f: stageFrac(st, progress), from: tone(st.a), to: tone(st.b) }} />
        <p className={`${s.detail} ${s.under}`}>
          {st.doing(order)}
          <br />
          {whatWords(order)}, <Num dim>{leftWord(order, progress)}</Num> left
        </p>
      </Block>
      <StopBar ctx={ctx} />
    </>
  )
}

/* ---------- Arc ---------- */

const ARC_ROOM = 12 + 88

function ArcLook(ctx: R4Ctx) {
  const { view, order, progress } = ctx
  const { all } = stageAt(order, progress)
  const tone = toneOf(order)
  const runs: ArcRun[] = all.map((st) => ({ label: st.name, a: st.a, b: st.b }))
  if (view === "scheduled" && order.when) {
    // the day's hours on one scale, now at the pin: the start 90 px to its right, the hours already gone filling the
    // left, then the brew itself (80 px) in its colours, named by its time
    const until = Math.max(10, minutesUntil(order.when))
    const PAST = 200
    const AHEAD = 90
    const BREW = 80
    const span = PAST + AHEAD + BREW
    const k = AHEAD / until
    const from = -PAST / k
    const at = (m: number) => (PAST + m * k) / span
    const HOURS = at(until)
    const nowAbs = CLOCK.h * 60 + CLOCK.m
    const hours: ArcRun[] = []
    let m = from
    while (m < until - 1e-6) {
      const abs = nowAbs + m
      const next = Math.min(until, (Math.floor(abs / 60 + 1e-9) + 1) * 60 - nowAbs)
      const h = ((Math.floor(abs / 60 + 1e-9) % 24) + 24) % 24
      const whole = Math.abs(abs - Math.round(abs / 60) * 60) < 1e-6
      hours.push({ label: whole ? `${((h + 11) % 12) + 1}${h < 12 ? "am" : "pm"}` : "", a: at(m), b: at(next) })
      m = next
    }
    hours.push({ label: timeWord(order.when), a: HOURS, b: 1, strong: true })
    return (
      <>
        <Block>
          <WaitWords ctx={ctx} less={DETAIL_ROOM + ARC_ROOM} />
          <p className={`${s.detail} ${s.afterWords}`}>{startsWords(order.when)}</p>
          <div className={s.arcWrap}>
            <BrewArc runs={hours} p={at(0)} span={span} colour={(t) => (t >= HOURS ? tone((t - HOURS) / (1 - HOURS)) : null)} paintAll />
          </div>
        </Block>
        <ScheduledBar ctx={ctx} />
      </>
    )
  }
  if (view !== "brewing")
    return (
      <>
        <Block>
          <ReadyWords order={order} less={DETAIL_ROOM + ARC_ROOM} />
          <DetailRow keyLabel="Done" onKey={() => ctx.go("home")}>
            {madeWords(order)}
          </DetailRow>
          <div className={s.arcWrap}>
            <BrewArc runs={runs} p={0.8} span={680} colour={tone} done />
          </div>
        </Block>
        <DoneBar ctx={ctx} />
      </>
    )
  return (
    <>
      <Block>
        <Statement ctx={ctx} />
        <Doing ctx={ctx} />
        <div className={s.arcWrap}>
          <BrewArc runs={runs} p={progress} span={680} colour={tone} />
        </div>
      </Block>
      <StopBar ctx={ctx} />
    </>
  )
}

export const BOTTOMS: Record<string, (ctx: R4Ctx) => ReactNode> = { ruler: RulerLook, drum: DrumLook, arc: ArcLook }
