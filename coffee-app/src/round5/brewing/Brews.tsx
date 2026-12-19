import { useState } from "react"
import { levelsOf, timeWord, whatWords } from "../data"
import { BackButton, Bar, PageTitle, Segmented } from "../kit"
import type { DrinkId, Order, R5Ctx, When } from "../types"
import { Contour } from "./Screen"
import { readyWord } from "./stages"
import s from "./brews.module.css"

/**
 * Your brews: the routines the machine keeps (each on or off) and the last few brews with how you rated them. A page
 * over the whole phone, opened from the menu; its back key (kit BackButton, top left at R5.top) goes back to Home. A
 * recent brew makes it again (the sentence, with that order); New routine starts one from When.
 *
 * Figma: a black page; the back key 40 at (16, 62); the title (kit PageTitle) Inter Medium 26/32 at (16, 118); two
 * lists from 174, each a vertical auto-layout of 68 rows with a 1 px white 10 % rule between them; each row's text
 * 17/24 white over 15/20 white 38 %; the coffee is its Contour at 40.
 */
type Brew = { coffee: string; drink: DrinkId; cups: number; when: string; rating: number | null }
type Routine = { id: string; days: string; when: NonNullable<When>; coffee: string; drink: DrinkId; cups: number; on: boolean }

const ROUTINES: Routine[] = [
  { id: "weekdays", days: "Weekdays", when: { day: "tomorrow", h: 7, m: 0 }, coffee: "geisha", drink: "drip", cups: 2, on: true },
  { id: "saturday", days: "Saturdays", when: { day: "tomorrow", h: 9, m: 30 }, coffee: "hambela", drink: "latte", cups: 1, on: false },
]
const RECENT: Brew[] = [
  { coffee: "geisha", drink: "drip", cups: 2, when: "Today, 7:00am", rating: 0 },
  { coffee: "pink", drink: "espresso", cups: 1, when: "Yesterday, 2:15pm", rating: -0.6 },
  { coffee: "hambela", drink: "latte", cups: 1, when: "Yesterday, 7:00am", rating: 0.3 },
  { coffee: "gayo", drink: "drip", cups: 4, when: "Sunday, 10:30am", rating: null },
]

/** how you rated it, in words: −1 sour … 0 just right … 1 bitter */
export const ratingWord = (r: number | null) =>
  r == null ? "Not rated" : Math.abs(r) < 0.2 ? "Just right" : r < -0.5 ? "Sour" : r < 0 ? "A touch sour" : r > 0.5 ? "Bitter" : "A touch bitter"

const orderOf = (b: { coffee: string; drink: DrinkId; cups: number }): Order => ({ cups: b.cups, coffee: b.coffee, drink: b.drink, when: null, levels: levelsOf(b.drink) })
/** "2 cups of Geisha", "1 latte with Hambela" (data.ts's words, his "of -> with") */
const whatOf = (b: { coffee: string; drink: DrinkId; cups: number }) => whatWords(orderOf(b))

const Chevron = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden>
    <path d="M9.5 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

function Mark({ coffee }: { coffee: string }) {
  return (
    <svg width={40} height={40} viewBox="0 0 40 40" className={s.mark} aria-hidden>
      <Contour order={orderOf({ coffee, drink: "drip", cups: 1 })} count={12} still box={{ x: 0, y: 0, w: 40, h: 40 }} />
    </svg>
  )
}

export function Brews(ctx: R5Ctx) {
  const [on, setOn] = useState<Record<string, boolean>>(Object.fromEntries(ROUTINES.map((r) => [r.id, r.on])))
  // the cup you just rated tops the list, made when a brew started at the app's clock (3:40pm) was ready
  const recent: Brew[] = ctx.rating != null ? [{ coffee: ctx.order.coffee, drink: ctx.order.drink, cups: ctx.order.cups, when: `Today, ${readyWord(ctx.order)}`, rating: ctx.rating }, ...RECENT.filter((b) => b.coffee !== ctx.order.coffee || b.drink !== ctx.order.drink).slice(0, 3)] : RECENT
  const again = (b: Brew) => {
    ctx.set({ ...orderOf(b) })
    ctx.go("sentence")
  }
  return (
    <div className={s.page} data-part="brews-page">
      <BackButton onPress={ctx.back} />
      <PageTitle>Your brews</PageTitle>
      <section className={s.list}>
        <h2 className={s.head}>Routines</h2>
        {ROUTINES.map((r) => (
          <div key={r.id} className={s.row}>
            <span className={s.text}>
              <span className={s.main} data-off={!on[r.id] || undefined}>
                {r.days} at {timeWord(r.when)}
              </span>
              <span className={s.sub}>{whatOf(r)}</span>
            </span>
            <Segmented
              label={`${r.days} at ${timeWord(r.when)}`}
              className={s.switch}
              options={[
                { id: "off", label: "Off" },
                { id: "on", label: "On" },
              ]}
              value={on[r.id] ? "on" : "off"}
              onChange={(v) => setOn((x) => ({ ...x, [r.id]: v === "on" }))}
            />
          </div>
        ))}
      </section>
      <section className={s.list}>
        <h2 className={s.head}>Recent</h2>
        {recent.map((b, i) => (
          <button key={i} className={s.row} onClick={() => again(b)} aria-label={`Make ${whatOf(b)} again`}>
            <Mark coffee={b.coffee} />
            <span className={s.text}>
              <span className={s.main}>{whatOf(b)}</span>
              <span className={s.sub}>
                {b.when} · <span className={b.rating == null ? undefined : s.rated}>{ratingWord(b.rating)}</span>
              </span>
            </span>
            <span className={s.go}>
              <Chevron />
            </span>
          </button>
        ))}
      </section>
      <Bar
        label="New routine"
        alarm={false}
        onPress={() => {
          ctx.set({ when: { day: "tomorrow", h: 7, m: 0 } })
          ctx.go("when")
        }}
      />
    </div>
  )
}
