import { BAGS } from "../../brew/data"
import type { FrameSpec } from "../../directions/types"
import { R2Shot } from "../kit"
import type { R2Direction } from "../types"
import { ButtonsFrame, CoffeeFrame, ColourFrame, HeroFrame, TypeFrame } from "./Frames"
import { Phone } from "./Phone"

/** Lens: its frames on the round-2 canvas. Ids are for keeps: votes and comments are filed under them */
const phone = (id: string, name: string, p: Partial<Parameters<typeof R2Shot>[0]>): FrameSpec => ({
  id,
  name,
  group: id.startsWith("home") ? "Home" : "Sheets",
  w: 402,
  h: 874,
  render: () => <R2Shot Phone={Phone} bag={BAGS.geisha} {...p} />,
})

export const direction: R2Direction = {
  id: "r2-lens",
  name: "Lens",
  idea: "The coffee seen through glass: one disc whose colours are the coffee's character, filling as it brews.",
  Phone,
  frames: [
    phone("home-ready", "Home · Ready", { state: "ready", bag: BAGS.geisha }),
    phone("home-water", "Home · Low water", { state: "water", bag: BAGS.hambela }),
    phone("home-brewing", "Home · Brewing", { state: "brewing", bag: BAGS.pink }),
    phone("home-done", "Home · Ready to pour", { state: "done", bag: BAGS.hambela }),
    phone("home-offline", "Home · Offline", { state: "offline", bag: BAGS.geisha }),
    phone("sheet-settings", "Settings sheet", { state: "ready", sheet: "settings", bag: BAGS.pink }),
    phone("sheet-brew", "Brew sheet", { state: "ready", sheet: "brew", bag: BAGS.geisha }),
    phone("sheet-coffee", "Coffee sheet", { state: "ready", sheet: "coffee", bag: BAGS.hambela }),
    phone("sheet-scan", "Scan a bag", { state: "ready", sheet: "scan", scanStep: "found", bag: BAGS.geisha }),
    phone("sheet-scan-aim", "Scan a bag · aim", { state: "ready", sheet: "scan", scanStep: "aim", bag: BAGS.pink }),
    { id: "hero", name: "The main element", group: "Parts", w: 1912, h: 560, fill: "#FFFFFF", render: () => <HeroFrame /> },
    { id: "buttons", name: "Buttons", group: "Parts", w: 1306, h: 720, fill: "#FFFFFF", render: () => <ButtonsFrame /> },
    { id: "coffee", name: "A coffee", group: "Parts", w: 1302, h: 620, fill: "#FFFFFF", render: () => <CoffeeFrame /> },
    { id: "type", name: "Type", group: "Foundations", w: 960, h: 540, fill: "#FFFFFF", render: () => <TypeFrame /> },
    { id: "colour", name: "Colour", group: "Foundations", w: 1420, h: 490, fill: "#FFFFFF", render: () => <ColourFrame /> },
  ],
}
