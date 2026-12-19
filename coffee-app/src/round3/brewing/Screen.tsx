import { animate } from "motion/react"
import { useEffect, useState, type ReactNode } from "react"
import { ringPath, stackOf, type Stack } from "../../coffee/contour/stack"
import { coffeeOf } from "../../coffee/data"
import { drinkOf, timeWord } from "../data"
import { SPRING } from "../kit"
import type { Order, R3Ctx } from "../types"
import { leftWord, mss, stageAt, stageLeft, startsWords, untilWords } from "./time"
import s from "./brewing.module.css"

/**
 * What the machine's own display shows after Brew. Drawn in the display's own units, 112 × 137 (the display box of
 * the machine at the sentence's size, `displayBox`), as one SVG that scales with the box. Every screen keeps the
 * machine's grid: a 12 inset, its name at the top, the figure in the middle, a quiet foot.
 *
 * Figma: a 112 × 137 frame, black, corner 2, clip content; Inter Medium 7 (the labels) and the figure's size; white
 * and white at 38 %.
 */
export const DW = 112
export const DH = 137
const X = 12
const RIGHT = DW - X

/** words wrapped to a width, by Inter Medium's rough advance (capitals 0.68 em, lower case 0.55, space 0.28) */
function wrap(text: string, size: number, width: number) {
  const adv = (w: string) => [...w].reduce((a, ch) => a + (ch === " " ? 0.28 : /[A-Z]/.test(ch) ? 0.68 : 0.55), 0) * size
  const out: string[] = []
  for (const w of text.split(" ")) {
    const last = out[out.length - 1]
    if (last !== undefined && adv(`${last} ${w}`) <= width) out[out.length - 1] = `${last} ${w}`
    else out.push(w)
  }
  return out
}

function Frame({ label, children }: { label: string; children: ReactNode }) {
  return (
    <svg className={s.display} viewBox={`0 0 ${DW} ${DH}`} width="100%" height="100%" preserveAspectRatio="xMidYMid meet" role="img" aria-label={label}>
      {children}
    </svg>
  )
}

/** the drink's name, top left, as the machine lists its drinks */
const Title = ({ order, right }: { order: Order; right?: ReactNode }) => (
  <>
    <text x={X} y={20} className={s.dLabel}>
      {drinkOf(order.drink).name}
    </text>
    {right}
  </>
)
/** the coffee in the hopper, at the foot (none for steamed milk), bottom aligned */
function Foot({ order, extra }: { order: Order; extra?: string }) {
  const rows = [...(drinkOf(order.drink).noCoffee ? [] : wrap(coffeeOf(order.coffee).name, 7, RIGHT - X)), ...(extra ? [extra] : [])]
  return (
    <>
      {rows.map((r, i) => (
        <text key={i} x={X} y={DH - 12 - (rows.length - 1 - i) * 9} className={`${s.dLabel} ${s.dDim}`}>
          {r}
        </text>
      ))}
    </>
  )
}
const cupsLine = (o: Order) => `${o.cups} ${o.cups === 1 ? "cup" : "cups"}`

/* ---------- As drawn, and Countdown: the drink, the figure, a hairline of the time gone ---------- */

export function NumbersScreen(ctx: R3Ctx) {
  const { view, order, progress } = ctx
  const figure = view === "brewing" ? leftWord(order, progress) : view === "scheduled" && order.when ? timeWord(order.when) : "Ready"
  const under = view === "brewing" ? "left" : view === "scheduled" && order.when ? startsWords(order.when) : "to pour"
  return (
    <Frame label={`The machine: ${figure}`}>
      <Title order={order} />
      <text x={X} y={30} className={`${s.dLabel} ${s.dDim}`}>
        {cupsLine(order)}
      </text>
      <text x={X - 1} y={66} className={s.dFigure}>
        {figure}
      </text>
      <text x={X} y={78} className={`${s.dLabel} ${s.dDim}`}>
        {under}
      </text>
      {view === "brewing" && (
        <>
          <rect x={X} y={86} width={RIGHT - X} height={1} className={s.dTrack} />
          <rect x={X} y={86} width={(RIGHT - X) * progress} height={1} className={s.dFill} />
        </>
      )}
      <Foot order={order} />
    </Frame>
  )
}

/* ---------- Fill: the figure alone, as big as the display takes it ---------- */

export function FigureScreen(ctx: R3Ctx) {
  const { view, order, progress } = ctx
  const w = view === "scheduled" ? order.when : null
  const figure = view === "brewing" ? leftWord(order, progress) : w ? timeWord(w).slice(0, -2) : "Ready"
  const under = view === "brewing" ? "left" : w ? startsWords(w) : "to pour"
  return (
    <Frame label={`The machine: ${figure} ${under}`}>
      <Title order={order} />
      <text x={X} y={30} className={`${s.dLabel} ${s.dDim}`}>
        {cupsLine(order)}
      </text>
      <text x={X - 1.5} y={84} className={s.dHuge}>
        {figure}
        {w && (
          <tspan className={s.dUnit} dx={2}>
            {timeWord(w).slice(-2)}
          </tspan>
        )}
      </text>
      <text x={X} y={98} className={`${s.dLabel} ${s.dDim}`}>
        {under}
      </text>
    </Frame>
  )
}

