import type { ComponentType } from "react"
import type { FrameSpec } from "../../directions/types"
import { START_ORDER, levelsOf } from "../data"
import { R3 } from "../kit"
import type { BottomPart, Look, Order, R3Ctx, Shot, View } from "../types"
import { AsDrawn, Countdown, Fill, Rings, Stages } from "./Bottoms"
import { FigureScreen, NumbersScreen, RingsScreen, StagesScreen } from "./Screen"
import s from "./brewing.module.css"

/**
 * After Brew: brewing (making it, the time left, Stop), scheduled (when it starts, Brew now, Cancel), and done (ready
 * to pour, then Make another or Done). Its MachineScreen draws on the machine's own display while one of these is on.
 *
 * Five looks, each putting the brew's progress somewhere else: in the sentence's last word (As drawn), in the
 * sentence's letters (Fill), in the coffee's own rings on the machine (Rings), in one big figure (Countdown), and in
 * what the machine is doing (Steps). NOTES.md has each one's tokens and its Figma recipe.
 */

type LookDef = Look & { Bottom: ComponentType<R3Ctx>; Screen: ComponentType<R3Ctx> }

const LOOKS: LookDef[] = [
  {
    id: "as-drawn",
    label: "As drawn",
    note: "The sentence changes tense: Make me → Making, and its time becomes what's left; the machine shows the drink, the time and a hairline",
    Bottom: AsDrawn,
    Screen: NumbersScreen,
  },
  {
    id: "fill",
    label: "Fill",
    note: "The sentence is the progress: its letters fill dim to white as it brews, ending on when it's ready; the machine shows the time left alone",
    Bottom: Fill,
    Screen: FigureScreen,
  },
  {
    id: "rings",
    label: "Rings",
    note: "The coffee's Contour draws itself on the machine, rim to core, a ring a twelfth of the brew; a line of the same steps over the bar",
    Bottom: Rings,
    Screen: RingsScreen,
  },
  {
    id: "countdown",
    label: "Countdown",
    note: "The time left, big, in tabular figures where the sentence starts, the order one quiet line under it",
    Bottom: Countdown,
    Screen: NumbersScreen,
  },
  {
    id: "steps",
    label: "Steps",
    note: "What the machine is doing: its stages listed on its display as it lists its drinks, the stage on now the sentence's verb",
    Bottom: Stages,
    Screen: StagesScreen,
  },
]
const lookDef = (id: string) => LOOKS.find((l) => l.id === id) ?? LOOKS[0]

const After = (ctx: R3Ctx) => {
  const B = lookDef(ctx.look).Bottom
  return <B {...ctx} />
}
const OnTheMachine = (ctx: R3Ctx) => {
  const S = lookDef(ctx.look).Screen
  return <S {...ctx} />
}

const TOMORROW: Partial<Order> = { when: { day: "tomorrow", h: 7, m: 0 } }
const MILK: Partial<Order> = { drink: "milk", cups: 1, levels: levelsOf("milk") }
const PINK: Partial<Order> = { coffee: "pink", cups: 8 }

const shots: Shot[] = [
  { view: "brewing", name: "Brewing, 10 %", id: "brewing-10", progress: 0.1 },
  { view: "brewing", name: "Brewing, half way", progress: 0.5 },
  { view: "brewing", name: "Brewing, 90 %", id: "brewing-90", progress: 0.9 },
  { view: "scheduled", name: "Today at 6:00pm" },
  { view: "scheduled", name: "Tomorrow at 7:00am", id: "scheduled-tomorrow", order: TOMORROW },
  { view: "done", name: "Ready to pour" },
  { view: "brewing", name: "Steamed milk, 1 cup", id: "brewing-milk", order: MILK, progress: 0.5 },
  { view: "brewing", name: "8 cups of Pink Bourbon Thermal Shock", id: "brewing-pink", order: PINK, progress: 0.5 },
  { view: "scheduled", name: "Pink Bourbon, tomorrow", id: "scheduled-pink", order: { ...PINK, ...TOMORROW } },
  { view: "done", name: "Steamed milk, ready", id: "done-milk", order: MILK },
]

/* ---------- the display close up: the steps of a brew, then scheduled and done (Figma's frame-by-frame) ---------- */

const STEPS: { view: View; p: number; cap: string; sub: string }[] = [
  { view: "scheduled", p: 0, cap: "Scheduled", sub: "today at 6:00pm" },
  { view: "brewing", p: 0.02, cap: "Brew", sub: "pressed" },
  { view: "brewing", p: 0.25, cap: "Brewing", sub: "25 %" },
  { view: "brewing", p: 0.5, cap: "Brewing", sub: "50 %" },
  { view: "brewing", p: 0.75, cap: "Brewing", sub: "75 %" },
  { view: "brewing", p: 0.95, cap: "Brewing", sub: "95 %" },
  { view: "done", p: 1, cap: "Done", sub: "ready to pour" },
]
const noop = () => {}
const ctxAt = (look: string, view: View, progress: number): R3Ctx => ({
  view,
  order: { ...START_ORDER },
  set: noop,
  go: noop,
  brew: noop,
  stop: noop,
  progress,
  look,
  still: true,
  sheetH: R3.sheetShort,
  skin: "flat",
})
const displayFrame = (l: LookDef): FrameSpec => ({
  id: `display-${l.id}`,
  name: "On the machine, step by step",
  group: l.label,
  w: 40 * 2 + STEPS.length * 224 + (STEPS.length - 1) * 24,
  h: 40 * 2 + 274 + 12 + 16,
  render: () => (
    <div className={s.strip}>
      {STEPS.map((st, i) => (
        <div key={i} className={s.tile}>
          <div className={s.tileScreen}>
            <l.Screen {...ctxAt(l.id, st.view, st.p)} />
          </div>
          <span className={s.tileCap}>
            <b>{st.cap}</b> {st.sub}
          </span>
        </div>
      ))}
    </div>
  ),
})

export const part: BottomPart = {
  id: "brewing",
  name: "Brewing",
  looks: LOOKS.map(({ id, label, note }) => ({ id, label, note })),
  views: ["brewing", "scheduled", "done"],
  shots,
  frames: LOOKS.filter((l) => l.id !== "countdown").map(displayFrame),
  Bottom: After,
  MachineScreen: OnTheMachine,
}
