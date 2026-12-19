import type { ReactNode } from "react"
import { PhoneShot } from "../../board/Board"
import { BAGS } from "../../brew/data"
import type { Direction, FrameSpec } from "../types"
import { Phone } from "./Phone"
import { ForceDone } from "./parts"
import * as F from "./frames"

/** Instrument: its frames on the canvas. Ids are for keeps: votes and comments are filed under them */
const FACE = "#dedfe1"
const phone = (id: string, name: string, el: () => ReactNode, group: FrameSpec["group"] = "Screens"): FrameSpec => ({ id, name, group, w: 402, h: 874, fill: FACE, render: el })

const frames: FrameSpec[] = [
  phone("home-ready", "Home · Ready", () => <PhoneShot Phone={Phone} state="ready" bag={BAGS.geisha} />),
  phone("home-brewing", "Home · Brewing", () => <PhoneShot Phone={Phone} state="brewing" bag={BAGS.hambela} />),
  phone("brew-sheet", "Brew sheet", () => <PhoneShot Phone={Phone} screen="brew" state="ready" bag={BAGS.pink} />),
  phone("home-water", "Home · Needs water", () => <PhoneShot Phone={Phone} state="water" bag={BAGS.geisha} />),
  phone("home-scheduled", "Home · Scheduled", () => <PhoneShot Phone={Phone} state="scheduled" bag={BAGS.pink} />),

  { id: "brew-control", name: "Brew control", group: "Controls", w: 804, h: 540, fill: FACE, render: () => <F.BrewControlFrame /> },
  { id: "taste-control", name: "Taste · Brighter ↔ Richer", group: "Controls", w: 402, h: 500, fill: FACE, render: () => <F.TasteFrame /> },
  { id: "cups-control", name: "Cups", group: "Controls", w: 402, h: 380, fill: FACE, render: () => <F.CupsFrame /> },
  { id: "buttons-nav", name: "Buttons and navigation", group: "Controls", w: 804, h: 200, fill: FACE, render: () => <F.ButtonsFrame /> },

  { id: "levels", name: "Levels", group: "Status", w: 402, h: 340, fill: FACE, render: () => <F.LevelsFrame /> },
  { id: "bag-cards", name: "Bag cards", group: "Status", w: 960, h: 460, fill: FACE, render: () => <F.BagCardsFrame /> },

  phone("home-done", "Cup ready", () => (
    <ForceDone.Provider value>
      <PhoneShot Phone={Phone} state="ready" bag={BAGS.hambela} />
    </ForceDone.Provider>
  ), "Moments"),
  { id: "pairing", name: "Pairing", group: "Moments", w: 1000, h: 580, fill: FACE, render: () => <F.PairingFrame /> },
  { id: "live-activity", name: "Live Activity", group: "Moments", w: 402, h: 470, fill: "#2a2b2e", render: () => <F.LiveActivityFrame /> },
  { id: "taste-check", name: "Taste check", group: "Moments", w: 402, h: 360, fill: FACE, render: () => <F.TasteCheckFrame /> },
  { id: "app-icon", name: "App icon", group: "Moments", w: 480, h: 300, fill: FACE, render: () => <F.AppIconFrame /> },

  { id: "type", name: "Type", group: "Foundations", w: 820, h: 540, fill: FACE, render: () => <F.TypeFrame /> },
  { id: "colour", name: "Colour", group: "Foundations", w: 900, h: 380, fill: FACE, render: () => <F.ColourFrame /> },
  { id: "materials", name: "Materials", group: "Foundations", w: 1000, h: 280, fill: FACE, render: () => <F.MaterialsFrame /> },
  { id: "motion", name: "Motion", group: "Foundations", w: 1000, h: 300, fill: FACE, render: () => <F.MotionFrame /> },
]

export const direction: Direction = { id: "instrument", name: "Instrument", idea: "Precision you can feel", Phone, frames }