/* ---------- Rings: the coffee's Contour, drawn ring by ring from its rim to its core as it brews ---------- */

/** rings on the display: 12, so each is a twelfth of the brew (the card's 9 rings stepped finer) */
export const DISPLAY_RINGS = 12
const MARK = { x: 8, y: 28, w: DW - 16, h: 78 }

/** how many rings are drawn at this progress: the rim the moment it starts, then one each eleventh of the brew, the
 * core (its deepest tone) only when it's ready */
export const ringsAt = (progress: number, n = DISPLAY_RINGS) => Math.max(1, Math.min(n, 1 + Math.floor(progress * (n - 1) + 1e-9)))

/** One ring, growing out of the core to its place when it's drawn (a spring; at once when still) */
function Ring({ d, fill, grow, still }: { d: (scale: number) => string; fill: string; grow: number; still: boolean }) {
  const [k, setK] = useState(still ? 1 : 0)
  useEffect(() => {
    if (still) return setK(1)
    const c = animate(0, 1, { ...SPRING, onUpdate: setK })
    return () => c.stop()
  }, [still])
  return <path d={d(grow * k)} fill={fill} />
}

export function Contour({ order, count, outline, still, box = MARK }: { order: Order; count: number; outline?: boolean; still: boolean; box?: { x: number; y: number; w: number; h: number } }) {
  const st: Stack = stackOf(coffeeOf(order.coffee), "card", box.w, box.h, true, { n: DISPLAY_RINGS })
  const ox = box.x + st.dx
  const oy = box.y + st.dy
  return (
    <g transform={`translate(${ox} ${oy})`}>
      {outline && <path d={ringPath(st.segs, st.pivot, 1)} className={s.dOutline} />}
      {st.scales.slice(0, count).map((sc, i) => (
        <Ring key={i} d={(k) => ringPath(st.segs, st.pivot, Math.max(0.001, k))} grow={sc} fill={st.steps[i].colour} still={still} />
      ))}
    </g>
  )
}

/** Steamed milk has no coffee, so no Contour and no colour: the machine shows the figure alone (Fill's screen) */
export function RingsScreen(ctx: R3Ctx) {
  const { view, order, progress, still } = ctx
  if (drinkOf(order.drink).noCoffee) return <FigureScreen {...ctx} />
  const w = order.when
  const right = view === "brewing" ? leftWord(order, progress) : view === "scheduled" && w ? timeWord(w) : "Ready"
  const count = view === "brewing" ? ringsAt(progress) : view === "done" ? DISPLAY_RINGS : 0
  return (
    <Frame label={`The machine: ${right}`}>
      <Title
        order={order}
        right={
          <text x={RIGHT} y={20} textAnchor="end" className={s.dLabel}>
            {right}
          </text>
        }
      />
      <Contour order={order} count={count} outline={view === "scheduled"} still={still} />
      <Foot order={order} extra={view === "scheduled" && w ? `Starts ${untilWords(w)}` : undefined} />
    </Frame>
  )
}

/* ---------- Steps: what the machine is doing, listed as it lists its drinks ---------- */

export function StagesScreen(ctx: R3Ctx) {
  const { view, order, progress } = ctx
  const p = view === "done" ? 1 : view === "brewing" ? progress : 0
  const { all, at } = stageAt(order, p)
  const w = order.when
  const top = 50
  const pitch = 15
  return (
    <Frame label={view === "done" ? "The machine: ready" : `The machine: ${all[at]?.name ?? ""}`}>
      <Title order={order} />
      <text x={X} y={30} className={`${s.dLabel} ${s.dDim}`}>
        {cupsLine(order)}
      </text>
      {all.map((st, i) => {
        const y = top + i * pitch
        const done = i < at
        const now = view === "brewing" && i === at
        return (
          <g key={st.name}>
            {done && <rect x={X} y={y + 4} width={RIGHT - X} height={1} className={s.dDone} />}
            <text x={X} y={y} className={`${s.dStage} ${now ? "" : s.dDim}`}>
              {st.name}
            </text>
            {now && (
              <>
                <text x={RIGHT} y={y} textAnchor="end" className={s.dStage}>
                  {mss(stageLeft(order, st, p))}
                </text>
                <rect x={X} y={y + 4} width={RIGHT - X} height={1} className={s.dTrack} />
                <rect x={X} y={y + 4} width={(RIGHT - X) * Math.min(1, (p - st.a) / (st.b - st.a))} height={1} className={s.dFill} />
              </>
            )}
          </g>
        )
      })}
      <Foot order={order} extra={view === "brewing" ? `${leftWord(order, p)} left` : view === "scheduled" && w ? `Starts at ${timeWord(w)}` : "Ready to pour"} />
    </Frame>
  )
}
