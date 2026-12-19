import type { ComponentType } from "react"
import { coffeeVars } from ".."
import { Phone, R4 } from "../kit"
import { part as sheet } from "../sheet"
import { stillCtx } from "../still"
import type { BottomPart, FlowFrame, Look, R4Ctx, Shot } from "../types"
import { OnBlack } from "./onBlack"
import { OnSheet } from "./onSheet"
import { OverApp } from "./overApp"

/**
 * Settings and care: settings (from the settings button), the machine, notifications; filling the water and the
 * beans; descaling. Three looks, each a different idea of where settings live, each working in every view:
 *
 *   on-sheet   The machine on the sheet: his frame kept; the sheet holds the machine and what it reads (its levels as
 *              the three circles, the fill on a shallow arc), the words under it on the black
 *   over-app   A sheet over the app: one dark sheet rises over whatever you were on, everything listed down it in
 *              words; the fill a water line rising up a tall scale
 *   on-black   Said in words: a page on black, no photo; the machine's state is the sentence at 40, its white words
 *              the ones you act on; the fill one big figure over a row of cups
 *
 * Every look draws its whole phone (a page at z-index 5, as the words part does), so no view is in noSheet: the sheet
 * part draws under it, and A sheet over the app shows that app behind its scrim.
 */
const LOOKS: (Look & { Bottom: ComponentType<R4Ctx> })[] = [
  { id: "on-sheet", label: "The machine on the sheet", note: "His frame kept: the sheet holds the machine and what it reads (its levels as the three circles, the fill on a shallow arc); the words under it on the black", Bottom: OnSheet },
  { id: "over-app", label: "A sheet over the app", note: "One dark sheet rises over the app, everything listed down it in words, care included; the fill a water line rising up a tall scale", Bottom: OverApp },
  { id: "on-black", label: "Said in words", note: "A page on black, no photo: the machine's state is the sentence at 40, its white words the ones you act on; the fill one big figure over a row of cups", Bottom: OnBlack },
]
const lookDef = (id: string) => LOOKS.find((l) => l.id === id) ?? LOOKS[0]

function Bottom(ctx: R4Ctx) {
  const B = lookDef(ctx.look).Bottom
  return <B {...ctx} />
}

const SHOTS: Shot[] = [
  /* settings */
  { view: "settings", name: "Ready", flow: "settings", group: "Settings" },
  { view: "machine", name: "Ondo in the Kitchen", flow: "settings", group: "The machine", from: "settings" },
  { view: "notifications", name: "Three of four on", flow: "settings", group: "Notifications", from: "settings" },
  /* care: settings when it needs something, then filling, then descaling */
  { view: "settings", id: "settings-due", name: "Descale due", machine: { descaleIn: 0 }, flow: "care", group: "Needs care" },
  { view: "settings", id: "settings-water", name: "Low on water", machine: { water: 1 }, flow: "care", group: "Needs care" },
  { view: "care-water", id: "care-water-1", name: "Water for 1 cup", machine: { water: 1 }, flow: "care", group: "Add water" },
  { view: "care-water", id: "care-water-5", name: "Coming up: 5 cups", machine: { water: 5 }, flow: "care", group: "Add water" },
  { view: "care-water", id: "care-water-8", name: "Full", machine: { water: 8 }, flow: "care", group: "Add water" },
  { view: "care-beans", id: "care-beans-1", name: "Beans for 1 cup", machine: { beans: 1 }, flow: "care", group: "Add beans" },
  { view: "care-beans", id: "care-beans-12", name: "Coming up: 12 cups", machine: { beans: 12 }, flow: "care", group: "Add beans" },
  { view: "care-beans", id: "care-beans-20", name: "Full", machine: { beans: 20 }, flow: "care", group: "Add beans" },
  { view: "descale", name: "Due now", machine: { descaleIn: 0 }, flow: "care", group: "Descale", from: "settings" },
  { view: "descale", id: "descale-soon", name: "Not due yet: in 12 brews", flow: "care", group: "Descale", from: "settings" },
  { view: "descale-run", name: "Rinsing, just started", machine: { descaleIn: 0 }, flow: "care", group: "Descaling" },
  { view: "descale-done", name: "Descaled", machine: { descaleIn: 60 }, flow: "care", group: "Descaled" },
]

/** the run at later points: frames, since a shot's progress only reaches brewing (NOTES.md, Asks) */
const RUN_AT: { p: number; name: string }[] = [
  { p: 0.45, name: "Descaling, halfway" },
  { p: 0.9, name: "Rinsing again, two minutes left" },
]
const runFrames: FlowFrame[] = LOOKS.flatMap((l) =>
  RUN_AT.map((r) => ({
    flow: "care" as const,
    look: l.id,
    id: `run-${l.id}-${Math.round(r.p * 100)}`,
    name: r.name,
    group: `Descaling · ${l.label}`,
    w: R4.W,
    h: R4.H,
    radius: R4.radius,
    fill: "#000",
    render: () => {
      const ctx = stillCtx({ view: "descale-run", progress: r.p, look: l.id, machine: { name: "Ondo", room: "Kitchen", water: 6, beans: 14, descaleIn: 0, paired: true } })
      // the sheet under it, as in the app (A sheet over the app shows it behind its scrim)
      return (
        <Phone skin="smoked-glass" style={coffeeVars("geisha")}>
          <sheet.Sheet {...ctx} look={sheet.looks[0].id} />
          <Bottom {...ctx} />
        </Phone>
      )
    },
  })),
)

export const part: BottomPart = {
  id: "settings",
  name: "Settings",
  looks: LOOKS.map(({ id, label, note }) => ({ id, label, note })),
  views: ["settings", "machine", "notifications", "care-water", "care-beans", "descale", "descale-run", "descale-done"],
  shots: SHOTS,
  frames: runFrames,
  Bottom,
}
