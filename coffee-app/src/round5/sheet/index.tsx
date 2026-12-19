import { useRef, type ReactNode } from "react"
import { CONTROLS, MACHINE_STATES, START_ORDER, blockOf, careOf, controlOf, controlOfView, levelView, levelsOf } from "../data"
import { motion } from "motion/react"
import { BackButton, Bar, ChevronLeft, Circle, Circles, Key, LeadPill, Machine, MenuButton, R5, TopSheet, circlesFor, machineFor, springOr } from "../kit"
import type { DrinkId, Look, MachineState, Order, R5Ctx, SheetPart, Shot, View } from "../types"
import type { FrameSpec } from "../../directions/types"
import { ruler } from "./ruler"
import { OPEN_MACHINE, levelLabel, type MachineSays, type OpenProps, type SheetLook } from "./shared"
import { NeedScreen, closeIn, needOf } from "./speaks"
import s from "./sheet.module.css"
export { closeIn, needOf, type Need } from "./speaks"

/**
 * The top sheet: the machine and its three controls (Water, Coffee, Milk, each per cup). Home is the sentence's screen
 * (his round-5 "we need to have the sentence in this screen or else how are they brewing?"): the views home and
 * sentence are one, the sheet at the sentence's height, the menu key at the top left and the machine's state at the
 * top right. Pressing a circle opens the sheet on it (the level-* views): the three circles go, and only the picker and
 * its amount stay ("the 3 controls should disappear"); Done goes back to where it was opened from (Home, an editor).
 *
 * Home's pill says the machine's state: Ready, or what it needs ("Needs water", "Low on beans", "Descale due"), and
 * then it opens the fix. When the order can't brew the machine speaks: the sheet closes in on its display (speaks.tsx)
 * and the display says what it needs, big; the sentence's part says it about the order in yellow and makes Brew the fix.
 */
export const LOOKS: SheetLook[] = [ruler]
const lookOf = (id: string) => LOOKS.find((l) => l.id === id) ?? LOOKS[0]

/** the sheet's height while a control is open: Home's, so from the sentence it grows to make room */
export const OPEN_H = R5.sheetTall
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

/** Home: the sentence's screen (the views home and sentence are one) */
export const isHome = (v: View) => v === "home" || v === "sentence"
/** the editors of the sentence: their bar has Back | Done, so the top row is empty */
const EDITORS: View[] = ["cups", "drink", "when"]

function Sheet(ctx: R5Ctx & { machineScreen?: ReactNode }) {
  const { view, order, machine, go, back, still, machineScreen } = ctx
  const L = lookOf(ctx.look)
  const open = controlOfView(view)
  const home = isHome(view)
  const locked = view === "brewing"
  const c = open ? controlOf(open) : null
  const op: OpenProps | null = c ? { ...ctx, c, v: order.levels[c.id], close: back } : null
  const says = machineSays(order, machine)
  // Home, when it can't brew: the machine speaks, the sheet closed in on its display
  const need = home ? needOf(order, machine) : null
  const near = need ? closeIn(ctx.sheetH) : null
  const box = open ? (L.machineOpen ?? OPEN_MACHINE) : near ? near.box : machineFor(ctx.sheetH)
  const screen = op && L.Screen ? <L.Screen {...op} /> : need && near ? <NeedScreen need={need} dw={near.dw} dh={near.dh} /> : machineScreen
  // the top row: on Home the menu and the state; an editor or an open circle has its keys in the bar; anywhere else
  // under the sheet, a page's back key
  const topLeft = open || EDITORS.includes(view) ? null : home ? <MenuButton onPress={() => go("menu")} /> : <BackButton ground="sheet" onPress={back} />
  return (
    <>
      <TopSheet height={open ? OPEN_H : ctx.sheetH} still={still}>
        {/* only when it needs something: no Ready tag (his "we don't need a ready tag. Remove this from everywhere") */}
        {home && says.fix && (
          <LeadPill onPress={says.fix ? () => go(says.fix!) : undefined}>
            <span className={s.leadWord} data-press={says.fix ? "" : undefined}>
              {says.word}
              {says.fix && <Chevron />}
            </span>
          </LeadPill>
        )}
        {topLeft}
        {/* closed in, the photo is cut a little under its display, so the circles sit on the plain sheet */}
        <motion.div className={s.machineCut} initial={false} animate={{ clipPath: `inset(0px 0px ${near ? Math.max(0, ctx.sheetH - near.cut) : 0}px 0px)` }} transition={springOr(still)}>
          <Machine tall={false} still={still} box={box} screen={screen} />
        </motion.div>
        {op && <L.Open {...op} />}
        <Circles top={open ? R5.circlesTall : circlesFor(ctx.sheetH)} still={still} className={cx(s.circles, !!open && s.gone)}>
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
      {op && <LevelBar ctx={ctx} />}
    </>
  )
}

/**
 * An open circle's bar: Back | Done (his "should have a back button for these states"). Back puts the level back as
 * it was when the circle opened; Done keeps it. Both return to where it was opened from
 */
function LevelBar({ ctx }: { ctx: R5Ctx }) {
  const id = controlOfView(ctx.view)!
  const was = useRef(ctx.order.levels[id])
  const undo = () => {
    if (ctx.order.levels[id] !== was.current) ctx.set({ levels: { [id]: was.current } as Order["levels"] })
    ctx.back()
  }
  return (
    <Bar label="Done" onPress={ctx.back} alarm={false}>
      <BackKey onPress={undo} />
    </Bar>
  )
}

/** the bar's back key, left of Done: a round kit Key holding the chevron */
export function BackKey({ onPress, label = "Back" }: { onPress: () => void; label?: string }) {
  return (
    <Key onPress={onPress} label={label} className={s.backKey}>
      <ChevronLeft />
    </Key>
  )
}

/** the level views' bottom is drawn by the sheet itself (its Done goes back to where the control was opened from) */
function Bottom() {
  return null
}

const SHOTS: Shot[] = [
  // Home in each of its states (the order is his: 2 cups of Geisha, so a tank with 1 cup's water can't make it)
  ...MACHINE_STATES.map((m): Shot => ({ view: "home", name: m.id === "ready" ? "Ready" : m.id === "descale" ? "Descale due (Brew still runs)" : `${m.label}: can't make 2 cups`, id: `home-${m.id}`, machine: m.machine, order: { when: null }, flow: "home", group: "Home" })),
  { view: "home", name: "Needs water, 1 cup still fits", id: "home-water-one", machine: { water: 1 }, order: { cups: 1, when: null }, flow: "home", group: "Home" },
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
  fill: R5.ink.sheet,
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
