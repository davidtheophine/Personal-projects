import type { ComponentType } from "react"
import { inUseFrames, sizesFrame, trioFrame } from "../frames"
import type { CoffeeDirection, MarkProps } from "../types"
import { Mark } from "./Mark"
import { SystemFrame } from "./System"
import { BandsMark, ChipMark, DiscMark } from "./variants"

/** One of Colour's other forms, drawn like the trio (the three at hero size, with their words), for its own vote */
const variant = (id: string, name: string, M: ComponentType<MarkProps>) => ({ ...trioFrame(M), id, name })

/** Coffee · Colour: its row on the round-2 canvas. Ids are for keeps: votes and comments are filed under them */
export const direction: CoffeeDirection = {
  id: "r2-colour",
  name: "Coffee · Colour",
  idea: "The coffee as colour alone: its families as hues in proportion, its roast as depth.",
  Mark,
  frames: [
    trioFrame(Mark),
    variant("colour-chip", "Chip: the coffee's one gradient", ChipMark),
    variant("colour-strip", "Paint strip: a chip per family", BandsMark),
    variant("colour-disc", "Disc: its gradient swept round", DiscMark),
    { id: "system", name: "The system", group: "System", w: 1736, h: 2559, fill: "#fff", render: () => <SystemFrame /> },
    sizesFrame(Mark),
    ...inUseFrames(Mark, { notesInMark: true }),
  ],
}
