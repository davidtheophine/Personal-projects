import type { MarkProps } from "../types"
import { type Look, Wheel } from "./Wheel"

/** The looks on the canvas: the Mark (the donut with its taste inside), and the three it was chosen from */
export const LOOKS = {
  mark: { weight: "donut", taste: true },
  donut: { weight: "donut", taste: false },
  even: { weight: "even", taste: false },
  depth: { weight: "depth", taste: false },
} satisfies Record<string, Look>

/** Wheel: the coffee's mark. Its families as shares of one ring in a fixed order, its notes on the arc, its taste on the inner ring, its roast in the hub */
export function Mark(p: MarkProps) {
  return <Wheel {...p} look={LOOKS.mark} />
}
export const DonutMark = (p: MarkProps) => <Wheel {...p} look={LOOKS.donut} />
export const EvenMark = (p: MarkProps) => <Wheel {...p} look={LOOKS.even} />
export const DepthMark = (p: MarkProps) => <Wheel {...p} look={LOOKS.depth} />
