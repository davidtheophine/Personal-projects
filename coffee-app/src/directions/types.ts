import type { ComponentType, ReactNode } from "react"
import type { Bag, StateId } from "../brew/types"

/** The phone's two screens; a direction's Phone component draws both and keeps its brew while it moves between them */
export type PhoneScreen = "home" | "brew"

export type PhoneProps = {
  screen: PhoneScreen
  state: StateId
  bag: Bag
  /** frozen where it starts (the board's frames, screenshots): no timers running */
  still?: boolean
  /** the screen moved by itself (Home's settings → the Brew sheet, Start → Home) */
  onScreen?: (s: PhoneScreen) => void
}

/** The canvas's groups, in order along a direction's row (round 1's; round 2 uses Home, Sheets, Parts, Foundations) */
export type FrameGroup = "Screens" | "Controls" | "Status" | "Moments" | "Foundations" | "Home" | "Sheets" | "Parts" | "The coffee" | "System" | "In use" | (string & {}) // round 3: a part's looks
export const GROUPS: FrameGroup[] = ["Screens", "Controls", "Status", "Moments", "Foundations"]

/**
 * One frame on the canvas: a screen, an element or a foundation, at its own size. Its `id` is for keeps: David's ✓/✗
 * votes and comments are filed under `<direction>/<id>`. Use the standard ids (STANDARD_FRAMES) for the standard
 * elements so the canvas can line the directions up element by element.
 */
export type FrameSpec = {
  id: string
  name: string
  group: FrameGroup
  w: number
  h: number
  /** the frame's own fill (the board's grey shows through if left out) */
  fill?: string
  /** the frame's corner radius, when it's a screen with round corners */
  radius?: number
  /** an idea that isn't the main flow (a key screen's other ideas): the canvas tags it "Variant" */
  variant?: boolean
  render: () => ReactNode
}

export type Direction = {
  id: string
  name: string
  /** the idea behind it, a line, for the notes (not printed on the work) */
  idea: string
  Phone: ComponentType<PhoneProps>
  frames: FrameSpec[]
}

/** The standard elements every direction draws, by id, so "By element" can line them up */
export const STANDARD_FRAMES: { id: string; name: string; group: FrameGroup; must: boolean }[] = [
  { id: "home-ready", name: "Home · Ready", group: "Screens", must: true },
  { id: "home-brewing", name: "Home · Brewing", group: "Screens", must: true },
  { id: "brew-sheet", name: "Brew sheet", group: "Screens", must: false },
  { id: "home-water", name: "Home · Needs water", group: "Screens", must: false },
  { id: "brew-control", name: "Brew control", group: "Controls", must: true },
  { id: "taste-control", name: "Taste · Brighter ↔ Richer", group: "Controls", must: true },
  { id: "cups-control", name: "Cups", group: "Controls", must: true },
  { id: "buttons-nav", name: "Buttons and navigation", group: "Controls", must: false },
  { id: "levels", name: "Levels", group: "Status", must: true },
  { id: "bag-cards", name: "Bag cards", group: "Status", must: true },
  { id: "pairing", name: "Pairing", group: "Moments", must: true },
  { id: "live-activity", name: "Live Activity", group: "Moments", must: true },
  { id: "taste-check", name: "Taste check", group: "Moments", must: false },
  { id: "app-icon", name: "App icon", group: "Moments", must: false },
  { id: "type", name: "Type", group: "Foundations", must: true },
  { id: "colour", name: "Colour", group: "Foundations", must: true },
  { id: "materials", name: "Materials", group: "Foundations", must: true },
  { id: "motion", name: "Motion", group: "Foundations", must: true },
]
