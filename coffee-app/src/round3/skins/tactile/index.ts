import type { Skin } from "../../types"
import { framesFor } from "./frames"
import "./skin.css"

/**
 * Tactile materials: raised, pressed, elevated. Each restyles the kit's parts by data-part under [data-skin="<id>"]
 * (skin.css); the frames are each one's component sheet, depth and colour. Ids are for keeps.
 */
const BASE = [
  { id: "soft", label: "Soft", note: "Soft white plastic raised off the sheet, the circles wells that rise when open, dark soft-touch rubber on black; what's on is latched down in the coffee's palest tone" },
  { id: "machined", label: "Machined", note: "The machine's own materials: bead-blasted aluminium and graphite keys with a fine chamfer, satin discs seated in a seam; what's open is anodised in the coffee" },
  { id: "moulded", label: "Moulded", note: "Thick moulded caps with a lip that collapses when pressed; Brew moulded in the coffee's gradient, whatever's on or open in its tones" },
]
export const skins: Skin[] = BASE.map((s) => ({ ...s, frames: framesFor(s) }))
