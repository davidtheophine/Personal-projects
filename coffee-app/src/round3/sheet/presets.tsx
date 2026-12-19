import { controlOf, drinkOf } from "../data"
import { Bar, R3 } from "../kit"
import type { ControlId, Order } from "../types"
import { Readout, drinkLevel, machineAt, setLevel, snap, type OpenProps, type RestProps, type SheetLook } from "./shared"
import s from "./presets.module.css"

/**
 * Named: the levels a barista would name, for the drink you're making. Each circle says its level's name (Long,
 * Strong, None) with the number under it; pressed, the names sit in a row as a segmented control, and − and + in the
 * bar step between them. Home's pill names the drink these are for, and opens the wheel.
 */

type Stop = { name: string; at: number }

/** the named levels of a control, for the drink (its own amount is always one of them) */
export function stopsOf(o: Order, id: ControlId): Stop[] {
  const c = controlOf(id)
  const d = drinkOf(o.drink)
  const own = drinkLevel(o, id)
  const near = (x: number) => snap(c, x)
  if (id === "water") {
    if (d.noCoffee) return [{ name: "None", at: 0 }, { name: "Splash", at: 30 }]
    if (own <= 60) return [{ name: "Ristretto", at: 25 }, { name: "Espresso", at: own }, { name: "Lungo", at: 70 }].map((x) => ({ ...x, at: near(x.at) }))
    return [{ name: "Short", at: near(own * 0.75) }, { name: "Regular", at: own }, { name: "Long", at: near(own * 1.3) }]
  }
  if (id === "coffee") {
    if (d.noCoffee) return [{ name: "None", at: 0 }, { name: "A shot", at: 9 }]
    return [{ name: "Mild", at: own - 3 }, { name: "Medium", at: own }, { name: "Strong", at: own + 4 }].map((x) => ({ ...x, at: near(x.at) }))
  }
  if (own === 0) return [{ name: "None", at: 0 }, { name: "Splash", at: 30 }, { name: "Lots", at: 100 }]
  return [{ name: "None", at: 0 }, { name: "Less", at: near(own * 0.7) }, { name: "Regular", at: own }, { name: "More", at: near(own * 1.4) }]
}
/** the stop a level is on, if any (between stops it's just its number: only what's true) */
const stopAt = (o: Order, id: ControlId, v: number) => stopsOf(o, id).find((x) => x.at === v)

function Rest({ c, v, order }: RestProps) {
  const st = stopAt(order, c.id, v)
  return (
    <>
      <span className={s.word}>{st ? st.name : v === 0 ? "Off" : `${v} ${c.unit}`}</span>
      <span className={s.sub}>{st && v !== 0 ? `${v} ${c.unit}` : c.name}</span>
    </>
  )
}

function Open(ctx: OpenProps) {
  const { c, v, order } = ctx
  const stops = stopsOf(order, c.id)
  return (
    <>
      <Readout c={c} v={v} top={402} size={64} />
      <div className={s.segments} style={{ top: R3.circlesTall - 32 - 72 }} role="radiogroup" aria-label={`${c.name} per cup`} data-part="segmented" data-control="level-stops">
        {stops.map((x) => {
          const on = x.at === v
          return (
            <button key={x.name} role="radio" aria-checked={on} className={s.segment} data-part="segment" data-on={on || undefined} onClick={() => setLevel(ctx, c.id, x.at)}>
              <span className={s.segName}>{x.name}</span>
              <span className={s.segNum}>{x.at === 0 ? "Off" : `${x.at} ${c.unit}`}</span>
            </button>
          )
        })}
      </div>
    </>
  )
}

function PresetBar(ctx: OpenProps) {
  const { c, v } = ctx
  return (
    <Bar label="Done" onPress={ctx.close} alarm={false}>
      <button data-part="key" className={s.step} disabled={v <= c.min} onClick={() => setLevel(ctx, c.id, v - c.step)} aria-label={`Less ${c.name.toLowerCase()}`}>
        −
      </button>
      <button data-part="key" className={s.step} disabled={v >= c.max} onClick={() => setLevel(ctx, c.id, v + c.step)} aria-label={`More ${c.name.toLowerCase()}`}>
        +
      </button>
    </Bar>
  )
}

export const presets: SheetLook = {
  id: "named",
  label: "Named",
  note: "Levels by the names a barista uses for the drink (Short, Regular, Long; Mild, Strong; None, Splash), as a segmented control, − and + in the bar for the steps between",
  Rest,
  circleClass: s.circle,
  openClass: s.open,
  machineOpen: machineAt(360, R3.W / 2, 80),
  Open,
  Bar: PresetBar,
  lead: (ctx) => ({ word: drinkOf(ctx.order.drink).name, onPress: () => ctx.go("drink") }),
}
