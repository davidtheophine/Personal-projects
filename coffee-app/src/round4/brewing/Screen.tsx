import { animate } from "motion/react"
import { useEffect, useState, type ReactNode } from "react"
import { ringPath, stackOf, type Stack } from "../../coffee/contour/stack"
import { coffeeOf, drinkOf, timeWord } from "../data"
import { SPRING } from "../kit"
import type { Order, R4Ctx } from "../types"
import { leftWord, stageAt, startsWords, untilWords } from "./stages"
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
/** the foot, bottom aligned: what the machine is doing (white), over the coffee in the hopper (dim; none for steamed
 * milk) */
function Foot({ order, lead, extra }: { order: Order; lead?: string; extra?: string }) {
  const dim = [...(drinkOf(order.drink).noCoffee ? [] : wrap(coffeeOf(order.coffee).name, 7, RIGHT - X)), ...(extra ? [extra] : [])]
  const rows = [...(lead ? [{ t: lead, on: true }] : []), ...dim.map((t) => ({ t, on: false }))]
  return (
    <>
      {rows.map((r, i) => (
        <text key={i} x={X} y={DH - 12 - (rows.length - 1 - i) * 9} className={`${s.dLabel} ${r.on ? "" : s.dDim}`}>
          {r.t}
        </text>
      ))}
    </>
  )
}
const cupsLine = (o: Order) => `${o.cups} ${o.cups === 1 ? "cup" : "cups"}`

/* ---------- steamed milk: no coffee, so no Contour and no colour: the time, big ---------- */

function MilkScreen(ctx: R4Ctx) {
  const { view, order, progress } = ctx
  const w = view === "scheduled" ? order.when : null
  const figure = view === "brewing" ? leftWord(order, progress) : w ? timeWord(w).slice(0, -2) : "Ready"
  const lead = view === "brewing" ? stageAt(order, progress).now.name : w ? startsWords(w) : "To pour"
  return (
    <Frame label={`The machine: ${figure}`}>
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
      <Foot order={order} lead={lead} />
    </Frame>
  )
}

/* ---------- Rings: the coffee's Contour, drawn ring by ring from its rim to its core as it brews ---------- */

/** rings on the display: 12, so each is a twelfth of the brew (the card's 9 rings stepped finer) */
export const DISPLAY_RINGS = 12
const MARK = { x: 8, y: 28, w: DW - 16, h: 72 }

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

export function Contour({ order, count, outline, still, box = MARK, dark = true }: { order: Order; count: number; outline?: boolean; still: boolean; box?: { x: number; y: number; w: number; h: number }; dark?: boolean }) {
  const st: Stack = stackOf(coffeeOf(order.coffee), "card", box.w, box.h, dark, { n: DISPLAY_RINGS })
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
export function RingsScreen(ctx: R4Ctx) {
  const { view, order, progress, still } = ctx
  if (drinkOf(order.drink).noCoffee) return <MilkScreen {...ctx} />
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
      <Foot order={order} lead={view === "brewing" ? stageAt(order, progress).now.name : view === "done" ? "Ready to pour" : undefined} extra={view === "scheduled" && w ? `Starts ${untilWords(w)}` : undefined} />
    </Frame>
  )
}

