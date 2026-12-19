import type { Skin } from "../types"
import { skins as glass } from "./glass"
import { skins as tactile } from "./tactile"

/**
 * The materials: one design system's surfaces over the whole app (the buttons, the circles, the keys, the segmented
 * controls, the cards, the sheet), picked by the Material pill. Each lives in its own folder and restyles the kit's
 * parts by their data-part, under the phone's data-skin: `[data-skin="soft"] [data-part="primary"] { … }`.
 * "Flat" is his Figma as drawn. Ids are for keeps.
 */
export const FLAT: Skin = { id: "flat", label: "Flat", note: "His Figma as drawn: flat greys on black, no depth" }
export const SKINS: Skin[] = [FLAT, ...tactile, ...glass]
export const skinOf = (id?: string) => SKINS.find((s) => s.id === id) ?? FLAT
