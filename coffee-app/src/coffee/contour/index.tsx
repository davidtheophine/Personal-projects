import { inUseFrames, sizesFrame, trioFrame } from "../frames"
import type { CoffeeDirection } from "../types"
import { Mark, PaperMark } from "./Mark"
import { motionFrame } from "./Motion"
import { OrbsMark } from "./Orbs"
import { systemFrame } from "./System"

export const direction: CoffeeDirection = {
  id: "r2-contour",
  name: "Coffee · Contour",
  idea: "The coffee as stepped rings of what it tastes of, deepening to its roast at the core, like a contour map.",
  Mark,
  frames: [
    trioFrame(Mark),
    { ...trioFrame(OrbsMark), id: "contour-orbs", name: "The three coffees · Orbs" },
    { ...trioFrame(PaperMark), id: "contour-paper", name: "The three coffees · Cut paper" },
    systemFrame,
    sizesFrame(Mark),
    motionFrame,
    ...inUseFrames(Mark, { notesInMark: true }),
  ],
}
