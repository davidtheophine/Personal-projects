import type { Skin } from "../../types"
import { framesOf } from "./frames"
import "./skin.css"

/**
 * Lit glass: glass painted in flat layers (a lit body, hairline rims, a barely-there drop), buildable in Figma with
 * fills, strokes and shadows (his 18 Dec "use Lit glass everywhere and remove the smoked glass system"). NOTES.md has every
 * element's recipe. Ids are for keeps.
 */
const LIT = { id: "lit-glass", label: "Lit glass" } as const

export const skins: Skin[] = [
  {
    ...LIT,
    note: "Opaque glass in flat layers: a lit body, a white rim on its top and bottom edges, side hairlines; light glass on black, dark glass picked on the sheet",
    frames: framesOf(LIT.id, LIT.label),
  },
]
