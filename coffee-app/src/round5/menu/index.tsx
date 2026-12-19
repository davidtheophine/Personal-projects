import type { ReactNode } from "react"
import { MACHINE_SRC, R5 } from "../kit"
import { machineSays } from "../sheet"
import type { BottomPart, R5Ctx, Shot, View } from "../types"
import { BeanIcon, BrewsIcon, CareIcon, GearIcon, GuideIcon } from "./icons"
import s from "./menu.module.css"

/**
 * The menu (his round 5: "I think we need to tie this all together with a menu… like what's on the X app or
 * Wealthsimple… the settings button at the top right, move it to the top left and make it a menu button. This opens
 * up a side sheet menu like Wealthsimple has on the home screen… all the main pages the user can navigate to that
 * affect things about the machine like care, coffees, scheduler").
 *
 * Wealthsimple's side sheet, measured off his screenshot in points: black, 344 of the 402 wide, the app pushed right
 * (58 of it showing, dimmed); a header (a 48 round picture and the name at 20, centred on y 109); the pages as big
 * rows (a 24 outline icon at x 24, the word at x 61, Inter Medium 20, a row every 57 from y 179); and at the foot a
 * smaller group (20 icons, 17 words, a row every 45, the last on y 807). R5App draws the push and the scrim
 * (index.tsx MenuStage); this part draws what's on the sheet. Its pages each have a back key to Home.
 */

/** the side sheet's width (his screenshot: 812 of 948 px, so 344 of 402) */
export const MENU_W = 344

export type MenuRow = { view: View; label: string; Icon: (p: { size?: number }) => ReactNode }
/** the pages: everything that changes something about the machine, in the order you'd want them */
export const PAGES: MenuRow[] = [
  { view: "library", label: "Coffees", Icon: BeanIcon },
  { view: "brews", label: "Your brews", Icon: BrewsIcon },
  { view: "care", label: "Care", Icon: CareIcon },
]
/** the foot: what you read once, and the settings */
export const FOOT: MenuRow[] = [
  { view: "taste-guide", label: "What the taste means", Icon: GuideIcon },
  { view: "settings", label: "Settings", Icon: GearIcon },
]

/** the machine, small and round, as his screenshot has his picture: the photo on the sheet's grey */
export function MachineAvatar({ size = 48 }: { size?: number }) {
  return (
    <span className={s.avatar} style={{ width: size, height: size }} aria-hidden>
      <img src={MACHINE_SRC} alt="" draggable={false} />
    </span>
  )
}

/**
 * the header: the machine, its name, and what it says now (in yellow when it needs something; `quiet` keeps it dim,
 * for a sheet that says the need on the row it's about)
 */
export function MenuHeader({ ctx, quiet }: { ctx: R5Ctx; quiet?: boolean }) {
  const says = machineSays(ctx.order, ctx.machine)
  return (
    <div className={s.header}>
      <MachineAvatar />
      <span className={s.who}>
        <span className={s.name}>{ctx.machine.name}</span>
        <span className={s.state} data-warn={says.fix && !quiet ? "" : undefined}>
          {says.word}
        </span>
      </span>
    </div>
  )
}

/** the pages as big rows (or the foot's, `small`); `top` moves the big rows for a sheet with a taller head */
export function MenuRows({ ctx, rows, small, top }: { ctx: R5Ctx; rows: MenuRow[]; small?: boolean; top?: number }) {
  return (
    <nav className={small ? s.foot : s.pages} style={top !== undefined ? { top } : undefined}>
      {rows.map((r) => (
        <button key={r.view} className={s.row} onClick={() => ctx.go(r.view)} data-part="menu-row">
          <span className={s.icon}>
            <r.Icon size={small ? 20 : 24} />
          </span>
          <span className={s.label}>{r.label}</span>
        </button>
      ))}
    </nav>
  )
}

/** Just the pages: Wealthsimple's menu as it is, the machine where his picture is */
function Bottom(ctx: R5Ctx) {
  return (
    <div className={s.sheet} data-part="menu">
      <MenuHeader ctx={ctx} />
      <MenuRows ctx={ctx} rows={PAGES} />
      <MenuRows ctx={ctx} rows={FOOT} small />
    </div>
  )
}

const SHOTS: Shot[] = [
  { view: "menu", id: "menu", name: "Ready", flow: "menu", group: "The menu" },
  { view: "menu", id: "menu-water", name: "Needs water", machine: { water: 1 }, flow: "menu", group: "The menu" },
]

export const part: BottomPart = {
  id: "menu",
  name: "The menu",
  looks: [{ id: "pages", label: "Just the pages", note: "Wealthsimple's side sheet: the machine at its head, the pages as big rows, the settings at the foot" }],
  views: ["menu"],
  noSheet: ["menu"],
  shots: SHOTS,
  Bottom,
}

/** the sheet's own height, for a part that lays something out against it */
export const MENU_H = R5.H
