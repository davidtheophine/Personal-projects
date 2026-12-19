import { useId, useMemo, type ReactNode } from "react"
import { useFit } from "../../brewing/fit"
import { leftWord, madeWords, stageAt, whatWords } from "../../brewing/stages"
import { coffeeOf, drinkOf } from "../../data"
import { Avatar, GAP, R4, SHEET_MIN, Sentence, TopSheet, circlesFor } from "../../kit"
import type { IdeaImpl, Order, R4Ctx } from "../../types"
import { indexAngle, inkFor, labelsOf, pathAt, planOf, ringState } from "./rings-plan"
import { Block, ReadyBar, SheetCircles, StopBar } from "./shared"
import b from "../../brewing/brewing.module.css"
import s from "./ideas.module.css"

/**
 * Rings forming (his round-3 favourite, done properly). While it brews the sheet shows what's being made, not the
 * machine making it: the coffee's own Contour, big, as a contour map of the brew. Each stage owns a band of rings,
 * rim to core, named along its band; as each ring's slice of the brew runs its colour flows in from the rim, so the
 * coloured part is what's done, the hairlines what's to come, and the colour's front is now. What it's doing and
 * the time left are the statement under the sheet, what that means under it, Stop in the bar. Ready: the whole
 * Contour, the names gone, "2 cups of Geisha / ready to pour".
 *
 * Steamed milk has no coffee: the same rings as plain circles, coloured in white (no hue, no taste to draw).
 */

/** the sheet's own ground, which a ring still to come shows */
const GROUND = "#f2f2f2"
/** the map still to come: a stage's first ring an index contour, the rings between it faint (as a survey map draws them) */
const HAIR = { index: "rgba(0, 0, 0, 0.26)", between: "rgba(0, 0, 0, 0.09)" }
const HAIR_MILK = { index: "rgba(0, 0, 0, 0.2)", between: "rgba(0, 0, 0, 0.08)" }
/** the stages' names on the map: Inter Medium 13, the one on now 15 */
const NAME = 13

/** the tallest the block can be: the sheet at its shortest */
const BLOCK_MAX = R4.barTop - GAP - SHEET_MIN - GAP

export function RingsFigure({ order, progress, done, w, h }: { order: Order; progress: number; done: boolean; w: number; h: number }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "")
  const plan = useMemo(() => planOf(order, w, h, false), [order, w, h])
  const angle = useMemo(() => indexAngle(plan), [plan])
  const p = done ? 1 : progress
  const n = plan.rings.length
  const states = plan.rings.map((r) => (done ? 1 : ringState(r, p)))
  // the ring forming: its colour has flowed in from its rim this far toward the next ring (none: all drawn)
  const k = states.findIndex((x) => x < 1)
  const front = k < 0 ? 0 : plan.rings[k].s + ((k + 1 < n ? plan.rings[k + 1].s : 0) - plan.rings[k].s) * states[k]
  const drawn = k < 0 ? n : states[k] > 0 ? k + 1 : k
  const now = stageAt(order, p).at
  const labels = done ? [] : labelsOf(plan, NAME, now, angle, k < 0 ? undefined : states[k] > 0 ? front : plan.rings[k].s)
  const hair = plan.milk ? HAIR_MILK : HAIR
  const firsts = new Set(plan.bands.map((x) => x.i0))
  const contour = (i: number) => <path key={`h${i}`} d={pathAt(plan, plan.rings[i].s)} fill="none" stroke={firsts.has(i) ? hair.index : hair.between} strokeWidth={firsts.has(i) ? 0.75 : 0.6} />
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className={s.figureSvg} role="img" aria-label={done ? `${whatWords(order)}, ready` : `${stageAt(order, p).now.name}, ${leftWord(order, p)} left`}>
      <g transform={`translate(${plan.dx} ${plan.dy})`}>
        {/* the rings drawn so far, rim first, each a flat step of the coffee's gradient (Contour's own fills) */}
        {plan.rings.slice(0, drawn).map((r, i) => (
          <path key={i} d={pathAt(plan, r.s)} fill={r.colour} />
        ))}
        {k >= 0 && (
          <>
            {/* the front: the colour has reached this far in from the rim; inside it, the sheet */}
            {front > 0.002 && <path d={pathAt(plan, front)} fill={GROUND} />}
            {/* the map still to come: its contours as hairlines, each stage's first an index contour */}
            {plan.rings.map((_, i) => (i > k || (i === k && states[k] === 0) ? contour(i) : null))}
          </>
        )}
        {/* steamed milk's rings are white on the pale sheet: their contours stay drawn over the white */}
        {plan.milk && plan.rings.map((_, i) => (i < drawn ? contour(i) : null))}
      </g>
      {labels.map((l) => {
        const ink = inkFor(plan, l, k < 0 ? 0 : states[k] > 0 ? front : plan.rings[k].s, GROUND)
        const ahead = l.stage > now
        return (
          <g key={l.stage}>
            <path id={`${id}l${l.stage}`} d={l.d} fill="none" />
            <text className={s.stageName} style={{ fontSize: l.size }} fill={ink} fillOpacity={ahead ? 0.42 : 1} dominantBaseline="central">
              <textPath href={`#${id}l${l.stage}`} startOffset="50%" textAnchor="middle">
                {l.word}
              </textPath>
            </text>
          </g>
        )
      })}
    </svg>
  )
}

