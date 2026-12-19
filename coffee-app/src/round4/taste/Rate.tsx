import { useState } from "react"
import { Bar, Fit, Key, Sentence } from "../kit"
import { coffeeOf, cupsWords, drinkOf } from "../data"
import type { R4Ctx } from "../types"
import { Arc, type ArcGeom } from "./Arc"
import { GRINDS, rateWord, settingsOf, verdictOf, whyOf, type Settings } from "./model"
import s from "./taste.module.css"

/**
 * The taste check after a cup: rate ("How was it?", his vertical arc) and rated (what the machine changes next
 * time). Two looks place them differently:
 * - `shape`: the arc hugs the right edge under the question (the thumb's side); rated goes back to the machine on
 *   the sheet and says the change as his sentence, the settings line under it, the new numbers on its display
 * - `rows`: the arc hugs the left edge and the answer leads beside the pin, the change it makes said live under it;
 *   rated is a page of the three settings, before → after, each with why
 */

export const ARC_RIGHT: ArcGeom = { side: "right", pinX: 280, pinY: 468, R: 560, reach: 290 }
export const ARC_LEFT: ArcGeom = { side: "left", pinX: 72, pinY: 468, R: 900, reach: 290 }

/** what's being rated: "2 cups of Geisha" ("2 steamed milks": no coffee) */
const whatOf = (ctx: R4Ctx) => {
  const d = drinkOf(ctx.order.drink)
  return d.noCoffee ? cupsWords(ctx.order) : `${cupsWords(ctx.order)} of ${coffeeOf(ctx.order.coffee).name}`
}
const snap = (v: number) => Math.round(v * 20) / 20

/** the settings now, and after a rating of r (the tune you asked of this coffee kept) */
export const changeOf = (ctx: R4Ctx, r: number | null) => {
  const c = coffeeOf(ctx.order.coffee)
  const t = ctx.tune[c.id] ?? {}
  const before = settingsOf(c, t)
  const after = settingsOf(c, t, r)
  return { c, before, after, verdict: verdictOf(before, after, r) }
}

export function Rate(ctx: R4Ctx & { force?: { value: number; held?: boolean } }) {
  const [v, setV] = useState(ctx.force?.value ?? ctx.rating ?? 0)
  const [touched, setTouched] = useState(ctx.force != null || ctx.rating != null)
  const right = ctx.look !== "rows"
  const live = changeOf(ctx, v)
  const arc = (
    <Arc
      g={right ? ARC_RIGHT : ARC_LEFT}
      value={v}
      held={ctx.force?.held}
      still={ctx.still}
      onChange={ctx.force ? undefined : (x) => (setV(x), setTouched(true))}
      onRelease={(x) => setV(snap(x))}
      label={`How was your ${whatOf(ctx)}?`}
    />
  )
  return (
    <div className={s.page} data-part="rate" data-look={ctx.look}>
      {right ? (
        <div className={s.rateTop}>
          <h1>How was it?</h1>
          <p className={s.detail}>Your {whatOf(ctx)}</p>
        </div>
      ) : (
        <>
          <div className={s.answer} style={{ top: ARC_LEFT.pinY }} aria-live="polite">
            <h1>{touched ? rateWord(v) : "How was it?"}</h1>
            <p className={s.detail}>{touched ? live.verdict.map((p) => p.text).join("") : `Your ${whatOf(ctx)}`}</p>
          </div>
        </>
      )}
      {arc}
      <Bar label="Tell Ondo" alarm={false} onPress={() => (ctx.rate(snap(v)), ctx.go("rated"))}>
        <Key onPress={() => ctx.go("home")}>Skip</Key>
      </Bar>
    </div>
  )
}

/* ---------- the settings line, before → after ---------- */

