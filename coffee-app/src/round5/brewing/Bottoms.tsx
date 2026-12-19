import type { ReactNode } from "react"
import { coffeeTone } from "../../coffee/data"
import { coffeeOf, drinkOf, ofWord, timeWord, whatWords } from "../data"
import { Bar, Fit as Block, GAP, Key, R5, SHEET_MIN, Sentence, Word } from "../kit"
import type { Order, R5Ctx } from "../types"
import { useFit } from "./fit"
import { BrewRuler } from "./Ruler"
import { leftWord, madeWords, stageAt, startsWords } from "./stages"
import s from "./brewing.module.css"

/**
 * The bottoms after Brew, in Ruler (his round-4 pick; Drum and Arc are gone). Every view is ONE block above the bar
 * (the kit's Fit), so the sheet ends GAP above it and follows its height. The bar never has the alarm: the main action
 * takes the full width. While it brews there is no main action at all, only Stop, a quiet key in the bar's place.
 *
 *   brewing    what it's doing and the time left at 40, what that means in plain words, then the whole brew as a ruler
 *   done       "2 cups of Geisha / ready to pour", how it was made, the ruler all lit; Rate | Done in the bar
 *   scheduled  "2 cups of Geisha / at 6:00pm" (the time opens When), when it starts; no tracker (his "No progress
 *              tracker when its scheduled"): nothing has started, so there's nothing to track
 */

/* ---------- shared pieces ---------- */

/** the tallest the block can be: the sheet at its shortest */
const BLOCK_MAX = R5.barTop - GAP - SHEET_MIN - GAP

/** "2 cups of Geisha", "1 latte with Hambela": the count and the coffee white (the order's words), "of"/"with" dim */
export function What({ order }: { order: Order }) {
  const d = drinkOf(order.drink)
  return (
    <>
      <span className={`${s.on} ${s.keep}`}>{`${order.cups} ${order.cups === 1 ? d.one : d.many}`}</span>
      {!d.noCoffee && (
        <>
          {` ${ofWord(order.drink)} `}
          <span className={`${s.on} ${s.keep}`}>{coffeeOf(order.coffee).name}</span>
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
const StopBar = ({ ctx }: { ctx: R5Ctx }) => (
  <div className={s.keyBar} data-part="bar">
    <Key onPress={ctx.stop} className={s.wide}>
      Stop
    </Key>
  </div>
)
/** "Blooming ········ 1:16": what it's doing, and the time left on the whole brew */
const Statement = ({ ctx }: { ctx: R5Ctx }) => (
  <div className={s.statement}>
    <span>{stageAt(ctx.order, ctx.progress).now.name}</span>
    <Num>{leftWord(ctx.order, ctx.progress)}</Num>
  </div>
)
const Doing = ({ ctx }: { ctx: R5Ctx }) => <p className={s.detail}>{stageAt(ctx.order, ctx.progress).now.doing(ctx.order)}</p>

const brewNow = (ctx: R5Ctx) => {
  ctx.set({ when: null })
  ctx.go("brewing")
}
const cancel = (ctx: R5Ctx) => {
  ctx.set({ when: null })
  ctx.go("sentence")
}
/** while it waits: Cancel, a key, beside Brew, which takes the rest of the row */
const ScheduledBar = ({ ctx }: { ctx: R5Ctx }) => (
  <Bar label="Brew" onPress={() => brewNow(ctx)} alarm={false}>
    <Key onPress={() => cancel(ctx)} className={s.cancelKey}>
      Cancel
    </Key>
  </Bar>
)
/** when it's made: Done is the main action (back Home), Rate a key beside it (his "make rate a seconday button and make
 * primary button done"), laid out as Cancel | Brew is while it waits */
const DoneBar = ({ ctx }: { ctx: R5Ctx }) => (
  <Bar label="Done" onPress={() => ctx.go("home")} alarm={false}>
    <Key onPress={() => ctx.go("rate")} className={s.cancelKey}>
      Rate
    </Key>
  </Bar>
)

/** "2 cups of Geisha / at 6:00pm": the time a word you tap (it opens When) */
const WaitWords = ({ ctx, less }: { ctx: R5Ctx; less: number }) => (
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

function RulerLook(ctx: R5Ctx) {
  const { view, order, progress } = ctx
  if (view === "scheduled" && order.when)
    return (
      <>
        <Block>
          <WaitWords ctx={ctx} less={DETAIL_ROOM} />
          <p className={`${s.detail} ${s.afterWords}`}>{startsWords(order.when)}</p>
        </Block>
        <ScheduledBar ctx={ctx} />
      </>
    )
  if (view !== "brewing")
    return (
      <>
        <Block>
          <ReadyWords order={order} less={DETAIL_ROOM + RULER_ROOM} />
          {/* no Done key at the line's end any more (his "remove this done button from everywhere"): Done is the bar's */}
          <p className={`${s.detail} ${s.afterWords}`}>{madeWords(order)}</p>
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

export const BOTTOMS: Record<string, (ctx: R5Ctx) => ReactNode> = { ruler: RulerLook }
export { RulerLook }
