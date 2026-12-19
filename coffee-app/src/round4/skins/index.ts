import type { Skin } from "../types"
import { skins as glass } from "./glass"

/**
 * The materials: one design system's surfaces over the whole app, restyling the kit's parts by their data-part under
 * the phone's data-skin. Round 4 wears Smoked glass, his pick from round 3 ("my favourite variant, let's use this");
 * Lit glass, his close second, stays one pill away. Ids are for keeps.
 */
export const SKINS: Skin[] = [...glass].sort((a, b) => (a.id === "smoked-glass" ? -1 : b.id === "smoked-glass" ? 1 : 0))
export const skinOf = (id?: string) => SKINS.find((s) => s.id === id) ?? SKINS[0]
