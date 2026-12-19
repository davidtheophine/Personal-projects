import type { ComponentType } from "react"
import type { Bag } from "../brew/types"
import type { FrameGroup, FrameSpec } from "../directions/types"

/**
 * Round 2: the home screen, in four directions. Every direction draws the same home (the same states, sheets and
 * data, from useHome), so the comparison is about the look and the one main element, not the features.
 */

/** What the machine is doing where Home starts (the State pill) */
export type HomeState = "ready" | "water" | "brewing" | "done" | "offline"
export const HOME_STATES: { id: HomeState; label: string }[] = [
  { id: "ready", label: "Ready" },
  { id: "water", label: "Low water" },
  { id: "brewing", label: "Brewing" },
  { id: "done", label: "Ready to pour" },
  { id: "offline", label: "Offline" },
]

/** A sheet over Home: the settings (pulled up from Home's foot), the brew (cups and amount), the coffee, the scanner */
export type SheetId = "settings" | "brew" | "coffee" | "scan"
export type Sheet = SheetId | null

export type R2PhoneProps = {
  state: HomeState
  bag: Bag
  /** a sheet open over Home where it starts (the canvas's frames, the sidebar's screens) */
  sheet?: Sheet
  /** frozen where it starts (the canvas's frames, screenshots): no timers, no autoplay */
  still?: boolean
  /** where the scanner starts, when the sheet is "scan" (a frame shows each step) */
  scanStep?: "aim" | "reading" | "found"
  /** the app opened or closed a sheet by itself: the sidebar follows */
  onSheet?: (s: Sheet) => void
}

export type R2Direction = {
  id: string
  name: string
  /** the idea behind it, a line, for the notes (not printed on the work) */
  idea: string
  Phone: ComponentType<R2PhoneProps>
  frames: FrameSpec[]
}

/** Round 2's groups, in order along a direction's row */
export const R2_GROUPS: FrameGroup[] = ["Home", "Sheets", "Parts", "Foundations"]

/** The frames every direction draws, by id, so "By element" lines the four up. Votes are filed under `<dir>/<id>` */
export const R2_FRAMES: { id: string; name: string; group: FrameGroup }[] = [
  { id: "home-ready", name: "Home · Ready", group: "Home" },
  { id: "home-water", name: "Home · Low water", group: "Home" },
  { id: "home-brewing", name: "Home · Brewing", group: "Home" },
  { id: "home-done", name: "Home · Ready to pour", group: "Home" },
  { id: "home-offline", name: "Home · Offline", group: "Home" },
  { id: "sheet-settings", name: "Settings sheet", group: "Sheets" },
  { id: "sheet-brew", name: "Brew sheet", group: "Sheets" },
  { id: "sheet-coffee", name: "Coffee sheet", group: "Sheets" },
  { id: "sheet-scan", name: "Scan a bag", group: "Sheets" },
  { id: "hero", name: "The main element", group: "Parts" },
  { id: "buttons", name: "Buttons", group: "Parts" },
  { id: "coffee", name: "A coffee", group: "Parts" },
  { id: "type", name: "Type", group: "Foundations" },
  { id: "colour", name: "Colour", group: "Foundations" },
]
