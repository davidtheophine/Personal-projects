import { coffeeTone, coffeePaperTone } from "../../coffee/data"
import { coffeeOf, drinkOf } from "../data"
import type { Order } from "../types"
import { advance, stageAt } from "./stages"

/**
 * The brew as a ruler: the whole brew laid out left to right in short lines, grouped by stage (a gap between stages),
 * each stage named under its first line. The lines it has passed take the coffee's own gradient where they stand
 * (lightest at the start, its deepest at Ready); the ones to come are dim. A still white pin marks now, and the lines
 * rise toward it (his Ruler on the sheet, turned to time). Its stages keep room for their names (a short stage, like
 * grinding, is never narrower than its word), the rest shared by time.
 *
 * Figma: an auto-layout row per stage (lines 3 wide, 2 apart, bottom aligned), 8 between stages; each line filled
 * with `card/xx` (its place along the gradient) or white 20 %; the pin a 3 × 36 white rectangle, corner 1.5.
 */
const LINE = 3
const PITCH = 5
const STAGE_GAP = 8
const LABEL = 13

export type RulerMode = "live" | "done" | "empty"

/** each stage's x and width on a ruler w wide: at least its name's width, the rest shared by time */
export function layout(o: Order, w: number, labels: boolean) {
  const { all } = stageAt(o, 0)
  const avail = w - STAGE_GAP * (all.length - 1)
  const min = all.map((st) => (labels ? advance(st.name, LABEL) + 10 : PITCH * 3))
  let ws = all.map((st) => st.share * avail)
  for (let k = 0; k < 3; k++) {
    const fixed = ws.map((x, i) => x <= min[i] + 0.01)
    const fixedW = min.reduce((a, m, i) => a + (fixed[i] ? m : 0), 0)
    const freeShare = all.reduce((a, st, i) => a + (fixed[i] ? 0 : st.share), 0)
    ws = all.map((st, i) => (fixed[i] ? min[i] : (st.share / freeShare) * (avail - fixedW)))
  }
  let x = 0
  return all.map((st, i) => {
    const x0 = x
    x += ws[i] + STAGE_GAP
    return { ...st, x0, w: ws[i] }
  })
}

export function BrewRuler({ order, progress, mode = "live", w = 370, h = 36, dark = true, labels = true, labelGap = 8 }: {
  order: Order
  progress: number
  mode?: RulerMode
  w?: number
  h?: number
  dark?: boolean
  labels?: boolean
  labelGap?: number
}) {
  const c = coffeeOf(order.coffee)
  const milk = drinkOf(order.drink).noCoffee
  const p = mode === "done" ? 1 : mode === "empty" ? -1 : progress
  const stages = layout(order, w, labels)
  const { at } = stageAt(order, Math.max(0, p))
  const off = dark ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.12)"
  const ink = (x: number) => (milk ? (dark ? "rgba(255,255,255,0.72)" : "rgba(0,0,0,0.6)") : (dark ? coffeeTone(c, x / w, true) : coffeePaperTone(c, 0.3 + 0.7 * (x / w))))
  // where now is, along the ruler
  const cur = stages[Math.min(at, stages.length - 1)]
  const xp = mode === "live" ? cur.x0 + Math.max(0, Math.min(1, (p - cur.a) / (cur.b - cur.a))) * cur.w : -999
  const base = h * 0.42
  const total = h + (labels ? labelGap + 16 : 0)
  return (
    <svg width={w} height={total} viewBox={`0 0 ${w} ${total}`} style={{ display: "block", overflow: "visible" }} aria-label={mode === "done" ? "Done" : `${cur.name}`}>
      {stages.map((st, si) => {
        const n = Math.max(1, Math.floor((st.w - LINE) / PITCH) + 1)
        const step = n > 1 ? (st.w - LINE) / (n - 1) : 0
        return (
          <g key={st.name + si}>
            {Array.from({ length: n }, (_, i) => {
              const x = st.x0 + i * step
              const t = st.a + ((i + 0.5) / n) * (st.b - st.a)
              const lit = t <= p
              const near = mode === "live" ? Math.max(0, 1 - Math.abs(x + LINE / 2 - xp) / 40) : 0
              const lh = base + (h - 6 - base) * near * near
              return <rect key={i} x={x} y={h - lh} width={LINE} height={lh} rx={1} fill={lit ? ink(x) : off} />
            })}
            {labels && (
              <text
                x={st.x0}
                y={h + labelGap + 12}
                style={{ font: `500 ${LABEL}px Inter, system-ui, sans-serif` }}
                fill={dark ? (mode === "live" && si === at ? "#fff" : "rgba(255,255,255,0.38)") : mode === "live" && si === at ? "#000" : "rgba(0,0,0,0.45)"}
              >
                {st.name}
              </text>
            )}
          </g>
        )
      })}
      {mode === "live" && <rect x={xp - LINE / 2} y={0} width={LINE} height={h} rx={1.5} fill={dark ? "#fff" : "#000"} />}
    </svg>
  )
}
