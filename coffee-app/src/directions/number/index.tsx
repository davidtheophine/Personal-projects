import { BAGS } from "../../brew/data"
import type { Direction, FrameSpec } from "../types"
import { Phone } from "./Phone"
import {
  AppIcon,
  BagCards,
  BrewControl,
  ButtonsNav,
  Colour,
  CupsControl,
  DoneShot,
  Levels,
  LiveActivity,
  Materials,
  MotionBoard,
  Pairing,
  StateShot,
  TasteCheck,
  TasteControl,
  Type,
} from "./board"

/** The number: its frames on the canvas. Ids are for keeps: votes and comments are filed under them */
const W = "#ffffff"
const frames: FrameSpec[] = [
  { id: "home-ready", name: "Home · Ready", group: "Screens", w: 402, h: 874, render: () => <StateShot state="ready" bag={BAGS.geisha} /> },
  { id: "home-brewing", name: "Home · Brewing", group: "Screens", w: 402, h: 874, render: () => <StateShot state="brewing" bag={BAGS.pink} /> },
  { id: "brew-sheet", name: "Brew sheet", group: "Screens", w: 402, h: 874, render: () => <StateShot state="ready" bag={BAGS.hambela} sheet /> },
  { id: "home-water", name: "Home · Needs water", group: "Screens", w: 402, h: 874, render: () => <StateShot state="water" bag={BAGS.geisha} /> },
  { id: "home-scheduled", name: "Home · Scheduled", group: "Screens", w: 402, h: 874, render: () => <StateShot state="scheduled" bag={BAGS.hambela} /> },
  { id: "home-done", name: "Home · Ready to pour", group: "Screens", w: 402, h: 874, render: () => <DoneShot bag={BAGS.geisha} /> },

  { id: "brew-control", name: "Brew control", group: "Controls", w: 820, h: 420, fill: W, render: () => <BrewControl /> },
  { id: "taste-control", name: "Taste · Brighter ↔ Richer", group: "Controls", w: 426, h: 770, fill: W, render: () => <TasteControl /> },
  { id: "cups-control", name: "Cups", group: "Controls", w: 820, h: 470, fill: W, render: () => <CupsControl /> },
  { id: "buttons-nav", name: "Buttons and navigation", group: "Controls", w: 820, h: 470, fill: W, render: () => <ButtonsNav /> },

  { id: "levels", name: "Levels", group: "Status", w: 426, h: 340, fill: W, render: () => <Levels /> },
  { id: "bag-cards", name: "Bag cards", group: "Status", w: 788, h: 470, fill: W, render: () => <BagCards /> },

  { id: "pairing", name: "Pairing", group: "Moments", w: 1334, h: 770, fill: W, render: () => <Pairing /> },
  { id: "live-activity", name: "Live Activity", group: "Moments", w: 402, h: 640, fill: "#161616", render: () => <LiveActivity /> },
  { id: "taste-check", name: "Taste check", group: "Moments", w: 900, h: 700, fill: W, render: () => <TasteCheck /> },
  { id: "app-icon", name: "App icon", group: "Moments", w: 700, h: 320, fill: W, render: () => <AppIcon /> },

  { id: "type", name: "Type", group: "Foundations", w: 900, h: 600, fill: W, render: () => <Type /> },
  { id: "colour", name: "Colour", group: "Foundations", w: 820, h: 520, fill: W, render: () => <Colour /> },
  { id: "materials", name: "Materials", group: "Foundations", w: 820, h: 600, fill: W, render: () => <Materials /> },
  { id: "motion", name: "Motion", group: "Foundations", w: 840, h: 380, fill: W, render: () => <MotionBoard /> },
]

export const direction: Direction = { id: "number", name: "The number", idea: "Say one thing; a glance is enough", Phone, frames }
