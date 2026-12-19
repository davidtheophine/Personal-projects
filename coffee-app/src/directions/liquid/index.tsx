import { PhoneShot } from "../../board/Board"
import { BAGS } from "../../brew/data"
import type { Direction, FrameSpec } from "../types"
import { AppIcon, BagCards, BrewControl, ButtonsNav, ColourFrame, CupsControl, Levels, LiveActivity, MaterialsFrame, MomentShot, MotionFrame, Pairing, TasteCheckFrame, TasteControl, TypeFrame } from "./Frames"
import { Phone } from "./Phone"

/** Taste you can see: its frames on the canvas. Ids are for keeps: votes and comments are filed under them */
const TABLE = "#EDEDED"
const WHITE = "#FFFFFF"

const frames: FrameSpec[] = [
  { id: "home-ready", name: "Home · Ready", group: "Screens", w: 402, h: 874, render: () => <PhoneShot Phone={Phone} state="ready" bag={BAGS.geisha} /> },
  { id: "home-brewing", name: "Home · Brewing", group: "Screens", w: 402, h: 874, render: () => <PhoneShot Phone={Phone} state="brewing" bag={BAGS.hambela} /> },
  { id: "brew-sheet", name: "Brew sheet", group: "Screens", w: 402, h: 874, render: () => <PhoneShot Phone={Phone} screen="brew" state="ready" bag={BAGS.pink} /> },
  { id: "home-done", name: "Home · The cup ready", group: "Screens", w: 402, h: 874, render: () => <MomentShot moment="done" bag={BAGS.pink} /> },
  { id: "home-scheduled", name: "Home · Scheduled", group: "Screens", w: 402, h: 874, render: () => <PhoneShot Phone={Phone} state="scheduled" bag={BAGS.hambela} /> },
  { id: "home-water", name: "Home · Needs water", group: "Screens", w: 402, h: 874, render: () => <PhoneShot Phone={Phone} state="water" bag={BAGS.geisha} /> },

  { id: "brew-control", name: "Brew control", group: "Controls", w: 860, h: 400, fill: TABLE, render: () => <BrewControl /> },
  { id: "taste-control", name: "Taste · Brighter ↔ Richer", group: "Controls", w: 1254, h: 470, fill: WHITE, render: () => <TasteControl /> },
  { id: "cups-control", name: "Cups", group: "Controls", w: 418, h: 520, fill: WHITE, render: () => <CupsControl /> },
  { id: "buttons-nav", name: "Buttons and navigation", group: "Controls", w: 418, h: 500, fill: WHITE, render: () => <ButtonsNav /> },

  { id: "levels", name: "Levels", group: "Status", w: 418, h: 350, fill: TABLE, render: () => <Levels /> },
  { id: "bag-cards", name: "Bag cards", group: "Status", w: 1108, h: 510, fill: TABLE, render: () => <BagCards /> },

  { id: "pairing", name: "Pairing", group: "Moments", w: 1254, h: 600, fill: TABLE, render: () => <Pairing /> },
  { id: "live-activity", name: "Live Activity", group: "Moments", w: 402, h: 560, fill: "#161616", render: () => <LiveActivity /> },
  { id: "taste-check", name: "Taste check", group: "Moments", w: 402, h: 460, fill: TABLE, render: () => <TasteCheckFrame /> },
  { id: "app-icon", name: "App icon", group: "Moments", w: 580, h: 340, fill: WHITE, render: () => <AppIcon /> },

  { id: "type", name: "Type", group: "Foundations", w: 760, h: 680, fill: WHITE, render: () => <TypeFrame /> },
  { id: "colour", name: "Colour", group: "Foundations", w: 1100, h: 380, fill: WHITE, render: () => <ColourFrame /> },
  { id: "materials", name: "Materials", group: "Foundations", w: 1100, h: 400, fill: WHITE, render: () => <MaterialsFrame /> },
  { id: "motion", name: "Motion", group: "Foundations", w: 1100, h: 430, fill: WHITE, render: () => <MotionFrame /> },
]

export const direction: Direction = { id: "liquid", name: "Taste you can see", idea: "The interface is the coffee", Phone, frames }
