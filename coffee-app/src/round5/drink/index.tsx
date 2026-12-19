import { useRef } from "react"
import { DRINKS, levelsOf } from "../data"
import { Fit, Phone, R5, displayBox, machineFor } from "../kit"
import { EditBar } from "../sentence"
import { Barrel, TheWords } from "../sentence/lib"
import type { BottomPart, Drink, Order, R5Ctx, Shot } from "../types"
import { fade, place, useDrum, type Geom } from "./drum"
import { Rows, Stage, useWheel } from "./wheel"
import s from "./drink.module.css"

/**
 * The drink: Espresso … Steamed milk on the app's one wheel (wheel.tsx), a real cylinder like iOS's picker. Drag it
 * (it keeps a flick's momentum and settles on a row), turn it with a wheel, or tap a row. The row in the middle is the
 * order's drink, live: its levels go to the sheet's circles as it lands, the sentence's noun follows ("2 lattes";
 * steamed milk drops "of Geisha"), and Done takes it back to the sentence.
 *
 * In every look the same drum is on the machine's own display (his "I love this on the machine detail but it should be
 * combined with the other picker"): one Drum per phone, named "drink", so the two turn together, from either.
 *
 *   as-drawn  Centred drum: the drum under the sheet at the sentence's size, centred (his "but center align it")
 *   in-line   In the line: the sentence stays, stepped back; the noun rolls on a barrel in its line
 */

const at = (o: Order) => Math.max(0, DRINKS.findIndex((d) => d.id === o.drink))
const nounOf = (d: Drink, cups: number) => (cups === 1 ? d.one : d.many)

/** the drink's wheel: the order's row, live; a row landing in the middle sets the drink and its levels */
function useDrinkWheel(ctx: R5Ctx) {
  const { set } = ctx
  const wheel = useWheel({ name: "drink", count: DRINKS.length, index: at(ctx.order), onPick: (i) => set({ drink: DRINKS[i].id, levels: levelsOf(DRINKS[i].id) }), still: ctx.still })
  /** Done: the row it names, even mid-turn, then back to the sentence */
  const done = () => {
    const i = wheel.settle()
    if (DRINKS[i].id !== ctx.order.drink) set({ drink: DRINKS[i].id, levels: levelsOf(DRINKS[i].id) })
    ctx.back()
  }
  // the drink and its levels as they were when the editor opened (levels you'd set too): Back puts them back
  const was = useRef({ drink: ctx.order.drink, levels: ctx.order.levels })
  const undo = () => {
    wheel.settle()
    set({ drink: was.current.drink, levels: was.current.levels })
    ctx.back()
  }
  return { wheel, done, undo }
}

/* ---------- Centred drum ---------- */

function Centred(ctx: R5Ctx) {
  const { wheel, done, undo } = useDrinkWheel(ctx)
  return (
    <>
      <Stage>
        <div
          ref={wheel.ref}
          className={s.wheel}
          role="listbox"
          aria-label="Drink"
          aria-activedescendant={`drink-${wheel.near}`}
          tabIndex={0}
          data-part="drink-wheel"
          {...wheel.bind()}
        >
          <Rows pos={wheel.pos} count={DRINKS.length} row={(i) => DRINKS[i].name} align="center" id="drink" />
        </div>
      </Stage>
      <EditBar done={done} undo={undo} />
    </>
  )
}

/* ---------- In the line ---------- */

function InLine(ctx: R5Ctx) {
  const { wheel, done, undo } = useDrinkWheel(ctx)
  const nouns = DRINKS.map((d) => nounOf(d, ctx.order.cups))
  return (
    <>
      <Fit>
        {/* the whole sentence is the surface: a drag anywhere on it turns the noun */}
        <div ref={wheel.ref} className={s.inLine} {...wheel.bind({ geom: { R: 26, pitch: 40, P: 2400, near: 160 }, taps: false })}>
          <TheWords ctx={ctx} editing="drink" fitKey={nouns[wheel.near]} noun={<Barrel wheel={wheel} items={nouns} sizer={nouns[wheel.near]} label="Drink" surface={false} />} />
        </div>
      </Fit>
      <EditBar done={done} undo={undo} />
    </>
  )
}

