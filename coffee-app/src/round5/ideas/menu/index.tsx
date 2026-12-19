import type { ReactNode } from "react"
import { Mark } from "../../../coffee/contour/Mark"
import { blockOf, careOf, coffeeOf, whenWords } from "../../data"
import { Circle, MACHINE_SRC } from "../../kit"
import { FOOT, MenuHeader, MenuRows, PAGES, type MenuRow } from "../../menu"
import pick from "../../menu/menu.module.css"
import { machineSays } from "../../sheet"
import type { IdeaImpl, MachineState, R5Ctx } from "../../types"
import s from "./menu.module.css"

/**
 * The menu's other ideas (the pick, Just the pages, is the menu part itself: src/round5/menu). Each draws what's on the
 * side sheet (its Bottom), on the menu's lifted grey (`--menu-ground`, #161616); R5App draws the push, the scrim and
 * the status bar.
 */

const cap = (t: string) => t[0].toUpperCase() + t.slice(1)
const cups = (n: number) => `${n} ${n === 1 ? "cup" : "cups"}`
/** low: it can't make the order, or it's down to its last two cups (the care pages' own rule) */
const low = (ctx: R5Ctx, k: "water" | "beans") => ctx.machine[k] <= Math.max(2, ctx.order.cups - 1)
const due = (m: MachineState) => m.descaleIn <= 0

/* ---------- Pages that say how it is ---------- */

/** what Care would tell you: the need, said as Brew says it ("Add water for 2 cups"), or the levels when all's well */
function careLine(ctx: R5Ctx): { text: string; warn: boolean } {
  const block = blockOf(ctx.order, ctx.machine)
  if (block) return { text: block.reason, warn: true }
  if (careOf(ctx.machine)) return { text: "Time to descale", warn: true }
  return { text: `Water for ${cups(ctx.machine.water)}, beans for ${ctx.machine.beans}`, warn: false }
}

function SaysRow({ ctx, row, line, warn, end }: { ctx: R5Ctx; row: MenuRow; line: string; warn?: boolean; end?: ReactNode }) {
  return (
    <button className={s.sayRow} onClick={() => ctx.go(row.view)} data-part="menu-row" aria-label={`${row.label}: ${line}`}>
      <span className={s.sayIcon}>
        <row.Icon size={24} />
      </span>
      <span className={s.sayText}>
        <span className={s.sayLabel}>{row.label}</span>
        <span className={s.sayLine} data-warn={warn ? "" : undefined}>
          {line}
        </span>
      </span>
      {end}
    </button>
  )
}

function SaysHow(ctx: R5Ctx) {
  const [coffees, brews, care] = PAGES
  const c = coffeeOf(ctx.order.coffee)
  const n = ctx.library.length
  const when = ctx.order.when
  const cl = careLine(ctx)
  return (
    <div className={pick.sheet} data-part="menu" data-idea="says">
      <MenuHeader ctx={ctx} quiet />
      <nav className={s.sayPages}>
        <SaysRow
          ctx={ctx}
          row={coffees}
          line={`${n} ${n === 1 ? "coffee" : "coffees"}, ${c.name} next`}
          end={
            <span className={s.sayMark}>
              <Mark coffee={c} size="row" w={32} h={32} dark still={ctx.still} />
            </span>
          }
        />
        <SaysRow ctx={ctx} row={brews} line={when ? cap(whenWords(when)) : "Nothing planned"} />
        <SaysRow ctx={ctx} row={care} line={cl.text} warn={cl.warn} />
      </nav>
      <MenuRows ctx={ctx} rows={FOOT} small />
    </div>
  )
}

export const saysHow: IdeaImpl = {
  label: "Pages that say how it is",
  note: "The same pages, each saying what's in it now: your coffees and the one up next, the next brew, what the machine needs (in yellow). A glance at the machine before you go anywhere",
  Bottom: SaysHow,
}

/* ---------- The machine at the head ---------- */

function Level({ value, unit, name }: { value: string; unit?: string; name: string }) {
  return (
    <>
      <span className={s.cValue}>
        {value}
        {unit && <span className={s.cUnit}>{unit}</span>}
      </span>
      <span className={s.cName}>{name}</span>
    </>
  )
}

/** the card from 70 (the status bar's 62 and 8), 392 tall; the name 16 under it; the pages 18 under the name */
const PAGES_TOP = 70 + 392 + 16 + 44 + 18

function MachineHead(ctx: R5Ctx) {
  const m = ctx.machine
  const says = machineSays(ctx.order, m)
  const w = low(ctx, "water")
  const b = low(ctx, "beans")
  const d = due(m)
  const [coffees, brews] = PAGES
  const line = says.block ? says.block.reason : d ? "Time to descale" : "Ready"
  return (
    <div className={pick.sheet} data-part="menu" data-idea="machine-head">
      <div className={s.card}>
        <button className={s.photo} onClick={() => ctx.go("care")} aria-label="Care" data-part="menu-care">
          <img src={MACHINE_SRC} alt="" draggable={false} />
        </button>
        <div className={s.levels}>
          <Circle label={`Water for ${cups(m.water)}${w ? ", fill it" : ""}`} className={`${s.circle} ${w ? s.open : ""}`} onPress={() => ctx.go("care-water")}>
            <Level value={String(m.water)} unit={m.water === 1 ? "cup" : "cups"} name={w ? "Fill water" : "Water"} />
          </Circle>
          <Circle label={`Beans for ${cups(m.beans)}${b ? ", fill it" : ""}`} className={`${s.circle} ${b ? s.open : ""}`} onPress={() => ctx.go("care-beans")}>
            <Level value={String(m.beans)} unit={m.beans === 1 ? "cup" : "cups"} name={b ? "Add beans" : "Beans"} />
          </Circle>
          <Circle label={d ? "Descale now" : `Descale in ${m.descaleIn} brews`} className={`${s.circle} ${d ? s.open : ""}`} onPress={() => ctx.go("descale")}>
            {d ? <Level value="Due" name="Descale" /> : <Level value={String(m.descaleIn)} unit="brews" name="Descale" />}
          </Circle>
        </div>
      </div>
      <button className={s.who} onClick={() => ctx.go("care")} aria-label={`${m.name}: ${line}. Care`}>
        <span className={s.name}>{m.name}</span>
        <span className={s.state} data-warn={says.fix ? "" : undefined}>
          {line}
        </span>
      </button>
      <MenuRows ctx={ctx} rows={[coffees, brews]} top={PAGES_TOP} />
      <MenuRows ctx={ctx} rows={FOOT} small />
    </div>
  )
}

export const machineHead: IdeaImpl = {
  label: "The machine at the head",
  note: "The machine leads the sheet on its pale card, its water, beans and descaling under it (the one that wants you inverted), each opening its care; the machine itself opens Care. Then Coffees and Your brews",
  Bottom: MachineHead,
}
