import type { ReactNode } from "react"
import { CONTROLS, MACHINE_STATES, START_ORDER, blockOf, careOf, controlOf, controlOfView, levelView, levelsOf } from "../data"
import { Avatar, Bar, Circle, Circles, LeadPill, Machine, R4, TopSheet, circlesFor, machineFor } from "../kit"
import type { DrinkId, Look, MachineState, Order, R4Ctx, SheetPart, Shot } from "../types"
import type { FrameSpec } from "../../directions/types"
import { machineSpeaks, ruler } from "./ruler"
import { OPEN_MACHINE, levelLabel, type MachineSays, type OpenProps, type SheetLook } from "./shared"
import s from "./sheet.module.css"

/**
 * The top sheet: the machine and its three controls (Water, Coffee, Milk, each per cup), the settings button, and on
 * Home the machine's state and his Brew. Pressing a circle opens the sheet on it (the level-* views): the three circles
 * go, and only the picker and its amount stay ("the 3 controls should disappear"); Done goes back to where it was
 * opened from (Home, the sentence, an editor).
 *
 * Home's pill says the machine's state: Ready, or what it needs ("Needs water", "Low on beans", "Descale due"), and
 * then it opens the fix. When the order can't brew, Brew says why where it is (blockOf): the look decides how.
 */
export const LOOKS: SheetLook[] = [ruler, machineSpeaks]
const lookOf = (id: string) => LOOKS.find((l) => l.id === id) ?? LOOKS[0]

/** the sheet's height while a control is open: Home's, so from the sentence it grows to make room */
export const OPEN_H = R4.sheetTall
const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(" ")

/** the pill's word for a fix (MACHINE_STATES' own labels) */
const WORD: Record<string, string> = { "care-water": "Needs water", "care-beans": "Low on beans", descale: "Descale due" }
/** what the machine says about this order: a word, its fix, and the reason Brew can't run */
export function machineSays(o: Order, m: MachineState): MachineSays {
  const block = blockOf(o, m)
  if (block) return { word: WORD[block.fix] ?? "Needs care", fix: block.fix, block }
  const care = careOf(m)
  if (care) return { word: WORD[care.fix] ?? care.word, fix: care.fix }
  return { word: "Ready" }
}

const Chevron = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="m9 18 6-6-6-6" />
  </svg>
)

function Sheet(ctx: R4Ctx & { machineScreen?: ReactNode }) {
  const { view, order, machine, go, back, still, machineScreen } = ctx
  const L = lookOf(ctx.look)
  const open = controlOfView(view)
  const home = view === "home"
  const tall = home || !!open
  const locked = view === "brewing"
  const c = open ? controlOf(open) : null
  const op: OpenProps | null = c ? { ...ctx, c, v: order.levels[c.id], close: back } : null
  const says = machineSays(order, machine)
  // the pill: always on Home; on the sentence only while it can't brew, so the fix is a tap away there too
  const lead = home || (view === "sentence" && !!says.block)
  const box = open ? (L.machineOpen ?? OPEN_MACHINE) : home ? R4.machineTall : machineFor(ctx.sheetH)
  const screen = op && L.Screen ? <L.Screen {...op} /> : home && says.fix && L.HomeScreen ? <L.HomeScreen says={says} ctx={ctx} /> : machineScreen
  return (
    <>
      <TopSheet height={tall ? OPEN_H : ctx.sheetH} still={still}>
        {lead && (
          <LeadPill onPress={says.fix ? () => go(says.fix!) : undefined}>
            <span className={s.leadWord} data-press={says.fix ? "" : undefined}>
              {says.word}
              {says.fix && <Chevron />}
            </span>
          </LeadPill>
        )}
        <Avatar onPress={() => go("settings")} />
        <Machine tall={home} still={still} box={box} screen={screen} />
        {op && <L.Open {...op} />}
        <Circles top={tall ? R4.circlesTall : circlesFor(ctx.sheetH)} still={still} className={cx(s.circles, !!open && s.gone)}>
          {CONTROLS.map((k) => {
            const v = order.levels[k.id]
            return (
              <Circle
                key={k.id}
                label={levelLabel(k, v)}
                className={cx(s.circle, L.circleClass, locked && s.isLocked)}
                locked={locked}
                onPress={locked || open ? undefined : () => go(levelView(k.id))}
              >
                <L.Rest c={k} v={v} open={false} locked={locked} order={order} />
              </Circle>
            )
          })}
        </Circles>
      </TopSheet>
      {op && <Bar label="Done" onPress={back} alarm={false} />}
      {home && <HomeBar L={L} says={says} ctx={ctx} />}
    </>
  )
}

