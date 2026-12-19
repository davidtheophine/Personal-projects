import type { Coffee } from "../../coffee/types"
import { ALL_COFFEES, coffeeOf } from "../data"
import { Bar, PageTitle } from "../kit"
import type { R5Ctx } from "../types"
import { DrawnCard } from "./cards"
import s from "./coffees.module.css"
import { PageTop } from "./page"

/**
 * The library, the home of your coffees: the menu's Coffees row opens it (and the carousel's All coffees). Every
 * coffee you have, then the ones you've had before (the rest of ALL_COFFEES), as his cards two across, flat (his "no
 * glass on these cards"). The one in your order is the light-mode card. Tap a coffee and its page opens. Adding one is
 * its main action: the bar's Scan a new bag, which opens the camera as a sheet over this page.
 *
 * A page with no sheet: the kit's back key at R5.top, the title at the kit PageTitle's size and place (26/32 at 118),
 * scrolling with the cards under the top row; no settings button (Settings is in the menu).
 */
export function Library(ctx: R5Ctx) {
  const { library, order, go, set, back } = ctx
  const yours = library.map(coffeeOf)
  const had = ALL_COFFEES.filter((c) => !library.includes(c.id))
  const open = (c: Coffee) => {
    set({ viewing: c.id })
    go("coffee-info")
  }
  const scan = () => {
    // the camera opens over this page, not over the carousel (whose Scan a bag card sets viewing)
    if (order.viewing) set({ viewing: undefined })
    go("scan")
  }
  return (
    <div className={s.page} data-part="library">
      <PageTop onBack={back} />
      <div className={s.scroll}>
        <PageTitle className={s.inScroll}>Your coffees</PageTitle>
        <Cards coffees={yours} picked={order.coffee} open={open} />
        {had.length > 0 && (
          <>
            <h2 className={s.heading}>Had before</h2>
            <Cards coffees={had} picked={order.coffee} open={open} />
          </>
        )}
      </div>
      <Bar label="Scan a new bag" onPress={scan} alarm={false} />
    </div>
  )
}

/** his card, 177 × 172, two across */
function Cards({ coffees, picked, open }: { coffees: Coffee[]; picked: string; open: (c: Coffee) => void }) {
  return (
    <div className={s.cards}>
      {coffees.map((c) => (
        <DrawnCard key={c.id} coffee={c} picked={c.id === picked} light={c.id === picked} w={177} h={172} onPress={() => open(c)} />
      ))}
    </div>
  )
}
