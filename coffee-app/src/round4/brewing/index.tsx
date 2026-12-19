import { levelsOf, START_ORDER } from "../data"
import { stillCtx } from "../still"
import type { BottomPart, DrinkId, FlowFrame, Look, Order, R4Ctx, Shot, View, When } from "../types"
import { BOTTOMS } from "./Bottoms"
import { Brews } from "./Brews"
import { Island, LiveActivity, LockViews, Notification, type LockKind } from "./Lock"
import { RingsScreen } from "./Screen"
import { midOf } from "./stages"
import s from "./brewing.module.css"
import l from "./lock.module.css"

/**
 * After Brew: brewing (what the machine is doing, the time left, Stop), done (ready to pour, then the taste check),
 * scheduled (Home while an order waits: Cancel beside Brew in the bar), your brews (routines and recent brews, from Settings), and
 * the lock screen (the Live Activity while it brews, the notification when it's ready). The machine's own display
 * draws the coffee's Contour ring by ring as it brews (Rings, his pick), the stage at its foot.
 *
 * Three looks, three answers to "show what the machine is doing, with a timer, and a bigger, more engaging tracker":
 * NOTES.md has each one's tokens and Figma recipe.
 */
export const LOOKS: Look[] = [
  { id: "ruler", label: "Ruler", note: "What it's doing and the time left at 40, then the whole brew as a ruler of lines by stage, lit in the coffee's colours up to a white pin" },
  { id: "drum", label: "Drum", note: "The stages on his wheel: the one on now in focus with its own time, the done ones rolled up, a line filling in the coffee's colour" },
  { id: "arc", label: "Arc", note: "What it's doing and the time left over a wide shallow arc of the brew sliding under a still pin, the stages named on the curve" },
]

function After(ctx: R4Ctx) {
  if (ctx.view === "brews") return <Brews {...ctx} />
  if (ctx.view === "lock-brewing" || ctx.view === "lock-ready") return <LockViews {...ctx} />
  const B = BOTTOMS[ctx.look] ?? BOTTOMS.ruler
  return <B {...ctx} />
}

/* ---------- the shots ---------- */

const o = (drink: DrinkId, coffee = "geisha", cups = 2, when: When = null): Partial<Order> => ({ drink, coffee, cups, when, levels: levelsOf(drink) })
const full = (p: Partial<Order>): Order => ({ ...START_ORDER, ...p, levels: { ...START_ORDER.levels, ...p.levels } })
const at = (p: Partial<Order>, stage: string, f = 0.5) => midOf(full(p), stage, f)

const drip = o("drip")
const latte = o("latte", "hambela", 1)
const shot = o("espresso", "pink", 1)
const milk = o("milk", "geisha", 1)
const pink8 = o("drip", "pink", 8)
const gayo = o("drip", "gayo", 2)
const gayoLatte = o("latte", "gayo", 2)
const tonight = { day: "today", h: 18, m: 0 } as const
const morning = { day: "tomorrow", h: 7, m: 0 } as const

const brewShots: Shot[] = [
  ...["Heating", "Grinding", "Blooming", "Pouring", "Drawdown"].map(
    (st): Shot => ({ view: "brewing", id: `drip-${st.toLowerCase()}`, name: st, flow: "brew", group: "Drip coffee", order: drip, progress: at(drip, st, st === "Heating" ? 0.3 : 0.5) }),
  ),
  { view: "brewing", id: "latte-extracting", name: "A latte, extracting", flow: "brew", group: "Espresso drinks", order: latte, progress: at(latte, "Extracting") },
  { view: "brewing", id: "latte-steaming", name: "A latte, steaming the milk", flow: "brew", group: "Espresso drinks", order: latte, progress: at(latte, "Steaming", 0.6) },
  { view: "brewing", id: "espresso-pre", name: "An espresso, pre-infusing", flow: "brew", group: "Espresso drinks", order: shot, progress: at(shot, "Pre-infusing") },
  { view: "brewing", id: "milk-heating", name: "Steamed milk, heating", flow: "brew", group: "Steamed milk", order: milk, progress: at(milk, "Heating") },
  { view: "brewing", id: "milk-steaming", name: "Steamed milk, steaming", flow: "brew", group: "Steamed milk", order: milk, progress: at(milk, "Steaming") },
  { view: "brewing", id: "pink-8", name: "8 cups of Pink Bourbon", flow: "brew", group: "Extremes", order: pink8, progress: at(pink8, "Pouring", 0.3) },
  { view: "brewing", id: "gayo", name: "Gayo, a dark roast", flow: "brew", group: "Extremes", order: gayo, progress: at(gayo, "Drawdown", 0.6) },
  { view: "brewing", id: "gayo-latte", name: "2 lattes of Gayo", flow: "brew", group: "Extremes", order: gayoLatte, progress: at(gayoLatte, "Steaming", 0.4) },
  { view: "done", id: "done", name: "2 cups of Geisha ready", flow: "brew", group: "Ready to pour", order: drip },
  { view: "done", id: "done-milk", name: "Steamed milk ready", flow: "brew", group: "Ready to pour", order: milk },
  { view: "done", id: "done-pink-8", name: "8 cups of Pink Bourbon ready", flow: "brew", group: "Ready to pour", order: pink8 },
]

