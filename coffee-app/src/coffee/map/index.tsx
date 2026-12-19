import { inUseFrames, sizesFrame, trioFrame } from "../frames"
import type { CoffeeDirection } from "../types"
import { LibraryMapScreen } from "./LibraryMap"
import { Mark } from "./Mark"
import { SystemFrame } from "./System"
import { PointMark, TerritoryMark } from "./variants"

/** Coffee · Map: its row on the round-2 canvas. Ids are for keeps: votes and comments are filed under them */
export const direction: CoffeeDirection = {
  id: "r2-map",
  name: "Coffee · Map",
  idea: "Every coffee on one map, bright to rich and clean to wild: this one is a point among the rest.",
  Mark,
  frames: [
    trioFrame(Mark),
    { ...trioFrame(PointMark), id: "map-point", name: "Its point on the whole map" },
    { ...trioFrame(TerritoryMark), id: "map-territories", name: "Its territories, its roast as the point" },
    { id: "system", name: "The system", group: "System", w: 990, h: 1100, fill: "#fff", render: () => <SystemFrame /> },
    sizesFrame(Mark),
    ...inUseFrames(Mark, { notesInMark: true }),
    { id: "library-map", name: "Coffees · as the map", group: "In use", w: 402, h: 874, render: () => <LibraryMapScreen /> },
  ],
}
