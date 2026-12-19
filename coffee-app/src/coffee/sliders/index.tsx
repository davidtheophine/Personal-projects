import { inUseFrames, sizesFrame, trioFrame } from "../frames"
import type { CoffeeDirection } from "../types"
import { formFrame } from "./frames"
import { Mark } from "./Mark"
import { Scales, Ticks } from "./Rows"
import { systemFrames } from "./system"

/** Coffee · Sliders: its row on the round-2 canvas. Ids are for keeps: votes and comments are filed under them */
export const direction: CoffeeDirection = {
  id: "r2-sliders",
  name: "Coffee · Sliders",
  idea: "A row of scales like a cupping card: where it sits on each, with its families as colour.",
  Mark,
  frames: [
    trioFrame(Mark),
    formFrame("sliders-faders", "Faders", Mark),
    formFrame("sliders-scales", "Scales", Scales),
    formFrame("sliders-ticks", "Ticks", Ticks),
    systemFrames.systemFrame,
    sizesFrame(Mark),
    systemFrames.motionFrame,
    ...inUseFrames(Mark, { notesInMark: true }),
  ],
}
