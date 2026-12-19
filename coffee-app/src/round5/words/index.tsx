import { roastOf, settingsLine } from "../../coffee/data"
import type { Coffee } from "../../coffee/types"
import { coffeeOf } from "../data"
import { Bar, Key, PageTitle } from "../kit"
import { PageTop } from "../coffees/page"
import type { BottomPart, Look, R5Ctx, Shot } from "../types"
import { Drawing, keyOf, tasteSentence, type DrawingStyle } from "./Drawing"
import { nineFrame } from "./Frames"
import s from "./words.module.css"

/**
 * A coffee's page (coffee-info), over the whole phone with no sheet: the coffee as a technical drawing (its Contour on
 * the five axes it's built on, named), a key of its colours in same-size squares, its name, where it's from, the
 * recipe the machine uses, and its taste. "Brew this" puts it in the order and goes to the sentence; "Tune the taste"
 * opens the taste view for it; the back key goes back where you came from.
 *
 * One look, his pick (Key): the axes come out from under the rings, named past a tick at full scale; the key under it.
 * Round 5: the name is the page's title (kit PageTitle, 26/32 at 118: his "header size across pages need to be made
 * smaller") with the roaster under it; what it brews at and its taste sit over the bar. No settings button.
 */
export const LOOKS: (Look & { drawing: DrawingStyle })[] = [
  { id: "key", label: "Key", drawing: "key", note: "The axes out from under the rings, named past a tick at full scale; a key of same-size squares under it; the name as the page's title" },
]

/** the drawing spans the phone, its side names 16 from the edges */
const W = 402

function CoffeePage(ctx: R5Ctx) {
  const { order, set, go, back, library } = ctx
  const c = coffeeOf(order.viewing ?? order.coffee)
  const brew = () => {
    // a coffee you've had before but don't have: brewing it means you've got its bag again
    if (!library.includes(c.id)) ctx.addCoffee(c.id)
    set({ coffee: c.id, viewing: undefined })
    go("sentence")
  }
  return (
    <div className={s.page} data-part="coffee-page" data-look="key">
      <PageTop onBack={back} />
      <PageTitle>{c.name}</PageTitle>
      <p className={s.sub}>
        {c.roaster} · {c.region}, {c.country}
      </p>
      <div className={s.column}>
        <div className={s.drawing} data-part="coffee-mark">
          <Drawing coffee={c} w={W} style="key" />
          <KeyRows c={c} />
        </div>
        <Words c={c} />
      </div>
      <Bar label="Brew this" onPress={brew} alarm={false}>
        <Key onPress={() => go("taste")} label={`Tune the taste of ${c.name}`}>
          Tune the taste
        </Key>
      </Bar>
    </div>
  )
}

/** the key: a same-size square of each colour as it sits in the rings, rim to core, its family and its notes */
function KeyRows({ c }: { c: Coffee }) {
  return (
    <div className={s.key} data-part="coffee-key">
      {keyOf(c).map((k) => (
        <div key={k.family} className={s.keyRow}>
          <i className={s.swatch} style={{ background: k.colour }} />
          <span className={s.family}>{k.name}</span>
          <span className={s.notes}>{k.notes}</span>
        </div>
      ))}
    </div>
  )
}

/** the words over the bar: how it's processed and roasted, what the machine brews it at, then its taste in a sentence */
function Words({ c }: { c: Coffee }) {
  return (
    <div className={s.words}>
      <p className={s.from}>
        {c.process}, {roastOf(c.roast).name.toLowerCase()} roast
      </p>
      <p className={s.from}>Brews at {settingsLine(c)}</p>
      <p className={s.taste}>{tasteSentence(c)}</p>
    </div>
  )
}

const SHOTS: { coffee: string; name: string; id: string }[] = [
  { coffee: "geisha", name: "Geisha, light and floral", id: "info-geisha" },
  { coffee: "pink", name: "Pink Bourbon", id: "info-pink" },
  { coffee: "gayo", name: "Gayo, a dark roast on black", id: "info-gayo" },
  { coffee: "huehue", name: "Huehuetenango, two notes in one colour", id: "info-huehue" },
  { coffee: "kiambu", name: "Kiambu AA, the brightest", id: "info-kiambu" },
]

export const part: BottomPart = {
  id: "words",
  name: "A coffee",
  looks: LOOKS.map(({ id, label, note }) => ({ id, label, note })),
  views: ["coffee-info"],
  noSheet: ["coffee-info"],
  shots: SHOTS.map((x): Shot => ({ view: "coffee-info", id: x.id, name: x.name, flow: "coffees", group: "A coffee", from: "library", order: { coffee: x.coffee } })),
  frames: [nineFrame("key", "Key", "key")],
  Bottom: CoffeePage,
}

