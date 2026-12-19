import { BAGS } from "../../brew/data"
import type { FrameSpec } from "../../directions/types"
import { R2Shot } from "../kit"
import type { R2Direction } from "../types"
import { PARTS } from "./frames"
import { Phone } from "./Phone"
import { N } from "./tokens"

/** Night: its frames on the round-2 canvas. Ids are for keeps: votes and comments are filed under them */
const phone = (id: string, name: string, p: Omit<Parameters<typeof R2Shot>[0], "Phone">): FrameSpec => ({
  id,
  name,
  group: id.startsWith("home") ? "Home" : "Sheets",
  w: 402,
  h: 874,
  fill: N.ground,
  render: () => <R2Shot Phone={Phone} {...p} />,
})

export const direction: R2Direction = {
  id: "r2-night",
  name: "Night",
  idea: "6 a.m., lights off: black, one white focus, and the cups as a ring of segments that fills as it brews.",
  Phone,
  frames: [
    phone("home-ready", "Home · Ready", { state: "ready", bag: BAGS.geisha }),
    phone("home-water", "Home · Low water", { state: "water", bag: BAGS.pink }),
    phone("home-brewing", "Home · Brewing", { state: "brewing", bag: BAGS.hambela }),
    phone("home-done", "Home · Ready to pour", { state: "done", bag: BAGS.pink }),
    phone("home-offline", "Home · Offline", { state: "offline", bag: BAGS.hambela }),
    phone("sheet-settings", "Settings sheet", { sheet: "settings", bag: BAGS.pink }),
    phone("sheet-brew", "Brew sheet", { sheet: "brew", bag: BAGS.hambela }),
    phone("sheet-coffee", "Coffee sheet", { sheet: "coffee", bag: BAGS.geisha }),
    phone("sheet-scan", "Scan a bag", { sheet: "scan", scanStep: "found", bag: BAGS.geisha }),
    phone("sheet-scan-aim", "Scan a bag · aim", { sheet: "scan", scanStep: "aim", bag: BAGS.pink }),
    ...PARTS,
  ],
}
