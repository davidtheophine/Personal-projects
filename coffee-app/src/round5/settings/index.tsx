import type { BottomPart, Look, R5Ctx, Shot, View } from "../types"
import { OnSheet } from "./onSheet"
import { OverApp } from "./overApp"

/**
 * Settings and care, as his round-4 votes picked them (BRIEF-8.md):
 *
 *   settings   A sheet over the app: one dark sheet over whatever you were on, with switches on it (Off | On), the
 *              machine's name and Forget this machine. The machine page and the notifications page are folded into it
 *              (both views show this sheet)
 *   care       The menu's Care page: his frame, the machine on the sheet with its three care circles (water, beans,
 *              descale; the one wanting you inverted), and under it on black what it needs now, yellow where it stops
 *              a brew. Its circles open Add water, Add beans and Descale, which come back to it
 *
 * Every view draws the whole phone (a page at z-index 5, as the words part does), so none is in noSheet: the sheet
 * part draws under it, which is what the sheet over the app shows behind its scrim. One look, so no pill.
 */
const LOOKS: Look[] = [
  { id: "over-app", label: "A sheet over the app", note: "Settings rises as one dark sheet over the app, with switches; Care and its pages keep his frame, the machine on the sheet" },
]

const OVER: View[] = ["settings", "machine", "notifications"]

function Bottom(ctx: R5Ctx) {
  return OVER.includes(ctx.view) ? <OverApp {...ctx} /> : <OnSheet {...ctx} />
}

const SHOTS: Shot[] = [
  /* settings: the sheet over the app */
  { view: "settings", name: "Settings", flow: "settings", group: "Settings" },
  /* care: the menu's page, then filling, then descaling */
  { view: "care", name: "All it needs", flow: "care", group: "Care" },
  { view: "care", id: "care-water-low", name: "Low on water: can't brew", machine: { water: 1 }, flow: "care", group: "Care" },
  { view: "care", id: "care-due", name: "Descale due", machine: { descaleIn: 0 }, flow: "care", group: "Care" },
  { view: "care", id: "care-both", name: "Low on water, descale due", machine: { water: 1, descaleIn: 0 }, flow: "care", group: "Care" },
  { view: "care-water", id: "care-water-1", name: "Water for 1 cup", machine: { water: 1 }, flow: "care", group: "Add water", from: "care" },
  { view: "care-water", id: "care-water-5", name: "Coming up: 5 cups", machine: { water: 5 }, flow: "care", group: "Add water", from: "care" },
  { view: "care-water", id: "care-water-8", name: "Full", machine: { water: 8 }, flow: "care", group: "Add water", from: "care" },
  { view: "care-beans", id: "care-beans-1", name: "Beans for 1 cup", machine: { beans: 1 }, flow: "care", group: "Add beans", from: "care" },
  { view: "care-beans", id: "care-beans-12", name: "Coming up: 12 cups", machine: { beans: 12 }, flow: "care", group: "Add beans", from: "care" },
  { view: "care-beans", id: "care-beans-20", name: "Full", machine: { beans: 20 }, flow: "care", group: "Add beans", from: "care" },
  { view: "descale", name: "Due now", machine: { descaleIn: 0 }, flow: "care", group: "Descale", from: "care" },
  { view: "descale", id: "descale-low", name: "Due, the tank low: fill it first", machine: { descaleIn: 0, water: 1 }, flow: "care", group: "Descale", from: "care" },
  { view: "descale", id: "descale-soon", name: "Not due yet: in 12 brews", flow: "care", group: "Descale", from: "care" },
  { view: "descale-run", name: "Rinsing, just started", progress: 0.04, machine: { descaleIn: 0 }, flow: "care", group: "Descaling" },
  { view: "descale-run", id: "descale-run-45", name: "Descaling, halfway", progress: 0.45, machine: { descaleIn: 0 }, flow: "care", group: "Descaling" },
  { view: "descale-run", id: "descale-run-90", name: "Rinsing again, two minutes left", progress: 0.9, machine: { descaleIn: 0 }, flow: "care", group: "Descaling" },
  { view: "descale-done", name: "Descaled", machine: { descaleIn: 60 }, flow: "care", group: "Descaled" },
]

export const part: BottomPart = {
  id: "settings",
  name: "Settings",
  looks: LOOKS,
  views: ["care", "settings", "machine", "notifications", "care-water", "care-beans", "descale", "descale-run", "descale-done"],
  shots: SHOTS,
  Bottom,
}

