import { useState } from "react"
import { BeforeAfter } from "../ideas/taste/BeforeAfter"
import { Bar, Key, PageTitle, R5 } from "../kit"
import { whatWords } from "../data"
import type { R5Ctx } from "../types"
import { Arc, type ArcGeom } from "./Arc"
import { changeOf, type Settings } from "./model"
import s from "./taste.module.css"

/**
 * The taste check after a cup: rate ("How was it?", his vertical arc on the thumb's edge) and rated (what the machine
 * changes next time). Rated is a key screen: its ideas (ideas/taste) draw it; `Rated` here is the pick's drawing, for
 * anything that draws the part without a key.
 */

export const ARC_RIGHT: ArcGeom = { side: "right", pinX: 280, pinY: 476, R: 560, reach: 282 }
/** kept for anything that imports it: the left-hand arc of the old Rows look */
export const ARC_LEFT: ArcGeom = { side: "left", pinX: 72, pinY: 468, R: 900, reach: 290 }

/** what's being rated: "2 cups of Geisha", "1 latte with Geisha", "2 steamed milks" */
const whatOf = (ctx: R5Ctx) => whatWords(ctx.order)
const snap = (v: number) => Math.round(v * 20) / 20

export { changeOf }

export function Rate(ctx: R5Ctx & { force?: { value: number; held?: boolean } }) {
  const [v, setV] = useState(ctx.force?.value ?? ctx.rating ?? 0)
  return (
    <div className={s.page} data-part="rate" data-look={ctx.look}>
      <PageTitle>How was it?</PageTitle>
      <p className={s.detail} style={{ position: "absolute", left: 16, right: 16, top: R5.titleTop + 32 + 4 }}>
        Your {whatOf(ctx)}
      </p>
      <Arc
        g={ARC_RIGHT}
        value={v}
        held={ctx.force?.held}
        still={ctx.still}
        onChange={ctx.force ? undefined : (x) => setV(x)}
        onRelease={(x) => setV(snap(x))}
        label={`How was your ${whatOf(ctx)}?`}
      />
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

/** the pick, Before and after (the key screen's ideas draw it in the app) */
export function Rated(ctx: R5Ctx) {
  return <BeforeAfter {...ctx} />
}
