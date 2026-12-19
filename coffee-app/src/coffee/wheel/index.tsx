import { inUseFrames, sizesFrame, trioFrame } from "../frames"
import type { CoffeeDirection } from "../types"
import { DepthMark, DonutMark, EvenMark, Mark } from "./Mark"
import { SYSTEM_SIZE, SystemFrame } from "./System"
import { GROUND } from "./Wheel"

/** Coffee · Wheel: its row on the round-2 canvas. Ids are for keeps: votes and comments are filed under them */
export const direction: CoffeeDirection = {
  id: "r2-wheel",
  name: "Coffee · Wheel",
  idea: "Every family on one wheel: a coffee lights the ones it tastes of, its notes set on the arc.",
  Mark,
  frames: [
    trioFrame(Mark),
    { ...trioFrame(DonutMark), id: "wheel-donut", name: "Donut · weight as arc, nothing inside" },
    { ...trioFrame(EvenMark), id: "wheel-even", name: "Even ring · weight as colour strength" },
    { ...trioFrame(DepthMark), id: "wheel-depth", name: "One map · weight as depth" },
    { id: "system", name: "The system", group: "System", w: SYSTEM_SIZE.w, h: SYSTEM_SIZE.h, fill: GROUND.light, render: () => <SystemFrame /> },
    sizesFrame(Mark),
    ...inUseFrames(Mark, { notesInMark: true }),
  ],
}
