import type { MarkProps } from "../types"
import { MapView } from "./MapView"

/**
 * Map: the coffee's mark. Every coffee on one map, Bright ↔ Rich across and Clean ↔ Wild up. The territories its
 * families live in are lit by weight (the rest stay neutral), the other eight are faint dots, and this coffee is the
 * point, wearing the coffee's own gradient inside a ring of its roast's tone.
 */
export function Mark({ coffee, size, w, h, dark }: MarkProps) {
  return <MapView coffee={coffee} size={size} w={w} h={h} dark={dark} look="lit" />
}