const scheduleShots: Shot[] = [
  { view: "scheduled", id: "scheduled", name: "2 cups of Geisha at 6:00pm", flow: "schedule", group: "Scheduled", order: o("drip", "geisha", 2, tonight) },
  { view: "scheduled", id: "scheduled-morning", name: "A latte tomorrow at 7:00am", flow: "schedule", group: "Scheduled", order: o("latte", "hambela", 1, morning) },
  { view: "scheduled", id: "scheduled-pink-8", name: "8 cups of Pink Bourbon", flow: "schedule", group: "Scheduled", order: o("drip", "pink", 8, tonight) },
  { view: "brews", id: "brews", name: "Your brews", flow: "schedule", group: "Your brews", from: "settings", looks: ["ruler"] },
  { view: "brews", id: "brews-rated", name: "After a taste check", flow: "schedule", group: "Your brews", from: "settings", rating: 0.35, order: o("latte", "hambela", 1), looks: ["ruler"] },
]

const lockShots: Shot[] = [
  { view: "lock-brewing", id: "lock-brewing", name: "Brewing, on the lock screen", flow: "lock", group: "Lock screen", order: drip, looks: ["ruler", "drum"] },
  { view: "lock-brewing", id: "lock-brewing-gayo", name: "2 lattes of Gayo", flow: "lock", group: "Lock screen", order: gayoLatte, looks: ["ruler", "drum"] },
  { view: "lock-ready", id: "lock-ready", name: "Ready: the notification", flow: "lock", group: "Lock screen", order: drip, looks: ["ruler"] },
]

/* ---------- the frames: the display step by step, the Live Activity in its states, the Dynamic Island ---------- */

const STEPS: { view: View; p: number; cap: string; sub: string }[] = [
  { view: "scheduled", p: 0, cap: "Scheduled", sub: "today at 6:00pm" },
  { view: "brewing", p: 0.02, cap: "Heating", sub: "just pressed" },
  { view: "brewing", p: 0.27, cap: "Blooming", sub: "a quarter in" },
  { view: "brewing", p: 0.5, cap: "Pouring", sub: "half way" },
  { view: "brewing", p: 0.75, cap: "Pouring", sub: "three quarters" },
  { view: "brewing", p: 0.95, cap: "Drawdown", sub: "nearly there" },
  { view: "done", p: 1, cap: "Ready", sub: "to pour" },
]
const displayFrame: FlowFrame = {
  flow: "brew",
  id: "display-rings",
  name: "On the machine, step by step",
  group: "On the machine",
  w: 40 * 2 + STEPS.length * 224 + (STEPS.length - 1) * 24,
  h: 40 * 2 + 274 + 12 + 16,
  render: () => (
    <div className={s.strip}>
      {STEPS.map((st, i) => (
        <div key={i} className={s.tile}>
          <div className={s.tileScreen}>
            <RingsScreen {...stillCtx({ view: st.view, progress: st.p, order: { when: st.view === "scheduled" ? tonight : null } })} />
          </div>
          <span className={s.tileCap}>
            <b>{st.cap}</b> {st.sub}
          </span>
        </div>
      ))}
    </div>
  ),
}

