import type { Skin } from "../../types"
import { framesOf } from "./frames"
import "./skin.css"

/**
 * Glass materials: glass painted in flat layers (a lit body, hairline rims, a barely-there drop), buildable in Figma
 * with fills, strokes and shadows; Smoked glass adds Figma's Glass effect and background blur. NOTES.md has every
 * element's recipe. Ids are for keeps.
 */
const LIT = { id: "lit-glass", label: "Lit glass" } as const
const COFFEE = { id: "coffee-glass", label: "Coffee glass" } as const
const SMOKED = { id: "smoked-glass", label: "Smoked glass" } as const

export const skins: Skin[] = [
  {
    ...LIT,
    note: "Opaque glass in flat layers: a lit body, a white rim on its top and bottom edges, side hairlines; light glass on black, dark glass picked on the sheet",
    frames: framesOf(LIT.id, LIT.label),
  },
  {
    ...COFFEE,
    note: "Lit glass coloured by the coffee you're making: Brew is its gradient under the rim, and whatever's picked is rimmed in it",
    frames: framesOf(COFFEE.id, COFFEE.label),
  },
  {
    ...SMOKED,
    note: "See-through glass lit from the top left: smoke on black, clear on the sheet, one clear pane for Brew whose edge splits into the coffee's colours",
    frames: framesOf(SMOKED.id, SMOKED.label),
  },
]
