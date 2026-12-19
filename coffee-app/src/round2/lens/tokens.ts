import type { BagId } from "../../brew/types"

/**
 * Lens's tokens, as Figma holds them (NOTES.md has the full table). Neutrals are one collection; the coffee is a
 * collection with a mode per coffee, and its colours appear only in the lens and the coffee's mark.
 */
export const N = {
  ground: "#FFFFFF",
  /** the empty glass: the lens with nothing behind it (offline, the water's shortfall) */
  glass: "#EDEEF1",
  /** wells: segmented track, the taste track, a disabled button */
  tray: "#F2F2F4",
  line: "#E6E7EA",
  ink1: "#141518",
  ink2: "#62646A",
  ink3: "#9FA1A7",
  /** the low-water problem, and nothing else */
  alert: "#E0252D",
} as const

/** A tasting note as a flat circle behind the glass: where it sits in the lens (0–1 of its width), its size, its colour */
export type Note = { note: string; colour: string; name: string; x: number; y: number; d: number }

/**
 * The coffee's character: two flat circles in its tasting notes' colours, composed in the lens. Brown notes (cacao
 * nib) have no circle; peach goes pink (no orange). Drawn in this order.
 */
export const NOTES: Record<BagId, Note[]> = {
  // lemon and pink never touch (frosted together they'd make a peach seam), and jasmine has no circle: a white
  // circle under frost is a soft white spot, a glint. Jasmine is the clear white glass between them
  geisha: [
    { note: "Bergamot", name: "note/lemon", colour: "#F0E681", x: 0.3, y: 0.3, d: 0.6 },
    { note: "White peach", name: "note/peach-pink", colour: "#F5B4C4", x: 0.76, y: 0.76, d: 0.5 },
  ],
  hambela: [
    { note: "Blueberry", name: "note/blueberry", colour: "#5B4ED8", x: 0.4, y: 0.58, d: 0.78 },
    { note: "Rose", name: "note/rose", colour: "#F2A1BD", x: 0.73, y: 0.29, d: 0.5 },
  ],
  pink: [
    { note: "Strawberry", name: "note/strawberry", colour: "#EF4F7C", x: 0.57, y: 0.36, d: 0.76 },
    { note: "Hibiscus", name: "note/hibiscus", colour: "#B92A86", x: 0.33, y: 0.73, d: 0.52 },
  ],
}

/** The glass, in the states it takes: how much it frosts what's behind it, and its white */
export const GLASS = { frost: 6, clear: 1.5 } as const
