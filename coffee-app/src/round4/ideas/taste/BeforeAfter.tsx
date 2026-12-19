import { coffeeTone } from "../../../coffee/data"
import type { AttributeId } from "../../../coffee/types"
import { Bar } from "../../kit"
import { GRINDS, PERFECT, STRONG, tunedCoffee, type Settings } from "../../taste/model"
import { changeOf } from "../../taste/Rate"
import type { R4Ctx, Tune } from "../../types"
import { Mark } from "./Mark"
import s from "./ideas.module.css"

/**
 * Before and after (key screen "Recalibrated"): what you'll taste next time, drawn. The cup you just rated is the
 * coffee's Contour as a dashed outline, the next one is its rings filled over it, and the one change is said in words
 * ("A touch less bitter next time", then "1° cooler and a coarser grind"). Live, the rings start as the cup you got
 * and settle into the next one, so you watch the machine correct it. Perfect is one shape, and says nothing changes.
 *
 * The model (the taste part's): the cup you rated is the coffee as you've asked for it (its tune) pushed toward what
 * you said, a sour cup brighter and less sweet (under-extracted), a bitter one more bitter and less sweet; the next
 * cup is that push undone by the settings the rating moves (settingsOf: a touch is 1° and a grind step, plainly 2°).
 * Where the settings can't move any further, there's no next shape: one shape, and it says so.
 */

/** what a rating says the cup tasted of, beyond what you asked for (in the tune's units: 1 is a full nudge) */
const PUSH = 1.2
function pushOf(r: number): Tune {
  const a = Math.abs(r) * PUSH
  return r < 0 ? { acidity: a, sweetness: -a / 2 } : { bitterness: a, sweetness: -a / 2 }
}
const plus = (t: Tune, p: Tune): Tune => {
  const out: Tune = { ...t }
  for (const k of Object.keys(p) as AttributeId[]) out[k] = (t[k] ?? 0) + (p[k] ?? 0)
  return out
}

/** the change in words: "1° cooler and a coarser grind" (null: nothing moved) */
function changeWords(a: Settings, b: Settings) {
  const parts: string[] = []
  const dt = b.tempC - a.tempC
  if (dt) parts.push(`${Math.abs(dt)}° ${dt > 0 ? "hotter" : "cooler"}`)
  const gi = GRINDS.indexOf(b.grind) - GRINDS.indexOf(a.grind)
  if (gi) parts.push(`a ${gi < 0 ? "finer" : "coarser"} grind`)
  if (!parts.length) return null
  const line = parts.join(" and ")
  return line[0].toUpperCase() + line.slice(1)
}

export function BeforeAfter(ctx: R4Ctx) {
  const { c, before, after } = changeOf(ctx, ctx.rating)
  const t = ctx.tune[c.id] ?? {}
  const r = ctx.rating ?? 0
  const perfect = Math.abs(r) < PERFECT
  const change = perfect ? null : changeWords(before, after)
  const asked = tunedCoffee(c, t)
  const got = perfect ? asked : tunedCoffee(c, plus(t, pushOf(r)))
  // one shape: it was right, or the machine can't go any further
  const one = perfect || !change
  const next = one ? got : asked
  const taste = r < 0 ? "sour" : "bitter"
  const axis: AttributeId | null = perfect ? null : r < 0 ? "acidity" : "bitterness"

  const lead = perfect ? "Just right" : !change ? "As far as it goes" : Math.abs(r) < STRONG ? `A touch less ${taste}` : `Less ${taste}`
  const rest = perfect ? ", nothing\u00a0changes" : change ? " next time" : ", Ondo keeps it"
  const detail = perfect
    ? `Your next ${c.name} brews the same: ${before.tempC}°, ${before.bloomS} s, ${before.grind}`
    : change
      ? change
      : `It already brews at ${before.tempC}° and ${before.grind}`

  // the key's square: the coffee near its rim, the colour the filled shape shows at its edge
  const swatch = coffeeTone(c, 0.12, true)
  return (
    <div className={s.page} data-part="before-after">
      <div className={s.baTop}>
        <div className={s.baMark}>
          <Mark c={c} shape={next} outline={one ? undefined : got} from={one ? undefined : got} dark w={402} h={440} R={176} axis={axis} still={ctx.still} delay={0.45} fit />
        </div>
        <div className={s.key} data-part="before-after-key">
          {one ? (
            <span className={s.keyItem}>
              <i className={s.swatch} style={{ background: swatch }} />
              This cup, and the next
            </span>
          ) : (
            <>
              <span className={s.keyItem}>
                <i className={s.swatchLine} />
                This cup
              </span>
              <span className={s.keyItem}>
                <i className={s.swatch} style={{ background: swatch }} />
                Next time
              </span>
            </>
          )}
        </div>
      </div>
      <div className={s.baWords} aria-live="polite">
        <h1 className={s.statement}>
          <span className={s.lead}>{lead}</span>
          {rest}
        </h1>
        <p className={s.detail}>{detail}</p>
      </div>
      <Bar label="Done" alarm={false} onPress={() => ctx.go("home")} />
    </div>
  )
}
