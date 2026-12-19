import type { Skin } from "../types"
import { skins as glass } from "./glass"

/**
 * The material: one design system's surfaces over the whole app, restyling the kit's parts by their data-part under
 * the phone's data-skin. Lit glass only: his 18 Dec "lets use Lit glass everywhere and remove the smoked glass
 * system". Any other id (an old link's smoked-glass) falls back to it. Ids are for keeps.
 */
export const SKINS: Skin[] = [...glass]
export const skinOf = (id?: string) => SKINS.find((s) => s.id === id) ?? SKINS[0]
