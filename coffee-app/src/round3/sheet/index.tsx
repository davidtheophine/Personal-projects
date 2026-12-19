import { useRef, type ReactNode } from "react"
import { CONTROLS, START_ORDER, controlOf, controlOfView, levelView, levelsOf } from "../data"
import { Avatar, Bar, Circle, Circles, LeadPill, Machine, R3, TopSheet, circlesFor, machineFor } from "../kit"
import type { DrinkId, Look, R3Ctx, SheetPart, Shot, View } from "../types"
import type { FrameSpec } from "../../directions/types"
import { asDrawn } from "./asDrawn"
import { dial } from "./dial"
import { presets } from "./presets"
import { ruler } from "./ruler"
import { levelLabel, type OpenProps, type SheetLook } from "./shared"
import { vessel } from "./vessel"
import s from "./sheet.module.css"

/**
 * The top sheet: the machine and its three controls (Water, Coffee, Milk, each per cup). Pressing a circle opens the
 * sheet on it to set its level (the level-* views); pressing it again, or Done, closes it back to where it was opened
 * from (Home, or the sentence).
 *
 * Every look keeps his frame: the sheet (773 tall open, as on Home), the row of circles at 649, the bar at 799. A look
 * changes what a circle shows, the control an open circle becomes, and where the machine goes to make room for it.
 */
export const LOOKS: SheetLook[] = [asDrawn, vessel, ruler, presets, dial]
const lookOf = (id: string) => LOOKS.find((l) => l.id === id) ?? LOOKS[0]

/** the sheet's height while a control is open: Home's, so from the sentence it grows to make room */
export const OPEN_H = R3.sheetTall
const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(" ")

function Sheet(ctx: R3Ctx & { machineScreen?: ReactNode }) {
  const { view, order, go, still, machineScreen } = ctx
  const L = lookOf(ctx.look)
  const open = controlOfView(view)
  // where a control was opened from, so closing it goes back there (the sheet stays mounted across views)
  const origin = useRef<View>("sentence")
  if (!open) origin.current = view
  const close = () => go(origin.current)
  const home = view === "home"
  const tall = home || !!open
  const locked = view === "brewing"
  const c = open ? controlOf(open) : null
  const op: OpenProps | null = c ? { ...ctx, c, v: order.levels[c.id], close } : null
  const box = open ? L.machineOpen : home ? R3.machineTall : machineFor(ctx.sheetH)
  const screen = op && L.Screen ? <L.Screen {...op} /> : machineScreen
  const lead = L.lead?.(ctx) ?? { word: "Ready" }
  const B = L.Bar
  return (
    <>
      <TopSheet height={tall ? OPEN_H : ctx.sheetH} still={still}>
        {home && (
          <LeadPill onPress={lead.onPress}>
            <span className={s.leadWord} data-press={lead.onPress ? "" : undefined}>
              {lead.word}
            </span>
          </LeadPill>
        )}
        <Avatar />
        <Machine tall={home} still={still} box={box} screen={screen} />
        {op && <L.Open {...op} />}
        <Circles top={tall ? R3.circlesTall : circlesFor(ctx.sheetH)} still={still}>
          {CONTROLS.map((k) => {
            const v = order.levels[k.id]
            const isOpen = open === k.id
            return (
              <Circle
                key={k.id}
                label={levelLabel(k, v)}
                className={cx(s.circle, L.circleClass, isOpen && L.openClass, locked && s.isLocked)}
                open={isOpen}
                locked={locked}
                onPress={locked ? undefined : () => (isOpen ? close() : go(levelView(k.id)))}
              >
                <L.Rest c={k} v={v} open={isOpen} locked={locked} order={order} />
              </Circle>
            )
          })}
        </Circles>
      </TopSheet>
      {op && (B ? <B {...op} /> : <Bar label="Done" onPress={close} alarm={false} />)}
    </>
  )
}

/** the level views' bottom is drawn by the sheet itself (its Done goes back to where the control was opened from) */
function Bottom() {
  return null
}

const SHOTS: Shot[] = [
  { view: "home", name: "Home" },
  { view: "sentence", name: "With the sentence" },
  { view: "level-water", name: "Water open" },
  { view: "level-coffee", name: "Coffee open" },
  { view: "level-milk", name: "Milk open, off (drip)" },
  { view: "level-milk", name: "Milk open, a latte", id: "level-milk-latte", order: { drink: "latte", cups: 1, levels: levelsOf("latte") } },
  { view: "level-water", name: "Water at its most", id: "level-water-max", order: { levels: { water: 400, coffee: 24, milk: 0 } } },
  { view: "sentence", name: "Steamed milk (no water, no coffee)", id: "sentence-milk", order: { drink: "milk", cups: 1, levels: levelsOf("milk") } },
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
  group: L.label,
  w: 402,
  h: DRINK_ROWS.length * ROW_H + 16,
  fill: R3.ink.sheet,
  render: () => <RestRows L={L} />,
})

export const part: SheetPart = {
  id: "sheet",
  name: "Top sheet",
  looks: LOOKS.map((l): Look => ({ id: l.id, label: l.label, note: l.note })),
  views: ["level-water", "level-coffee", "level-milk"],
  shots: SHOTS,
  frames: LOOKS.map(restFrame),
  Sheet,
  Bottom,
}
