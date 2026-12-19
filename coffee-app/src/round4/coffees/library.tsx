import { Mark } from "../../coffee/contour/Mark"
import { roastOf, settingsLine } from "../../coffee/data"
import type { Coffee } from "../../coffee/types"
import { ALL_COFFEES, coffeeOf } from "../data"
import { Bar } from "../kit"
import type { R4Ctx } from "../types"
import { DrawnCard } from "./cards"
import s from "./coffees.module.css"
import { PageTop } from "./page"

/**
 * The library: every coffee you have, then the ones you've had before (the rest of ALL_COFFEES). A page over the whole
 * phone, opened from the carousel's All coffees and from Settings; its back key goes back there. Tap a coffee and its
 * page opens. The one in your order shows the established way (a light-mode card on black). The bar scans a new bag.
 *
 * Three looks, one per coffees look:
 * - `focus`      Cards: his coffee cards, two across
 * - `specimens`  Specimens: the Contours bare on the black, three across, numbered like specimen plates
 * - `rows`       Rows: a list, each coffee's Contour small with its roast and the recipe the machine uses for it
 */
export function Library(ctx: R4Ctx) {
  const { library, order, go, set, back, look } = ctx
  const yours = library.map(coffeeOf)
  const had = ALL_COFFEES.filter((c) => !library.includes(c.id))
  const open = (c: Coffee) => {
    set({ viewing: c.id })
    go("coffee-info")
  }
  const Group = look === "specimens" ? Plates : look === "rows" ? Rows : Cards
  return (
    <div className={s.page} data-part="library" data-look={look}>
      <PageTop onBack={back} onSettings={() => go("settings")} />
      <div className={s.scroll}>
        <h1 className={s.title}>Your coffees</h1>
        <Group coffees={yours} picked={order.coffee} open={open} from={0} />
        {had.length > 0 && (
          <>
            <h2 className={s.heading}>Had before</h2>
            <Group coffees={had} picked={order.coffee} open={open} from={yours.length} />
          </>
        )}
      </div>
      <Bar label="Scan a new bag" onPress={() => go("scan")} alarm={false} />
    </div>
  )
}

type GroupProps = { coffees: Coffee[]; picked: string; open: (c: Coffee) => void; from: number }

/** Cards: his card, 177 × 172, two across */
function Cards({ coffees, picked, open }: GroupProps) {
  return (
    <div className={s.cards}>
      {coffees.map((c) => (
        <DrawnCard key={c.id} coffee={c} picked={c.id === picked} light={c.id === picked} w={177} h={172} onPress={() => open(c)} />
      ))}
    </div>
  )
}

/** Specimens: each Contour bare on the black, its number and name under it; the one in your order takes a white stroke */
function Plates({ coffees, picked, open, from }: GroupProps) {
  return (
    <div className={s.plates}>
      {coffees.map((c, i) => (
        <button key={c.id} className={s.plate} data-on={c.id === picked || undefined} aria-pressed={c.id === picked} onClick={() => open(c)} data-coffee={c.id}>
          <span className={s.plateMark}>
            <Mark coffee={c} size="card" w={102} h={84} dark />
          </span>
          <span className={s.plateNo}>{String(from + i + 1).padStart(2, "0")}</span>
          <span className={s.plateName}>{c.name}</span>
        </button>
      ))}
    </div>
  )
}

/** Rows: the Contour at row size, the name, its roast and the recipe; the one in your order a light-mode card */
function Rows({ coffees, picked, open }: GroupProps) {
  return (
    <div className={s.rows}>
      {coffees.map((c) => {
        const on = c.id === picked
        return (
          <button key={c.id} className={s.row} data-part={on ? "card" : undefined} data-light={on || undefined} aria-pressed={on} onClick={() => open(c)} data-coffee={c.id}>
            <Mark coffee={c} size="row" w={48} h={48} dark={!on} />
            <span className={s.rowText}>
              <span className={s.rowName}>{c.name}</span>
              <span className={s.rowSub}>
                {roastOf(c.roast).name} roast · {settingsLine(c)}
              </span>
            </span>
          </button>
        )
      })}
    </div>
  )
}
