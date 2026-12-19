import { useEffect, useState, type ReactNode } from "react"
import { Machine, MenuButton, R5, TopSheet, machineFor } from "../kit"
import type { R5Ctx } from "../types"

/**
 * The top sheet after Brew (brewing, done, scheduled): the machine closer, so its own display, showing the brew, is
 * big. His round-4 comments: "In the brewing screens, the controls don't need to be present" (no circles: the levels
 * are being made, nothing to change) and "keep these screens with the machine more zoomed in".
 *
 * The photo is only scaled about its display and placed, never redrawn: the hopper's lid shows above the display, the
 * body to its right, the spout under it. The display keeps ONE size and place in all three views (and every order),
 * so when a stage ends, or it's ready, only the words under the sheet change, and the sheet's edge follows them; the
 * machine stays still. The menu button stays top left, so you can leave while it brews (no settings gear: Settings is
 * in the menu).
 *
 * Coming from the sentence, the machine starts at the sentence's size and closes in on the display with the kit's
 * spring; frozen frames start closed in.
 *
 * Figma: the sheet (#f2f2f2, corners 24 / 40, its height from the block under it, 500 at the least); the machine photo
 * 1012 × 1012 at (−153, −49), so its display (271 × 330) sits at (66, 101); the menu button at (16, 62).
 */

/** the display in the photo's own units (1024 px: x 222–496, y 153–487), as fractions of the square box */
const DISP = { l: 222 / 1024, t: 153 / 1024, w: 274 / 1024, h: 334 / 1024 }
/** the display's height: as tall as leaves the spout showing above the shortest sheet (500) */
export const DISPLAY_H = 330
/** its top: just under the top row (the menu button ends at 102), so the hopper's lid shows above it */
export const DISPLAY_TOP = 101

/** the machine's box, closed in on its display: the display centred across the phone */
export function closeIn() {
  const w = Math.round(DISPLAY_H / DISP.h)
  return { w, h: w, x: Math.round(R5.W / 2 - (DISP.l + DISP.w / 2) * w), y: Math.round(DISPLAY_TOP - DISP.t * w) }
}

export function BrewSheet(ctx: R5Ctx & { machineScreen?: ReactNode }) {
  const { still, sheetH, machineScreen, go } = ctx
  const near = closeIn()
  // live, the first drawing is the sentence's machine, then it closes in
  const [box, setBox] = useState(still ? near : machineFor(sheetH))
  useEffect(() => {
    if (!still) setBox(near)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [still])
  return (
    <TopSheet height={sheetH} still={still}>
      <MenuButton onPress={() => go("menu")} />
      <Machine tall={false} still={still} box={still ? near : box} screen={machineScreen} />
    </TopSheet>
  )
}
