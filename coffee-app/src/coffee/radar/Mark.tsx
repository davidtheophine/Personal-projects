import type { MarkProps } from "../types"
import { Radar } from "./Radar"

/**
 * Radar: the coffee's mark. Its five measures as a shape inside a hairline rim and spokes, filled with the coffee's
 * one gradient (the palette's `coffeeStops`, the same in every direction), each family over its share of the shape's
 * area, the roast setting how deep it sits. Plain white or black behind it: nothing grey under the colour.
 */
export function Mark(p: MarkProps) {
  return <Radar {...p} plate="rim" />
}

/** Variant: one rounded petal per measure, its length the measure */
export function PetalMark(p: MarkProps) {
  return <Radar {...p} form="petals" plate="none" />
}

/** Variant: the shape over the outline of your usual coffee (the library's average) */
export function UsualMark(p: MarkProps) {
  return <Radar {...p} usual plate="none" />
}
