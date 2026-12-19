import type { FrameSpec } from "../../directions/types"
import { THREE, roastOf } from "../data"
import { inUseFrames, sizesFrame, trioFrame } from "../frames"
import type { CoffeeDirection } from "../types"
import { Mark } from "./Mark"
import { motionFrame } from "./Motion"
import { SYSTEM_H, SYSTEM_W, SystemFrame } from "./System"
import { BandsMark, PrintMark } from "./variants"
import s from "./aura.module.css"

/** The print: three portrait cards (3:4) as prints you'd collect, the brew temperature big at each one's foot */
const PRINT = { w: 354, h: 472 }
const printFrame: FrameSpec = {
  id: "aura-print",
  name: "Print: its brew temperature at the foot",
  group: "The coffee",
  w: 48 * 2 + PRINT.w * 3 + 48 * 2,
  h: 48 + PRINT.h + 14 + 18 + 48,
  fill: "#fff",
  render: () => (
    <div className={s.prints}>
      {THREE.map((c) => (
        <div key={c.id} className={s.printCol}>
          <PrintMark coffee={c} size="hero" w={PRINT.w} h={PRINT.h} />
          <span className={s.printCaption}>
            {c.roaster} · {c.country} · {c.process} · {roastOf(c.roast).name}
          </span>
        </div>
      ))}
    </div>
  ),
}

/** Coffee · Aura: its row on the round-2 canvas. Ids are for keeps: votes and comments are filed under them */
export const direction: CoffeeDirection = {
  id: "r2-aura",
  name: "Coffee · Aura",
  idea: "The coffee as a soft field of colour on a card: rings of what it tastes of around its core.",
  Mark,
  frames: [
    trioFrame(Mark),
    { ...trioFrame(BandsMark), id: "aura-bands", name: "Bands: the cup as it unfolds" },
    printFrame,
    { id: "system", name: "The system", group: "System", w: SYSTEM_W, h: SYSTEM_H, fill: "#fff", render: () => <SystemFrame /> },
    sizesFrame(Mark),
    motionFrame,
    // the card prints its notes at hero size, so the coffee's page drops its notes line
    ...inUseFrames(Mark, { notesInMark: true }),
  ],
}
