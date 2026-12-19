import { blockOf, drinkOf } from "../data"
import { R5, circlesFor } from "../kit"
import type { MachineState, Order, View } from "../types"
import type { Box } from "./shared"
import s from "./speaks.module.css"

/**
 * The machine speaks (his round-5 "have the machine speak here as well but make the machine zoom into the screen"):
 * while the order in the sentence can't brew, Home's sheet closes in on the machine photo's own display (placed,
 * never redrawn: the photo scaled about its display until the display fills the sheet between the top row and the
 * circles, the photo cut just under it so the circles keep the plain sheet), and the display says what it needs, big. Under the sheet the reason is said once more in yellow, about the
 * order (kit Warning), and Brew becomes the fix.
 *
 * Borrowed from round 4's "Machine speaks" (sheet/ruler.tsx NeedScreen) and brewing's close-in
 * (src/round4/ideas/brewing/display.tsx closeIn).
 */

/** the display in the photo's own units (1024 px: x 222–496, y 153–487), as fractions of the machine's box */
const DISP = { l: 222 / 1024, t: 153 / 1024, w: 274 / 1024, h: 334 / 1024 }
/** the photo's box is a touch taller than wide (417 × 419) */
const ASPECT = 419 / 417

/** the display's top: 18 under the top row (the menu and the pill, 40 tall at R5.top) */
const TOP = R5.top + 40 + 18
/** and its foot: 32 over the circles; the photo is cut 8 under it (the display's own frame shows), 24 over the circles */
const ABOVE_CIRCLES = 32
const FRAME = 8

/**
 * The machine's box on a sheet of this height, closed in on its display: the display centred across the phone, from
 * under the top row to just over the circles. `dw`, `dh`: the display's own size, in the phone's px
 */
export function closeIn(sheetH: number): { box: Box; dw: number; dh: number; cut: number } {
  const dh = Math.max(200, circlesFor(sheetH) - ABOVE_CIRCLES - TOP)
  const h = dh / DISP.h
  const w = h / ASPECT
  const dw = DISP.w * w
  return { box: { w: Math.round(w), h: Math.round(h), x: Math.round(R5.W / 2 - (DISP.l + DISP.w / 2) * w), y: Math.round(TOP - DISP.t * h) }, dw, dh, cut: TOP + dh + FRAME }
}

/** What the machine says it needs, and what the app says about the order: one set of words, each said once */
export type Need = {
  /** the part of the machine (the display's small top line) */
  part: string
  /** what it needs, the display's big words (the pill's word too) */
  word: string
  /** how much is left, under it */
  left: string
  /** about the order, in yellow under the sheet */
  warn: string
  /** the bar's word: the fix */
  fixLabel: string
  fix: View
}

const cupsOf = (n: number) => `${n} ${n === 1 ? "cup" : "cups"}`

/** what the machine needs for this order, or null (it can brew it) */
export function needOf(o: Order, m: MachineState): Need | null {
  const b = blockOf(o, m)
  if (!b) return null
  const d = drinkOf(o.drink)
  const what = d.noCoffee ? `${o.cups} ${o.cups === 1 ? d.one : d.many}` : cupsOf(o.cups)
  if (b.fix === "care-water")
    return {
      part: "Water tank",
      word: "Needs water",
      left: m.water <= 0 ? "The tank is empty" : `Enough for ${cupsOf(m.water)}`,
      warn: `Not enough water for ${what}`,
      fixLabel: "Fill the tank",
      fix: b.fix,
    }
  return {
    part: "Beans",
    word: "Low on beans",
    left: m.beans <= 0 ? "The hopper is empty" : `Enough for ${cupsOf(m.beans)}`,
    warn: `Not enough beans for ${what}`,
    fixLabel: "Add beans",
    fix: b.fix,
  }
}

/**
 * The display, closed in: the part small, what it needs big, what's left under it. Set in the display's own px
 * (`dw` × `dh`), left-aligned as the photo's own list is, a touch above the middle
 */
export function NeedScreen({ need, dw, dh }: { need: Need; dw: number; dh: number }) {
  return (
    <div className={s.screen} style={{ width: dw, height: dh }} role="status" aria-label={`${need.word}. ${need.left}`} data-part="machine-says">
      <span className={s.part}>{need.part}</span>
      <span className={s.word}>{need.word}</span>
      <span className={s.left}>{need.left}</span>
    </div>
  )
}
