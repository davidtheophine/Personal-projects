import { Mark } from "../../coffee/contour/Mark"
import { SPOKES, spokeAngle } from "../../coffee/contour/stack"
import { ATTRIBUTES, familyColour, familyOf, ROASTS } from "../../coffee/data"
import type { AttributeId, FamilyId } from "../../coffee/types"
import { coffeeOf } from "../data"
import type { R5Ctx } from "../types"
import { BackButton, PageTitle } from "../kit"
import s from "./taste.module.css"

/**
 * What the taste means: the shape (five measures, each end in plain words), the colours (the seven families, as
 * same-size squares), the depth (this coffee drawn at the five roasts, so only the depth changes). Read top to
 * bottom; it scrolls if it must. It's opened from the menu's foot (and from Tune's "What it means"); the back key
 * returns to where it was opened from, Home from the menu.
 */

const ENDS: Record<AttributeId, [string, string]> = {
  acidity: ["round and calm", "lively, like citrus"],
  sweetness: ["clean", "like ripe fruit"],
  body: ["thin, like tea", "heavy, like whole milk"],
  bitterness: ["hardly there", "like dark chocolate"],
  aroma: ["little to smell", "fills the room"],
}
/** the wheel's order, the way the flavours neighbour */
const WHEEL: FamilyId[] = ["citrus", "herbal", "roast", "berry", "floral", "cocoa", "fruit"]

/** five hairline spokes, this measure's white: where it sits on the outline */
function Spoke({ m }: { m: AttributeId }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden>
      {SPOKES.map((id, i) => {
        const a = spokeAngle(i)
        const on = id === m
        return <line key={id} x1={12} y1={12} x2={12 + Math.cos(a) * 10} y2={12 + Math.sin(a) * 10} stroke="#fff" strokeOpacity={on ? 1 : 0.28} strokeWidth={on ? 2 : 1} strokeLinecap="round" />
      })}
    </svg>
  )
}

export function Guide(ctx: R5Ctx) {
  const c = coffeeOf(ctx.order.viewing ?? ctx.order.coffee)
  return (
    <div className={s.page} data-part="taste-guide">
      <BackButton onPress={ctx.back} />
      <PageTitle>What the taste means</PageTitle>
      <div className={s.guide}>
        <section>
          <h2>The shape is its taste</h2>
          <p className={s.detail}>The further out a point, the more of it</p>
          <ul className={s.gRows}>
            {ATTRIBUTES.map((a) => (
              <li key={a.id} className={s.gRow}>
                <Spoke m={a.id} />
                <div>
                  <div className={s.gName}>{a.name}</div>
                  <div className={s.gEnds}>
                    <b>{a.low}</b>, {ENDS[a.id][0]} · <b>{a.high}</b>, {ENDS[a.id][1]}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h2>The colours are what it tastes of</h2>
          <ul className={s.swatches}>
            {WHEEL.map((f) => {
              const fam = familyOf(f)
              return (
                <li key={f} className={s.swatch}>
                  <i style={{ background: familyColour(f, true) }} />
                  <div>
                    <div className={s.gName}>{fam.name}</div>
                    <div className={s.small}>{fam.examples[0]}</div>
                  </div>
                </li>
              )
            })}
          </ul>
        </section>
        <section>
          <h2>The depth is its roast</h2>
          <p className={s.detail}>{c.name} at every roast, light to dark</p>
          <ul className={s.roasts}>
            {ROASTS.map((r) => (
              <li key={r.id} className={s.roast} data-on={r.id === c.roast || undefined}>
                <Mark coffee={{ ...c, roast: r.id }} size="row" w={48} h={48} dark still />
                <span>{r.id === c.roast ? `${r.name}, as roasted` : r.name}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  )
}