/**
 * Home's bar: his Brew, full width (the alarm is gone: scheduling is the key at the sentence's end), opening the
 * sentence. While the order can't brew, Ruler disables it and says why as its word; Machine speaks makes it the fix
 */
function HomeBar({ L, says, ctx }: { L: SheetLook; says: MachineSays; ctx: R4Ctx }) {
  const b = says.block
  if (!b) return <Bar tall label="Brew" onPress={() => ctx.go("sentence")} alarm={false} />
  if (L.blocked === "fix") return <Bar tall label={b.reason} onPress={() => ctx.go(b.fix)} alarm={false} />
  return <Bar tall label={b.reason} disabled alarm={false} />
}

/** the level views' bottom is drawn by the sheet itself (its Done goes back to where the control was opened from) */
function Bottom() {
  return null
}

const SHOTS: Shot[] = [
  // Home in each of its states (the order is his: 2 cups of Geisha, so a tank with 1 cup's water can't make it)
  ...MACHINE_STATES.map((m): Shot => ({ view: "home", name: m.id === "ready" ? "Ready" : m.id === "descale" ? "Descale due (Brew still runs)" : `${m.label}: can't make 2 cups`, id: `home-${m.id}`, machine: m.machine, flow: "home", group: "Home" })),
  { view: "home", name: "Needs water, 1 cup still fits", id: "home-water-one", machine: { water: 1 }, order: { cups: 1 }, flow: "home", group: "Home" },
  { view: "level-water", name: "Water, 250 ml", flow: "home", group: "The circles, open", from: "home" },
  { view: "level-coffee", name: "Coffee, 15 g", flow: "home", group: "The circles, open", from: "home" },
  { view: "level-milk", name: "Milk off (drip coffee)", flow: "home", group: "The circles, open", from: "home" },
  { view: "level-milk", name: "Milk, a latte's 200 ml", id: "level-milk-latte", order: { drink: "latte", cups: 1, levels: levelsOf("latte") }, flow: "home", group: "The circles, open", from: "home" },
  { view: "level-water", name: "Water at its most, 400 ml", id: "level-water-max", order: { levels: { water: 400, coffee: 15, milk: 0 } }, flow: "home", group: "The circles, open", from: "home" },
]

/* ---------- close up: the row of circles at rest, drink by drink (what they say at a glance) ---------- */

const DRINK_ROWS: [DrinkId, string][] = [
  ["espresso", "Espresso"],
  ["americano", "Americano"],
  ["cappuccino", "Cappuccino"],
  ["latte", "Latte"],
  ["drip", "Drip coffee"],
  ["milk", "Steamed milk"],
]
const ROW_H = 120
function RestRows({ L }: { L: SheetLook }) {
  return (
    <div className={s.rows} style={{ height: DRINK_ROWS.length * ROW_H + 16 }}>
      {DRINK_ROWS.map(([d, name], i) => (
        <div key={d} className={s.row} style={{ top: 16 + i * ROW_H }}>
          <span className={s.rowName}>{name}</span>
          <div className={s.rowCircles}>
            {CONTROLS.map((k) => (
              <div key={k.id} className={cx(s.circle, s.still, L.circleClass)}>
                <L.Rest c={k} v={levelsOf(d)[k.id]} open={false} locked={false} order={{ ...START_ORDER, drink: d, levels: levelsOf(d) }} />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
const restFrame = (L: SheetLook): FrameSpec => ({
  id: `${L.id}--rest-rows`,
  name: "The circles, drink by drink",
  group: "The circles at rest" as FrameSpec["group"],
  w: 402,
  h: DRINK_ROWS.length * ROW_H + 16,
  fill: R4.ink.sheet,
  render: () => <RestRows L={L} />,
})

export const part: SheetPart = {
  id: "sheet",
  name: "Top sheet",
  looks: LOOKS.map((l): Look => ({ id: l.id, label: l.label, note: l.note })),
  views: ["level-water", "level-coffee", "level-milk"],
  shots: SHOTS,
  frames: [{ ...restFrame(ruler), flow: "home" as const }],
  Sheet,
  Bottom,
}
