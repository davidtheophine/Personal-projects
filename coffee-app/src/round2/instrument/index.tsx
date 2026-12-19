import { BAGS } from "../../brew/data"
import type { FrameSpec } from "../../directions/types"
import { R2Shot } from "../kit"
import type { R2Direction } from "../types"
import { ButtonsFrame, CoffeeFrame, ColourFrame, HeroFrame, TypeFrame } from "./frames"
import { InstrumentPhone, Phone } from "./Phone"

/** Instrument: its frames on the round-2 canvas. Ids are for keeps: votes and comments are filed under them */
const phone = (id: string, name: string, p: Partial<Parameters<typeof R2Shot>[0]>): FrameSpec => ({
  id, name, group: id.startsWith("home") ? "Home" : "Sheets", w: 402, h: 874,
  render: () => <R2Shot Phone={Phone} bag={BAGS.geisha} {...p} />,
})
const FACE = "#E4E5E7"

export const direction: R2Direction = {
  id: "r2-instrument",
  name: "Instrument",
  idea: "Precision you can read: the machine's water, beans and carafe as three gauges, mono figures, one status light.",
  Phone,
  frames: [
    phone("home-ready", "Home · Ready", { state: "ready", bag: BAGS.geisha }),
    phone("home-water", "Home · Low water", { state: "water", bag: BAGS.hambela }),
    phone("home-brewing", "Home · Brewing", { state: "brewing", bag: BAGS.pink }),
    phone("home-done", "Home · Ready to pour", { state: "done", bag: BAGS.geisha }),
    phone("home-offline", "Home · Offline", { state: "offline", bag: BAGS.hambela }),
    phone("sheet-settings", "Settings sheet", { sheet: "settings", bag: BAGS.pink }),
    {
      id: "sheet-settings-changed",
      name: "Settings sheet · Changed",
      group: "Sheets",
      w: 402,
      h: 874,
      render: () => (
        <div style={{ position: "relative", width: 402, height: 874, overflow: "hidden" }}>
          <InstrumentPhone state="ready" bag={BAGS.hambela} sheet="settings" still nudge={{ taste: 0.3, tempC: 93 }} />
        </div>
      ),
    },
    phone("sheet-brew", "Brew sheet", { sheet: "brew", bag: BAGS.geisha }),
    phone("sheet-coffee", "Coffee sheet", { sheet: "coffee", bag: BAGS.hambela }),
    phone("sheet-scan", "Scan a bag", { sheet: "scan", scanStep: "found", bag: BAGS.geisha }),
    phone("sheet-scan-aim", "Scan a bag · Aim", { sheet: "scan", scanStep: "aim", bag: BAGS.pink }),
    { id: "hero", name: "The main element", group: "Parts", w: 2010, h: 466, fill: FACE, render: () => <HeroFrame /> },
    { id: "buttons", name: "Buttons", group: "Parts", w: 1254, h: 842, fill: FACE, render: () => <ButtonsFrame /> },
    { id: "coffee", name: "A coffee", group: "Parts", w: 1254, h: 564, fill: FACE, render: () => <CoffeeFrame /> },
    { id: "type", name: "Type", group: "Foundations", w: 900, h: 665, fill: FACE, render: () => <TypeFrame /> },
    { id: "colour", name: "Colour", group: "Foundations", w: 1040, h: 716, fill: FACE, render: () => <ColourFrame /> },
  ],
}
