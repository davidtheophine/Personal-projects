import { PhoneShot } from "../../board/Board"
import { BAGS } from "../../brew/data"
import type { Direction, FrameSpec } from "../types"
import { AppIcon, BagCards, BrewControl, ButtonsNav, ColourFrame, CupsControl, LevelsFrame, LiveActivity, Materials, MotionFrame, Pairing, Sleeves, TasteCheckFrame, TasteControl, TypeFrame } from "./frames"
import { Phone } from "./Phone"

/** Now brewing: its frames on the canvas. Ids are for keeps: votes and comments are filed under them */
const W = "#ffffff"
const frames: FrameSpec[] = [
  { id: "home-ready", name: "Home · Ready", group: "Screens", w: 402, h: 874, render: () => <PhoneShot Phone={Phone} state="ready" /> },
  { id: "home-brewing", name: "Home · Brewing", group: "Screens", w: 402, h: 874, render: () => <PhoneShot Phone={Phone} state="brewing" bag={BAGS.hambela} /> },
  { id: "brew-sheet", name: "Brew sheet · the player", group: "Screens", w: 402, h: 874, render: () => <PhoneShot Phone={Phone} screen="brew" state="ready" bag={BAGS.pink} /> },
  { id: "player-brewing", name: "Player · Brewing", group: "Screens", w: 402, h: 874, render: () => <PhoneShot Phone={Phone} screen="brew" state="brewing" bag={BAGS.geisha} /> },
  { id: "home-water", name: "Home · Needs water", group: "Screens", w: 402, h: 874, render: () => <PhoneShot Phone={Phone} state="water" bag={BAGS.geisha} /> },
  { id: "home-scheduled", name: "Home · Scheduled", group: "Screens", w: 402, h: 874, render: () => <PhoneShot Phone={Phone} state="scheduled" bag={BAGS.pink} /> },

  { id: "brew-control", name: "Brew control", group: "Controls", w: 402, h: 830, fill: W, render: () => <BrewControl /> },
  { id: "taste-control", name: "Taste · Brighter ↔ Richer", group: "Controls", w: 402, h: 520, fill: W, render: () => <TasteControl /> },
  { id: "cups-control", name: "Cups", group: "Controls", w: 402, h: 560, fill: W, render: () => <CupsControl /> },
  { id: "buttons-nav", name: "Buttons and navigation", group: "Controls", w: 402, h: 560, fill: W, render: () => <ButtonsNav /> },

  { id: "levels", name: "Levels", group: "Status", w: 402, h: 300, fill: W, render: () => <LevelsFrame /> },
  { id: "bag-cards", name: "Bag cards", group: "Status", w: 604, h: 330, fill: W, render: () => <BagCards /> },
  { id: "sleeves", name: "Sleeves · the bag art", group: "Status", w: 996, h: 400, fill: W, render: () => <Sleeves /> },

  { id: "pairing", name: "Pairing", group: "Moments", w: 1116, h: 520, fill: "#e9e9ea", render: () => <Pairing /> },
  { id: "live-activity", name: "Live Activity", group: "Moments", w: 402, h: 720, fill: "#161618", render: () => <LiveActivity /> },
  { id: "taste-check", name: "Taste check", group: "Moments", w: 780, h: 260, fill: W, render: () => <TasteCheckFrame /> },
  { id: "app-icon", name: "App icon", group: "Moments", w: 402, h: 280, fill: W, render: () => <AppIcon /> },

  { id: "type", name: "Type", group: "Foundations", w: 520, h: 664, fill: W, render: () => <TypeFrame /> },
  { id: "colour", name: "Colour", group: "Foundations", w: 760, h: 440, fill: W, render: () => <ColourFrame /> },
  { id: "materials", name: "Materials", group: "Foundations", w: 1234, h: 370, fill: W, render: () => <Materials /> },
  { id: "motion", name: "Motion", group: "Foundations", w: 1096, h: 640, fill: W, render: () => <MotionFrame /> },
]

export const direction: Direction = { id: "player", name: "Now brewing", idea: "Like your speakers", Phone, frames }
