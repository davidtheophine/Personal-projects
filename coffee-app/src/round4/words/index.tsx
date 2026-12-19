import { roastOf, settingsLine } from "../../coffee/data"
import type { Coffee } from "../../coffee/types"
import { coffeeOf } from "../data"
import { Bar, Key } from "../kit"
import { PageTop } from "../coffees/page"
import type { BottomPart, Look, R4Ctx, Shot } from "../types"
import { Drawing, keyOf, tasteSentence, type DrawingStyle } from "./Drawing"
import { nineFrame } from "./Frames"
import s from "./words.module.css"

/**
 * A coffee's page (coffee-info), over the whole phone with no sheet: the coffee as a technical drawing (its Contour on
 * the five axes it's built on, named), a key of its colours in same-size squares, its name, where it's from, the
 * recipe the machine uses, and its taste. "Brew this" puts it in the order and goes to the sentence; "Tune the taste"
 * opens the taste view for it; the back key goes back where you came from.
 *
 * Two looks:
 * - `key`    Key: his pick with his notes done. The axes come out from under the rings, named past a tick at full
 *            scale; the key under it, a square and a line per colour; the words anchored above the bar
 * - `sheet`  Drawing sheet: the axes as centre lines through the rings, each measure's point marked with a leader to
 *            its name and plain word; the words as a drawing's title block, ruled in hairlines, the key in it
 */
export const LOOKS: (Look & { drawing: DrawingStyle })[] = [
  { id: "key", label: "Key", drawing: "key", note: "The axes out from under the rings, named past a tick at full scale; a key of same-size squares under it; the words anchored above the bar" },
  { id: "sheet", label: "Drawing sheet", drawing: "sheet", note: "Centre lines through the rings, a leader from each measure's point to its name and word; the words as a ruled title block with the key in it" },
]
const styleOf = (look: string) => (LOOKS.find((l) => l.id === look) ?? LOOKS[0]).drawing

/** the drawing spans the phone, its side names 16 from the edges */
const W = 402

function CoffeePage(ctx: R4Ctx) {
  const { order, set, go, back, look, library } = ctx
  const c = coffeeOf(order.viewing ?? order.coffee)
  const style = styleOf(look)
  const brew = () => {
    // a coffee you've had before but don't have: brewing it means you've got its bag again
    if (!library.includes(c.id)) ctx.addCoffee(c.id)
    set({ coffee: c.id, viewing: undefined })
    go("sentence")
  }
  return (
    <div className={s.page} data-part="coffee-page" data-look={look}>
      <PageTop onBack={back} onSettings={() => go("settings")} />
      <div className={s.column}>
        <div className={s.drawing} data-part="coffee-mark">
          <Drawing coffee={c} w={W} style={style} />
          {style === "key" && <KeyRows c={c} />}
        </div>
        {style === "key" ? <Words c={c} /> : <TitleBlock c={c} />}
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

/** Key's words, anchored above the bar: the name, where it's from, the recipe, then the taste in a sentence */
function Words({ c }: { c: Coffee }) {
  return (
    <div className={s.words}>
      <h1 className={s.name}>{c.name}</h1>
      <p className={s.from}>
        {c.roaster} · {c.region}, {c.country}
      </p>
      <p className={s.from}>
        {c.process}, {roastOf(c.roast).name.toLowerCase()} roast
      </p>
      <p className={s.from}>Brews at {settingsLine(c)}</p>
      <p className={s.taste}>{tasteSentence(c)}</p>
    </div>
  )
}

/** Drawing sheet's words: a title block, ruled in hairlines, the name over it and the key's colours in it */
function TitleBlock({ c }: { c: Coffee }) {
  const rows: [string, string][] = [
    ["Roaster", c.roaster],
    ["From", `${c.region}, ${c.country}`],
    ["Process", `${c.process}, ${roastOf(c.roast).name.toLowerCase()} roast`],
    ["Recipe", settingsLine(c)],
  ]
  return (
    <div className={s.words}>
      <h1 className={s.name}>{c.name}</h1>
      <dl className={s.block}>
        {rows.map(([k, v]) => (
          <div key={k} className={s.blockRow}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
        <div className={s.blockRow}>
          <dt>Tastes of</dt>
          <dd className={s.blockKey}>
            {keyOf(c).map((k) => (
              <span key={k.family} className={s.blockEntry}>
                <i className={s.swatch} style={{ background: k.colour }} />
                <span>{k.notes}</span>
                <span className={s.blockFamily}>{k.name}</span>
              </span>
            ))}
          </dd>
        </div>
      </dl>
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
  shots: SHOTS.map((x): Shot => ({ view: "coffee-info", id: x.id, name: x.name, flow: "coffees", group: "A coffee", from: "coffee", order: { coffee: x.coffee } })),
  frames: LOOKS.map((l) => nineFrame(l.id, l.label, l.drawing)),
  Bottom: CoffeePage,
}

