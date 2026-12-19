import { inUseFrames, sizesFrame, trioFrame } from "../frames"
import type { CoffeeDirection } from "../types"
import { motionFrame, systemFrame } from "./frames"
import { GradientMark, LobesMark, Mark } from "./Mark"

/** Coffee · Blob: its row on the round-2 canvas. Ids are for keeps: votes and comments are filed under them */
export const direction: CoffeeDirection = {
  id: "r2-blob",
  name: "Coffee · Blob",
  idea: "One soft shape: its form from the taste, its colours from the families, its depth from the roast.",
  Mark,
  frames: [
    trioFrame(Mark),
    { ...trioFrame(LobesMark), id: "blob-lobes", name: "The lobes alone, no words" },
    { ...trioFrame(GradientMark), id: "blob-gradient", name: "One gradient instead of lobes" },
    systemFrame,
    sizesFrame(Mark),
    motionFrame,
    ...inUseFrames(Mark, { notesInMark: true }),
  ],
}