/* ---------- the machine's own display: the same drum, small ---------- */

/** the drum on the display: a third of the size, the photo's list's type grown to read */
const DRUM_SCREEN: Geom = { R: 46, pitch: 18, P: 2400, near: 180 }

/** On the machine's display: the drum itself, small, turned from the phone or by the display itself */
function MachineDrum(ctx: R5Ctx) {
  const ref = useRef<HTMLDivElement>(null)
  const { drum, pos } = useDrum(ref, DRINKS.length, at(ctx.order), ctx.still, "drink")
  const box = displayBox(machineFor(ctx.sheetH))
  const cy = box.h / 2
  return (
    <div ref={ref} className={s.screen} style={{ perspective: DRUM_SCREEN.P, perspectiveOrigin: `12px ${cy}px` }} data-part="drink-screen" {...(drum ? drum.bind({ geom: DRUM_SCREEN, cy, taps: true }) : {})}>
      <ScreenRows pos={pos} h={box.h} />
    </div>
  )
}
function ScreenRows({ pos, h }: { pos: number; h: number }) {
  const cy = h / 2
  return (
    <>
      {DRINKS.map((d, i) => {
        const o = i - pos
        const pl = place(o, DRUM_SCREEN)
        if (!pl.front) return null
        return (
          <span key={d.id} className={s.screenRow} style={{ top: cy - 9, transform: pl.transform, opacity: fade(o) }}>
            {d.name}
          </span>
        )
      })}
    </>
  )
}

/* ---------- the part ---------- */

function DrinkBottom(ctx: R5Ctx) {
  return ctx.look === "in-line" ? <InLine {...ctx} /> : <Centred {...ctx} />
}

/** the machine's display, close up at 2× (the drum the phone turns) */
const SCREEN = displayBox(R5.machineShort)
function ScreenClose({ pos }: { pos: number }) {
  return (
    <Phone>
      <div className={s.screen} style={{ width: SCREEN.w, height: SCREEN.h, transform: "scale(2)", transformOrigin: "0 0", perspective: DRUM_SCREEN.P, perspectiveOrigin: `12px ${SCREEN.h / 2}px` }}>
        <ScreenRows pos={pos} h={SCREEN.h} />
      </div>
    </Phone>
  )
}

const drinkShot = (drink: Drink["id"], name: string, more?: Partial<Order>): Shot => ({ view: "drink", name, id: `drink-${drink}`, order: { drink, levels: levelsOf(drink), ...more }, flow: "make", group: "Drink" })

export const part: BottomPart = {
  id: "drink",
  name: "Drink",
  looks: [
    { id: "as-drawn", label: "Centred drum", note: "The drum under the sheet at the sentence's size, centred; the same drum on the machine's display turns with it" },
    { id: "in-line", label: "In the line", note: "The sentence stays, stepped back to 16 %; the noun rolls on a barrel in its line, and the machine's display shows the whole drum" },
  ],
  views: ["drink"],
  shots: [
    drinkShot("drip", "Drip coffee"),
    drinkShot("latte", "1 latte", { cups: 1 }),
    drinkShot("milk", "Steamed milk (no coffee)"),
    drinkShot("espresso", "8 espressos of Pink Bourbon", { cups: 8, coffee: "pink" }),
  ],
  frames: [
    { id: "screen-close", name: "The machine's display, at 2× (latte)", group: "Drink, on the machine" as never, flow: "make", w: Math.round(SCREEN.w * 2), h: Math.round(SCREEN.h * 2), fill: "#000", render: () => <ScreenClose pos={3} /> },
  ],
  Bottom: DrinkBottom,
  MachineScreen: MachineDrum,
}
