import type { ComponentType } from "react"
import type { FrameGroup, FrameSpec } from "../directions/types"

/**
 * The coffee, seen: a track of round 2 beside Home. Each direction is one way to show what a coffee is (its flavour
 * families, its taste, its roast) as a visual system, with the machine's settings for it reflected in one quiet line.
 * Every direction draws the same nine coffees (data.ts) into the same neutral screens (context/), so the comparison
 * is about the mark alone.
 */

/** A flavour family. Its hue is its meaning, in every direction (FAMILIES, data.ts) */
export type FamilyId = "floral" | "citrus" | "fruit" | "berry" | "herbal" | "cocoa" | "roast"
export type Family = {
  id: FamilyId
  name: string
  /** notes that belong to it, for the system's key */
  examples: string[]
  /** its colour on a light ground, and its own step on a dark one (validated for colour blindness: BRIEF-3) */
  colour: string
  dark: string
  /** its ramp, pale → colour → deep, after the pairings in his gradient references; `rampDark` is the one for black.
   * Pale and deepen along it (`tone()` in data.ts), never toward grey, black or brown */
  ramp: [string, string, string]
  rampDark: [string, string, string]
}

/** The taste measures, 0–1, each with its two ends in plain words */
export type AttributeId = "acidity" | "sweetness" | "body" | "bitterness" | "aroma"
export type Attribute = { id: AttributeId; name: string; low: string; high: string }

export type RoastId = "light" | "light-medium" | "medium" | "medium-dark" | "dark"
/** A roast level: 0 (light) to 1 (dark), with its tone on the ink ramp (pale ice to the roast family's navy ink) */
export type Roast = { id: RoastId; name: string; level: number; tone: string }

export type Coffee = {
  id: string
  name: string
  roaster: string
  region: string
  country: string
  process: string
  variety: string
  roast: RoastId
  /** the roaster's tasting notes, strongest first, each filed under its family */
  notes: { word: string; family: FamilyId }[]
  /** how much it tastes of each family, from its notes (weights sum to 1, strongest first) */
  families: { family: FamilyId; weight: number }[]
  /** its taste on each measure, 0–1 */
  taste: Record<AttributeId, number>
  /** its place on two plain axes, 0–1: rich (0) to bright (1), and clean (0) to wild (1, from the process) */
  axes: { bright: number; wild: number }
  /** the bag's label, wherever the bag itself is drawn (the scanner) */
  label: { colour: string; ink: string }
  /** what the machine does with it, set from its roast and process */
  settings: { tempC: number; bloomS: number; grind: string; ratio: string }
  /** why, in a line ("Hotter and finer for a light roast") */
  why: string
}

/**
 * The places a coffee's mark is drawn, each a box the mark fills (centred, never past its edges):
 * hero (the coffee's page, the scan's result), card (the library's grid), row (Home's coffee row, lists).
 */
export type MarkSize = "hero" | "card" | "row"
export const MARK_BOX: Record<MarkSize, { w: number; h: number }> = {
  hero: { w: 354, h: 260 },
  card: { w: 171, h: 128 },
  row: { w: 48, h: 48 },
}

export type MarkProps = {
  coffee: Coffee
  size: MarkSize
  /** the box to fill (MARK_BOX[size] unless a frame says otherwise) */
  w: number
  h: number
  /** on a dark ground (use each family's `dark` step) */
  dark?: boolean
  /** frozen: no timers, no autoplay (canvas frames, screenshots) */
  still?: boolean
}

export type CoffeeDirection = {
  id: string
  name: string
  /** the idea behind it, a line, for the notes (not printed on the work) */
  idea: string
  Mark: ComponentType<MarkProps>
  frames: FrameSpec[]
}

/** The coffee track's groups, in order along a direction's row */
export const CV_GROUPS: FrameGroup[] = ["The coffee", "System", "In use"]

/** The frames every coffee direction draws, by id, so "By element" lines the six up. Votes are filed under `<dir>/<id>` */
export const CV_FRAMES: { id: string; name: string; group: FrameGroup }[] = [
  { id: "trio", name: "The three coffees", group: "The coffee" },
  { id: "system", name: "The system", group: "System" },
  { id: "sizes", name: "Sizes, light and dark", group: "System" },
  { id: "found", name: "Scan · Found it", group: "In use" },
  { id: "in-machine", name: "The coffee in the machine", group: "In use" },
  { id: "home", name: "On Home", group: "In use" },
  { id: "library", name: "Coffees", group: "In use" },
  { id: "library-dark", name: "Coffees, on black", group: "In use" },
]