/** "94° → 95° · 45 s · Medium-fine → Fine": each setting once, the changed ones as was → now */
export function SettingsLine({ before, after, lead }: { before: Settings; after: Settings; lead?: string }) {
  const item = (a: string, b: string, k: string) =>
    a === b ? (
      <span key={k} className={s.item}>{a}</span>
    ) : (
      <span key={k} className={s.item}>
        <span className={s.was}>{a}</span>
        <span className={s.was}> → </span>
        <span className={s.now}>{b}</span>
      </span>
    )
  const parts = [item(`${before.tempC}°`, `${after.tempC}°`, "t"), item(`${before.bloomS} s`, `${after.bloomS} s`, "b"), item(before.grind, after.grind, "g")]
  return (
    <p className={s.settings} data-part="settings-line">
      {lead}
      {parts.flatMap((p, i) => (i ? [<span key={`d${i}`}> · </span>, p] : [p]))}
    </p>
  )
}

/* ---------- rated ---------- */

export function Rated(ctx: R4Ctx) {
  return ctx.look === "rows" ? <RatedTable {...ctx} /> : <RatedSentence {...ctx} />
}

/** Back to the machine: the change as his sentence under the sheet, the settings line under it */
function RatedSentence(ctx: R4Ctx) {
  const { before, after, verdict } = changeOf(ctx, ctx.rating)
  return (
    <>
      <Fit>
        <Sentence>
          {verdict.map((p, i) => (
            <span key={i} className={p.on ? s.on : undefined}>
              {p.text}
            </span>
          ))}
        </Sentence>
        <div style={{ marginTop: 12 }}>
          <SettingsLine before={before} after={after} />
        </div>
      </Fit>
      <Bar label="Done" alarm={false} onPress={() => ctx.go("home")} />
    </>
  )
}

/** On the machine's own display while rated is on: the next cup's numbers */
export function RatedScreen(ctx: R4Ctx) {
  if (ctx.view !== "rated" || ctx.look === "rows") return null
  const { before, after } = changeOf(ctx, ctx.rating)
  const same = before.tempC === after.tempC && before.grind === after.grind
  return (
    <div className={s.screen}>
      <i>{same ? "Kept" : "Next cup"}</i>
      <b>{after.tempC}°</b>
      <span>{after.grind}</span>
      <span>{after.bloomS} s bloom</span>
    </div>
  )
}

/** A page of the three settings, each before → after with why */
function RatedTable(ctx: R4Ctx) {
  const { c, before, after, verdict } = changeOf(ctx, ctx.rating)
  const gd = GRINDS.indexOf(after.grind) - GRINDS.indexOf(before.grind)
  const rows = [
    { name: "Temperature", a: `${before.tempC}°`, b: `${after.tempC}°`, why: after.tempC !== before.tempC ? whyOf.tempC(after.tempC - before.tempC) : "Stays where it is" },
    { name: "Grind", a: before.grind, b: after.grind, why: gd ? whyOf.grind(gd) : "Stays where it is" },
    { name: "Bloom", a: `${before.bloomS} s`, b: `${after.bloomS} s`, why: "Stays where it is" },
  ]
  return (
    <div className={s.page} data-part="rated" data-look={ctx.look}>
      <div className={s.tableTop}>
        <h1>
          {verdict.map((p, i) => (
            <span key={i} className={p.on ? undefined : s.dim}>
              {p.text}
            </span>
          ))}
        </h1>
        <p className={s.detail}>From your next {c.name}</p>
      </div>
      <ul className={s.rows}>
        {rows.map((r) => (
          <li key={r.name} className={s.row}>
            <span className={s.rowName}>{r.name}</span>
            <span className={s.rowVal} data-same={r.a === r.b || undefined}>
              {r.a === r.b ? (
                r.b
              ) : (
                <>
                  <span className={s.was}>{r.a}</span>
                  <span className={s.arrow}>→</span>
                  {r.b}
                </>
              )}
            </span>
            <span className={s.rowWhy}>{r.why}</span>
          </li>
        ))}
      </ul>
      <Bar label="Done" alarm={false} onPress={() => ctx.go("home")} />
    </div>
  )
}
