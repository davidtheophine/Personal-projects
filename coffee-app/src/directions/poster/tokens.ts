import type { CSSProperties } from "react"
import type { BagId } from "../../brew/types"

/**
 * Poster fields' variables, as Figma holds them: a `Coffee` collection with one mode per bag. Every part is drawn in
 * `ground` and `ink` only (the `Side` collection flips them for the sheet), so switching the mode re-colours the app.
 */
export type MotifKind = "jasmine" | "berries" | "hibiscus"

export type Mode = {
  field: string
  ink: string
  /** the name's size in px (poster/name: Archivo 800, wdth 62, line 0.86): the largest that keeps its longest word inside the 362 measure */
  nameSize: number
  motif: MotifKind
  /**
   * The motif's box: `x` px from the art frame's left (it may bleed off the sides), `size` px at most. Its height is
   * set by the name: the shape's lowest point lands `reach` of the way down the name block (so it only ever runs
   * under poster type), and its highest point stays 6 px under the top row; it shrinks rather than cross either.
   */
  motifBox: { x: number; size: number; reach: number }
}

export const MODES: Record<BagId, Mode> = {
  geisha: { field: "#F2D649", ink: "#141414", nameSize: 156, motif: "jasmine", motifBox: { x: 70, size: 480, reach: 0.56 } },
  hambela: { field: "#4B3FD9", ink: "#FFFFFF", nameSize: 120, motif: "berries", motifBox: { x: 20, size: 430, reach: 0.3 } },
  pink: { field: "#F0468C", ink: "#141414", nameSize: 112, motif: "hibiscus", motifBox: { x: 40, size: 450, reach: 0.6 } },
}

export const NEUTRAL = { paper: "#FFFFFF", ink: "#141414" }

/** CSS custom properties for a side of a coffee: the front (field ground, ink) or the reverse (ink ground, field) */
export function sideVars(bag: BagId, side: "front" | "reverse" = "front") {
  const m = MODES[bag]
  const ground = side === "front" ? m.field : m.ink
  const ink = side === "front" ? m.ink : m.field
  return { "--ground": ground, "--ink": ink } as CSSProperties
}

/** Springs (motion.dev), named as in NOTES.md */
export const SPRING = {
  press: { type: "spring", stiffness: 600, damping: 40 },
  sheet: { type: "spring", stiffness: 380, damping: 38 },
  value: { type: "spring", stiffness: 500, damping: 30 },
} as const
