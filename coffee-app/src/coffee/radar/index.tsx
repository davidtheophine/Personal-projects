import { inUseFrames, sizesFrame } from "../frames"
import type { CoffeeDirection } from "../types"
import { Mark, PetalMark, UsualMark } from "./Mark"
import { systemFrame } from "./System"
import { radarTrio } from "./Trio"

/** Coffee · Radar: its row on the round-2 canvas. Ids are for keeps: votes and comments are filed under them */
export const direction: CoffeeDirection = {
  id: "r2-radar",
  name: "Coffee · Radar",
  idea: "The coffee's taste as a shape on five spokes, filled with the colours of what it tastes of.",
  Mark,
  frames: [
    radarTrio(Mark),
    radarTrio(PetalMark, "radar-petals", "Petals"),
    radarTrio(UsualMark, "radar-usual", "Over your usual"),
    systemFrame,
    sizesFrame(Mark),
    ...inUseFrames(Mark),
  ],
}