/* ---------- the sheet: the Contour where the machine was, the circles at its foot ---------- */

/** the figure's box on the sheet: under the settings button's row, above the circles */
export const figureBox = (sheetH: number) => {
  const top = 44
  const bottom = circlesFor(sheetH) - 22
  return { x: 20, y: top, w: R4.W - 40, h: bottom - top }
}

function RingsSheet(ctx: R4Ctx) {
  const f = figureBox(ctx.sheetH)
  return (
    <TopSheet height={ctx.sheetH} still={ctx.still}>
      <Avatar onPress={() => ctx.go("settings")} />
      <div className={s.figure} style={{ left: f.x, top: f.y, width: f.w, height: f.h }}>
        <RingsFigure order={ctx.order} progress={ctx.progress} done={ctx.view !== "brewing"} w={f.w} h={f.h} />
      </div>
      <SheetCircles {...ctx} />
    </TopSheet>
  )
}

/* ---------- under the sheet: the statement, what it means, then Stop; ready, his words ---------- */

function Said({ text, less = 0, children }: { text: string; less?: number; children: ReactNode }) {
  const { ref, size } = useFit(text, BLOCK_MAX - less)
  return (
    <Sentence style={{ fontSize: size }}>
      <span ref={ref} className={b.block}>
        {children}
      </span>
    </Sentence>
  )
}

/** "2 cups of Geisha": the order's words white, "of" dim; a coffee's name never breaks (Gayo Wet-Hulled moves down whole) */
function What({ order }: { order: Order }) {
  const d = drinkOf(order.drink)
  return (
    <>
      <span className={b.on}>{`${order.cups} ${order.cups === 1 ? d.one : d.many}`}</span>
      {!d.noCoffee && (
        <>
          {" of "}
          <span className={`${b.on} ${s.whole}`}>{coffeeOf(order.coffee).name}</span>
        </>
      )}
    </>
  )
}

function RingsBottom(ctx: R4Ctx) {
  const { order, progress } = ctx
  if (ctx.view === "brewing") {
    const now = stageAt(order, progress).now
    return (
      <>
        <Block>
          <div className={b.statement}>
            <span>{now.name}</span>
            <span className={`${b.num} ${b.on}`}>{leftWord(order, progress)}</span>
          </div>
          <p className={b.detail}>{now.doing(order)}</p>
        </Block>
        <StopBar ctx={ctx} />
      </>
    )
  }
  return (
    <>
      <Block>
        <Said text={`${whatWords(order)} ready to pour`} less={32}>
          <span className={b.line}>
            <What order={order} />
          </span>
          <span className={`${b.line} ${b.on}`}>ready to pour</span>
        </Said>
        <p className={`${b.detail} ${b.afterWords}`}>{madeWords(order)}</p>
      </Block>
      <ReadyBar ctx={ctx} />
    </>
  )
}

export const rings: IdeaImpl = {
  label: "Rings forming",
  note: "The coffee’s Contour where the machine was, a map of the brew: each stage a band of rings, named along it, coloured in rim to core as it runs; what it’s doing and the time left as the statement. Ready: the whole Contour",
  Sheet: RingsSheet,
  Bottom: RingsBottom,
}