const LA_STATES: { state: "scheduled" | "brewing" | "ready"; p: number; cap: string; sub: string }[] = [
  { state: "scheduled", p: 0, cap: "Scheduled", sub: "starts itself at 6:00pm" },
  { state: "brewing", p: 0.16, cap: "Grinding", sub: "a snapshot per stage" },
  { state: "brewing", p: 0.3, cap: "Blooming", sub: "" },
  { state: "brewing", p: 0.62, cap: "Pouring", sub: "the timer runs on its own" },
  { state: "ready", p: 1, cap: "Ready", sub: "its last state" },
]
const laFrame = (kind: LockKind, label: string): FlowFrame => ({
  flow: "lock",
  id: `live-activity-${kind}`,
  name: `Live Activity, ${label.toLowerCase()}`,
  group: `Live Activity · ${label}`,
  w: 40 * 2 + LA_STATES.length * 370 + (LA_STATES.length - 1) * 32,
  h: 40 * 2 + 160 + 30,
  fill: "#161616",
  render: () => (
    <div className={l.strip}>
      {LA_STATES.map((x, i) => (
        <div key={i} className={l.cell}>
          <LiveActivity kind={kind} order={full({ ...drip, when: x.state === "scheduled" ? tonight : null })} state={x.state} p={x.p} />
          <span className={l.cap}>
            <b>{x.cap}</b> {x.sub}
          </span>
        </div>
      ))}
    </div>
  ),
})
const islandFrame = (kind: LockKind, label: string): FlowFrame => ({
  flow: "lock",
  id: `dynamic-island-${kind}`,
  name: `Dynamic Island, ${label.toLowerCase()}`,
  group: `Dynamic Island · ${label}`,
  w: 40 * 2 + 250 + 37 + 370 + 250 + 32 * 3,
  h: 40 * 2 + 180 + 30,
  fill: "#161616",
  render: () => (
    <div className={l.strip}>
      <div className={l.cell}>
        <Island order={full(drip)} p={0.46} mode="compact" kind={kind} />
        <span className={l.cap}>
          <b>Compact</b> in another app
        </span>
      </div>
      <div className={l.cell}>
        <Island order={full(drip)} p={0.46} mode="minimal" kind={kind} />
        <span className={l.cap}>
          <b>Minimal</b>
        </span>
      </div>
      <div className={l.cell}>
        <Island order={full(drip)} p={0.46} mode="expanded" kind={kind} />
        <span className={l.cap}>
          <b>Expanded</b> on a long press
        </span>
      </div>
      <div className={l.cell}>
        <Island order={full(milk)} p={0.3} mode="compact" kind={kind} />
        <span className={l.cap}>
          <b>Steamed milk</b> no coffee, so its stage
        </span>
      </div>
    </div>
  ),
})
const notificationFrame: FlowFrame = {
  flow: "lock",
  id: "notification",
  name: "Ready: the notification",
  group: "Notification",
  w: 40 * 2 + 370 * 2 + 32,
  h: 40 * 2 + 96 + 30,
  fill: "#161616",
  render: () => (
    <div className={l.strip}>
      {[drip, pink8].map((x, i) => (
        <div key={i} className={l.cell}>
          <Notification order={full(x)} />
          <span className={l.cap}>
            <b>{i ? "The longest" : "Ready"}</b> {i ? "8 cups of Pink Bourbon" : "opens Ready to pour"}
          </span>
        </div>
      ))}
    </div>
  ),
}

export const part: BottomPart = {
  id: "brewing",
  name: "Brewing",
  looks: LOOKS,
  views: ["brewing", "done", "scheduled", "brews", "lock-brewing", "lock-ready"],
  noSheet: ["lock-brewing", "lock-ready", "brews"],
  shots: [...brewShots, ...scheduleShots, ...lockShots],
  frames: [displayFrame, laFrame("ticket", "Ticket"), laFrame("stages", "Stages"), islandFrame("ticket", "Ticket"), islandFrame("stages", "Stages"), notificationFrame],
  Bottom: After,
  MachineScreen: RingsScreen,
}
