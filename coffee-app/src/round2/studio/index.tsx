import type { ReactNode } from "react"
import { BAGS } from "../../brew/data"
import type { FrameSpec } from "../../directions/types"
import { R2Shot } from "../kit"
import type { R2Direction } from "../types"
import { ButtonsFrame, CoffeeFrame, ColourFrame, HeroFrame, SettingsChanged, TypeFrame } from "./frames"
import { Phone } from "./Phone"

/** Studio: its frames on the round-2 canvas. Ids are for keeps: votes and comments are filed under them */
const phone = (id: string, name: string, p: Partial<Parameters<typeof R2Shot>[0]>): FrameSpec => ({
  id, name, group: id.startsWith("home") ? "Home" : "Sheets", w: 402, h: 874,
  render: () => <R2Shot Phone={Phone} bag={BAGS.geisha} {...p} />,
})
const part = (id: string, name: string, group: FrameSpec["group"], w: number, h: number, render: () => ReactNode): FrameSpec => ({ id, name, group, w, h, fill: "#FFFFFF", render })

export const direction: R2Direction = {
  id: "r2-studio",
  name: "Studio",
  idea: "Things you could hold, made in Figma: soft tactile buttons on white, and the coffee you're brewing as the one lifted card.",
  Phone,
  frames: [
    phone("home-ready", "Home · Ready", { state: "ready", bag: BAGS.geisha }),
    phone("home-water", "Home · Low water", { state: "water", bag: BAGS.hambela }),
    phone("home-brewing", "Home · Brewing", { state: "brewing", bag: BAGS.pink }),
    phone("home-done", "Home · Ready to pour", { state: "done", bag: BAGS.geisha }),
    phone("home-offline", "Home · Offline", { state: "offline", bag: BAGS.hambela }),
    { id: "sheet-settings", name: "Settings sheet", group: "Sheets", w: 402, h: 874, render: () => <SettingsChanged bag={BAGS.pink} /> },
    phone("sheet-brew", "Brew sheet", { sheet: "brew", bag: BAGS.hambela }),
    phone("sheet-coffee", "Coffee sheet", { sheet: "coffee", bag: BAGS.geisha }),
    phone("sheet-scan", "Scan a bag", { sheet: "scan", scanStep: "found", bag: BAGS.hambela }),
    phone("sheet-scan-aim", "Scan a bag · Aim", { sheet: "scan", scanStep: "aim", bag: BAGS.geisha }),
    part("hero", "The main element", "Parts", 2026, 540, () => <HeroFrame />),
    part("buttons", "Buttons", "Parts", 1092, 1000, () => <ButtonsFrame />),
    part("coffee", "A coffee", "Parts", 1238, 676, () => <CoffeeFrame />),
    part("type", "Type", "Foundations", 1180, 316, () => <TypeFrame />),
    part("colour", "Colour", "Foundations", 1240, 690, () => <ColourFrame />),
  ],
}
